// Dealer pricing engine. Pure functions: no network, no database, no clock except ctx.now.
// All money is integer paise. Keys ending in "P" are paise (the API layer converts for display).
// The browser sends only {sku, qty} and a coupon code. Nothing else is ever trusted.
"use strict";

var DEFAULTS = {
  gstRate: 18,                    // percent. Confirm the right HSN rate with your accountant.
  pricesIncludeGst: false,        // B2B: catalog prices are treated as ex-GST unless this is true
  sellerState: "",                // for CGST+SGST vs IGST split
  priority: ["dealer_price", "dealer_discount", "dealer_category", "product_rule", "default_discount"],
  priceMode: "priority",          // "priority": first matching source wins. "highest": lowest price wins.
  combineProductWithDealer: false,// product/category/brand % rule on top of a dealer % discount
  defaultDiscountPct: 0,
  schemeBasis: "net",             // "net": scheme % on dealer price. "mrp": on catalog price.
  combineSchemesWithDealer: true, // false: dealer pricing OR schemes, whichever saves more
  schemeStacking: "all",          // "all" | "highest" (only the best scheme) | "first" (only top priority)
  couponWithSchemes: true,        // global switch; each coupon also has its own flag
  shipping: null,                 // {flat, freeOver} in rupees; falls back to catalog.shipping
  maxQtyPerLine: 100000,
  maxLines: 200
};

function mergeSettings(s) { return Object.assign({}, DEFAULTS, s || {}); }

/* ---------- catalog ---------- */
function toP(r) { return Math.round(Number(r) * 100); }
function pricePaise(v) {
  var n = Number(v);
  return v != null && v !== "" && isFinite(n) && n > 0 ? toP(n) : null;
}

// SKU format: "<product>:<flavour>:<size>" for the hero products, "ess:<id>" for Essentials.
function buildSkus(catalog) {
  var out = {};
  var prods = (catalog && catalog.products) || {};
  Object.keys(prods).forEach(function (pid) {
    var p = prods[pid];
    (p.flavours || []).forEach(function (f) {
      (p.sizes || []).forEach(function (s) {
        var sku = pid + ":" + f.id + ":" + s.id;
        out[sku] = {
          sku: sku, kind: "product", id: pid, flavour: f.id, size: s.id, name: p.name,
          variant: f.name + " · " + s.label, category: p.category || "", brand: p.brand || "Fully Dosed",
          image: (f.img && f.img[s.id]) || "", priceP: pricePaise(s.price), gstRate: p.gstRate != null ? Number(p.gstRate) : null
        };
      });
    });
  });
  var ess = (catalog && catalog.sections && catalog.sections.essentials && catalog.sections.essentials.items) || [];
  ess.forEach(function (e) {
    if (!e || !e.id || e.visible === false) return;
    var sku = "ess:" + e.id;
    out[sku] = {
      sku: sku, kind: "essential", id: e.id, name: e.name, variant: e.category || "", category: e.category || "",
      brand: e.brand || "Fully Dosed", image: e.image || "", priceP: pricePaise(e.price), gstRate: e.gstRate != null ? Number(e.gstRate) : null
    };
  });
  return out;
}

/* ---------- helpers ---------- */
function inWindow(o, now) {
  if (o.starts_at && new Date(o.starts_at).getTime() > now) return false;
  if (o.ends_at && new Date(o.ends_at).getTime() < now) return false;
  return true;
}
function skuMatches(entry, line) {
  entry = String(entry);
  return entry === line.sku || (entry.indexOf(":") === -1 && line.sku.indexOf(entry + ":") === 0);
}
function lc(s) { return String(s == null ? "" : s).trim().toLowerCase(); }
// cfg: {products:[], categories:[]}. Both empty = every line.
function cfgMatches(cfg, line) {
  var prods = (cfg && cfg.products) || [], cats = (cfg && cfg.categories) || [];
  if (!prods.length && !cats.length) return true;
  if (prods.some(function (e) { return skuMatches(e, line); })) return true;
  return cats.some(function (c) { return lc(c) === lc(line.category); });
}
function ruleMatches(rule, line) {
  if (rule.min_qty && line.qty < Number(rule.min_qty)) return false;
  switch (rule.target_type) {
    case "all": return true;
    case "sku": return skuMatches(rule.target_value, line);
    case "category": return lc(rule.target_value) === lc(line.category);
    case "brand": return lc(rule.target_value) === lc(line.brand);
  }
  return false;
}
function pctOff(mrpP, pct) { return Math.round(mrpP * (100 - pct) / 100); }
function clampPct(p) { p = Number(p); return isFinite(p) ? Math.max(0, Math.min(100, p)) : 0; }

// Spreads `amount` over weights using largest-remainder so the parts always add up exactly.
function allocate(amount, weights) {
  var total = weights.reduce(function (a, b) { return a + b; }, 0);
  var out = weights.map(function () { return 0; });
  if (amount <= 0 || total <= 0) return out;
  var used = 0, rem = [];
  weights.forEach(function (w, i) {
    var exact = amount * w / total, fl = Math.floor(exact);
    out[i] = fl; used += fl; rem.push({ i: i, r: exact - fl });
  });
  rem.sort(function (a, b) { return b.r - a.r || a.i - b.i; });
  for (var k = 0; used < amount && k < rem.length; k++, used++) out[rem[k].i]++;
  return out;
}

/* ---------- step 1: per-line price ---------- */
function candidates(line, ctx) {
  var d = ctx.dealer || {}, cat = ctx.category || null, rules = ctx.rules || [], now = ctx.now, st = ctx.settings;
  var mrp = line.mrpP, out = {};
  var live = rules.filter(function (r) { return r.active !== false && inWindow(r, now) && ruleMatches(r, line); });
  function best(list) {
    var b = null;
    list.forEach(function (r) {
      var unit = r.kind === "fixed_price" ? toP(r.value) : pctOff(mrp, clampPct(r.value));
      if (!b || unit < b.unit) b = { unit: unit, pct: r.kind === "pct" ? clampPct(r.value) : null, label: r.name };
    });
    return b;
  }
  // 1 dealer price override
  var dp = best(live.filter(function (r) { return r.dealer_id && r.dealer_id === d.id && r.kind === "fixed_price"; }));
  if (dp) out.dealer_price = { unit: dp.unit, label: "Dealer price: " + dp.label };
  // 2 dealer-specific discount (a rule for this dealer, else the dealer's own %)
  var dd = best(live.filter(function (r) { return r.dealer_id && r.dealer_id === d.id && r.kind === "pct"; }));
  if (dd) out.dealer_discount = { unit: dd.unit, pct: dd.pct, label: "Dealer discount: " + dd.label };
  else if (d.discount_pct != null && d.discount_pct !== "" && Number(d.discount_pct) > 0)
    out.dealer_discount = { unit: pctOff(mrp, clampPct(d.discount_pct)), pct: clampPct(d.discount_pct), label: "Your dealer discount " + clampPct(d.discount_pct) + "%" };
  // 3 dealer category pricing (rules for the category, else the category's %)
  var dc = d.category_id ? best(live.filter(function (r) { return !r.dealer_id && r.category_id && r.category_id === d.category_id; })) : null;
  if (dc) out.dealer_category = { unit: dc.unit, pct: dc.pct, label: (cat ? cat.name + ": " : "") + dc.label };
  else if (cat && Number(cat.discount_pct) > 0)
    out.dealer_category = { unit: pctOff(mrp, clampPct(cat.discount_pct)), pct: clampPct(cat.discount_pct), label: cat.name + " " + clampPct(cat.discount_pct) + "%" };
  // 4 product / category / brand / quantity / time-limited rules for everyone
  var pr = best(live.filter(function (r) { return !r.dealer_id && !r.category_id; }));
  if (pr) out.product_rule = { unit: pr.unit, pct: pr.pct, label: pr.label };
  // 5 default dealer discount
  if (Number(st.defaultDiscountPct) > 0)
    out.default_discount = { unit: pctOff(mrp, clampPct(st.defaultDiscountPct)), pct: clampPct(st.defaultDiscountPct), label: "Dealer discount " + clampPct(st.defaultDiscountPct) + "%" };
  return out;
}

function priceLine(line, ctx) {
  var st = ctx.settings, c = candidates(line, ctx), mrp = line.mrpP;
  var pick = null;
  if (st.priceMode === "highest") {
    Object.keys(c).forEach(function (k) { if (!pick || c[k].unit < pick.unit) pick = Object.assign({ source: k }, c[k]); });
  } else {
    var order = st.priority || DEFAULTS.priority;
    for (var i = 0; i < order.length && !pick; i++) if (c[order[i]]) pick = Object.assign({ source: order[i] }, c[order[i]]);
    if (pick && st.combineProductWithDealer && c.product_rule && c.product_rule.pct != null && pick.source !== "product_rule" && pick.source !== "dealer_price") {
      pick = { source: pick.source + "+product_rule", unit: Math.round(pick.unit * (100 - c.product_rule.pct) / 100), label: pick.label + " + " + c.product_rule.label };
    }
  }
  if (!pick || pick.unit >= mrp) return { unitP: mrp, source: "standard", label: "Standard price", candidates: c };
  return { unitP: Math.max(0, pick.unit), source: pick.source, label: pick.label, candidates: c };
}

/* ---------- step 2: schemes ---------- */
function slabFor(slabs, n) {
  var best = null;
  (slabs || []).forEach(function (s) { if (n >= Number(s.min) && (!best || Number(s.min) > Number(best.min))) best = s; });
  return best;
}
function nextSlab(slabs, n) {
  var nx = null;
  (slabs || []).forEach(function (s) { if (Number(s.min) > n && (!nx || Number(s.min) < Number(nx.min))) nx = s; });
  return nx;
}
function fmtRs(p) { return "₹" + (Math.round(p) / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 }); }
function fmtVal(v, type) { return type === "fixed" ? "₹" + v + " off per unit" : v + "% off"; }

// work: array of {line, remainingP (after earlier discounts), mrpTotalP}. Returns a result or null.
function evalScheme(s, work, st, skus) {
  var cfg = s.config || {}, t = s.type;
  var m = work.filter(function (w) { return cfgMatches(cfg, w.line); });
  if (!m.length) return { applied: false };
  var qty = m.reduce(function (a, w) { return a + w.line.qty; }, 0);
  var val = m.reduce(function (a, w) { return a + w.remainingP; }, 0);
  var basisOf = function (w) { return st.schemeBasis === "mrp" ? Math.min(w.mrpTotalP, w.remainingP + w.alreadyP) : w.remainingP; };
  var res = { applied: false, discountP: 0, freeItems: [], allocs: [], text: "", hint: "" };
  var minQty = Number(cfg.min_qty) || 0, minVal = toP(cfg.min_value || 0);

  function pctDiscount(value, type) {
    var weights = m.map(function (w) { return type === "fixed" ? w.line.qty : basisOf(w); });
    var total;
    if (type === "fixed") total = Math.round(Number(value) * 100) * qty;
    else total = Math.round(m.reduce(function (a, w) { return a + basisOf(w); }, 0) * clampPct(value) / 100);
    total = Math.min(total, val);
    var cap = cfg.max_discount != null && cfg.max_discount !== "" ? toP(cfg.max_discount) : null;
    if (cap != null) total = Math.min(total, cap);
    res.discountP = total;
    res.allocs = m.map(function (w, i) { return { line: w, p: 0 }; });
    allocate(total, weights).forEach(function (p, i) { res.allocs[i].p = p; });
  }
  function freeOf(sku, n) {
    if (n < 1) return;
    var it = skus[sku];
    if (!it) return;
    res.freeItems.push({ sku: sku, qty: n, name: it.name, variant: it.variant, valueP: (it.priceP || 0) * n });
  }

  if (t === "qty_slab" || t === "order_value") {
    var metric = t === "qty_slab" ? qty : val, slabs = (cfg.slabs || []).map(function (x) { return { min: t === "qty_slab" ? Number(x.min) : Number(x.min), value: x.value }; });
    // order_value slab minimums are in rupees
    var mv = t === "order_value" ? Math.round(metric) / 100 : metric;
    var sl = slabFor(slabs, mv), nx = nextSlab(slabs, mv);
    if (nx) res.hint = t === "qty_slab"
      ? "Buy " + (Number(nx.min) - mv) + " more unit" + (Number(nx.min) - mv === 1 ? "" : "s") + " to get " + fmtVal(nx.value, cfg.discount_type) + "."
      : "Add " + fmtRs(Math.round((Number(nx.min) - mv) * 100)) + " more to unlock an extra " + fmtVal(nx.value, cfg.discount_type) + ".";
    if (sl) {
      pctDiscount(sl.value, cfg.discount_type === "fixed" ? "fixed" : "pct");
      res.applied = res.discountP > 0;
      res.text = s.name + ": " + fmtVal(sl.value, cfg.discount_type);
    }
    return res;
  }
  if (t === "buy_x_get_y") {
    var buy = Math.max(1, Number(cfg.buy) || 0), get = Math.max(0, Number(cfg.get) || 0);
    if (!buy || !get) return res;
    var repeat = cfg.repeat !== false;
    if (cfg.free_sku) {
      var sets = repeat ? Math.floor(qty / buy) : (qty >= buy ? 1 : 0);
      if (sets) freeOf(cfg.free_sku, sets * get);
      var toNext = buy - (qty % buy || (sets ? buy : 0));
      if (!sets) res.hint = "Buy " + (buy - qty) + " more unit" + (buy - qty === 1 ? "" : "s") + " to get " + get + " free.";
      else if (repeat && qty % buy) res.hint = "Buy " + (buy - (qty % buy)) + " more to get another " + get + " free.";
    } else {
      var minHint = null;
      m.forEach(function (w) {
        var sets2 = repeat ? Math.floor(w.line.qty / buy) : (w.line.qty >= buy ? 1 : 0);
        if (sets2) freeOf(w.line.sku, sets2 * get);
        else if (minHint == null || buy - w.line.qty < minHint) minHint = buy - w.line.qty;
      });
      if (!res.freeItems.length && minHint != null) res.hint = "Buy " + minHint + " more unit" + (minHint === 1 ? "" : "s") + " of one product to get " + get + " free.";
    }
    res.applied = res.freeItems.length > 0;
    res.text = s.name + ": buy " + buy + " get " + get + " free";
    return res;
  }
  if (t === "free_product" || t === "category") {
    var ok = (!minQty || qty >= minQty) && (!minVal || val >= minVal);
    if (!ok) {
      if (minQty && qty < minQty) res.hint = "Buy " + (minQty - qty) + " more unit" + (minQty - qty === 1 ? "" : "s") + " to unlock " + (s.name || "an offer") + ".";
      else if (minVal) res.hint = "Add " + fmtRs(minVal - val) + " more to unlock " + (s.name || "an offer") + ".";
      return res;
    }
    var multiples = cfg.repeat && minQty ? Math.floor(qty / minQty) : 1;
    if (cfg.free_sku && Number(cfg.free_qty) > 0) freeOf(cfg.free_sku, Number(cfg.free_qty) * multiples);
    if (cfg.discount_type && Number(cfg.value) > 0) pctDiscount(cfg.value, cfg.discount_type === "fixed" ? "fixed" : "pct");
    res.applied = res.discountP > 0 || res.freeItems.length > 0;
    res.text = s.name + " unlocked";
    return res;
  }
  if (t === "combo") {
    var comps = cfg.components || [];
    if (!comps.length) return res;
    var sets3 = Infinity;
    comps.forEach(function (c) {
      var w = work.filter(function (x) { return x.line.sku === c.sku; })[0];
      var n = w ? Math.floor(w.line.qty / Math.max(1, Number(c.qty) || 1)) : 0;
      sets3 = Math.min(sets3, n);
    });
    if (!isFinite(sets3) || sets3 < 1) {
      var missing = comps.filter(function (c) { return !work.some(function (x) { return x.line.sku === c.sku && x.line.qty >= (Number(c.qty) || 1); }); })
        .map(function (c) { return (skus[c.sku] ? skus[c.sku].name + " (" + skus[c.sku].variant + ")" : c.sku); });
      if (missing.length && missing.length < comps.length) res.hint = "Add " + missing.join(", ") + " to unlock " + s.name + ".";
      return res;
    }
    var comboLines = comps.map(function (c) { return work.filter(function (x) { return x.line.sku === c.sku; })[0]; });
    var perUnitSum = 0;
    comps.forEach(function (c, i) { perUnitSum += Math.round(comboLines[i].remainingP / comboLines[i].line.qty) * (Number(c.qty) || 1); });
    var setPrice = cfg.combo_price != null && cfg.combo_price !== "" ? toP(cfg.combo_price) : Math.round(perUnitSum * (100 - clampPct(cfg.value)) / 100);
    var save = Math.max(0, (perUnitSum - setPrice) * sets3);
    save = Math.min(save, comboLines.reduce(function (a, w) { return a + w.remainingP; }, 0));
    var capc = cfg.max_discount != null && cfg.max_discount !== "" ? toP(cfg.max_discount) : null;
    if (capc != null) save = Math.min(save, capc);
    res.discountP = save;
    res.allocs = comboLines.map(function (w) { return { line: w, p: 0 }; });
    allocate(save, comboLines.map(function (w) { return w.remainingP; })).forEach(function (p, i) { res.allocs[i].p = p; });
    res.applied = save > 0;
    res.text = s.name + " combo unlocked";
    return res;
  }
  return res;
}

function schemeEligible(s, ctx) {
  if (s.active === false || !inWindow(s, ctx.now)) return false;
  var d = ctx.dealer || {};
  if ((s.eligible_dealers || []).length && s.eligible_dealers.indexOf(d.id) === -1) return false;
  if ((s.eligible_categories || []).length && s.eligible_categories.indexOf(d.category_id) === -1) return false;
  var u = ctx.usage || {};
  if (s.max_uses != null && Number(s.used_count || 0) >= Number(s.max_uses)) return false;
  if (s.per_dealer_limit != null && ((u.schemeByDealer || {})[s.id] || 0) >= Number(s.per_dealer_limit)) return false;
  return true;
}

function applySchemes(work, ctx, skus) {
  var st = ctx.settings;
  var list = (ctx.schemes || []).filter(function (s) { return schemeEligible(s, ctx); })
    .sort(function (a, b) { return (Number(a.priority) || 100) - (Number(b.priority) || 100); });
  var applied = [], hints = [], freeAll = [];
  if (!list.length) return { applied: applied, hints: hints, free: freeAll, totalP: 0 };

  // evaluate on a copy so "highest" can compare before committing
  function runOne(s, w) { return evalScheme(s, w, st, skus); }
  function valueOf(r) { return r.discountP + r.freeItems.reduce(function (a, f) { return a + f.valueP; }, 0); }
  function commit(s, r) {
    r.allocs.forEach(function (a) { a.line.remainingP -= a.p; a.line.alreadyP += a.p; a.line.schemeP += a.p; });
    applied.push({ id: s.id, name: s.name, type: s.type, text: r.text, benefitP: valueOf(r), discountP: r.discountP, freeItems: r.freeItems });
    r.freeItems.forEach(function (f) { freeAll.push(f); });
  }

  if (st.schemeStacking === "highest") {
    var bestS = null, bestR = null;
    list.forEach(function (s) {
      var r = runOne(s, work);
      if (r.hint) hints.push(r.hint);
      if (r.applied && (!bestR || valueOf(r) > valueOf(bestR))) { bestS = s; bestR = r; }
    });
    if (bestS) commit(bestS, bestR);
  } else {
    var stopped = false;
    list.forEach(function (s) {
      var r = runOne(s, work);
      if (r.hint) hints.push(r.hint);
      if (stopped || !r.applied) return;
      if (applied.length && s.stackable === false) return;           // non-stackable never joins others
      commit(s, r);
      if (s.stackable === false || st.schemeStacking === "first") stopped = true; // closes the door behind it
    });
  }
  // hints from schemes that did apply are redundant only if nothing more to unlock; keep all
  return { applied: applied, hints: hints, free: freeAll, totalP: applied.reduce(function (a, x) { return a + x.discountP; }, 0) };
}

/* ---------- step 3: coupon ---------- */
function evalCoupon(code, work, ctx, schemesApplied) {
  var res = { code: String(code || "").trim().toUpperCase(), valid: false };
  if (!res.code) return null;
  var c = (ctx.coupons || []).filter(function (x) { return String(x.code).toUpperCase() === res.code; })[0];
  var fail = function (m) { res.error = m; return res; };
  if (!c || c.active === false) return fail("That coupon code isn't valid.");
  var now = ctx.now, d = ctx.dealer || {}, u = ctx.usage || {};
  if (c.starts_at && new Date(c.starts_at).getTime() > now) return fail("This coupon isn't active yet.");
  if (c.ends_at && new Date(c.ends_at).getTime() < now) return fail("This coupon has expired.");
  if ((c.eligible_dealers || []).length && c.eligible_dealers.indexOf(d.id) === -1) return fail("This coupon isn't available for your account.");
  if ((c.eligible_categories || []).length && c.eligible_categories.indexOf(d.category_id) === -1) return fail("This coupon isn't available for your dealer category.");
  if (c.max_uses != null && Number(c.used_count || 0) >= Number(c.max_uses)) return fail("This coupon has been fully redeemed.");
  if (c.per_dealer_limit != null && ((u.couponByDealer || {})[c.id] || 0) >= Number(c.per_dealer_limit)) return fail("You've already used this coupon the maximum number of times.");
  if (c.first_order_only && u.dealerOrderCount > 0) return fail("This coupon is only for your first order.");
  if (schemesApplied.length && (c.stackable === false || ctx.settings.couponWithSchemes === false)) return fail("This coupon can't be combined with the offers already applied.");
  var m = work.filter(function (w) { return cfgMatches(c.config, w.line); });
  if (!m.length) return fail("This coupon doesn't apply to any product in your cart.");
  var elig = m.reduce(function (a, w) { return a + w.remainingP; }, 0);
  var cartVal = work.reduce(function (a, w) { return a + w.remainingP; }, 0);
  var minCart = toP(c.min_cart || 0);
  if (minCart && cartVal < minCart) return fail("Add " + fmtRs(minCart - cartVal) + " more to use this coupon (minimum order " + fmtRs(minCart) + ").");
  res.id = c.id; res.name = c.name || c.code; res.type = c.discount_type;
  if (c.discount_type === "free_shipping") { res.valid = true; res.freeShipping = true; res.discountP = 0; return res; }
  var amt = c.discount_type === "pct" ? Math.round(elig * clampPct(c.value) / 100) : toP(c.value);
  amt = Math.min(amt, elig);
  if (c.max_discount != null && c.max_discount !== "") amt = Math.min(amt, toP(c.max_discount));
  if (amt <= 0) return fail("This coupon gives no discount on your cart.");
  res.valid = true; res.discountP = amt;
  res.allocs = m.map(function (w) { return { line: w, p: 0 }; });
  allocate(amt, m.map(function (w) { return w.remainingP; })).forEach(function (p, i) { res.allocs[i].p = p; });
  return res;
}

/* ---------- main ---------- */
function mergeLines(input, ctx, errors) {
  var st = ctx.settings, skus = ctx.skus, merged = {}, order = [];
  if (!Array.isArray(input) || !input.length) { errors.push("Your cart is empty."); return []; }
  input.forEach(function (l) {
    l = l || {};
    var sku = String(l.sku || ""), q = Number(l.qty);
    if (!Number.isInteger(q) || q < 1) { errors.push("Quantity must be a whole number of 1 or more."); return; }
    if (!merged[sku]) { merged[sku] = 0; order.push(sku); }
    merged[sku] += q;
  });
  if (order.length > st.maxLines) { errors.push("Too many different products in one order (max " + st.maxLines + ")."); return []; }
  var out = [];
  order.forEach(function (sku) {
    var it = skus[sku], q = merged[sku];
    if (!it) { errors.push("A product in your cart is no longer available."); return; }
    if (it.priceP == null) { errors.push(it.name + " (" + it.variant + ") has no price yet."); return; }
    if (q > st.maxQtyPerLine) { errors.push("Maximum " + st.maxQtyPerLine + " units of " + it.name + " per order."); return; }
    var avail = ctx.stock && ctx.stock[sku];
    if (avail != null && q > avail) errors.push(avail <= 0 ? it.name + " (" + it.variant + ") is out of stock." : "Only " + avail + " unit" + (avail === 1 ? "" : "s") + " of " + it.name + " (" + it.variant + ") available.");
    out.push({ sku: sku, qty: q, mrpP: it.priceP, name: it.name, variant: it.variant, category: it.category, brand: it.brand, image: it.image, gstRate: it.gstRate });
  });
  return out;
}

function build(lines, ctx, useDealerPricing, useSchemes) {
  var st = ctx.settings;
  var work = lines.map(function (l) {
    var p = useDealerPricing ? priceLine(l, ctx) : { unitP: l.mrpP, source: "standard", label: "Standard price", candidates: {} };
    var net = p.unitP * l.qty;
    return { line: l, price: p, netP: net, remainingP: net, alreadyP: 0, schemeP: 0, couponP: 0, mrpTotalP: l.mrpP * l.qty };
  });
  var sch = useSchemes ? applySchemes(work, ctx, ctx.skus) : { applied: [], hints: [], free: [], totalP: 0 };
  return { work: work, sch: sch };
}

function quote(ctx) {
  ctx = Object.assign({}, ctx);
  ctx.settings = mergeSettings(ctx.settings);
  ctx.now = ctx.now || Date.now();
  var st = ctx.settings, errors = [];
  var lines = mergeLines(ctx.lines, ctx, errors);
  var base = { ok: false, errors: errors, lines: [], freeItems: [], schemes: [], hints: [], coupon: null, totals: null };
  if (!lines.length) return base;

  var built = build(lines, ctx, true, true);
  if (st.combineSchemesWithDealer === false) {
    var alt = build(lines, ctx, false, true);
    var sum = function (b) { return b.work.reduce(function (a, w) { return a + w.remainingP; }, 0) + 0; };
    // compare what the dealer would pay for goods; free goods are a bonus on top
    var val = function (b) { return sum(b) - b.sch.free.reduce(function (a, f) { return a + f.valueP; }, 0); };
    var dealerOnly = build(lines, ctx, true, false);
    if (val(alt) < sum(dealerOnly)) built = alt; else built = dealerOnly;
  }
  var work = built.work, sch = built.sch;

  var couponInput = ctx.couponCode;
  var coupon = couponInput ? evalCoupon(couponInput, work, ctx, sch.applied) : null;
  if (coupon && coupon.valid && coupon.allocs) {
    coupon.allocs.forEach(function (a) { a.line.remainingP -= a.p; a.line.couponP += a.p; });
  }

  // GST per line on what's actually payable for goods
  var seller = lc(st.sellerState), dealerState = lc(ctx.dealer && ctx.dealer.shipping_address && ctx.dealer.shipping_address.state);
  var intra = !!seller && !!dealerState && seller === dealerState;
  var gstSplit = {}, taxableTotal = 0, gstTotal = 0, subtotalP = 0, mrpTotal = 0;
  var outLines = work.map(function (w) {
    var rate = w.line.gstRate != null && isFinite(w.line.gstRate) ? w.line.gstRate : Number(st.gstRate) || 0;
    var payable = w.remainingP, taxable, gst;
    if (st.pricesIncludeGst) { taxable = Math.round(payable * 100 / (100 + rate)); gst = payable - taxable; }
    else { taxable = payable; gst = Math.round(payable * rate / 100); }
    taxableTotal += taxable; gstTotal += gst; subtotalP += w.netP; mrpTotal += w.mrpTotalP;
    var g = gstSplit[rate] || (gstSplit[rate] = { rate: rate, taxableP: 0, gstP: 0 });
    g.taxableP += taxable; g.gstP += gst;
    return {
      sku: w.line.sku, name: w.line.name, variant: w.line.variant, category: w.line.category, brand: w.line.brand, image: w.line.image, qty: w.line.qty,
      mrpUnitP: w.line.mrpP, unitP: w.price.unitP, priceSource: w.price.source, priceLabel: w.price.label,
      candidates: Object.keys(w.price.candidates || {}).reduce(function (o, k) { o[k] = { unitP: w.price.candidates[k].unit, label: w.price.candidates[k].label }; return o; }, {}), lineMrpP: w.mrpTotalP, lineNetP: w.netP, schemeP: w.schemeP, couponP: w.couponP, taxableP: taxable, gstRate: rate, gstP: gst, lineTotalP: taxable + gst
    };
  });

  // shipping
  var shipCfg = st.shipping || (ctx.catalog && ctx.catalog.shipping) || {};
  var flat = shipCfg.flat != null && shipCfg.flat !== "" && isFinite(Number(shipCfg.flat)) ? toP(shipCfg.flat) : 0;
  var freeOver = shipCfg.freeOver != null && shipCfg.freeOver !== "" && isFinite(Number(shipCfg.freeOver)) ? toP(shipCfg.freeOver) : null;
  var goodsTotal = taxableTotal + gstTotal;
  var shippingP = (freeOver != null && goodsTotal >= freeOver) ? 0 : flat;
  var hints = sch.hints.slice();
  if (shippingP > 0 && freeOver != null) hints.push("Add " + fmtRs(freeOver - goodsTotal) + " more for free shipping.");
  if (coupon && coupon.valid && coupon.freeShipping) shippingP = 0;

  var schemeDiscount = sch.totalP, couponDiscount = coupon && coupon.valid ? coupon.discountP : 0;
  var dealerDiscount = mrpTotal - subtotalP;
  var split = null;
  if (st.sellerState) {
    split = intra ? { type: "CGST+SGST", cgstP: Math.floor(gstTotal / 2), sgstP: gstTotal - Math.floor(gstTotal / 2), igstP: 0 }
      : { type: "IGST", cgstP: 0, sgstP: 0, igstP: gstTotal };
  }
  var messages = [];
  sch.applied.forEach(function (a) { messages.push("Your special dealer scheme has been unlocked: " + a.text + "."); });

  // pricing snapshot is what the order keeps forever
  var result = {
    ok: errors.length === 0,
    errors: errors,
    lines: outLines,
    freeItems: sch.free,
    schemes: sch.applied,
    coupon: coupon ? (coupon.valid ? { id: coupon.id, code: coupon.code, name: coupon.name, type: coupon.type, discountP: coupon.discountP, freeShipping: !!coupon.freeShipping, valid: true } : { code: coupon.code, valid: false, error: coupon.error }) : null,
    couponError: coupon && !coupon.valid ? coupon.error : null,
    hints: hints,
    messages: messages,
    totals: {
      mrpTotalP: mrpTotal, dealerDiscountP: dealerDiscount, subtotalP: subtotalP,
      schemeDiscountP: schemeDiscount, couponDiscountP: couponDiscount,
      discountP: schemeDiscount + couponDiscount,
      taxableP: taxableTotal, gstP: gstTotal, gstBreakup: Object.keys(gstSplit).map(function (k) { return gstSplit[k]; }), gstSplit: split,
      shippingP: shippingP, totalP: taxableTotal + gstTotal + shippingP,
      pricesIncludeGst: !!st.pricesIncludeGst
    },
    stockItems: stockItemsOf(outLines, sch.free)
  };
  return result;
}

function stockItemsOf(lines, free) {
  var m = {}, o = [];
  lines.forEach(function (l) { if (!m[l.sku]) { m[l.sku] = 0; o.push(l.sku); } m[l.sku] += l.qty; });
  free.forEach(function (f) { if (!m[f.sku]) { m[f.sku] = 0; o.push(f.sku); } m[f.sku] += f.qty; });
  return o.map(function (s) { return { sku: s, qty: m[s] }; });
}

// Converts engine output (paise, keys ending in "P") to rupees for display. Arrays/objects recurse.
function present(v) {
  if (Array.isArray(v)) return v.map(present);
  if (v && typeof v === "object") {
    var o = {};
    Object.keys(v).forEach(function (k) {
      var x = v[k];
      if (/P$/.test(k) && typeof x === "number") o[k.slice(0, -1)] = Math.round(x) / 100;
      else o[k] = present(x);
    });
    return o;
  }
  return v;
}

module.exports = {
  DEFAULTS: DEFAULTS, mergeSettings: mergeSettings, buildSkus: buildSkus, quote: quote, priceLine: priceLine,
  present: present, allocate: allocate, toP: toP
};

// Admin API for dealer commerce: dealers, categories, pricing rules, schemes, coupons, orders,
// inventory, credit, reports, notifications and staff. POST {password, staff?, action, ...}.
"use strict";
var lib = require("./_lib");
var P = require("./_pricing");
var C = require("./_commerce");
var notifier = require("./_notify");
var inv = require("./_invoice");

/* ---------- roles ---------- */
var ROLE_PERMS = {
  super_admin: ["*"],
  business_owner: ["*"],
  sales_manager: ["dealers:r", "pricing:r", "schemes:r", "coupons:r", "orders:w", "inventory:r", "credit:r", "reports:r"],
  dealer_manager: ["dealers:w", "pricing:r", "orders:r", "credit:r", "notify:w"],
  accounts: ["dealers:r", "orders:r", "credit:w", "reports:r"],
  warehouse: ["orders:w", "inventory:w"]
};
var ROLES = Object.keys(ROLE_PERMS);
function can(role, area, mode) {
  var perms = ROLE_PERMS[role] || [];
  if (perms.indexOf("*") !== -1) return true;
  return perms.indexOf(area + ":w") !== -1 || (mode === "r" && perms.indexOf(area + ":r") !== -1);
}
async function authenticate(b) {
  if (!b.staff) {
    var denied = lib.checkAdmin(b);
    return denied ? { error: denied } : { role: "super_admin", who: "owner" };
  }
  var rows = await lib.db("GET", "staff?select=*&active=eq.true&email=" + lib.eq(String(b.staff).trim().toLowerCase()));
  var s = rows && rows[0];
  if (!s || !lib.safeEqual(lib.sha256(b.password), s.password_hash)) return { error: { status: 401, error: "Incorrect email or password." } };
  return { role: s.role, who: s.email };
}

/* ---------- field helpers ---------- */
var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function bad(msg) { var e = new Error(msg); e.client = true; return e; }
function str(v, max, req, label) { v = String(v == null ? "" : v).trim().slice(0, max || 200); if (req && !v) throw bad(label + " is required."); return v || null; }
function num(v, label, min, max, req) {
  if (v === null || v === undefined || v === "") { if (req) throw bad(label + " is required."); return null; }
  var n = Number(v); if (!isFinite(n) || (min != null && n < min) || (max != null && n > max)) throw bad(label + " must be a number" + (min != null ? " from " + min : "") + (max != null ? " to " + max : "") + ".");
  return n;
}
function int(v, label, min, max, req) { var n = num(v, label, min, max, req); if (n != null && !Number.isInteger(n)) throw bad(label + " must be a whole number."); return n; }
function bool(v) { return v === true || v === "true" || v === 1; }
function ts(v, label) { if (v == null || v === "") return null; var d = new Date(v); if (isNaN(d.getTime())) throw bad(label + " isn't a valid date."); return d.toISOString(); }
function uuid(v, label) { if (v == null || v === "") return null; if (!UUID.test(String(v))) throw bad(label + " is invalid."); return String(v); }
function uuids(v, label) { return (Array.isArray(v) ? v : []).map(function (x) { return uuid(x, label); }).filter(Boolean); }
function oneOf(v, list, label) { if (list.indexOf(v) === -1) throw bad(label + " is invalid."); return v; }
function strList(v, max) { return (Array.isArray(v) ? v : String(v || "").split(/[\n,]/)).map(function (x) { return String(x).trim(); }).filter(Boolean).slice(0, max || 200); }

function cleanSchemeConfig(type, c) {
  c = c || {};
  var o = {};
  o.products = strList(c.products); o.categories = strList(c.categories);
  if (c.min_qty !== "" && c.min_qty != null) o.min_qty = int(c.min_qty, "Minimum quantity", 0, 1e6);
  if (c.min_value !== "" && c.min_value != null) o.min_value = num(c.min_value, "Minimum order value", 0, 1e9);
  if (c.max_discount !== "" && c.max_discount != null) o.max_discount = num(c.max_discount, "Maximum discount", 0, 1e9);
  if (c.discount_type) o.discount_type = oneOf(c.discount_type, ["pct", "fixed"], "Discount type");
  if (c.value !== "" && c.value != null) o.value = num(c.value, "Discount value", 0, o.discount_type === "fixed" ? 1e9 : 100);
  if (type === "qty_slab" || type === "order_value") {
    o.slabs = (Array.isArray(c.slabs) ? c.slabs : []).map(function (s) {
      return { min: num(s.min, "Slab minimum", 0, 1e9, true), value: num(s.value, "Slab discount", 0, o.discount_type === "fixed" ? 1e9 : 100, true) };
    });
    if (!o.slabs.length) throw bad("Add at least one slab.");
    o.discount_type = o.discount_type || "pct";
  }
  if (type === "buy_x_get_y") {
    o.buy = int(c.buy, "Buy quantity", 1, 1e6, true); o.get = int(c.get, "Free quantity", 1, 1e6, true);
    o.repeat = c.repeat !== false && c.repeat !== "false";
    if (c.free_sku) o.free_sku = str(c.free_sku, 120);
  }
  if (type === "free_product" || type === "category") {
    if (c.free_sku) { o.free_sku = str(c.free_sku, 120); o.free_qty = int(c.free_qty || 1, "Free quantity", 1, 1e6, true); }
    o.repeat = bool(c.repeat);
    if (type === "free_product" && !o.free_sku) throw bad("Choose the free product.");
    if (type === "free_product" && !o.min_qty && !o.min_value) throw bad("Set a minimum quantity or order value.");
    if (type === "category" && !o.categories.length && !o.products.length) throw bad("Choose at least one category.");
    if (type === "category" && !o.free_sku && !(o.value > 0)) throw bad("Give a discount or a free product.");
  }
  if (type === "combo") {
    o.components = (Array.isArray(c.components) ? c.components : []).map(function (x) { return { sku: str(x.sku, 120, true, "Component SKU"), qty: int(x.qty || 1, "Component quantity", 1, 1e6, true) }; });
    if (o.components.length < 2) throw bad("A combo needs at least two products.");
    if (c.combo_price !== "" && c.combo_price != null) o.combo_price = num(c.combo_price, "Combo price", 0, 1e9);
    else if (!(o.value > 0)) throw bad("Give a combo price or a discount %.");
    o.discount_type = "pct";
  }
  return o;
}

var ENTITIES = {
  categories: { table: "dealer_categories", area: "pricing", order: "sort.asc,name.asc", clean: function (b) {
    return { name: str(b.name, 80, true, "Name"), discount_pct: num(b.discount_pct, "Discount %", 0, 100, true), sort: int(b.sort == null || b.sort === "" ? 100 : b.sort, "Sort", 0, 9999), active: b.active !== false };
  } },
  rules: { table: "price_rules", area: "pricing", order: "created_at.desc", clean: function (b) {
    var kind = oneOf(b.kind || "pct", ["pct", "fixed_price"], "Kind"), tt = oneOf(b.target_type || "all", ["all", "sku", "category", "brand"], "Applies to");
    if (tt !== "all" && !str(b.target_value, 200)) throw bad("Say which " + tt + " this rule applies to.");
    var dealerId = uuid(b.dealer_id, "Dealer"), catId = uuid(b.category_id, "Dealer category");
    if (dealerId && catId) throw bad("Choose either one dealer or one dealer category, not both.");
    if (kind === "fixed_price" && tt !== "sku") throw bad("A fixed price needs a specific product (SKU).");
    if (kind === "fixed_price" && !dealerId && !catId) throw bad("A fixed price needs a dealer or a dealer category.");
    return {
      name: str(b.name, 120, true, "Name"), target_type: tt, target_value: tt === "all" ? null : str(b.target_value, 200), dealer_id: dealerId, category_id: catId, kind: kind,
      value: num(b.value, "Value", 0, kind === "pct" ? 100 : 1e9, true), min_qty: int(b.min_qty || 1, "Minimum quantity", 1, 1e6),
      starts_at: ts(b.starts_at, "Start date"), ends_at: ts(b.ends_at, "End date"), active: b.active !== false
    };
  } },
  schemes: { table: "schemes", area: "schemes", order: "priority.asc,created_at.desc", clean: function (b) {
    var type = oneOf(b.type, ["buy_x_get_y", "qty_slab", "order_value", "combo", "category", "free_product"], "Scheme type");
    return {
      name: str(b.name, 120, true, "Name"), description: str(b.description, 500), type: type, config: cleanSchemeConfig(type, b.config),
      eligible_categories: uuids(b.eligible_categories, "Dealer category"), eligible_dealers: uuids(b.eligible_dealers, "Dealer"),
      priority: int(b.priority == null || b.priority === "" ? 100 : b.priority, "Priority", 0, 9999), stackable: b.stackable !== false,
      starts_at: ts(b.starts_at, "Start date"), ends_at: ts(b.ends_at, "End date"),
      max_uses: int(b.max_uses, "Total usage limit", 1, 1e9), per_dealer_limit: int(b.per_dealer_limit, "Per-dealer limit", 1, 1e9), active: b.active !== false
    };
  } },
  coupons: { table: "coupons", area: "coupons", order: "created_at.desc", clean: function (b) {
    var code = String(b.code || "").trim().toUpperCase();
    if (!/^[A-Z0-9_-]{3,30}$/.test(code)) throw bad("Coupon code must be 3–30 letters, numbers, - or _.");
    var dt = oneOf(b.discount_type, ["pct", "fixed", "free_shipping"], "Discount type");
    return {
      code: code, name: str(b.name, 120), discount_type: dt, value: dt === "free_shipping" ? 0 : num(b.value, "Discount amount", 0, dt === "pct" ? 100 : 1e9, true),
      min_cart: num(b.min_cart || 0, "Minimum cart value", 0, 1e9), max_discount: num(b.max_discount, "Maximum discount", 0, 1e9),
      config: { products: strList(b.config && b.config.products), categories: strList(b.config && b.config.categories) },
      eligible_categories: uuids(b.eligible_categories, "Dealer category"), eligible_dealers: uuids(b.eligible_dealers, "Dealer"),
      first_order_only: bool(b.first_order_only), stackable: b.stackable !== false, starts_at: ts(b.starts_at, "Start date"), ends_at: ts(b.ends_at, "Expiry date"),
      max_uses: int(b.max_uses, "Total usage limit", 1, 1e9), per_dealer_limit: int(b.per_dealer_limit, "Per-dealer limit", 1, 1e9), active: b.active !== false
    };
  } },
  staff: { table: "staff", area: "staff", order: "created_at.asc", hide: ["password_hash"], clean: function (b, existing) {
    var o = { email: str(String(b.email || "").toLowerCase(), 200, true, "Email"), name: str(b.name, 100), role: oneOf(b.role, ROLES, "Role"), active: b.active !== false };
    if (b.new_password) { if (String(b.new_password).length < 10) throw bad("Password must be at least 10 characters."); o.password_hash = lib.sha256(b.new_password); }
    else if (!existing) throw bad("Set a password for the new staff member.");
    return o;
  } }
};

function dayRange(b) {
  var q = "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(b.from || "")) q += "&created_at=gte." + b.from + "T00:00:00Z";
  if (/^\d{4}-\d{2}-\d{2}$/.test(b.to || "")) q += "&created_at=lt." + new Date(Date.parse(b.to + "T00:00:00Z") + 86400000).toISOString();
  return q;
}
function rs(p) { return Math.round(Number(p || 0)) / 100; }

async function countedOrders(b) {
  return (await lib.db("GET", "dealer_orders?select=*&limit=5000&order=created_at.desc&status=in.(confirmed,processing,packed,dispatched,shipped,delivered)" + dayRange(b))) || [];
}
async function dealerNames() {
  var ds = (await lib.db("GET", "dealers?select=id,code,business_name&limit=5000")) || [], m = {};
  ds.forEach(function (d) { m[d.id] = d; }); return m;
}

async function report(b) {
  var type = String(b.type || ""), names = await dealerNames();
  var nm = function (id) { var d = names[id]; return d ? "D" + d.code + " " + d.business_name : id; };
  if (type === "outstanding") {
    var led = (await lib.db("GET", "credit_ledger?select=*&order=created_at.asc&limit=20000")) || [], by = {};
    led.forEach(function (r) { (by[r.dealer_id] = by[r.dealer_id] || []).push(r); });
    var rows = [];
    Object.keys(by).forEach(function (id) { var s = creditStatus(by[id]); if (s.owed > 0) rows.push([nm(id), rs(s.owed), s.oldestDue || "", s.overdue ? "Overdue" : "Current"]); });
    return { columns: ["Dealer", "Outstanding (₹)", "Oldest unpaid due date", "Status"], rows: rows };
  }
  if (type === "schemes" || type === "coupons") {
    var isS = type === "schemes", ur = (await lib.db("GET", (isS ? "scheme_usage" : "coupon_usage") + "?select=*&limit=20000" + dayRange(b))) || [];
    var defs = (await lib.db("GET", (isS ? "schemes" : "coupons") + "?select=id," + (isS ? "name" : "code,name"))) || [], dm = {};
    defs.forEach(function (d) { dm[d.id] = isS ? d.name : d.code + (d.name ? " · " + d.name : ""); });
    var agg = {};
    ur.forEach(function (u) {
      var k = isS ? u.scheme_id : u.coupon_id, a = agg[k] || (agg[k] = { n: 0, p: 0, d: {} });
      a.n++; a.p += Number(isS ? u.benefit_paise : u.discount_paise); a.d[u.dealer_id] = 1;
    });
    return { columns: [isS ? "Scheme" : "Coupon", "Times used", "Dealers", "Total benefit (₹)"], rows: Object.keys(agg).map(function (k) { return [dm[k] || k, agg[k].n, Object.keys(agg[k].d).length, rs(agg[k].p)]; }) };
  }
  var os = await countedOrders(b);
  var sort = function (rows, i) { return rows.sort(function (a, c) { return c[i] - a[i]; }); };
  if (type === "sales_by_dealer") {
    var g = {};
    os.forEach(function (o) { var a = g[o.dealer_id] || (g[o.dealer_id] = [0, 0, 0, 0]); a[0]++; a[1] += o.taxable_paise; a[2] += o.gst_paise; a[3] += o.total_paise; });
    return { columns: ["Dealer", "Orders", "Taxable (₹)", "GST (₹)", "Total (₹)"], rows: sort(Object.keys(g).map(function (k) { return [nm(k), g[k][0], rs(g[k][1]), rs(g[k][2]), rs(g[k][3])]; }), 4) };
  }
  if (type === "sales_by_product" || type === "sales_by_category") {
    var byP = type === "sales_by_product", g2 = {};
    os.forEach(function (o) {
      (o.items || []).forEach(function (l) { var k = byP ? l.sku + " · " + l.name + " (" + l.variant + ")" : (l.category || "Uncategorised"); var a = g2[k] || (g2[k] = [0, 0, 0]); a[0] += l.qty; a[1] += l.taxableP; });
      (o.free_items || []).forEach(function (f) { if (!byP) return; var k = f.sku + " · " + f.name + " (" + f.variant + ")"; var a = g2[k] || (g2[k] = [0, 0, 0]); a[2] += f.qty; });
    });
    return { columns: [byP ? "Product" : "Category", "Units sold", "Free units", "Revenue ex-GST (₹)"], rows: sort(Object.keys(g2).map(function (k) { return [k, g2[k][0], g2[k][2], rs(g2[k][1])]; }), 3) };
  }
  if (type === "discounts") {
    var g3 = {};
    os.forEach(function (o) { var t = (o.snapshot && o.snapshot.totals) || {}, a = g3[o.dealer_id] || (g3[o.dealer_id] = [0, 0, 0, 0]); a[0] += t.dealerDiscountP || 0; a[1] += t.schemeDiscountP || 0; a[2] += t.couponDiscountP || 0; a[3] += (o.free_items || []).reduce(function (x, f) { return x + f.valueP; }, 0); });
    return { columns: ["Dealer", "Dealer pricing (₹)", "Schemes (₹)", "Coupons (₹)", "Free goods at MRP (₹)"], rows: Object.keys(g3).map(function (k) { return [nm(k), rs(g3[k][0]), rs(g3[k][1]), rs(g3[k][2]), rs(g3[k][3])]; }) };
  }
  if (type === "monthly") {
    var g4 = {};
    os.forEach(function (o) { var k = String(o.created_at).slice(0, 7), a = g4[k] || (g4[k] = [0, 0, 0]); a[0]++; a[1] += o.taxable_paise; a[2] += o.total_paise; });
    return { columns: ["Month", "Orders", "Taxable (₹)", "Total (₹)"], rows: Object.keys(g4).sort().map(function (k) { return [k, g4[k][0], rs(g4[k][1]), rs(g4[k][2])]; }) };
  }
  if (type === "tax") {
    var g5 = {};
    os.forEach(function (o) { var t = (o.snapshot && o.snapshot.totals) || {}; (t.gstBreakup || []).forEach(function (x) { var a = g5[x.rate] || (g5[x.rate] = [0, 0]); a[0] += x.taxableP; a[1] += x.gstP; }); });
    return { columns: ["GST rate %", "Taxable value (₹)", "GST (₹)"], rows: Object.keys(g5).map(function (k) { return [Number(k), rs(g5[k][0]), rs(g5[k][1])]; }) };
  }
  if (type === "orders") {
    return { columns: ["Order", "Date", "Dealer", "Status", "Payment", "Invoice", "Taxable (₹)", "GST (₹)", "Shipping (₹)", "Total (₹)"], rows: os.map(function (o) { return ["#" + o.number, String(o.created_at).slice(0, 10), nm(o.dealer_id), o.status, o.payment_method + "/" + o.payment_status, o.invoice_no || "", rs(o.taxable_paise), rs(o.gst_paise), rs(o.shipping_paise), rs(o.total_paise)]; }) };
  }
  throw bad("Unknown report.");
}

// FIFO: payments clear the oldest orders first.
function creditStatus(rows) {
  var owed = 0, pool = 0, orders = [];
  rows.forEach(function (r) { owed += Number(r.amount_paise); if (Number(r.amount_paise) < 0) pool += -Number(r.amount_paise); else if (r.kind === "order") orders.push({ amt: Number(r.amount_paise), due: r.due_date }); });
  var oldest = null;
  orders.sort(function (a, c) { return String(a.due).localeCompare(String(c.due)); });
  for (var i = 0; i < orders.length; i++) {
    var take = Math.min(pool, orders[i].amt); pool -= take;
    if (orders[i].amt - take > 0 && !oldest) oldest = orders[i].due;
  }
  return { owed: owed, oldestDue: oldest, overdue: !!oldest && oldest < new Date().toISOString().slice(0, 10) };
}

async function dashboard() {
  var now = new Date(), month = now.toISOString().slice(0, 7);
  var r = await Promise.all([
    countedOrders({}),
    lib.db("GET", "dealers?select=status"),
    lib.db("GET", "scheme_usage?select=id&limit=20000"),
    lib.db("GET", "coupon_usage?select=id&limit=20000"),
    lib.db("GET", "credit_ledger?select=dealer_id,amount_paise,kind,due_date,created_at&limit=20000"),
    lib.db("GET", "inventory?select=sku,stock,reserved,low_threshold")
  ]);
  var os = r[0], ds = r[1] || [], sales = 0, monthSales = 0, disc = 0, prod = {}, byMonth = {};
  os.forEach(function (o) {
    sales += o.total_paise; var m = String(o.created_at).slice(0, 7); if (m === month) monthSales += o.total_paise;
    byMonth[m] = (byMonth[m] || 0) + o.total_paise;
    var t = (o.snapshot && o.snapshot.totals) || {}; disc += (t.dealerDiscountP || 0) + (t.schemeDiscountP || 0) + (t.couponDiscountP || 0);
    (o.items || []).forEach(function (l) { prod[l.name + " (" + l.variant + ")"] = (prod[l.name + " (" + l.variant + ")"] || 0) + l.qty; });
  });
  var owed = (r[4] || []).reduce(function (a, x) { return a + Number(x.amount_paise); }, 0);
  var low = (r[5] || []).filter(function (i) { return i.stock - i.reserved <= i.low_threshold; });
  return {
    totalOrders: os.length, totalSales: rs(sales), monthSales: rs(monthSales), activeDealers: ds.filter(function (d) { return d.status === "approved"; }).length,
    pendingApprovals: ds.filter(function (d) { return d.status === "pending"; }).length, totalDiscounts: rs(disc),
    schemeUses: (r[2] || []).length, couponUses: (r[3] || []).length, outstanding: rs(owed), lowStock: low.length,
    topProducts: Object.keys(prod).map(function (k) { return { name: k, qty: prod[k] }; }).sort(function (a, c) { return c.qty - a.qty; }).slice(0, 5),
    monthly: Object.keys(byMonth).sort().slice(-6).map(function (k) { return { month: k, sales: rs(byMonth[k]) }; })
  };
}

module.exports = async function (req, res) {
  if (req.method !== "POST") return lib.fail(res, 405, "Method not allowed");
  var b = lib.readBody(req);
  if (lib.missingEnv(["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"]).length) return lib.fail(res, 503, "The store isn't configured on the server yet.");
  try {
    var who = await authenticate(b);
    if (who.error) return lib.fail(res, who.error.status, who.error.error);
    var role = who.role, action = String(b.action || "");
    var need = function (area, mode) { if (!can(role, area, mode || "r")) { var e = new Error("Your role (" + role.replace(/_/g, " ") + ") can't do this."); e.status = 403; e.client = true; throw e; } };

    if (action === "bootstrap") {
      var cats = await lib.db("GET", "dealer_categories?select=*&order=sort.asc,name.asc");
      var s = await C.loadSettings();
      var pend = await lib.db("GET", "dealers?select=id&status=eq.pending");
      var perms = {}; ["dealers", "pricing", "schemes", "coupons", "orders", "inventory", "credit", "reports", "notify", "staff"].forEach(function (a) { perms[a] = { r: can(role, a, "r"), w: can(role, a, "w") }; });
      return lib.send(res, 200, { role: role, who: who.who, perms: perms, categories: cats || [], settings: s, pendingDealers: (pend || []).length, defaults: P.DEFAULTS, roles: ROLES });
    }

    if (action === "skus") {
      var skus = P.buildSkus(await lib.loadCatalog(req));
      return lib.send(res, 200, { skus: Object.keys(skus).map(function (k) { var i = skus[k]; return { sku: k, name: i.name, variant: i.variant, category: i.category, brand: i.brand, price: i.priceP == null ? null : i.priceP / 100 }; }) });
    }

    if (action === "list" || action === "save" || action === "remove") {
      var ent = ENTITIES[b.entity];
      if (!ent) return lib.fail(res, 400, "Unknown item type.");
      need(ent.area, action === "list" ? "r" : "w");
      if (action === "list") {
        var lr = await lib.db("GET", ent.table + "?select=*&order=" + ent.order + "&limit=1000");
        return lib.send(res, 200, { rows: (lr || []).map(function (r) { (ent.hide || []).forEach(function (k) { delete r[k]; }); return r; }) });
      }
      if (action === "remove") {
        if (!UUID.test(String(b.id))) return lib.fail(res, 400, "Missing id.");
        await lib.db("DELETE", ent.table + "?id=" + lib.eq(b.id));
        return lib.send(res, 200, { ok: true });
      }
      var existing = null;
      if (b.id) { if (!UUID.test(String(b.id))) return lib.fail(res, 400, "Invalid id."); var er = await lib.db("GET", ent.table + "?select=id&id=" + lib.eq(b.id)); existing = er && er[0]; if (!existing) return lib.fail(res, 404, "Not found."); }
      var row = ent.clean(b, existing);
      var saved = existing ? await lib.db("PATCH", ent.table + "?id=" + lib.eq(b.id), row) : await lib.db("POST", ent.table, row);
      var out = saved && saved[0]; if (out) (ent.hide || []).forEach(function (k) { delete out[k]; });
      return lib.send(res, 200, { ok: true, row: out });
    }

    if (action === "settings-save") {
      need("pricing", "w");
      var allowed = { pricing: 1, company: 1, notifications: 1 };
      if (!allowed[b.key] || !b.value || typeof b.value !== "object") return lib.fail(res, 400, "Invalid settings.");
      var v = b.value;
      if (b.key === "pricing") {
        var d = P.DEFAULTS, clean = {};
        clean.gstRate = num(v.gstRate, "GST rate", 0, 100, true); clean.pricesIncludeGst = bool(v.pricesIncludeGst); clean.sellerState = str(v.sellerState, 80) || "";
        var pr = Array.isArray(v.priority) ? v.priority.filter(function (x, i, a) { return d.priority.indexOf(x) !== -1 && a.indexOf(x) === i; }) : d.priority;
        clean.priority = pr.length ? pr : d.priority;
        clean.priceMode = oneOf(v.priceMode || "priority", ["priority", "highest"], "Price mode");
        clean.combineProductWithDealer = bool(v.combineProductWithDealer); clean.defaultDiscountPct = num(v.defaultDiscountPct || 0, "Default discount", 0, 100);
        clean.schemeBasis = oneOf(v.schemeBasis || "net", ["net", "mrp"], "Scheme basis"); clean.combineSchemesWithDealer = v.combineSchemesWithDealer !== false && v.combineSchemesWithDealer !== "false";
        clean.schemeStacking = oneOf(v.schemeStacking || "all", ["all", "highest", "first"], "Scheme stacking"); clean.couponWithSchemes = v.couponWithSchemes !== false && v.couponWithSchemes !== "false";
        if (v.shipping && (v.shipping.flat !== "" || v.shipping.freeOver !== "")) clean.shipping = { flat: num(v.shipping.flat || 0, "Shipping fee", 0, 1e6), freeOver: v.shipping.freeOver === "" || v.shipping.freeOver == null ? null : num(v.shipping.freeOver, "Free shipping over", 0, 1e9) };
        v = clean;
      }
      await lib.db("POST", "app_settings?on_conflict=key", { key: b.key, value: v, updated_at: new Date().toISOString() }, { Prefer: "resolution=merge-duplicates,return=representation" });
      return lib.send(res, 200, { ok: true });
    }

    if (action === "dealers") {
      need("dealers");
      var r = await Promise.all([lib.db("GET", "dealers?select=*&order=created_at.desc&limit=2000"), lib.db("GET", "dealer_categories?select=id,name"),
        lib.db("GET", "credit_ledger?select=dealer_id,amount_paise&limit=20000"), lib.db("GET", "dealer_orders?select=dealer_id,total_paise&limit=20000&status=in.(confirmed,processing,packed,dispatched,shipped,delivered)")]);
      var cm = {}, owe = {}, spent = {}, cnt = {};
      (r[1] || []).forEach(function (c) { cm[c.id] = c; });
      (r[2] || []).forEach(function (x) { owe[x.dealer_id] = (owe[x.dealer_id] || 0) + Number(x.amount_paise); });
      (r[3] || []).forEach(function (x) { spent[x.dealer_id] = (spent[x.dealer_id] || 0) + Number(x.total_paise); cnt[x.dealer_id] = (cnt[x.dealer_id] || 0) + 1; });
      return lib.send(res, 200, { dealers: (r[0] || []).map(function (d) { var m = C.mapDealer(d, cm[d.category_id], owe[d.id]); m.orders = cnt[d.id] || 0; m.purchases = rs(spent[d.id]); return m; }) });
    }

    if (action === "dealer-save") {
      need("dealers", "w");
      if (!UUID.test(String(b.id))) return lib.fail(res, 400, "Missing dealer.");
      var cur = await lib.db("GET", "dealers?select=*&id=" + lib.eq(b.id)); cur = cur && cur[0];
      if (!cur) return lib.fail(res, 404, "Dealer not found.");
      var p = {};
      if ("business_name" in b) p.business_name = str(b.business_name, 150, true, "Business name");
      if ("contact_name" in b) p.contact_name = str(b.contact_name, 100);
      if ("phone" in b) p.phone = str(b.phone, 20);
      if ("email" in b) p.email = str(b.email, 200);
      if ("notes" in b) p.notes = str(b.notes, 1000);
      if ("gst_number" in b) { var g = String(b.gst_number || "").trim().toUpperCase(); if (g && !C.GST_RE.test(g)) throw bad("That GST number doesn't look right."); p.gst_number = g || null; }
      ["billing_address", "shipping_address"].forEach(function (k) { if (k in b && b[k]) { var a = lib.validateAddress(b[k]); if (a.error) throw bad(k.replace("_", " ") + ": " + a.error); p[k] = a.value; } });
      if ("status" in b) p.status = oneOf(b.status, ["pending", "approved", "rejected", "inactive"], "Status");
      if ("category_id" in b || "discount_pct" in b) {
        need("pricing", "w");
        if ("category_id" in b) p.category_id = uuid(b.category_id, "Dealer category");
        if ("discount_pct" in b) p.discount_pct = num(b.discount_pct, "Individual discount", 0, 100);
      }
      if ("allow_credit" in b || "credit_limit" in b || "credit_days" in b) {
        need("credit", "w");
        if ("allow_credit" in b) p.allow_credit = bool(b.allow_credit);
        if ("credit_limit" in b) p.credit_limit_paise = Math.round(num(b.credit_limit || 0, "Credit limit", 0, 1e9) * 100);
        if ("credit_days" in b) p.credit_days = int(b.credit_days || 0, "Credit period", 0, 365);
      }
      var approving = p.status === "approved" && cur.status !== "approved";
      if (approving) p.approved_at = new Date().toISOString();
      p.updated_at = new Date().toISOString();
      var up = await lib.db("PATCH", "dealers?id=" + lib.eq(b.id), p);
      if (approving) {
        var sets = await C.loadSettings();
        await notifier.notify(sets.notifications, { event: "dealer_approved", dealer: up[0], subject: "Your Fully Dosed dealer account is approved",
          text: "Hi " + (up[0].contact_name || up[0].business_name) + ",\n\nYour dealer account (D" + up[0].code + ") has been approved. Sign in to the Fully Dosed website to see your dealer prices and place orders.\n\nFully Dosed" });
      }
      return lib.send(res, 200, { ok: true, dealer: C.mapDealer(up[0], null, 0) });
    }

    if (action === "dealer-orders") {
      need("orders");
      var oq = "dealer_orders?select=*&order=created_at.desc&limit=500";
      if (b.status) oq += "&status=eq." + encodeURIComponent(oneOf(b.status, C.ORDER_STATUSES, "Status"));
      if (b.dealer_id) oq += "&dealer_id=" + lib.eq(b.dealer_id);
      var orows = (await lib.db("GET", oq)) || [], names = await dealerNames();
      return lib.send(res, 200, { orders: orows.map(function (o) { var m = C.mapDealerOrder(o); var d = names[o.dealer_id]; m.dealer = d ? { id: d.id, code: d.code, business_name: d.business_name } : null; return m; }) });
    }

    if (action === "order-detail") {
      need("orders");
      var od = await lib.db("GET", "dealer_orders?select=*&id=" + lib.eq(b.id)); od = od && od[0];
      if (!od) return lib.fail(res, 404, "Order not found.");
      var m2 = C.mapDealerOrder(od, true), dn = await dealerNames(); m2.dealer = dn[od.dealer_id] || null;
      return lib.send(res, 200, { order: m2 });
    }

    if (action === "order-update") {
      need("orders", "w");
      var target = oneOf(b.status, C.ORDER_STATUSES, "Status");
      var oc = await lib.db("GET", "dealer_orders?select=*&id=" + lib.eq(b.id)); oc = oc && oc[0];
      if (!oc) return lib.fail(res, 404, "Order not found.");
      var tracking = String(b.tracking == null ? oc.tracking || "" : b.tracking).trim().slice(0, 200);
      var updated;
      if (oc.status === "cancelled" || oc.status === "returned") { if (target !== oc.status) return lib.fail(res, 409, "A " + oc.status + " order can't be reopened."); updated = oc; }
      else if (target === "cancelled" || target === "returned") {
        var rel = await C.rpc("fd_release_order", { p_order: oc.id, p_status: target });
        updated = Array.isArray(rel) ? rel[0] : rel;
      } else if (oc.status === "pending" && target !== "pending") {
        if (target !== "confirmed") return lib.fail(res, 409, "Confirm the order first.");
        var cf = await C.rpc("fd_confirm_order", { p_order: oc.id });
        updated = Array.isArray(cf) ? cf[0] : cf;
      } else {
        var pu = await lib.db("PATCH", "dealer_orders?id=" + lib.eq(oc.id), { status: target, tracking: tracking, updated_at: new Date().toISOString() });
        updated = pu[0];
      }
      if (tracking !== (updated.tracking || "")) { var pt = await lib.db("PATCH", "dealer_orders?id=" + lib.eq(oc.id), { tracking: tracking, updated_at: new Date().toISOString() }); updated = pt[0]; }
      if (target !== oc.status && ["dispatched", "shipped", "delivered"].indexOf(target) !== -1) {
        var dl = await lib.db("GET", "dealers?select=*&id=" + lib.eq(oc.dealer_id)), ns = await C.loadSettings();
        if (dl && dl[0]) await notifier.notify(ns.notifications, { event: "order_" + target, dealer: dl[0], subject: "Order #" + oc.number + " " + target,
          text: "Hi " + (dl[0].contact_name || dl[0].business_name) + ",\n\nYour order #" + oc.number + " is " + target + "." + (tracking ? "\nTracking: " + tracking : "") + "\n\nFully Dosed" });
      }
      return lib.send(res, 200, { ok: true, order: C.mapDealerOrder(updated) });
    }

    if (action === "invoice") {
      need("orders");
      var io = await lib.db("GET", "dealer_orders?select=*&id=" + lib.eq(b.id)); io = io && io[0];
      if (!io) return lib.fail(res, 404, "Order not found.");
      var idl = await lib.db("GET", "dealers?select=*&id=" + lib.eq(io.dealer_id)), cs = await C.loadSettings();
      return lib.send(res, 200, { html: inv.renderInvoice(Object.assign({}, io, { items: (io.snapshot && io.snapshot.lines) || io.items }), idl[0], cs.company) });
    }

    if (action === "inventory") {
      need("inventory");
      var catalogSkus = P.buildSkus(await lib.loadCatalog(req)), rowsI = (await lib.db("GET", "inventory?select=*")) || [], im = {};
      rowsI.forEach(function (i) { im[i.sku] = i; });
      return lib.send(res, 200, { items: Object.keys(catalogSkus).map(function (k) {
        var c = catalogSkus[k], i = im[k];
        return { sku: k, name: c.name, variant: c.variant, tracked: !!i, stock: i ? i.stock : null, reserved: i ? i.reserved : null, available: i ? i.stock - i.reserved : null, low_threshold: i ? i.low_threshold : 10, low: !!i && i.stock - i.reserved <= i.low_threshold };
      }) });
    }
    if (action === "stock-adjust") {
      need("inventory", "w");
      var cks = P.buildSkus(await lib.loadCatalog(req)), sku = String(b.sku || "");
      if (!cks[sku]) return lib.fail(res, 400, "Unknown SKU.");
      var curInv = await lib.db("GET", "inventory?select=*&sku=" + lib.eq(sku)); curInv = curInv && curInv[0];
      var delta;
      if (b.set != null && b.set !== "") delta = int(b.set, "Stock", 0, 1e9) - (curInv ? curInv.stock : 0);
      else delta = int(b.delta, "Change", -1e9, 1e9, true);
      if (curInv && curInv.stock + delta < 0) return lib.fail(res, 400, "Stock can't go below zero.");
      if (curInv && curInv.stock + delta < curInv.reserved) return lib.fail(res, 409, "That would leave less than what's reserved for open orders (" + curInv.reserved + ").");
      var ai = await C.rpc("fd_adjust_stock", { p_sku: sku, p_delta: delta, p_reason: b.set != null && b.set !== "" ? "stock_take" : "manual", p_note: str(b.note, 200), p_name: cks[sku].name + " " + cks[sku].variant });
      if (b.low_threshold != null && b.low_threshold !== "") await lib.db("PATCH", "inventory?sku=" + lib.eq(sku), { low_threshold: int(b.low_threshold, "Low-stock level", 0, 1e9) });
      return lib.send(res, 200, { ok: true, inventory: Array.isArray(ai) ? ai[0] : ai });
    }
    if (action === "movements") {
      need("inventory");
      var mv = await lib.db("GET", "stock_movements?select=*&order=created_at.desc&limit=200" + (b.sku ? "&sku=" + lib.eq(b.sku) : ""));
      return lib.send(res, 200, { movements: mv || [] });
    }

    if (action === "credit-summary") {
      need("credit");
      var cr = await Promise.all([lib.db("GET", "dealers?select=*&limit=2000"), lib.db("GET", "credit_ledger?select=*&order=created_at.asc&limit=20000")]), lg = {};
      (cr[1] || []).forEach(function (x) { (lg[x.dealer_id] = lg[x.dealer_id] || []).push(x); });
      return lib.send(res, 200, { dealers: (cr[0] || []).filter(function (d) { return d.allow_credit || (lg[d.id] || []).length; }).map(function (d) {
        var st = creditStatus(lg[d.id] || []);
        return { id: d.id, code: d.code, business_name: d.business_name, allow_credit: d.allow_credit, limit: rs(d.credit_limit_paise), days: d.credit_days, outstanding: rs(st.owed), available: d.allow_credit ? rs(Math.max(0, d.credit_limit_paise - st.owed)) : 0, oldest_due: st.oldestDue, overdue: st.overdue,
          ledger: (lg[d.id] || []).slice(-30).reverse().map(function (x) { return { kind: x.kind, amount: rs(x.amount_paise), due_date: x.due_date, note: x.note || "", created_at: x.created_at }; }) };
      }) });
    }
    if (action === "credit-payment") {
      need("credit", "w");
      if (!UUID.test(String(b.dealer_id))) return lib.fail(res, 400, "Choose a dealer.");
      var amt = Math.round(num(b.amount, "Amount", 0.01, 1e9, true) * 100);
      await lib.db("POST", "credit_ledger", { dealer_id: b.dealer_id, kind: "payment", amount_paise: -amt, note: str(b.note, 200) || "Payment received" });
      var pdl = await lib.db("GET", "dealers?select=*&id=" + lib.eq(b.dealer_id)), ns2 = await C.loadSettings();
      if (pdl && pdl[0]) await notifier.notify(ns2.notifications, { event: "payment_received", dealer: pdl[0], subject: "Payment received", text: "Hi " + (pdl[0].contact_name || pdl[0].business_name) + ",\n\nWe received your payment of ₹" + (amt / 100).toLocaleString("en-IN") + ". Thank you.\n\nFully Dosed" });
      return lib.send(res, 200, { ok: true });
    }

    if (action === "preview") {
      need("pricing");
      if (!UUID.test(String(b.dealer_id))) return lib.fail(res, 400, "Choose a dealer.");
      var pd = await lib.db("GET", "dealers?select=*&id=" + lib.eq(b.dealer_id)); pd = pd && pd[0];
      if (!pd) return lib.fail(res, 404, "Dealer not found.");
      var pctx = await C.loadContext(req, pd, { couponCode: b.coupon, ignoreStock: true });
      var pq = P.quote(Object.assign({}, pctx, { lines: b.items, couponCode: b.coupon }));
      delete pq.stockItems;
      return lib.send(res, 200, P.present(pq));
    }

    if (action === "reports") { need("reports"); return lib.send(res, 200, await report(b)); }
    if (action === "dashboard") { need("reports"); return lib.send(res, 200, await dashboard()); }

    if (action === "broadcast") {
      need("notify", "w");
      var ev = oneOf(b.event, ["new_scheme", "new_coupon", "special_offer", "payment_reminder"], "Event");
      var subject = str(b.subject, 150, ev !== "payment_reminder", "Subject"), text = str(b.text, 2000, ev !== "payment_reminder", "Message");
      var bd = (await lib.db("GET", "dealers?select=*&status=eq.approved&limit=500")) || [], bs = await C.loadSettings(), sent = 0;
      var catF = uuids(b.categories, "Dealer category");
      var led2 = ev === "payment_reminder" ? ((await lib.db("GET", "credit_ledger?select=dealer_id,amount_paise&limit=20000")) || []) : [], owedBy = {};
      led2.forEach(function (x) { owedBy[x.dealer_id] = (owedBy[x.dealer_id] || 0) + Number(x.amount_paise); });
      for (var i = 0; i < bd.length; i++) {
        var dd = bd[i];
        if (catF.length && catF.indexOf(dd.category_id) === -1) continue;
        var t2 = text, s2 = subject;
        if (ev === "payment_reminder") {
          if (!(owedBy[dd.id] > 0)) continue;
          s2 = subject || "Payment reminder"; t2 = (text ? text + "\n\n" : "") + "Hi " + (dd.contact_name || dd.business_name) + ", your outstanding balance with Fully Dosed is ₹" + (owedBy[dd.id] / 100).toLocaleString("en-IN") + ".";
        }
        await notifier.notify(bs.notifications, { event: ev, dealer: dd, subject: s2, text: t2 }); sent++;
      }
      return lib.send(res, 200, { ok: true, recipients: sent });
    }

    return lib.fail(res, 400, "Unknown action.");
  } catch (e) {
    if (e && e.client) return lib.fail(res, e.status || 400, e.message);
    if (e && e.status === 409) return lib.fail(res, 409, "That already exists (duplicate).");
    lib.fail(res, 500, "Something went wrong. Please try again.");
  }
};
module.exports.can = can;
module.exports.ROLE_PERMS = ROLE_PERMS;

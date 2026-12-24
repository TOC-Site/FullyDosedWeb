/* Dealer commerce admin: dealers, pricing, schemes, coupons, orders, inventory, credit, reports, staff.
   Loaded by admin.html before the main script. Talks to /api/dealer-admin. Nothing here sets a price:
   the server owns every calculation. */
(function () {
  "use strict";
  var AUTH_PW_KEY = "fd_admin_pw", STAFF_KEY = "fd_admin_staff";
  var S = { boot: null, dealers: null, skus: null, editing: {} };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var rs = function (n) { return "₹" + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 }); };
  var fmtD = function (d) { try { return new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }); } catch (e) { return ""; } };
  var toast = function (m, long) { (window.__adminToast || function () {})(m, long); };
  var $ = function (s, r) { return (r || document).querySelector(s); };

  function dapi(body) {
    var pw = null, staff = null; try { pw = sessionStorage.getItem(AUTH_PW_KEY); staff = sessionStorage.getItem(STAFF_KEY); } catch (e) {}
    return fetch("/api/dealer-admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.assign({ password: pw, staff: staff || undefined }, body)) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || "HTTP " + r.status); return j; }); });
  }
  window.__dealerApi = dapi;

  var TABS = [
    ["dc-dash", "Dashboard", "reports"], ["dc-dealers", "Dealers", "dealers"], ["dc-pricing", "Pricing & categories", "pricing"], ["dc-schemes", "Offers & schemes", "schemes"],
    ["dc-coupons", "Coupons", "coupons"], ["dc-orders", "Dealer orders", "orders"], ["dc-stock", "Inventory", "inventory"], ["dc-credit", "Dealer credit", "credit"],
    ["dc-reports", "Reports", "reports"], ["dc-settings", "Settings, alerts & staff", "pricing"]
  ];

  /* ---------- nav + panels ---------- */
  function mount() {
    var side = $(".ad-side"), main = $("#adMain");
    if (!side || !main || $(".grp[data-grp=dealer]")) return;
    var g = document.createElement("div");
    g.className = "grp"; g.dataset.grp = "dealer";
    g.innerHTML = '<button type="button" class="grp-h" aria-label="Dealer commerce group">Dealer commerce<span class="cnt" id="cnt-dealers"></span></button><div class="grp-b">' +
      TABS.map(function (t) { return '<button type="button" data-tab="' + t[0] + '" data-area="' + t[2] + '">' + t[1] + "</button>"; }).join("") + "</div>";
    var site = $('.grp[data-grp="sales"]'); side.insertBefore(g, site ? site.nextSibling : null);
    TABS.forEach(function (t) { var s = document.createElement("section"); s.className = "tabpanel"; s.dataset.panel = t[0]; s.hidden = true; main.appendChild(s); });
    // staff sessions only see dealer commerce
    var staff = null; try { staff = sessionStorage.getItem(STAFF_KEY); } catch (e) {}
    if (staff) ["products", "shop", "sales", "site", "publish"].forEach(function (n) { var x = $('.grp[data-grp="' + n + '"]'); if (x) x.hidden = true; });
  }
  function panel(name) { return $('section[data-panel="' + name + '"]'); }
  function card(title, body, extra) { return '<fieldset class="card"' + (extra || "") + '><legend class="d d-s">' + title + "</legend>" + body + "</fieldset>"; }
  function fail(el, e) { el.innerHTML = card("Something went wrong", '<p class="hint" style="color:var(--warn)">' + esc(e.message) + '</p><div><button type="button" class="btn btn-s" data-dc="reload">Try again</button></div>'); }

  function boot() {
    if (S.boot) return Promise.resolve(S.boot);
    return dapi({ action: "bootstrap" }).then(function (j) {
      S.boot = j;
      TABS.forEach(function (t) { var b = $('.ad-side button[data-tab="' + t[0] + '"]'); if (b && !(j.perms[t[2]] && j.perms[t[2]].r)) b.hidden = true; });
      var c = $("#cnt-dealers"); if (c) c.textContent = j.pendingDealers || "";
      var staffBox = $('.ad-side .grp[data-grp="dealer"]'); if (staffBox && j.role !== "super_admin" && j.role !== "business_owner") staffBox.classList.remove("closed");
      return j;
    });
  }
  function can(area) { return !!(S.boot && S.boot.perms[area] && S.boot.perms[area].w); }
  function cats() { return (S.boot && S.boot.categories) || []; }
  function ensureDealers() { if (S.dealers) return Promise.resolve(S.dealers); return dapi({ action: "dealers" }).then(function (j) { S.dealers = j.dealers; return S.dealers; }).catch(function () { return []; }); }
  function ensureSkus() { if (S.skus) return Promise.resolve(S.skus); return dapi({ action: "skus" }).then(function (j) { S.skus = j.skus; return S.skus; }); }

  /* ---------- generic field builder ---------- */
  function iso2local(v) { if (!v) return ""; var d = new Date(v); if (isNaN(d)) return ""; var p = function (n) { return String(n).padStart(2, "0"); }; return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + "T" + p(d.getHours()) + ":" + p(d.getMinutes()); }
  function get(o, path) { return path.split(".").reduce(function (a, k) { return a == null ? a : a[k]; }, o); }
  function setp(o, path, v) { var ks = path.split("."), c = o; ks.slice(0, -1).forEach(function (k) { c = c[k] = c[k] || {}; }); c[ks[ks.length - 1]] = v; }
  function fieldHTML(f, vals) {
    var v = get(vals, f.k), id = "f_" + f.k.replace(/\./g, "_"), h = f.help ? '<p class="hint">' + f.help + "</p>" : "";
    var lab = '<label for="' + id + '">' + f.label + "</label>", a = ' data-k="' + f.k + '" data-t="' + f.t + '" id="' + id + '"';
    if (f.t === "check") return '<div class="field"><label style="display:flex;gap:8px;align-items:center;text-transform:none"><input type="checkbox"' + a + (v === undefined ? (f.def ? " checked" : "") : (v ? " checked" : "")) + "> " + f.label + "</label>" + h + "</div>";
    if (f.t === "select") return '<div class="field">' + lab + "<select" + a + ">" + f.opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(v == null ? "" : v) === String(o[0]) ? " selected" : "") + ">" + esc(o[1]) + "</option>"; }).join("") + "</select>" + h + "</div>";
    if (f.t === "multi") return '<div class="field">' + lab + "<select multiple size=\"4\"" + a + ">" + f.opts().map(function (o) { return '<option value="' + esc(o[0]) + '"' + ((v || []).indexOf(o[0]) !== -1 ? " selected" : "") + ">" + esc(o[1]) + "</option>"; }).join("") + "</select>" + h + "</div>";
    if (f.t === "area" || f.t === "list" || f.t === "slabs" || f.t === "comps") {
      var txt = v == null ? "" : f.t === "list" ? (v || []).join(", ") : f.t === "slabs" ? (v || []).map(function (s) { return s.min + ":" + s.value; }).join("\n") : f.t === "comps" ? (v || []).map(function (s) { return s.sku + "," + s.qty; }).join("\n") : v;
      return '<div class="field">' + lab + '<textarea rows="' + (f.t === "area" ? 2 : 3) + '"' + a + ' placeholder="' + esc(f.ph || "") + '">' + esc(txt) + "</textarea>" + h + "</div>";
    }
    if (f.t === "date") return '<div class="field">' + lab + '<input type="datetime-local"' + a + ' value="' + esc(iso2local(v)) + '">' + h + "</div>";
    return '<div class="field">' + lab + '<input type="' + (f.t === "number" ? "number" : f.t === "email" ? "email" : f.t === "password" ? "password" : "text") + '"' + (f.t === "number" ? ' step="any"' : "") + (f.t === "password" ? ' autocomplete="new-password"' : "") + a + ' value="' + esc(v == null ? "" : v) + '" placeholder="' + esc(f.ph || "") + '">' + h + "</div>";
  }
  function readForm(root, fields) {
    var o = {};
    fields.forEach(function (f) {
      var el = root.querySelector('[data-k="' + f.k + '"]'); if (!el) return;
      var v;
      if (f.t === "check") v = el.checked;
      else if (f.t === "multi") v = Array.prototype.filter.call(el.options, function (x) { return x.selected; }).map(function (x) { return x.value; });
      else if (f.t === "date") v = el.value ? new Date(el.value).toISOString() : null;
      else if (f.t === "list") v = el.value.split(/[\n,]/).map(function (x) { return x.trim(); }).filter(Boolean);
      else if (f.t === "slabs") v = el.value.split("\n").map(function (l) { var p = l.split(":"); return { min: p[0] && p[0].trim(), value: p[1] && p[1].trim() }; }).filter(function (s) { return s.min !== "" && s.min != null; });
      else if (f.t === "comps") v = el.value.split("\n").map(function (l) { var p = l.split(","); return { sku: (p[0] || "").trim(), qty: (p[1] || "1").trim() }; }).filter(function (s) { return s.sku; });
      else v = el.value.trim();
      setp(o, f.k, v);
    });
    return o;
  }
  function formHTML(fields, vals, type) { return '<div class="grid2">' + fields.filter(function (f) { return !f.show || f.show(type); }).map(function (f) { return fieldHTML(f, vals); }).join("") + "</div>"; }

  /* ---------- generic entity manager (list + editor) ---------- */
  function entity(el, cfg) {
    el.innerHTML = card(cfg.title, '<p class="hint" style="margin:0 0 10px">' + (cfg.intro || "") + '</p><div class="dc-list"><p class="hint">Loading…</p></div>' + (can(cfg.area) ? '<div style="margin-top:12px"><button type="button" class="btn btn-p" data-dc="new" data-e="' + cfg.entity + '">+ ' + cfg.newLabel + "</button></div>" : "") + '<div class="dc-edit"></div>');
    return Promise.all([dapi({ action: "list", entity: cfg.entity }), cfg.prep ? cfg.prep() : null]).then(function (r) {
      var rows = r[0].rows; cfg.rows = rows; S.editing[cfg.entity] = cfg;
      $(".dc-list", el).innerHTML = rows.length ? rows.map(function (row) {
        return '<div class="range-row" style="grid-template-columns:1fr auto;align-items:center" data-id="' + row.id + '"><div>' + cfg.row(row) + '</div><div style="display:flex;gap:8px">' +
          (can(cfg.area) ? '<button type="button" class="btn btn-s" data-dc="edit" data-e="' + cfg.entity + '" data-id="' + row.id + '">Edit</button><button type="button" class="btn btn-ghost" data-dc="del" data-e="' + cfg.entity + '" data-id="' + row.id + '">Delete</button>' : "") + "</div></div>";
      }).join("") : '<p class="hint">Nothing here yet.</p>';
    }).catch(function (e) { $(".dc-list", el).innerHTML = '<p class="hint" style="color:var(--warn)">' + esc(e.message) + "</p>"; });
  }
  function openEditor(entityName, id) {
    var cfg = S.editing[entityName], row = id ? cfg.rows.filter(function (r) { return r.id === id; })[0] : Object.assign({}, cfg.blank || {});
    var host = $(".dc-edit", $('section[data-panel="' + cfg.panel + '"]'));
    var render = function () {
      var t = (host.querySelector('[data-k="type"]') || {}).value || row.type;
      var cur = Object.assign({}, row, host.firstChild ? readForm(host, cfg.fields) : {});
      host.innerHTML = '<div class="card" style="margin-top:14px;border-color:var(--volt)"><p class="label" style="margin:0 0 10px">' + (id ? "Edit" : "New") + " " + cfg.single + "</p>" + formHTML(cfg.fields, cur, cfg.entity === "schemes" ? cur.type : null) +
        '<div style="display:flex;gap:10px;margin-top:14px"><button type="button" class="btn btn-p" data-dc="save" data-e="' + entityName + '" data-id="' + (id || "") + '">Save</button><button type="button" class="btn btn-s" data-dc="cancel">Cancel</button></div></div>';
      var ts = host.querySelector('[data-k="type"]'); if (ts) ts.addEventListener("change", render);
      var kk = host.querySelector('[data-k="kind"]'); if (kk) kk.addEventListener("change", render);
    };
    Promise.resolve(cfg.prep && cfg.prep()).then(function () { host.innerHTML = ""; render(); host.scrollIntoView({ behavior: "smooth", block: "nearest" }); });
  }
  function saveEditor(btn) {
    var cfg = S.editing[btn.dataset.e], host = btn.closest(".dc-edit"), body = readForm(host, cfg.fields);
    if (cfg.after) cfg.after(body);
    body.action = "save"; body.entity = btn.dataset.e; if (btn.dataset.id) body.id = btn.dataset.id;
    btn.disabled = true;
    dapi(body).then(function () { toast("Saved"); S.dealers = null; if (btn.dataset.e === "categories") S.boot = null; return boot().then(function () { loadTab(cfg.panel); }); })
      .catch(function (e) { btn.disabled = false; toast(e.message, true); });
  }

  var catOpts = function () { return cats().map(function (c) { return [c.id, c.name]; }); };
  var dealerOpts = function () { return (S.dealers || []).map(function (d) { return [d.id, "D" + d.code + " " + d.business_name]; }); };
  var YN = [["pct", "Percent off"], ["fixed", "Fixed ₹ off"]];
  var common = [
    { k: "starts_at", t: "date", label: "Starts (optional)" }, { k: "ends_at", t: "date", label: "Ends (optional)" }
  ];

  var CFG = {
    categories: { entity: "categories", area: "pricing", panel: "dc-pricing", title: "Dealer categories", single: "category", newLabel: "Add category", intro: "Each category has a default discount off the standard price. Change a dealer's category any time in the Dealers tab. Add as many custom categories as you like.",
      fields: [{ k: "name", t: "text", label: "Category name" }, { k: "discount_pct", t: "number", label: "Default discount %" }, { k: "sort", t: "number", label: "Sort order" }, { k: "active", t: "check", label: "Active", def: true }], blank: { discount_pct: 0, sort: 100, active: true },
      row: function (r) { return "<b>" + esc(r.name) + "</b> · " + r.discount_pct + "% off" + (r.active ? "" : ' <span class="tag-warn">inactive</span>'); } },
    rules: { entity: "rules", area: "pricing", panel: "dc-pricing", title: "Pricing rules", single: "rule", newLabel: "Add pricing rule", prep: ensureDealers,
      intro: "Product, category, brand, quantity and time-limited discounts. Limit a rule to one dealer or one dealer category, or leave both empty for everyone. A fixed price needs a product (SKU) and a dealer or category.",
      fields: [{ k: "name", t: "text", label: "Rule name" }, { k: "kind", t: "select", label: "Type", opts: [["pct", "Percent off"], ["fixed_price", "Fixed unit price (₹)"]] }, { k: "value", t: "number", label: "Value (% or ₹)" },
        { k: "target_type", t: "select", label: "Applies to", opts: [["all", "All products"], ["sku", "A product / SKU"], ["category", "A product category"], ["brand", "A brand"]] }, { k: "target_value", t: "text", label: "Product SKU, category or brand", help: "e.g. iso-hydro (whole product), iso-hydro:biscoff:2lb (one SKU), Protein (category). Leave empty for all products.", ph: "iso-hydro" },
        { k: "dealer_id", t: "select", label: "Only this dealer", opts: function () { return [["", "Everyone"]].concat(dealerOpts()); } }, { k: "category_id", t: "select", label: "Only this dealer category", opts: function () { return [["", "Everyone"]].concat(catOpts()); } },
        { k: "min_qty", t: "number", label: "Minimum quantity (per line)" }].concat(common).concat([{ k: "active", t: "check", label: "Active", def: true }]),
      blank: { kind: "pct", target_type: "all", min_qty: 1, active: true },
      row: function (r) { var dn = (S.dealers || []).filter(function (d) { return d.id === r.dealer_id; })[0], cn = cats().filter(function (c) { return c.id === r.category_id; })[0]; return "<b>" + esc(r.name) + "</b> · " + (r.kind === "pct" ? r.value + "% off" : rs(r.value) + " fixed") + " · " + esc(r.target_type === "all" ? "all products" : r.target_type + " " + (r.target_value || "")) + (dn ? " · dealer " + esc(dn.business_name) : "") + (cn ? " · " + esc(cn.name) : "") + (r.min_qty > 1 ? " · from " + r.min_qty + " units" : "") + (r.active ? "" : ' <span class="tag-warn">off</span>'); } },
    schemes: { entity: "schemes", area: "schemes", panel: "dc-schemes", title: "Offers & schemes", single: "scheme", newLabel: "Add scheme", prep: function () { return Promise.all([ensureDealers(), ensureSkus()]); },
      intro: "Schemes apply automatically in the dealer's cart when they qualify. Leave 'Products' and 'Categories' empty to cover the whole cart. Lower priority number = applied first.",
      fields: [{ k: "name", t: "text", label: "Scheme name" }, { k: "type", t: "select", label: "Scheme type", opts: [["qty_slab", "Quantity slabs (buy more, save more)"], ["order_value", "Order-value slabs"], ["buy_x_get_y", "Buy X get Y free"], ["combo", "Product combination price"], ["category", "Category scheme"], ["free_product", "Free product on qualifying purchase"]] },
        { k: "description", t: "area", label: "Description (shown to you only)" },
        { k: "config.products", t: "list", label: "Applicable products (SKUs or product ids)", ph: "iso-hydro, pure-whey:vanilla:2lb", help: "Comma separated. A product id (iso-hydro) covers all its flavours and sizes." }, { k: "config.categories", t: "list", label: "Applicable product categories", ph: "Protein" },
        { k: "config.discount_type", t: "select", label: "Discount type", opts: YN, show: function (t) { return ["qty_slab", "order_value", "category"].indexOf(t) !== -1; } },
        { k: "config.slabs", t: "slabs", label: "Slabs (one per line, minimum:discount)", ph: "10:5\n25:10\n50:15", help: "Quantity slabs: units. Order-value slabs: ₹ amount. Example 5000:2 means 2% off above ₹5,000.", show: function (t) { return t === "qty_slab" || t === "order_value"; } },
        { k: "config.buy", t: "number", label: "Buy (units)", show: function (t) { return t === "buy_x_get_y"; } }, { k: "config.get", t: "number", label: "Get free (units)", show: function (t) { return t === "buy_x_get_y"; } },
        { k: "config.repeat", t: "check", label: "Repeat for every multiple (buy 20 → get double)", def: true, show: function (t) { return t === "buy_x_get_y" || t === "free_product" || t === "category"; } },
        { k: "config.free_sku", t: "text", label: "Free product SKU", ph: "ess:ess-bcaa-eaa", help: "Leave empty on Buy X Get Y to give the same product free.", show: function (t) { return t === "buy_x_get_y" || t === "free_product" || t === "category"; } },
        { k: "config.free_qty", t: "number", label: "Free product quantity", show: function (t) { return t === "free_product" || t === "category"; } },
        { k: "config.min_qty", t: "number", label: "Minimum quantity", show: function (t) { return t === "free_product" || t === "category"; } }, { k: "config.min_value", t: "number", label: "Minimum order value ₹", show: function (t) { return t === "free_product" || t === "category"; } },
        { k: "config.value", t: "number", label: "Discount value (% or ₹ per unit)", show: function (t) { return t === "category" || t === "combo"; } },
        { k: "config.components", t: "comps", label: "Combination (one per line: SKU,quantity)", ph: "iso-hydro:biscoff:2lb,1\npure-whey:vanilla:2lb,1", show: function (t) { return t === "combo"; } },
        { k: "config.combo_price", t: "number", label: "Price for the whole set ₹ (or use the discount value)", show: function (t) { return t === "combo"; } },
        { k: "config.max_discount", t: "number", label: "Maximum discount ₹ (optional)" },
        { k: "eligible_categories", t: "multi", label: "Eligible dealer categories (none selected = all)", opts: catOpts }, { k: "eligible_dealers", t: "multi", label: "Eligible individual dealers (none = all)", opts: dealerOpts },
        { k: "priority", t: "number", label: "Priority (lower first)" }, { k: "stackable", t: "check", label: "Can be combined with other schemes", def: true },
        { k: "max_uses", t: "number", label: "Total usage limit (orders)" }, { k: "per_dealer_limit", t: "number", label: "Per-dealer limit (orders)" }].concat(common).concat([{ k: "active", t: "check", label: "Active", def: true }]),
      blank: { type: "qty_slab", priority: 100, stackable: true, active: true, config: { discount_type: "pct", repeat: true } },
      row: function (r) { var c = r.config || {}, sum = r.type === "buy_x_get_y" ? "buy " + c.buy + " get " + c.get + " free" : (c.slabs ? c.slabs.map(function (s) { return s.min + "→" + s.value + (c.discount_type === "fixed" ? "₹" : "%"); }).join(", ") : ""); return "<b>" + esc(r.name) + "</b> · " + esc(r.type.replace(/_/g, " ")) + " · " + esc(sum) + " · used " + r.used_count + (r.max_uses ? "/" + r.max_uses : "") + (r.ends_at ? " · until " + fmtD(r.ends_at) : "") + (r.active ? "" : ' <span class="tag-warn">off</span>'); } },
    coupons: { entity: "coupons", area: "coupons", panel: "dc-coupons", title: "Coupons", single: "coupon", newLabel: "Add coupon", prep: ensureDealers,
      intro: "Dealers enter these codes in their cart. Every rule below is checked on the server.",
      fields: [{ k: "code", t: "text", label: "Coupon code", ph: "WELCOME10" }, { k: "name", t: "text", label: "Coupon name" },
        { k: "discount_type", t: "select", label: "Discount type", opts: [["pct", "Percentage"], ["fixed", "Fixed amount ₹"], ["free_shipping", "Free shipping"]] }, { k: "value", t: "number", label: "Discount amount (% or ₹)" },
        { k: "min_cart", t: "number", label: "Minimum cart value ₹" }, { k: "max_discount", t: "number", label: "Maximum discount ₹" },
        { k: "config.products", t: "list", label: "Applicable products (SKUs / product ids)" }, { k: "config.categories", t: "list", label: "Applicable product categories" },
        { k: "eligible_categories", t: "multi", label: "Eligible dealer categories (none = all)", opts: catOpts }, { k: "eligible_dealers", t: "multi", label: "Eligible dealers (none = all)", opts: dealerOpts },
        { k: "first_order_only", t: "check", label: "First order only" }, { k: "stackable", t: "check", label: "May be combined with schemes", def: true },
        { k: "max_uses", t: "number", label: "Total usage limit" }, { k: "per_dealer_limit", t: "number", label: "Per-dealer limit" }].concat([{ k: "starts_at", t: "date", label: "Start date" }, { k: "ends_at", t: "date", label: "Expiry date" }]).concat([{ k: "active", t: "check", label: "Active", def: true }]),
      blank: { discount_type: "pct", stackable: true, active: true, min_cart: 0 },
      row: function (r) { return "<b>" + esc(r.code) + "</b> · " + (r.discount_type === "pct" ? r.value + "%" : r.discount_type === "fixed" ? rs(r.value) : "free shipping") + " · used " + r.used_count + (r.max_uses ? "/" + r.max_uses : "") + (r.ends_at ? " · expires " + fmtD(r.ends_at) : "") + (r.active ? "" : ' <span class="tag-warn">off</span>'); } },
    staff: { entity: "staff", area: "staff", panel: "dc-settings", title: "Staff accounts", single: "staff member", newLabel: "Add staff member",
      intro: "Staff sign in on the admin page using their email and password, and only see the Dealer commerce tabs their role allows. Roles: business owner / super admin (everything), sales manager, dealer manager, accounts, warehouse.",
      fields: [{ k: "email", t: "email", label: "Email" }, { k: "name", t: "text", label: "Name" }, { k: "role", t: "select", label: "Role", opts: [["business_owner", "Business owner"], ["super_admin", "Super admin"], ["sales_manager", "Sales manager"], ["dealer_manager", "Dealer manager"], ["accounts", "Accounts team"], ["warehouse", "Warehouse team"]] },
        { k: "new_password", t: "password", label: "Password (min 10 characters; leave empty to keep)" }, { k: "active", t: "check", label: "Active", def: true }], blank: { role: "sales_manager", active: true },
      row: function (r) { return "<b>" + esc(r.email) + "</b> · " + esc(String(r.role).replace(/_/g, " ")) + (r.active ? "" : ' <span class="tag-warn">off</span>'); } }
  };
  // selects that depend on data need functions resolved at render time
  Object.keys(CFG).forEach(function (k) { CFG[k].fields.forEach(function (f) { if (f.t === "select" && typeof f.opts === "function") { var fn = f.opts; Object.defineProperty(f, "opts", { get: fn }); } }); });

  /* ---------- tabs ---------- */
  var LOAD = {
    "dc-dash": function (el) {
      el.innerHTML = card("Dealer dashboard", '<p class="hint">Loading…</p>');
      dapi({ action: "dashboard" }).then(function (d) {
        var tile = function (t, v, s) { return '<div class="card" style="padding:14px"><p class="meta" style="margin:0">' + t + '</p><p class="d d-s" style="font-size:26px;margin:4px 0 0">' + v + "</p>" + (s ? '<p class="hint" style="margin:2px 0 0">' + s + "</p>" : "") + "</div>"; };
        el.innerHTML = card("Dealer dashboard", '<div class="grid2" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr))">' +
          tile("Dealer orders", d.totalOrders) + tile("Dealer sales", rs(d.totalSales), "incl. GST") + tile("This month", rs(d.monthSales)) + tile("Active dealers", d.activeDealers) +
          tile("Pending approvals", d.pendingApprovals, d.pendingApprovals ? '<a href="#" data-dc="goto" data-tab="dc-dealers">Review →</a>' : "") + tile("Discounts given", rs(d.totalDiscounts), "dealer pricing + schemes + coupons") +
          tile("Scheme uses", d.schemeUses) + tile("Coupon uses", d.couponUses) + tile("Outstanding payments", rs(d.outstanding)) + tile("Low-stock items", d.lowStock, d.lowStock ? '<a href="#" data-dc="goto" data-tab="dc-stock">View →</a>' : "") + "</div>") +
          card("Top-selling products", d.topProducts.length ? d.topProducts.map(function (p) { return '<div class="range-row" style="grid-template-columns:1fr 80px"><span>' + esc(p.name) + '</span><b class="meta" style="color:var(--ink)">' + p.qty + " units</b></div>"; }).join("") : '<p class="hint">No confirmed orders yet.</p>') +
          card("Monthly dealer sales", d.monthly.length ? d.monthly.map(function (m) { return '<div class="range-row" style="grid-template-columns:100px 1fr"><span class="meta">' + m.month + "</span><b>" + rs(m.sales) + "</b></div>"; }).join("") : '<p class="hint">No data yet.</p>');
      }).catch(function (e) { fail(el, e); });
    },
    "dc-dealers": function (el) {
      el.innerHTML = card("Dealers", '<p class="hint">Loading…</p>');
      dapi({ action: "dealers" }).then(function (j) {
        S.dealers = j.dealers; var f = S.dealerFilter || "";
        var rows = j.dealers.filter(function (d) { return !f || d.status === f; });
        var cnt = $("#cnt-dealers"); if (cnt) cnt.textContent = j.dealers.filter(function (d) { return d.status === "pending"; }).length || "";
        el.innerHTML = card("Dealers", '<div class="field" style="max-width:220px;margin-bottom:10px"><label for="dFilter">Show</label><select id="dFilter" data-dc="dealer-filter"><option value="">All dealers</option>' + ["pending", "approved", "rejected", "inactive"].map(function (s) { return '<option value="' + s + '"' + (s === f ? " selected" : "") + ">" + s + "</option>"; }).join("") + "</select></div>" +
          (rows.length ? rows.map(function (d) {
            var ad = d.billing_address || {};
            return '<div class="card" data-did="' + d.id + '" style="margin-top:10px;display:grid;gap:8px"><div class="field-row" style="justify-content:space-between;flex-wrap:wrap"><span class="label" style="font-size:16px">D' + d.code + " · " + esc(d.business_name) + '</span><span class="tag' + (d.status === "approved" ? "" : "-warn") + '">' + d.status + "</span></div>" +
              '<div class="hint">' + esc(d.contact_name) + " · " + esc(d.phone) + " · " + esc(d.email) + (d.gst_number ? " · GST " + esc(d.gst_number) : "") + "<br>" + esc([ad.line1, ad.city, ad.state, ad.pincode].filter(Boolean).join(", ")) + "</div>" +
              '<div class="meta">Category: ' + esc(d.category || "—") + " · Own discount: " + (d.discount_pct == null ? "—" : d.discount_pct + "%") + " · Credit: " + (d.allow_credit ? "on, limit " + rs(d.credit_limit) + ", " + d.credit_days + " days" : "off") + " · " + d.orders + " orders · " + rs(d.purchases) + " purchased · owes " + rs(d.outstanding) + "</div>" +
              '<div style="display:flex;gap:8px;flex-wrap:wrap">' + (d.status === "pending" && can("dealers") ? '<button type="button" class="btn btn-p" data-dc="approve" data-id="' + d.id + '">Approve</button><button type="button" class="btn btn-s" data-dc="reject" data-id="' + d.id + '">Reject</button>' : "") +
              (can("dealers") ? '<button type="button" class="btn btn-s" data-dc="dealer-edit" data-id="' + d.id + '">Edit / assign category</button>' : "") + '<button type="button" class="btn btn-ghost" data-dc="dealer-orders" data-id="' + d.id + '">Purchase history →</button></div><div class="dc-edit"></div></div>';
          }).join("") : '<p class="hint">No dealers yet. Dealers register from the website; they appear here for approval.</p>'));
      }).catch(function (e) { fail(el, e); });
    },
    "dc-pricing": function (el) {
      el.innerHTML = '<div id="dcCat"></div><div id="dcRules"></div><div id="dcSet"></div><div id="dcPrev"></div>';
      ensureDealers().then(function () {
        entity($("#dcCat"), CFG.categories); entity($("#dcRules"), CFG.rules);
        var st = Object.assign({}, S.boot.defaults, S.boot.settings.pricing || {}), sh = st.shipping || {};
        var sel = function (k, opts) { return '<div class="field"><label>' + opts.label + '</label><select data-ps="' + k + '">' + opts.o.map(function (x) { return '<option value="' + x[0] + '"' + (String(st[k]) === String(x[0]) ? " selected" : "") + ">" + x[1] + "</option>"; }).join("") + "</select></div>"; };
        var chk = function (k, l) { return '<div class="field"><label style="display:flex;gap:8px;align-items:center;text-transform:none"><input type="checkbox" data-ps="' + k + '"' + (st[k] ? " checked" : "") + "> " + l + "</label></div>"; };
        var pr = st.priority || [], names = { dealer_price: "Individual dealer price override", dealer_discount: "Individual dealer discount", dealer_category: "Dealer category pricing", product_rule: "Product / category / brand rules", default_discount: "Default dealer discount" };
        $("#dcSet").innerHTML = card("Pricing engine settings", '<p class="hint" style="margin:0 0 10px">These control how every dealer price, scheme and coupon is calculated. Changes apply to the next quote.</p><div class="grid2">' +
          '<div class="field"><label>GST rate %</label><input type="number" data-ps="gstRate" value="' + esc(st.gstRate) + '"><p class="hint">Default 18% is an assumption. Confirm the right rate for your products with your accountant.</p></div>' +
          chk("pricesIncludeGst", "Catalog prices already include GST") + '<div class="field"><label>Your state (for CGST+SGST vs IGST)</label><input type="text" data-ps="sellerState" value="' + esc(st.sellerState) + '"></div>' +
          '<div class="field"><label>Default dealer discount % (everyone)</label><input type="number" data-ps="defaultDiscountPct" value="' + esc(st.defaultDiscountPct) + '"></div>' +
          '<div class="field" style="grid-column:1/-1"><label>Pricing priority (first match wins). Comma-separated keys, top first</label><input type="text" data-ps="priority" value="' + esc(pr.join(", ")) + '"><p class="hint">' + Object.keys(names).map(function (k) { return "<code>" + k + "</code> " + names[k]; }).join(" · ") + "</p></div>" +
          sel("priceMode", { label: "Price mode", o: [["priority", "First match by priority"], ["highest", "Best (lowest) price wins"]] }) + chk("combineProductWithDealer", "Product/category/brand % rules apply on top of dealer discounts") +
          sel("schemeBasis", { label: "Scheme % calculated on", o: [["net", "Dealer price (after dealer discount)"], ["mrp", "Standard price (MRP)"]] }) + chk("combineSchemesWithDealer", "Dealer discount and schemes can be combined (off = whichever saves more)") +
          sel("schemeStacking", { label: "Multiple schemes", o: [["all", "All eligible schemes stack"], ["highest", "Only the highest benefit"], ["first", "Only the top-priority scheme"]] }) + chk("couponWithSchemes", "Coupons can be combined with schemes") +
          '<div class="field"><label>Shipping fee ₹ (blank = use the shop setting)</label><input type="number" data-ps="shipFlat" value="' + esc(sh.flat == null ? "" : sh.flat) + '"></div><div class="field"><label>Free shipping over ₹</label><input type="number" data-ps="shipFree" value="' + esc(sh.freeOver == null ? "" : sh.freeOver) + '"></div></div>' +
          (can("pricing") ? '<div style="margin-top:12px"><button type="button" class="btn btn-p" data-dc="save-pricing">Save pricing settings</button></div>' : ""));
        $("#dcPrev").innerHTML = card("Price preview — see exactly what a dealer would pay", '<div class="grid2"><div class="field"><label>Dealer</label><select id="pvDealer">' + dealerOpts().map(function (o) { return '<option value="' + o[0] + '">' + esc(o[1]) + "</option>"; }).join("") + '</select></div><div class="field"><label>Coupon (optional)</label><input type="text" id="pvCoupon"></div></div><div class="field" style="margin-top:10px"><label>Items (one per line: SKU,quantity)</label><textarea id="pvItems" rows="3" placeholder="iso-hydro:biscoff:2lb,10"></textarea></div><div style="margin-top:10px"><button type="button" class="btn btn-s" data-dc="preview">Calculate</button></div><div id="pvOut" style="margin-top:12px"></div>');
      });
    },
    "dc-schemes": function (el) { entity(el, CFG.schemes); },
    "dc-coupons": function (el) { entity(el, CFG.coupons); },
    "dc-orders": function (el) {
      var f = S.orderFilter || "", did = S.orderDealer || "";
      el.innerHTML = card("Dealer orders", '<p class="hint">Loading…</p>');
      dapi({ action: "dealer-orders", status: f || undefined, dealer_id: did || undefined }).then(function (j) {
        var ST = ["pending", "confirmed", "processing", "packed", "dispatched", "shipped", "delivered", "cancelled", "returned"];
        el.innerHTML = card("Dealer orders", '<div class="field" style="max-width:220px"><label for="oFilter">Status</label><select id="oFilter" data-dc="order-filter"><option value="">All</option>' + ST.map(function (s) { return '<option value="' + s + '"' + (s === f ? " selected" : "") + ">" + s + "</option>"; }).join("") + "</select></div>" +
          (did ? '<p class="hint">Filtered to one dealer. <a href="#" data-dc="clear-dealer">Show all</a></p>' : "") + '<p class="hint">' + j.orders.length + " orders. Cancelling or returning gives stock, coupon/scheme usage and credit back automatically. Refund online payments in Razorpay.</p>") +
          j.orders.map(function (o) {
            var items = o.items.map(function (i) { return esc(i.name) + " (" + esc(i.variant) + ") × " + i.qty + " @ " + rs(i.unit); }).join("<br>") + (o.free_items.length ? "<br><b>Free:</b> " + o.free_items.map(function (i) { return esc(i.name) + " × " + i.qty; }).join(", ") : "");
            return '<div class="card" data-oid="' + o.id + '" style="display:grid;gap:8px"><div class="field-row" style="justify-content:space-between;flex-wrap:wrap"><span class="label" style="font-size:16px">#' + o.number + " · " + esc(o.dealer ? "D" + o.dealer.code + " " + o.dealer.business_name : "") + '</span><span class="meta">' + fmtD(o.created_at) + " · " + o.payment_method + "/" + o.payment_status + (o.invoice_no ? " · " + esc(o.invoice_no) : "") + "</span></div>" +
              '<div style="font-size:14px">' + items + '</div><div class="meta">Subtotal ' + rs(o.subtotal) + " · Offers −" + rs(o.discount) + (o.coupon_code ? " (" + esc(o.coupon_code) + ")" : "") + " · Taxable " + rs(o.taxable) + " · GST " + rs(o.gst) + " · Shipping " + rs(o.shipping) + ' · <b style="color:var(--ink)">Total ' + rs(o.total) + "</b></div>" +
              '<div class="grid2"><div class="field"><label>Status</label><select data-os="status">' + ST.map(function (s) { return '<option value="' + s + '"' + (s === o.status ? " selected" : "") + ">" + s + "</option>"; }).join("") + '</select></div><div class="field"><label>Tracking</label><input type="text" data-os="tracking" value="' + esc(o.tracking) + '" maxlength="200"></div></div>' +
              '<div style="display:flex;gap:8px;flex-wrap:wrap">' + (can("orders") ? '<button type="button" class="btn btn-p" data-dc="order-save">Save order</button>' : "") + (o.invoice_no ? '<button type="button" class="btn btn-s" data-dc="invoice" data-id="' + o.id + '">Invoice</button>' : "") + '<button type="button" class="btn btn-ghost" data-dc="snapshot" data-id="' + o.id + '">Pricing breakdown</button></div><div class="dc-snap"></div></div>';
          }).join("");
      }).catch(function (e) { fail(el, e); });
    },
    "dc-stock": function (el) {
      el.innerHTML = card("Inventory", '<p class="hint">Loading…</p>');
      dapi({ action: "inventory" }).then(function (j) {
        el.innerHTML = card("Inventory", '<p class="hint" style="margin:0 0 10px">Products without stock figures are untracked and always orderable. Enter a number to start tracking. Dealers can\'t order more than is available; stock is reserved at checkout and deducted on confirmation.</p>' +
          j.items.map(function (i) {
            return '<div class="range-row" data-sku="' + esc(i.sku) + '" style="grid-template-columns:2fr 1fr 110px 110px auto;align-items:center"><div><b>' + esc(i.name) + '</b><br><span class="hint">' + esc(i.variant) + " · " + esc(i.sku) + '</span></div>' +
              '<div class="meta">' + (i.tracked ? "stock " + i.stock + " · reserved " + i.reserved + " · <b style='color:" + (i.low ? "var(--warn)" : "var(--ink)") + "'>available " + i.available + "</b>" : "untracked") + "</div>" +
              '<input type="number" data-st="set" placeholder="Set stock" min="0"' + (can("inventory") ? "" : " disabled") + '><input type="number" data-st="low" placeholder="Low at ' + i.low_threshold + '"' + (can("inventory") ? "" : " disabled") + ">" +
              (can("inventory") ? '<button type="button" class="btn btn-s" data-dc="stock-save">Save</button>' : "") + "</div>";
          }).join(""));
      }).catch(function (e) { fail(el, e); });
    },
    "dc-credit": function (el) {
      el.innerHTML = card("Dealer credit", '<p class="hint">Loading…</p>');
      dapi({ action: "credit-summary" }).then(function (j) {
        el.innerHTML = card("Dealer credit", '<p class="hint" style="margin:0 0 10px">Switch credit on and set limits in the Dealers tab (Edit). Orders on credit are checked against the available limit. Payments clear the oldest orders first.</p>' +
          (j.dealers.length ? j.dealers.map(function (d) {
            return '<div class="card" data-did="' + d.id + '" style="margin-top:10px;display:grid;gap:8px"><div class="field-row" style="justify-content:space-between;flex-wrap:wrap"><span class="label" style="font-size:16px">D' + d.code + " · " + esc(d.business_name) + '</span><span class="tag' + (d.overdue ? "-warn" : "") + '">' + (d.overdue ? "overdue since " + d.oldest_due : d.allow_credit ? "credit on" : "credit off") + "</span></div>" +
              '<div class="meta">Limit ' + rs(d.limit) + " · " + d.days + " days · Outstanding <b style='color:var(--ink)'>" + rs(d.outstanding) + "</b> · Available " + rs(d.available) + (d.oldest_due && !d.overdue ? " · next due " + d.oldest_due : "") + "</div>" +
              (can("credit") ? '<div class="grid2"><div class="field"><label>Record a payment ₹</label><input type="number" data-cr="amount" min="0"></div><div class="field"><label>Note</label><input type="text" data-cr="note" placeholder="UTR / cheque no."></div></div><div><button type="button" class="btn btn-p" data-dc="credit-pay">Record payment</button></div>' : "") +
              '<details><summary class="hint" style="cursor:pointer">Ledger</summary>' + d.ledger.map(function (l) { return '<div class="range-row" style="grid-template-columns:90px 110px 1fr"><span class="meta">' + fmtD(l.created_at) + "</span><b>" + (l.amount < 0 ? "−" : "") + rs(Math.abs(l.amount)) + '</b><span class="hint">' + esc(l.kind + (l.note ? " · " + l.note : "") + (l.due_date ? " · due " + l.due_date : "")) + "</span></div>"; }).join("") + "</details></div>";
          }).join("") : '<p class="hint">No dealers on credit yet.</p>') +
          (can("notify") ? '<div style="margin-top:12px"><button type="button" class="btn btn-s" data-dc="remind">Send payment reminders to everyone who owes</button></div>' : ""));
      }).catch(function (e) { fail(el, e); });
    },
    "dc-reports": function (el) {
      var types = [["sales_by_dealer", "Dealer-wise sales"], ["sales_by_product", "Product-wise sales"], ["sales_by_category", "Category-wise sales"], ["discounts", "Dealer-wise discount utilisation"], ["schemes", "Scheme performance / usage"], ["coupons", "Coupon utilisation"], ["monthly", "Monthly sales"], ["outstanding", "Outstanding payments"], ["tax", "Tax (GST) report"], ["orders", "Order report"]];
      el.innerHTML = card("Reports", '<div class="grid2"><div class="field"><label>Report</label><select id="rpType">' + types.map(function (t) { return '<option value="' + t[0] + '">' + t[1] + "</option>"; }).join("") + '</select></div><div></div><div class="field"><label>From</label><input type="date" id="rpFrom"></div><div class="field"><label>To</label><input type="date" id="rpTo"></div></div><div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn btn-p" data-dc="run-report">Run report</button><button type="button" class="btn btn-s" data-dc="csv" disabled id="rpCsv">Download Excel (CSV)</button><button type="button" class="btn btn-s" data-dc="print" disabled id="rpPrint">Print / save as PDF</button></div><p class="hint">Reports count confirmed orders (not cancelled, returned or unpaid). CSV opens in Excel.</p><div id="rpOut" style="margin-top:12px;overflow:auto"></div>');
    },
    "dc-settings": function (el) {
      var co = (S.boot.settings.company) || {}, nt = (S.boot.settings.notifications) || {};
      el.innerHTML = card("Company details (on invoices)", '<div class="grid2"><div class="field"><label>Company name</label><input type="text" data-co="name" value="' + esc(co.name || "Fully Dosed") + '"></div><div class="field"><label>GSTIN</label><input type="text" data-co="gstin" value="' + esc(co.gstin) + '"></div><div class="field"><label>Address</label><input type="text" data-co="address" value="' + esc(co.address) + '"></div><div class="field"><label>Phone</label><input type="text" data-co="phone" value="' + esc(co.phone) + '"></div></div>' + (can("pricing") ? '<div style="margin-top:12px"><button type="button" class="btn btn-p" data-dc="save-company">Save company details</button></div>' : "")) +
        card("Notifications", '<p class="hint" style="margin:0 0 10px">Sent automatically: dealer approval, order confirmation, payment confirmation, dispatch, and payment received. Email needs RESEND_API_KEY and NOTIFY_FROM in Vercel. SMS and WhatsApp need NOTIFY_WEBHOOK_URL pointing at your provider (see README).</p><div class="grid2"><label style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-nt="email"' + (nt.email !== false ? " checked" : "") + '> Email</label><label style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-nt="sms"' + (nt.sms ? " checked" : "") + '> SMS</label><label style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-nt="whatsapp"' + (nt.whatsapp ? " checked" : "") + "> WhatsApp</label></div>" + (can("pricing") ? '<div style="margin-top:12px"><button type="button" class="btn btn-p" data-dc="save-notify">Save</button></div>' : "")) +
        (can("notify") ? card("Send a message to dealers", '<div class="grid2"><div class="field"><label>Type</label><select id="bcEvent"><option value="new_scheme">New scheme</option><option value="new_coupon">New coupon</option><option value="special_offer">Special dealer offer</option></select></div><div class="field"><label>Only these dealer categories (none = all)</label><select multiple size="3" id="bcCats">' + catOpts().map(function (o) { return '<option value="' + o[0] + '">' + esc(o[1]) + "</option>"; }).join("") + '</select></div></div><div class="field" style="margin-top:10px"><label>Subject</label><input type="text" id="bcSubject"></div><div class="field" style="margin-top:10px"><label>Message</label><textarea id="bcText" rows="3"></textarea></div><div style="margin-top:12px"><button type="button" class="btn btn-p" data-dc="broadcast">Send to approved dealers</button></div>') : "") +
        '<div id="dcStaff"></div>';
      if (can("staff")) entity($("#dcStaff"), CFG.staff); else $("#dcStaff").innerHTML = "";
    }
  };

  function loadTab(name) {
    var el = panel(name); if (!el || !LOAD[name]) return;
    boot().then(function () { LOAD[name](el); }).catch(function (e) { fail(el, e); });
  }

  /* ---------- actions ---------- */
  var lastReport = null;
  function csvOf(r) { var q = function (v) { v = String(v == null ? "" : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }; return [r.columns].concat(r.rows).map(function (x) { return x.map(q).join(","); }).join("\r\n"); }
  function tableOf(r) { return '<table style="border-collapse:collapse;width:100%;font-size:13px"><thead><tr>' + r.columns.map(function (c) { return '<th style="text-align:left;padding:6px 8px;border-bottom:1px solid var(--n3)">' + esc(c) + "</th>"; }).join("") + "</tr></thead><tbody>" + (r.rows.length ? r.rows.map(function (x) { return "<tr>" + x.map(function (c) { return '<td style="padding:6px 8px;border-bottom:1px solid var(--n3)">' + esc(c) + "</td>"; }).join("") + "</tr>"; }).join("") : '<tr><td colspan="' + r.columns.length + '" style="padding:10px" class="hint">No data for this period.</td></tr>') + "</tbody></table>"; }
  function breakdownHTML(q) {
    var t = q.totals; if (!t) return '<p class="hint" style="color:var(--warn)">' + esc((q.errors || ["Nothing to show."])[0]) + "</p>";
    return (q.errors && q.errors.length ? '<p class="hint" style="color:var(--warn)">' + esc(q.errors.join(" ")) + "</p>" : "") + (q.couponError ? '<p class="hint" style="color:var(--warn)">Coupon: ' + esc(q.couponError) + "</p>" : "") +
      '<table style="border-collapse:collapse;width:100%;font-size:13px"><thead><tr>' + ["Item", "Qty", "MRP", "Dealer price", "Source", "Schemes", "Coupon", "Taxable", "GST", "Total"].map(function (h) { return '<th style="text-align:left;padding:5px 6px;border-bottom:1px solid var(--n3)">' + h + "</th>"; }).join("") + "</tr></thead><tbody>" +
      q.lines.map(function (l) {
        var cand = l.candidates ? Object.keys(l.candidates).map(function (k) { return k + " " + rs(l.candidates[k].unit); }).join(" · ") : "";
        return '<tr><td style="padding:5px 6px">' + esc(l.name) + " <small>" + esc(l.variant) + "</small></td><td>" + l.qty + "</td><td>" + rs(l.mrpUnit) + "</td><td>" + rs(l.unit) + '</td><td title="' + esc(cand) + '">' + esc(l.priceLabel) + "<br><small>" + esc(cand) + "</small></td><td>" + rs(l.scheme) + "</td><td>" + rs(l.coupon) + "</td><td>" + rs(l.taxable) + "</td><td>" + l.gstRate + "% " + rs(l.gst) + "</td><td>" + rs(l.lineTotal) + "</td></tr>";
      }).join("") + "</tbody></table>" +
      (q.freeItems && q.freeItems.length ? "<p><b>Free:</b> " + q.freeItems.map(function (f) { return esc(f.name) + " (" + esc(f.variant) + ") × " + f.qty; }).join(", ") + "</p>" : "") +
      (q.schemes && q.schemes.length ? "<p><b>Schemes applied:</b> " + q.schemes.map(function (s) { return esc(s.text) + " (" + rs(s.benefit) + ")"; }).join("; ") + "</p>" : "") + (q.hints && q.hints.length ? '<p class="hint">' + q.hints.map(esc).join("<br>") + "</p>" : "") +
      '<p class="meta" style="margin-top:8px">Standard ' + rs(t.mrpTotal) + " → dealer pricing −" + rs(t.dealerDiscount) + " → schemes −" + rs(t.schemeDiscount) + " → coupon −" + rs(t.couponDiscount) + " = taxable " + rs(t.taxable) + " + GST " + rs(t.gst) + (t.gstSplit ? " (" + t.gstSplit.type + ")" : "") + " + shipping " + rs(t.shipping) + ' = <b style="color:var(--ink)">' + rs(t.total) + "</b></p>";
  }
  function openHTML(html) { var w = window.open("", "_blank"); if (!w) return toast("Allow pop-ups to open this.", true); w.document.write(html); w.document.close(); }
  function setPricing(btn) {
    var v = {}; document.querySelectorAll("[data-ps]").forEach(function (e) { var k = e.dataset.ps; v[k] = e.type === "checkbox" ? e.checked : e.value.trim(); });
    v.priority = String(v.priority || "").split(",").map(function (x) { return x.trim(); }).filter(Boolean);
    v.shipping = { flat: v.shipFlat, freeOver: v.shipFree }; delete v.shipFlat; delete v.shipFree;
    btn.disabled = true;
    dapi({ action: "settings-save", key: "pricing", value: v }).then(function () { S.boot = null; toast("Pricing settings saved"); return boot(); }).catch(function (e) { toast(e.message, true); }).then(function () { btn.disabled = false; });
  }

  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-dc]"); if (!b) return;
    var act = b.dataset.dc, host;
    if (act === "goto") { e.preventDefault(); var t = document.querySelector('.ad-side button[data-tab="' + b.dataset.tab + '"]'); if (t) t.click(); return; }
    if (act === "reload") { var p = b.closest("section[data-panel]"); if (p) loadTab(p.dataset.panel); return; }
    if (act === "new") { openEditor(b.dataset.e, null); return; }
    if (act === "edit") { openEditor(b.dataset.e, b.dataset.id); return; }
    if (act === "cancel") { b.closest(".dc-edit").innerHTML = ""; return; }
    if (act === "save") { saveEditor(b); return; }
    if (act === "del") {
      if (!confirm("Delete this " + b.dataset.e.replace(/s$/, "") + "? This can't be undone.")) return;
      dapi({ action: "remove", entity: b.dataset.e, id: b.dataset.id }).then(function () { toast("Deleted"); S.boot = null; return boot().then(function () { loadTab(S.editing[b.dataset.e].panel); }); }).catch(function (er) { toast(er.message, true); }); return;
    }
    if (act === "approve" || act === "reject") {
      b.disabled = true;
      dapi({ action: "dealer-save", id: b.dataset.id, status: act === "approve" ? "approved" : "rejected" }).then(function () { toast(act === "approve" ? "Dealer approved. They've been notified." : "Dealer rejected"); S.boot = null; boot(); loadTab("dc-dealers"); }).catch(function (er) { b.disabled = false; toast(er.message, true); }); return;
    }
    if (act === "dealer-edit") {
      var d = S.dealers.filter(function (x) { return x.id === b.dataset.id; })[0]; host = $(".dc-edit", b.closest("[data-did]"));
      var cur = d, flds = [{ k: "business_name", t: "text", label: "Business name" }, { k: "contact_name", t: "text", label: "Contact name" }, { k: "phone", t: "text", label: "Phone" }, { k: "email", t: "email", label: "Email" }, { k: "gst_number", t: "text", label: "GST number" },
        { k: "status", t: "select", label: "Account status", opts: [["pending", "Pending"], ["approved", "Approved (active)"], ["rejected", "Rejected"], ["inactive", "Deactivated"]] },
        { k: "category_id", t: "select", label: "Dealer category", opts: [["", "— none —"]].concat(catOpts()) }, { k: "discount_pct", t: "number", label: "Individual discount % (overrides category; blank = none)" },
        { k: "allow_credit", t: "check", label: "Allow credit orders" }, { k: "credit_limit", t: "number", label: "Credit limit ₹" }, { k: "credit_days", t: "number", label: "Credit period (days)" }, { k: "notes", t: "area", label: "Internal notes" }];
      host.innerHTML = '<div class="card" style="border-color:var(--volt);margin-top:8px">' + formHTML(flds, cur) + '<div style="display:flex;gap:8px;margin-top:12px"><button type="button" class="btn btn-p" data-dc="dealer-save" data-id="' + d.id + '">Save dealer</button><button type="button" class="btn btn-s" data-dc="cancel">Cancel</button></div></div>';
      host._f = flds; return;
    }
    if (act === "dealer-save") {
      host = b.closest(".dc-edit"); var body = readForm(host, host._f); body.action = "dealer-save"; body.id = b.dataset.id;
      if (body.category_id === "") body.category_id = null; if (body.discount_pct === "") body.discount_pct = null;
      b.disabled = true; dapi(body).then(function () { toast("Dealer saved"); S.boot = null; boot(); loadTab("dc-dealers"); }).catch(function (er) { b.disabled = false; toast(er.message, true); }); return;
    }
    if (act === "dealer-orders") { S.orderDealer = b.dataset.id; S.orderFilter = ""; document.querySelector('.ad-side button[data-tab="dc-orders"]').click(); return; }
    if (act === "clear-dealer") { e.preventDefault(); S.orderDealer = ""; loadTab("dc-orders"); return; }
    if (act === "save-pricing") { setPricing(b); return; }
    if (act === "preview") {
      var items = $("#pvItems").value.split("\n").map(function (l) { var p = l.split(","); return { sku: (p[0] || "").trim(), qty: Number((p[1] || "").trim()) }; }).filter(function (i) { return i.sku; });
      $("#pvOut").innerHTML = '<p class="hint">Calculating…</p>';
      dapi({ action: "preview", dealer_id: $("#pvDealer").value, items: items, coupon: $("#pvCoupon").value.trim() || undefined }).then(function (q) { $("#pvOut").innerHTML = breakdownHTML(q); }).catch(function (er) { $("#pvOut").innerHTML = '<p class="hint" style="color:var(--warn)">' + esc(er.message) + "</p>"; }); return;
    }
    if (act === "order-save") {
      var c = b.closest("[data-oid]"), st = c.querySelector('[data-os="status"]').value;
      if ((st === "cancelled" || st === "returned") && !confirm("Mark this order " + st + "? Stock, coupon and scheme usage and any credit are returned automatically. Refund online payments in Razorpay.")) return;
      b.disabled = true; dapi({ action: "order-update", id: c.dataset.oid, status: st, tracking: c.querySelector('[data-os="tracking"]').value }).then(function () { b.disabled = false; toast("Order updated"); loadTab("dc-orders"); }).catch(function (er) { b.disabled = false; toast(er.message, true); }); return;
    }
    if (act === "invoice") { dapi({ action: "invoice", id: b.dataset.id }).then(function (j) { openHTML(j.html); }).catch(function (er) { toast(er.message, true); }); return; }
    if (act === "snapshot") {
      var sn = b.closest("[data-oid]").querySelector(".dc-snap"); if (sn.innerHTML) { sn.innerHTML = ""; return; }
      dapi({ action: "order-detail", id: b.dataset.id }).then(function (j) { var s = j.order.snapshot; s.lines = s.lines || j.order.items; sn.innerHTML = '<div style="margin-top:8px;overflow:auto">' + breakdownHTML(s) + '<p class="hint">This is the permanent snapshot taken when the order was placed. Later rule changes never alter it.</p></div>'; }).catch(function (er) { toast(er.message, true); }); return;
    }
    if (act === "stock-save") {
      var r = b.closest("[data-sku]"), set = r.querySelector('[data-st="set"]').value, low = r.querySelector('[data-st="low"]').value;
      if (set === "" && low === "") return toast("Enter a stock figure or a low-stock level.");
      b.disabled = true; dapi({ action: "stock-adjust", sku: r.dataset.sku, set: set === "" ? undefined : set, low_threshold: low === "" ? undefined : low }).then(function () { toast("Stock updated"); loadTab("dc-stock"); }).catch(function (er) { b.disabled = false; toast(er.message, true); }); return;
    }
    if (act === "credit-pay") {
      var cd = b.closest("[data-did]"), amt = cd.querySelector('[data-cr="amount"]').value; if (!amt) return toast("Enter the amount received.");
      b.disabled = true; dapi({ action: "credit-payment", dealer_id: cd.dataset.did, amount: amt, note: cd.querySelector('[data-cr="note"]').value }).then(function () { toast("Payment recorded"); loadTab("dc-credit"); }).catch(function (er) { b.disabled = false; toast(er.message, true); }); return;
    }
    if (act === "remind") { if (!confirm("Send a payment reminder to every approved dealer with an outstanding balance?")) return; dapi({ action: "broadcast", event: "payment_reminder" }).then(function (j) { toast("Reminders sent to " + j.recipients + " dealer(s)"); }).catch(function (er) { toast(er.message, true); }); return; }
    if (act === "run-report") {
      $("#rpOut").innerHTML = '<p class="hint">Running…</p>';
      dapi({ action: "reports", type: $("#rpType").value, from: $("#rpFrom").value || undefined, to: $("#rpTo").value || undefined }).then(function (r) { lastReport = r; $("#rpOut").innerHTML = tableOf(r); $("#rpCsv").disabled = $("#rpPrint").disabled = false; }).catch(function (er) { $("#rpOut").innerHTML = '<p class="hint" style="color:var(--warn)">' + esc(er.message) + "</p>"; }); return;
    }
    if (act === "csv" && lastReport) { var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + csvOf(lastReport)], { type: "text/csv" })); a.download = $("#rpType").value + ".csv"; a.click(); return; }
    if (act === "print" && lastReport) { openHTML("<!doctype html><title>Report</title><body style='font:13px Arial'>" + tableOf(lastReport).replace(/var\(--n3\)/g, "#bbb") + "<script>print()<\/script>"); return; }
    if (act === "save-company") { var cv = {}; document.querySelectorAll("[data-co]").forEach(function (x) { cv[x.dataset.co] = x.value.trim(); }); dapi({ action: "settings-save", key: "company", value: cv }).then(function () { S.boot = null; toast("Saved"); return boot(); }).catch(function (er) { toast(er.message, true); }); return; }
    if (act === "save-notify") { var nv = {}; document.querySelectorAll("[data-nt]").forEach(function (x) { nv[x.dataset.nt] = x.checked; }); dapi({ action: "settings-save", key: "notifications", value: nv }).then(function () { S.boot = null; toast("Saved"); return boot(); }).catch(function (er) { toast(er.message, true); }); return; }
    if (act === "broadcast") {
      if (!confirm("Send this message to approved dealers now?")) return;
      dapi({ action: "broadcast", event: $("#bcEvent").value, subject: $("#bcSubject").value, text: $("#bcText").value, categories: Array.prototype.filter.call($("#bcCats").options, function (o) { return o.selected; }).map(function (o) { return o.value; }) })
        .then(function (j) { toast("Sent to " + j.recipients + " dealer(s). Delivery results are in the notifications log."); }).catch(function (er) { toast(er.message, true); }); return;
    }
  });
  document.addEventListener("change", function (e) {
    var t = e.target; if (!t.dataset || !t.dataset.dc) return;
    if (t.dataset.dc === "dealer-filter") { S.dealerFilter = t.value; loadTab("dc-dealers"); }
    if (t.dataset.dc === "order-filter") { S.orderFilter = t.value; loadTab("dc-orders"); }
  });

  // Called after sign-in: staff only see Dealer commerce (and only the tabs their role allows).
  function applySession() {
    var staff = null; try { staff = sessionStorage.getItem(STAFF_KEY); } catch (e) {}
    if (staff) ["products", "shop", "sales", "site", "publish"].forEach(function (n) { var x = $('.grp[data-grp="' + n + '"]'); if (x) x.hidden = true; });
    return boot().then(function () {
      var cur = $(".ad-side button.on"), first = $('.grp[data-grp="dealer"] button[data-tab]:not([hidden])');
      if (staff && first && (!cur || cur.hidden || cur.closest(".grp").hidden || cur.dataset.tab.indexOf("dc-") !== 0)) first.click();
    }).catch(function () {});
  }
  window.DC = { applySession: applySession, load: loadTab, boot: boot, isTab: function (n) { return /^dc-/.test(n); }, dapi: dapi };
  mount();
})();

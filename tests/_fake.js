"use strict";
// In-memory fake of Supabase (PostgREST + auth RPCs) and Razorpay, shared by the API tests and local demos.
// API tests against an in-memory fake of Supabase (PostgREST + auth) and Razorpay.
// The SQL functions the fake imitates are tested against real Postgres separately (supabase/dealer_schema.sql).
var crypto = require("crypto");
var T = {}, SEQ = { dealer_orders: 5000, dealers: 1000, id: 0 }, RZP = [];
function uid() { return "00000000-0000-4000-8000-" + String(++SEQ.id).padStart(12, "0"); }
function reset() {
  T = { orders: [], profiles: [], addresses: [], dealer_categories: [], dealers: [], price_rules: [], app_settings: [], schemes: [], coupons: [], inventory: [], stock_movements: [], dealer_orders: [], coupon_usage: [], scheme_usage: [], credit_ledger: [], staff: [], notifications: [] };
  SEQ.dealer_orders = 5000; SEQ.dealers = 1000; RZP = [];
}
var DEF = { dealer_categories: { sort: 100, active: true }, dealers: { status: "pending", allow_credit: false, credit_limit_paise: 0, credit_days: 0 }, price_rules: { min_qty: 1, active: true }, schemes: { config: {}, eligible_categories: [], eligible_dealers: [], priority: 100, stackable: true, used_count: 0, active: true },
  coupons: { config: {}, eligible_categories: [], eligible_dealers: [], stackable: true, used_count: 0, active: true, min_cart: 0, first_order_only: false }, inventory: { reserved: 0, low_threshold: 10 }, staff: { active: true }, dealer_orders: { status: "pending", free_items: [], discount_paise: 0, shipping_paise: 0, stock_state: "none" } };
function match(row, key, cond) {
  var v = row[key], m = /^(not\.)?(eq|in|gte|lt)\.(.*)$/.exec(cond); if (!m) return true;
  var neg = !!m[1], op = m[2], arg = decodeURIComponent(m[3]), r;
  if (op === "eq") r = String(v) === arg; else if (op === "in") r = arg.replace(/^\(|\)$/g, "").split(",").map(decodeURIComponent).indexOf(String(v)) !== -1;
  else if (op === "gte") r = String(v) >= arg; else r = String(v) < arg;
  return neg ? !r : r;
}
function query(table, qs) {
  var rows = T[table].slice();
  qs.forEach(function (v, k) { if (["select", "order", "limit", "on_conflict"].indexOf(k) === -1) rows = rows.filter(function (r) { return match(r, k, v); }); });
  var ord = qs.get("order"); if (ord) { var p = ord.split(",")[0].split("."); rows.sort(function (a, b) { return (a[p[0]] > b[p[0]] ? 1 : -1) * (p[1] === "desc" ? -1 : 1); }); }
  if (qs.get("limit")) rows = rows.slice(0, Number(qs.get("limit")));
  return rows;
}
function jr(status, body) { return { ok: status < 300, status: status, text: async function () { return body == null ? "" : JSON.stringify(body); }, json: async function () { return body; } }; }
function err(msg) { return jr(400, { message: msg }); }
var RPC = {
  fd_reserve_stock: function (a) {
    var need = {}; a.p_items.forEach(function (i) { need[i.sku] = (need[i.sku] || 0) + i.qty; });
    for (var s in need) { var inv = T.inventory.filter(function (x) { return x.sku === s; })[0]; if (inv && inv.stock - inv.reserved < need[s]) return err("OUT_OF_STOCK:" + s); }
    for (var s2 in need) { var i2 = T.inventory.filter(function (x) { return x.sku === s2; })[0]; if (i2) i2.reserved += need[s2]; }
    return jr(200, null);
  },
  fd_release_stock: function (a) { a.p_items.forEach(function (i) { var x = T.inventory.filter(function (y) { return y.sku === i.sku; })[0]; if (x) x.reserved = Math.max(0, x.reserved - i.qty); }); return jr(200, null); },
  fd_claim_usage: function (a) {
    var o = T.dealer_orders.filter(function (x) { return x.id === a.p_order; })[0], sn = o.snapshot;
    if (sn.coupon && sn.coupon.valid) { var c = T.coupons.filter(function (x) { return x.id === sn.coupon.id; })[0]; if (c.max_uses != null && c.used_count >= c.max_uses) return err("COUPON_LIMIT"); c.used_count++; T.coupon_usage.push({ id: uid(), coupon_id: c.id, dealer_id: o.dealer_id, order_id: o.id, discount_paise: sn.coupon.discountP }); }
    for (var k = 0; k < (sn.schemes || []).length; k++) { var s = T.schemes.filter(function (x) { return x.id === sn.schemes[k].id; })[0]; if (s.max_uses != null && s.used_count >= s.max_uses) return err("SCHEME_LIMIT"); s.used_count++; T.scheme_usage.push({ id: uid(), scheme_id: s.id, dealer_id: o.dealer_id, order_id: o.id, benefit_paise: sn.schemes[k].benefitP }); }
    return jr(200, null);
  },
  fd_credit_charge: function (a) {
    var o = T.dealer_orders.filter(function (x) { return x.id === a.p_order; })[0], d = T.dealers.filter(function (x) { return x.id === o.dealer_id; })[0];
    if (!d.allow_credit) return err("CREDIT_DISABLED");
    var owed = T.credit_ledger.filter(function (x) { return x.dealer_id === d.id; }).reduce(function (s, x) { return s + x.amount_paise; }, 0);
    if (owed + o.total_paise > d.credit_limit_paise) return err("CREDIT_LIMIT");
    T.credit_ledger.push({ id: uid(), dealer_id: d.id, kind: "order", amount_paise: o.total_paise, order_id: o.id, due_date: "2026-07-15" }); return jr(200, null);
  },
  fd_confirm_order: function (a) {
    var o = T.dealer_orders.filter(function (x) { return x.id === a.p_order; })[0];
    if (o.status !== "pending") return jr(200, o);
    if (o.stock_state === "reserved") { o.stock_items.forEach(function (i) { var x = T.inventory.filter(function (y) { return y.sku === i.sku; })[0]; if (x) { x.stock -= i.qty; x.reserved -= i.qty; T.stock_movements.push({ sku: i.sku, delta: -i.qty, reason: "order" }); } }); o.stock_state = "committed"; }
    o.status = "confirmed"; o.payment_status = o.payment_method === "credit" ? "credit" : "paid"; o.razorpay_payment_id = a.p_payment_id || o.razorpay_payment_id; o.invoice_no = o.invoice_no || "FD-INV-" + String(T.dealer_orders.filter(function (x) { return x.invoice_no; }).length + 1).padStart(6, "0"); return jr(200, o);
  },
  fd_release_order: function (a) {
    var o = T.dealer_orders.filter(function (x) { return x.id === a.p_order; })[0];
    if (o.status === "cancelled" || o.status === "returned") return jr(200, o);
    if (o.stock_state === "reserved") RPC.fd_release_stock({ p_items: o.stock_items });
    else if (o.stock_state === "committed") o.stock_items.forEach(function (i) { var x = T.inventory.filter(function (y) { return y.sku === i.sku; })[0]; if (x) x.stock += i.qty; });
    T.coupon_usage.filter(function (u) { return u.order_id === o.id; }).forEach(function (u) { T.coupons.filter(function (c) { return c.id === u.coupon_id; })[0].used_count--; });
    T.coupon_usage = T.coupon_usage.filter(function (u) { return u.order_id !== o.id; });
    T.scheme_usage.filter(function (u) { return u.order_id === o.id; }).forEach(function (u) { T.schemes.filter(function (c) { return c.id === u.scheme_id; })[0].used_count--; });
    T.scheme_usage = T.scheme_usage.filter(function (u) { return u.order_id !== o.id; });
    if (T.credit_ledger.some(function (x) { return x.order_id === o.id && x.kind === "order"; })) T.credit_ledger.push({ id: uid(), dealer_id: o.dealer_id, kind: "adjustment", amount_paise: -o.total_paise, order_id: o.id });
    o.status = a.p_status || "cancelled"; o.payment_status = a.p_payment_status || (o.payment_status === "paid" ? "refunded" : o.payment_status); o.stock_state = o.stock_state === "none" ? "none" : "released"; return jr(200, o);
  },
  fd_adjust_stock: function (a) { var x = T.inventory.filter(function (y) { return y.sku === a.p_sku; })[0]; if (!x) { x = Object.assign({ sku: a.p_sku, stock: 0 }, DEF.inventory); T.inventory.push(x); } x.stock += a.p_delta; T.stock_movements.push({ sku: a.p_sku, delta: a.p_delta, reason: a.p_reason }); return jr(200, x); }
};
global.fetch = async function (url, opts) {
  opts = opts || {}; var u = new URL(url), body = opts.body ? JSON.parse(opts.body) : undefined, method = opts.method || "GET";
  if (u.host === "api.razorpay.com") { var id = "order_" + (RZP.length + 1); RZP.push({ id: id, amount: body.amount }); return jr(200, { id: id }); }
  if (u.host === "api.resend.com") return jr(200, {});
  if (u.pathname === "/auth/v1/user") { var tok = (opts.headers.Authorization || "").replace("Bearer ", ""); if (!/^tok-/.test(tok)) return jr(401, {}); return jr(200, { id: tok.slice(4), email: tok.slice(4) + "@x.test" }); }
  var m = /^\/rest\/v1\/(.+)$/.exec(u.pathname); if (!m) return jr(404, {});
  if (m[1].indexOf("rpc/") === 0) return RPC[m[1].slice(4)](body);
  var table = m[1];
  if (method === "GET") return jr(200, JSON.parse(JSON.stringify(query(table, u.searchParams))));
  if (method === "POST") {
    var rows = [].concat(body).map(function (r) {
      var row = Object.assign({ id: uid(), created_at: new Date().toISOString() }, DEF[table] || {}, r);
      if (table === "dealer_orders") row.number = ++SEQ.dealer_orders; if (table === "dealers") row.code = ++SEQ.dealers;
      if (table === "app_settings") { T.app_settings = T.app_settings.filter(function (x) { return x.key !== row.key; }); }
      if (table === "coupons" && T.coupons.some(function (c) { return c.code === row.code; })) throw Object.assign(new Error("dup"), { dup: true });
      T[table].push(row); return row;
    });
    return jr(201, rows);
  }
  if (method === "PATCH") {
    var same = function (x, r) { return r.id !== undefined ? x.id === r.id : x.sku === r.sku; };
    var hit = query(table, u.searchParams), real = hit.map(function (r) { return T[table].filter(function (x) { return same(x, r); })[0]; });
    real.forEach(function (r) { Object.assign(r, body); }); return jr(200, JSON.parse(JSON.stringify(real)));
  }
  if (method === "DELETE") { var del = query(table, u.searchParams).map(function (r) { return r.id; }); T[table] = T[table].filter(function (r) { return del.indexOf(r.id) === -1; }); return jr(200, []); }
};
process.env.SUPABASE_URL = "https://sb.test"; process.env.SUPABASE_ANON_KEY = "anon"; process.env.SUPABASE_SERVICE_ROLE_KEY = "svc";
process.env.RAZORPAY_KEY_ID = "rzp_test_x"; process.env.RAZORPAY_KEY_SECRET = "sekret"; process.env.RAZORPAY_WEBHOOK_SECRET = "whs";
process.env.ADMIN_PASSWORD_HASH = crypto.createHash("sha256").update("pw").digest("hex");

module.exports = { get T() { return T; }, reset: reset, RZP: function () { return RZP; }, jr: jr, uid: uid, realFetch: function () { return global.fetch; } };

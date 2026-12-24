// Shared dealer-commerce helpers: loads everything the pricing engine needs, maps orders for display.
"use strict";
var lib = require("./_lib");
var P = require("./_pricing");

var ORDER_STATUSES = ["pending", "confirmed", "processing", "packed", "dispatched", "shipped", "delivered", "cancelled", "returned"];
var COUNTED = "status=not.in.(cancelled,returned,pending)";

function rpc(name, args) { return lib.db("POST", "rpc/" + name, args || {}); }
function inList(ids) { return "in.(" + ids.map(encodeURIComponent).join(",") + ")"; }

async function loadSettings() {
  var rows = await lib.db("GET", "app_settings?select=key,value");
  var out = { pricing: {}, company: {}, notifications: {} };
  (rows || []).forEach(function (r) { out[r.key] = r.value || {}; });
  return out;
}

async function getDealerByUser(userId) {
  var rows = await lib.db("GET", "dealers?select=*&user_id=" + lib.eq(userId));
  return (rows && rows[0]) || null;
}

// Everything the engine needs, fetched fresh for each quote. Prices, rules, schemes, coupons and
// stock are always read on the server.
async function loadContext(req, dealer, opts) {
  opts = opts || {};
  var catalog = await lib.loadCatalog(req);
  var settingsAll = await loadSettings();
  var jobs = [
    lib.db("GET", "price_rules?select=*&active=eq.true"),
    lib.db("GET", "schemes?select=*&active=eq.true"),
    lib.db("GET", "inventory?select=sku,stock,reserved"),
    dealer.category_id ? lib.db("GET", "dealer_categories?select=*&id=" + lib.eq(dealer.category_id)) : Promise.resolve([]),
    lib.db("GET", "coupon_usage?select=coupon_id&dealer_id=" + lib.eq(dealer.id)),
    lib.db("GET", "scheme_usage?select=scheme_id&dealer_id=" + lib.eq(dealer.id)),
    lib.db("GET", "dealer_orders?select=id&limit=1&" + COUNTED + "&dealer_id=" + lib.eq(dealer.id))
  ];
  if (opts.couponCode) jobs.push(lib.db("GET", "coupons?select=*&active=eq.true&code=" + lib.eq(String(opts.couponCode).trim().toUpperCase())));
  var r = await Promise.all(jobs);
  var tally = function (rows, key) { var m = {}; (rows || []).forEach(function (x) { m[x[key]] = (m[x[key]] || 0) + 1; }); return m; };
  var stock = {};
  (r[2] || []).forEach(function (i) { stock[i.sku] = i.stock - i.reserved; });
  return {
    catalog: catalog, skus: P.buildSkus(catalog), settings: settingsAll.pricing, company: settingsAll.company, notifySettings: settingsAll.notifications,
    dealer: dealer, category: (r[3] && r[3][0]) || null,
    rules: r[0] || [], schemes: r[1] || [], coupons: r[7] || [],
    stock: opts.ignoreStock ? null : stock,
    usage: { couponByDealer: tally(r[4], "coupon_id"), schemeByDealer: tally(r[5], "scheme_id"), dealerOrderCount: (r[6] || []).length }
  };
}

function snapshotOf(q, dealer, category, ctx) {
  var s = JSON.parse(JSON.stringify(q));
  s.version = 1;
  s.createdAt = new Date().toISOString();
  s.dealer = { id: dealer.id, code: dealer.code, business_name: dealer.business_name, gst_number: dealer.gst_number || "", category: category ? category.name : "", categoryId: dealer.category_id || null, discount_pct: dealer.discount_pct };
  s.pricingSettings = P.mergeSettings(ctx.settings);
  return s;
}

function mapDealerOrder(o, withSnapshot) {
  var out = {
    id: o.id, number: o.number, status: o.status, payment_status: o.payment_status, payment_method: o.payment_method,
    items: P.present(o.items || []), free_items: P.present(o.free_items || []),
    subtotal: lib.rupees(o.subtotal_paise), discount: lib.rupees(o.discount_paise), taxable: lib.rupees(o.taxable_paise),
    gst: lib.rupees(o.gst_paise), shipping: lib.rupees(o.shipping_paise), total: lib.rupees(o.total_paise),
    coupon_code: o.coupon_code || "", address: o.address || null, invoice_no: o.invoice_no || "", tracking: o.tracking || "",
    created_at: o.created_at, paid_at: o.paid_at || null
  };
  if (withSnapshot) out.snapshot = P.present(o.snapshot || {});
  return out;
}

function mapDealer(d, cat, ledgerSum) {
  var owed = Number(ledgerSum || 0);
  return {
    id: d.id, code: d.code, business_name: d.business_name, contact_name: d.contact_name || "", phone: d.phone || "", email: d.email || "",
    gst_number: d.gst_number || "", billing_address: d.billing_address || null, shipping_address: d.shipping_address || null,
    status: d.status, category_id: d.category_id || null, category: cat ? cat.name : "", discount_pct: d.discount_pct,
    allow_credit: !!d.allow_credit, credit_limit: lib.rupees(d.credit_limit_paise), credit_days: d.credit_days || 0,
    outstanding: lib.rupees(owed), available_credit: d.allow_credit ? lib.rupees(Math.max(0, Number(d.credit_limit_paise || 0) - owed)) : 0,
    notes: d.notes || "", created_at: d.created_at, approved_at: d.approved_at || null
  };
}
async function outstandingOf(dealerId) {
  var rows = await lib.db("GET", "credit_ledger?select=amount_paise&dealer_id=" + lib.eq(dealerId));
  return (rows || []).reduce(function (a, r) { return a + Number(r.amount_paise || 0); }, 0);
}

var GST_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

module.exports = {
  ORDER_STATUSES: ORDER_STATUSES, rpc: rpc, inList: inList, loadSettings: loadSettings, getDealerByUser: getDealerByUser,
  loadContext: loadContext, snapshotOf: snapshotOf, mapDealerOrder: mapDealerOrder, mapDealer: mapDealer, outstandingOf: outstandingOf, GST_RE: GST_RE
};

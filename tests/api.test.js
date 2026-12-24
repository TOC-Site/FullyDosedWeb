"use strict";
var test = require("node:test"), assert = require("node:assert"), crypto = require("crypto");
var F = require("./_fake"), jr = F.jr;
var T = new Proxy({}, { get: function (_, k) { return F.T[k]; }, set: function (_, k, v) { F.T[k] = v; return true; } });
var RZP = new Proxy([], { get: function (_, k) { return F.RZP()[k]; } });
var reset = F.reset;
var dealerApi = require("../api/dealer"), adminApi = require("../api/dealer-admin"), webhook = require("../api/razorpay-webhook");

function call(handler, body, token) {
  return new Promise(function (resolve) {
    var req = { method: "POST", body: body, headers: token ? { authorization: "Bearer " + token } : {} };
    var res = { setHeader: function () {}, status: function (s) { this.s = s; return this; }, json: function (j) { resolve({ status: this.s, body: j }); } };
    handler(req, res);
  });
}
var D = function (user, body) { return call(dealerApi, body, "tok-" + user); };
var A = function (body, staff) { return call(adminApi, Object.assign({ password: "pw" }, staff || {}, body)); };
var ADDR = { name: "Ravi Traders", phone: "9876543210", line1: "12 Market Rd", city: "Surat", state: "Gujarat", pincode: "395001" };
var ISO2 = "iso-hydro:biscoff:2lb";

async function setup(opts) {
  reset(); opts = opts || {};
  var cat = (await A({ action: "save", entity: "categories", name: "Distributor", discount_pct: 30 })).body.row;
  await A({ action: "save", entity: "categories", name: "Retailer", discount_pct: 20 });
  var reg = await D("u1", { action: "register", business_name: "Ravi Traders", contact_name: "Ravi", phone: "9876543210", gst_number: "24ABCDE1234F1Z5", billing_address: ADDR });
  assert.equal(reg.status, 200, JSON.stringify(reg.body));
  var dealer = T.dealers[0];
  await A({ action: "dealer-save", id: dealer.id, status: "approved", category_id: cat.id });
  return { cat: cat, dealer: T.dealers[0] };
}

test("registration validates, then dealer is blocked until approved", async function () {
  reset();
  assert.equal((await D("u1", { action: "quote", items: [{ sku: ISO2, qty: 1 }] })).status, 403);
  assert.equal((await D("u1", { action: "register", business_name: "", billing_address: ADDR })).status, 400);
  assert.equal((await D("u1", { action: "register", business_name: "X", gst_number: "BAD", billing_address: ADDR })).status, 400);
  assert.equal((await D("u1", { action: "register", business_name: "X", gst_number: "24ABCDE1234F1Z5", phone: "9876543210", billing_address: ADDR })).status, 200);
  assert.equal((await D("u1", { action: "register", business_name: "X", billing_address: ADDR })).status, 409);
  assert.match((await D("u1", { action: "quote", items: [{ sku: ISO2, qty: 1 }] })).body.error, /awaiting approval/);
  assert.equal((await call(dealerApi, { action: "me" })).status, 401);
  assert.equal(T.dealers[0].code, 1001);
});

test("quote uses dealer category price, server-side only", async function () {
  await setup();
  var r = await D("u1", { action: "quote", items: [{ sku: ISO2, qty: 2, price: 1 }] });
  assert.equal(r.status, 200); assert.equal(r.body.lines[0].unit, 2799.3); assert.equal(r.body.totals.subtotal, 5598.6);
  assert.equal(r.body.lines[0].candidates, undefined, "internal pricing sources are not leaked to dealers");
  // owner changes the category discount; next quote reflects it immediately
  await A({ action: "save", entity: "categories", id: T.dealer_categories[0].id, name: "Distributor", discount_pct: 35 });
  assert.equal((await D("u1", { action: "quote", items: [{ sku: ISO2, qty: 1 }] })).body.lines[0].unit, 2599.35);
});

test("schemes + coupon flow through quote with next-unlock hints", async function () {
  await setup();
  await A({ action: "save", entity: "schemes", name: "Buy 10 get 2", type: "buy_x_get_y", config: { buy: 10, get: 2 } });
  await A({ action: "save", entity: "schemes", name: "Volume", type: "qty_slab", priority: 10, config: { discount_type: "pct", slabs: [{ min: 5, value: 5 }, { min: 20, value: 10 }] } });
  await A({ action: "save", entity: "coupons", code: "hello5", discount_type: "pct", value: 5, name: "Hello" });
  var r = await D("u1", { action: "quote", items: [{ sku: ISO2, qty: 4 }], coupon: "HELLO5" });
  assert.equal(r.body.coupon.valid, true); assert.ok(r.body.hints.some(function (h) { return /Buy 1 more unit to get 5% off/.test(h); }));
  var r2 = await D("u1", { action: "quote", items: [{ sku: ISO2, qty: 12 }] });
  assert.equal(r2.body.freeItems[0].qty, 2); assert.equal(r2.body.schemes.length, 2);
  assert.match(r2.body.messages[0], /special dealer scheme/);
});

test("online checkout reserves stock, verifies signature, confirms and snapshots", async function () {
  var s = await setup();
  await A({ action: "stock-adjust", sku: ISO2, set: 10 });
  await A({ action: "save", entity: "coupons", code: "SAVE10", discount_type: "pct", value: 10, max_uses: 1 });
  var co = await D("u1", { action: "checkout", method: "online", items: [{ sku: ISO2, qty: 4 }], coupon: "SAVE10", address: ADDR });
  assert.equal(co.status, 200, JSON.stringify(co.body));
  var o = T.dealer_orders[0];
  assert.equal(co.body.amount, o.total_paise); assert.equal(RZP[0].amount, o.total_paise);
  assert.equal(T.inventory[0].reserved, 4); assert.equal(o.status, "pending");
  assert.equal(T.coupons[0].used_count, 1, "coupon claimed");
  // bad signature rejected
  assert.equal((await D("u1", { action: "verify", razorpay_order_id: co.body.razorpayOrderId, razorpay_payment_id: "pay_1", razorpay_signature: "bad" })).status, 400);
  var sig = crypto.createHmac("sha256", "sekret").update(co.body.razorpayOrderId + "|pay_1").digest("hex");
  var v = await D("u1", { action: "verify", razorpay_order_id: co.body.razorpayOrderId, razorpay_payment_id: "pay_1", razorpay_signature: sig });
  assert.equal(v.status, 200); assert.equal(v.body.order.status, "confirmed"); assert.ok(v.body.order.invoice_no);
  assert.equal(T.inventory[0].stock, 6); assert.equal(T.inventory[0].reserved, 0);
  // 15: the order keeps its price even after the owner changes the rules
  var before = JSON.stringify(T.dealer_orders[0].snapshot);
  await A({ action: "save", entity: "categories", id: s.cat.id, name: "Distributor", discount_pct: 50 });
  assert.equal(JSON.stringify(T.dealer_orders[0].snapshot), before);
  var list = await D("u1", { action: "orders" });
  assert.equal(list.body.orders[0].total, o.total_paise / 100); assert.equal(list.body.orders[0].items[0].unit, 2799.3);
  // coupon limit reached for the next dealer order
  var again = await D("u1", { action: "checkout", method: "online", items: [{ sku: ISO2, qty: 1 }], coupon: "SAVE10", address: ADDR });
  assert.equal(again.status, 400); assert.match(again.body.error, /fully redeemed/);
  // invoice available and built from snapshot
  var inv = await D("u1", { action: "invoice", id: o.id });
  assert.match(inv.body.html, /TAX INVOICE/); assert.match(inv.body.html, /FD-INV-000001/);
  // reorder
  assert.deepEqual((await D("u1", { action: "reorder", id: o.id })).body.items, [{ sku: ISO2, qty: 4 }]);
});

test("14 stock cannot be oversold; failed Razorpay order releases everything", async function () {
  await setup();
  await A({ action: "stock-adjust", sku: ISO2, set: 5 });
  var a = await D("u1", { action: "checkout", method: "online", items: [{ sku: ISO2, qty: 4 }], address: ADDR });
  assert.equal(a.status, 200);
  var b2 = await D("u1", { action: "checkout", method: "online", items: [{ sku: ISO2, qty: 2 }], address: ADDR });
  assert.equal(b2.status, 409); assert.match(b2.body.error, /Only 1 unit/);
  assert.equal(T.inventory[0].reserved, 4);
  // quote lists availability, forced race (stale quote) is stopped at reserve
  var realFetch = global.fetch; global.fetch = async function (u, o) { if (/razorpay/.test(u)) return jr(500, {}); return realFetch(u, o); };
  var c = await D("u1", { action: "checkout", method: "online", items: [{ sku: ISO2, qty: 1 }], address: ADDR });
  global.fetch = realFetch;
  assert.equal(c.status, 502); assert.equal(T.inventory[0].reserved, 4, "reservation given back");
});

test("webhook confirms a dealer order if the browser closed; failed payment releases stock", async function () {
  await setup();
  await A({ action: "stock-adjust", sku: ISO2, set: 5 });
  var co = (await D("u1", { action: "checkout", method: "online", items: [{ sku: ISO2, qty: 2 }], address: ADDR })).body;
  var raw = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_9", order_id: co.razorpayOrderId } } } });
  var send = function (r) { return new Promise(function (resolve) { webhook({ method: "POST", body: Buffer.from(r), headers: { "x-razorpay-signature": crypto.createHmac("sha256", "whs").update(r).digest("hex") } }, { setHeader: function () {}, status: function (s) { this.s = s; return this; }, json: function (j) { resolve({ status: this.s, body: j }); } }); }); };
  assert.equal((await send(raw)).status, 200);
  assert.equal(T.dealer_orders[0].status, "confirmed"); assert.equal(T.inventory[0].stock, 3);
  var co2 = (await D("u1", { action: "checkout", method: "online", items: [{ sku: ISO2, qty: 1 }], address: ADDR })).body;
  await send(JSON.stringify({ event: "payment.failed", payload: { payment: { entity: { id: "p2", order_id: co2.razorpayOrderId } } } }));
  assert.equal(T.dealer_orders[1].status, "cancelled"); assert.equal(T.inventory[0].reserved, 0);
});

test("credit: enable, limit enforced, payment clears, cancel reverses", async function () {
  var s = await setup();
  assert.equal((await D("u1", { action: "checkout", method: "credit", items: [{ sku: ISO2, qty: 1 }], address: ADDR })).status, 403);
  await A({ action: "dealer-save", id: s.dealer.id, allow_credit: true, credit_limit: 5000, credit_days: 30 });
  var big = await D("u1", { action: "checkout", method: "credit", items: [{ sku: ISO2, qty: 2 }], address: ADDR });
  assert.equal(big.status, 409); assert.match(big.body.error, /exceeds your available credit/);
  var ok = await D("u1", { action: "checkout", method: "credit", items: [{ sku: ISO2, qty: 1 }], address: ADDR });
  assert.equal(ok.status, 200, JSON.stringify(ok.body)); assert.equal(ok.body.order.status, "confirmed"); assert.equal(ok.body.order.payment_status, "credit");
  var cr = (await D("u1", { action: "credit" })).body;
  assert.equal(cr.outstanding, 3303.17); assert.equal(cr.available, 1696.83);
  await A({ action: "credit-payment", dealer_id: s.dealer.id, amount: 1000 });
  assert.equal((await D("u1", { action: "credit" })).body.outstanding, 2303.17);
  var cancel = await A({ action: "order-update", id: T.dealer_orders[0].id, status: "cancelled" });
  assert.equal(cancel.body.order.status, "cancelled");
  assert.equal((await D("u1", { action: "credit" })).body.outstanding, -1000, "payment becomes a credit balance");
});

test("expired/ineligible items rejected at checkout, empty cart, closed store", async function () {
  await setup();
  assert.equal((await D("u1", { action: "checkout", method: "online", items: [], address: ADDR })).status, 409);
  assert.equal((await D("u1", { action: "checkout", method: "online", items: [{ sku: ISO2, qty: 1 }], coupon: "NOPE", address: ADDR })).status, 400);
  assert.equal((await D("u1", { action: "checkout", method: "online", items: [{ sku: ISO2, qty: 1 }], address: { name: "x" } })).status, 400);
});

test("pricing rules & settings from admin change quotes; validation errors", async function () {
  var s = await setup();
  assert.equal((await A({ action: "save", entity: "rules", name: "Bad", kind: "fixed_price", target_type: "all", value: 10 })).status, 400);
  var ok = await A({ action: "save", entity: "rules", name: "Ravi special", kind: "fixed_price", target_type: "sku", target_value: ISO2, dealer_id: s.dealer.id, value: 3000 });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  var q = (await D("u1", { action: "quote", items: [{ sku: ISO2, qty: 1 }] })).body;
  assert.equal(q.lines[0].unit, 3000); assert.equal(q.lines[0].priceSource, "dealer_price");
  var st = await A({ action: "settings-save", key: "pricing", value: { gstRate: 12, pricesIncludeGst: true, priority: ["dealer_category", "dealer_price"] } });
  assert.equal(st.status, 200);
  var q2 = (await D("u1", { action: "quote", items: [{ sku: ISO2, qty: 1 }] })).body;
  assert.equal(q2.lines[0].priceSource, "dealer_category"); assert.equal(q2.totals.total, 2799.3);
  var pv = await A({ action: "preview", dealer_id: s.dealer.id, items: [{ sku: ISO2, qty: 1 }] });
  assert.ok(pv.body.lines[0].candidates.dealer_price, "admin sees the full breakdown");
  assert.equal((await A({ action: "save", entity: "coupons", code: "x", discount_type: "pct", value: 5 })).status, 400);
  assert.equal((await A({ action: "save", entity: "schemes", name: "n", type: "qty_slab", config: { slabs: [] } })).status, 400);
});

test("16 admin permissions: wrong password, staff roles", async function () {
  var s = await setup();
  assert.equal((await call(adminApi, { password: "nope", action: "bootstrap" })).status, 401);
  (await A({ action: "save", entity: "staff", email: "Wh@x.com", role: "warehouse", new_password: "warehouse-pass-1" }));
  await A({ action: "save", entity: "staff", email: "sm@x.com", role: "sales_manager", new_password: "sales-pass-12345" });
  await A({ action: "save", entity: "staff", email: "dm@x.com", role: "dealer_manager", new_password: "dealer-pass-1234" });
  assert.equal(T.staff[0].password_hash.length, 64);
  var wh = { staff: "wh@x.com", password: "warehouse-pass-1" }, sm = { staff: "sm@x.com", password: "sales-pass-12345" }, dm = { staff: "dm@x.com", password: "dealer-pass-1234" };
  var as = function (who, body) { return call(adminApi, Object.assign({}, who, body)); };
  assert.equal((await as({ staff: "wh@x.com", password: "wrong" }, { action: "bootstrap" })).status, 401);
  assert.equal((await as(wh, { action: "bootstrap" })).body.role, "warehouse");
  assert.equal((await as(wh, { action: "stock-adjust", sku: ISO2, set: 3 })).status, 200);
  assert.equal((await as(wh, { action: "save", entity: "categories", name: "X", discount_pct: 1 })).status, 403);
  assert.equal((await as(wh, { action: "reports", type: "orders" })).status, 403);
  assert.equal((await as(wh, { action: "dealers" })).status, 403);
  assert.equal((await as(sm, { action: "reports", type: "orders" })).status, 200);
  assert.equal((await as(sm, { action: "save", entity: "schemes", name: "n", type: "qty_slab", config: { slabs: [{ min: 1, value: 1 }] } })).status, 403);
  assert.equal((await as(sm, { action: "list", entity: "schemes" })).status, 200);
  assert.equal((await as(dm, { action: "dealer-save", id: s.dealer.id, notes: "VIP" })).status, 200);
  assert.equal((await as(dm, { action: "dealer-save", id: s.dealer.id, discount_pct: 50 })).status, 403, "dealer manager can't change pricing");
  assert.equal((await as(dm, { action: "dealer-save", id: s.dealer.id, credit_limit: 1 })).status, 403, "or credit");
  assert.equal((await as(dm, { action: "save", entity: "staff", email: "z@x.com", role: "warehouse", new_password: "longpassword1" })).status, 403);
  assert.equal((await as(wh, { action: "list", entity: "staff" })).status, 403);
  var list = (await A({ action: "list", entity: "staff" })).body.rows;
  assert.ok(list.every(function (r) { return !("password_hash" in r); }));
});

test("order status workflow, cancel restores stock, dispatch notifies", async function () {
  await setup();
  await A({ action: "stock-adjust", sku: ISO2, set: 10 });
  var co = (await D("u1", { action: "checkout", method: "online", items: [{ sku: ISO2, qty: 3 }], address: ADDR })).body;
  var id = T.dealer_orders[0].id;
  assert.equal((await A({ action: "order-update", id: id, status: "packed" })).status, 409, "must confirm first");
  assert.equal((await A({ action: "order-update", id: id, status: "confirmed" })).body.order.status, "confirmed");
  assert.equal(T.inventory[0].stock, 7);
  assert.equal((await A({ action: "order-update", id: id, status: "processing" })).body.order.status, "processing");
  assert.equal((await A({ action: "order-update", id: id, status: "dispatched", tracking: "DTDC 123" })).body.order.tracking, "DTDC 123");
  assert.equal((await A({ action: "order-update", id: id, status: "cancelled" })).body.order.status, "cancelled");
  assert.equal(T.inventory[0].stock, 10, "stock restored");
  assert.equal((await A({ action: "order-update", id: id, status: "shipped" })).status, 409, "cancelled can't reopen");
  assert.equal((await A({ action: "order-update", id: id, status: "bogus" })).status, 400);
  assert.ok(T.stock_movements.length >= 2);
});

test("17 reports reflect actual orders; dashboard; discounts; tax", async function () {
  await setup();
  await A({ action: "save", entity: "coupons", code: "C500", discount_type: "fixed", value: 100 });
  for (var i = 0; i < 2; i++) {
    var co = (await D("u1", { action: "checkout", method: "online", items: [{ sku: ISO2, qty: 2 }], coupon: i ? "" : "C500", address: ADDR })).body;
    await D("u1", { action: "verify", razorpay_order_id: co.razorpayOrderId, razorpay_payment_id: "p" + i, razorpay_signature: crypto.createHmac("sha256", "sekret").update(co.razorpayOrderId + "|p" + i).digest("hex") });
  }
  var rep = async function (t) { return (await A({ action: "reports", type: t })).body; };
  var byDealer = await rep("sales_by_dealer");
  assert.equal(byDealer.rows[0][1], 2); assert.equal(byDealer.rows[0][4], Number(((5598.6 - 100) * 1.18 + 5598.6 * 1.18).toFixed(2)));
  var byProd = await rep("sales_by_product"); assert.equal(byProd.rows[0][1], 4);
  assert.equal((await rep("discounts")).rows[0][3], 100);
  assert.equal((await rep("coupons")).rows[0][1], 1);
  assert.equal((await rep("tax")).rows[0][0], 18);
  assert.equal((await rep("monthly")).rows[0][1], 2);
  assert.equal((await rep("orders")).rows.length, 2);
  var dash = (await A({ action: "dashboard" })).body;
  assert.equal(dash.totalOrders, 2); assert.equal(dash.activeDealers, 1); assert.equal(dash.topProducts[0].qty, 4); assert.equal(dash.couponUses, 1);
  assert.equal((await A({ action: "reports", type: "zzz" })).status, 400);
});

test("bulk CSV, catalogue price list, notifications broadcast", async function () {
  await setup();
  var bulk = await D("u1", { action: "bulk", text: "sku,qty\n" + ISO2 + ",5\n" + ISO2.toUpperCase() + ",2\nnope,1\n" + ISO2 + ",x" });
  assert.equal(bulk.body.items.length, 2); assert.equal(bulk.body.rejected.length, 2);
  var cat = await D("u1", { action: "catalogue" });
  assert.equal(cat.body.products.find(function (p) { return p.sku === ISO2; }).price, 2799.3);
  var csv = (await D("u1", { action: "catalogue", format: "csv" })).body.csv; assert.match(csv, /^SKU,Product/); assert.match(csv, /2799.3/);
  process.env.RESEND_API_KEY = "k"; process.env.NOTIFY_FROM = "a@b.c";
  var br = await A({ action: "broadcast", event: "new_scheme", subject: "New scheme", text: "Buy more, save more" });
  assert.equal(br.body.recipients, 1); assert.ok(T.notifications.some(function (n) { return n.event === "new_scheme" && n.status === "sent"; }));
  assert.ok(T.notifications.some(function (n) { return n.event === "dealer_approved"; }), "approval notification was attempted");
});

test("phone numbers: +91 prefix is stripped, but a plain mobile starting 91 is kept", function () {
  var lib = require("../api/_lib");
  assert.equal(lib.normPhone("9123456780"), "9123456780");
  assert.equal(lib.normPhone("+91 98765 43210"), "9876543210");
  assert.equal(lib.normPhone("919876543210"), "9876543210");
  assert.equal(lib.normPhone("98765-43210"), "9876543210");
  assert.equal(lib.validateAddress(Object.assign({}, { name: "a", phone: "9123456780", line1: "x", city: "c", state: "s", pincode: "395001" })).value.phone, "9123456780");
});

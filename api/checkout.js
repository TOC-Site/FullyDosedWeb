// Creates a pending order (prices resolved server-side) and a Razorpay order.
"use strict";
var lib = require("./_lib");

module.exports = async function (req, res) {
  if (req.method !== "POST") return lib.fail(res, 405, "Method not allowed");
  var user = await lib.requireUser(req, res, ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET"]);
  if (!user) return;

  var body = lib.readBody(req);
  var addr = lib.validateAddress(body.address);
  if (addr.error) return lib.fail(res, 400, addr.error);

  var catalog;
  try { catalog = await lib.loadCatalog(req); } catch (e) { return lib.fail(res, 500, "Couldn't load the product catalog. Please try again."); }
  if (catalog.status !== "available") return lib.fail(res, 409, "Checkout isn't open yet.");

  var priced = lib.priceCart(catalog, body.items);
  if (!priced.ok) return lib.fail(res, priced.status, priced.error);

  var order;
  try {
    var rows = await lib.db("POST", "orders", {
      user_id: user.id,
      customer_email: user.email,
      status: "pending",
      items: priced.items,
      subtotal_paise: priced.subtotal_paise,
      shipping_paise: priced.shipping_paise,
      total_paise: priced.total_paise,
      currency: "INR",
      address: addr.value
    });
    order = rows && rows[0];
    if (!order) throw new Error("no order");
  } catch (e) {
    return lib.fail(res, 500, "Couldn't create your order. Please try again.");
  }

  var rp;
  try {
    var auth = Buffer.from(process.env.RAZORPAY_KEY_ID + ":" + process.env.RAZORPAY_KEY_SECRET).toString("base64");
    var r = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: { Authorization: "Basic " + auth, "Content-Type": "application/json" },
      body: JSON.stringify({ amount: priced.total_paise, currency: "INR", receipt: "FD-" + order.number, notes: { order_id: order.id } })
    });
    rp = await r.json();
    if (!r.ok || !rp || !rp.id) throw new Error("razorpay");
  } catch (e) {
    try { await lib.db("PATCH", "orders?id=" + lib.eq(order.id), { status: "failed", updated_at: new Date().toISOString() }); } catch (e2) {}
    return lib.fail(res, 502, "The payment provider couldn't start this payment. Please try again in a moment.");
  }

  try {
    await lib.db("PATCH", "orders?id=" + lib.eq(order.id), { razorpay_order_id: rp.id, updated_at: new Date().toISOString() });
  } catch (e) {
    return lib.fail(res, 500, "Couldn't create your order. Please try again.");
  }

  if (body.saveAddress) { try { await lib.saveDefaultAddress(user.id, addr.value); } catch (e) {} }

  lib.send(res, 200, {
    orderId: order.id,
    number: order.number,
    razorpayOrderId: rp.id,
    amount: priced.total_paise,
    currency: "INR",
    total: lib.rupees(priced.total_paise),
    keyId: process.env.RAZORPAY_KEY_ID
  });
};

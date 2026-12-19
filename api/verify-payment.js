// Verifies the Razorpay checkout signature and marks the order paid (idempotent).
"use strict";
var lib = require("./_lib");

module.exports = async function (req, res) {
  if (req.method !== "POST") return lib.fail(res, 405, "Method not allowed");
  var user = await lib.requireUser(req, res, ["RAZORPAY_KEY_SECRET"]);
  if (!user) return;

  var b = lib.readBody(req);
  var oid = String(b.razorpay_order_id || ""), pid = String(b.razorpay_payment_id || ""), sig = String(b.razorpay_signature || "");
  if (!oid || !pid || !sig) return lib.fail(res, 400, "Payment verification failed.");
  var expected = lib.hmac(process.env.RAZORPAY_KEY_SECRET, oid + "|" + pid);
  if (!lib.safeEqual(expected, sig)) return lib.fail(res, 400, "Payment verification failed.");

  try {
    var rows = await lib.db("GET", "orders?select=*&razorpay_order_id=" + lib.eq(oid) + "&user_id=" + lib.eq(user.id));
    var order = rows && rows[0];
    if (!order) return lib.fail(res, 404, "Order not found.");
    if (lib.PAID_STATUSES.indexOf(order.status) === -1) {
      var upd = await lib.db("PATCH", "orders?id=" + lib.eq(order.id), { status: "paid", paid_at: new Date().toISOString(), razorpay_payment_id: pid, updated_at: new Date().toISOString() });
      order = (upd && upd[0]) || Object.assign({}, order, { status: "paid" });
    }
    lib.send(res, 200, { ok: true, order: { id: order.id, number: order.number, status: order.status, total: lib.rupees(order.total_paise) } });
  } catch (e) {
    lib.fail(res, 500, "Your payment went through but we couldn't confirm it yet. It will update shortly — please don't pay again.");
  }
};

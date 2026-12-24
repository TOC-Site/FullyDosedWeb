// Razorpay webhook: the source of truth when the browser closes mid-payment.
"use strict";
var lib = require("./_lib");

module.exports = async function (req, res) {
  if (req.method !== "POST") return lib.fail(res, 405, "Method not allowed");
  var secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return lib.fail(res, 500, "Webhook isn't configured on the server yet.");
  if (lib.missingEnv(["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"]).length) return lib.fail(res, 500, "The store isn't configured on the server yet.");

  var raw;
  try { raw = await lib.readRaw(req); } catch (e) { return lib.fail(res, 400, "Couldn't read the request."); }
  var sig = (req.headers && (req.headers["x-razorpay-signature"] || req.headers["X-Razorpay-Signature"])) || "";
  if (!lib.safeEqual(lib.hmac(secret, raw), sig)) return lib.fail(res, 401, "Invalid signature.");

  var evt = lib.parseJson(raw);
  var payload = evt.payload || {};
  var pay = payload.payment && payload.payment.entity;
  var ord = payload.order && payload.order.entity;
  var orderId = (pay && pay.order_id) || (ord && ord.id);

  try {
    if (orderId && (evt.event === "payment.captured" || evt.event === "order.paid" || evt.event === "payment.failed")) {
      var rows = await lib.db("GET", "orders?select=id,status&razorpay_order_id=" + lib.eq(orderId));
      var order = rows && rows[0];
      if (!order) {
        // Dealer orders live in their own table.
        var drows = await lib.db("GET", "dealer_orders?select=id,status&razorpay_order_id=" + lib.eq(orderId));
        var dorder = drows && drows[0];
        if (dorder) {
          var C = require("./_commerce");
          if (evt.event === "payment.failed") {
            if (dorder.status === "pending") await C.rpc("fd_release_order", { p_order: dorder.id, p_status: "cancelled", p_payment_status: "failed" });
          } else if (dorder.status === "pending") {
            await C.rpc("fd_confirm_order", { p_order: dorder.id, p_payment_id: (pay && pay.id) || null });
          }
        }
      }
      if (order) {
        var now = new Date().toISOString();
        if (evt.event === "payment.failed") {
          if (order.status === "pending") await lib.db("PATCH", "orders?id=" + lib.eq(order.id), { status: "failed", updated_at: now });
        } else if (order.status === "pending" || order.status === "failed") {
          var patch = { status: "paid", paid_at: now, updated_at: now };
          if (pay && pay.id) patch.razorpay_payment_id = pay.id;
          await lib.db("PATCH", "orders?id=" + lib.eq(order.id), patch);
        }
      }
    }
  } catch (e) {
    return lib.fail(res, 500, "Couldn't record the event.");
  }
  lib.send(res, 200, { ok: true });
};

module.exports.config = { api: { bodyParser: false } };

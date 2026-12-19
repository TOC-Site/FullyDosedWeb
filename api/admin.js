// Admin-only store data: orders, customers, order status updates.
"use strict";
var lib = require("./_lib");

function adminOrder(o) {
  var m = lib.mapOrder(o);
  return {
    id: m.id, number: m.number, status: m.status, subtotal: m.subtotal, shipping: m.shipping, total: m.total,
    items: m.items, address: m.address, email: o.customer_email || "", tracking: m.tracking,
    razorpay_payment_id: o.razorpay_payment_id || "", created_at: m.created_at, paid_at: m.paid_at
  };
}

module.exports = async function (req, res) {
  if (req.method !== "POST") return lib.fail(res, 405, "Method not allowed");
  var b = lib.readBody(req);
  var denied = lib.checkAdmin(b);
  if (denied) return lib.fail(res, denied.status, denied.error);
  if (lib.missingEnv(["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"]).length) return lib.fail(res, 503, "The store isn't configured on the server yet.");

  try {
    if (b.action === "orders") {
      var q = "orders?select=*&order=created_at.desc&limit=500";
      if (b.status) {
        if (lib.STATUSES.indexOf(b.status) === -1) return lib.fail(res, 400, "Unknown status.");
        q += "&status=eq." + encodeURIComponent(b.status);
      }
      var rows = await lib.db("GET", q);
      return lib.send(res, 200, { orders: (rows || []).map(adminOrder) });
    }
    if (b.action === "customers") {
      var profiles = await lib.db("GET", "profiles?select=*&order=created_at.desc&limit=1000");
      var orders = await lib.db("GET", "orders?select=user_id,total_paise,status&status=in.(paid,shipped,delivered)&limit=5000");
      var agg = {};
      (orders || []).forEach(function (o) {
        if (!o.user_id) return;
        var a = agg[o.user_id] || (agg[o.user_id] = { n: 0, p: 0 });
        a.n++; a.p += Number(o.total_paise || 0);
      });
      return lib.send(res, 200, {
        customers: (profiles || []).map(function (p) {
          var a = agg[p.id] || { n: 0, p: 0 };
          return { id: p.id, email: p.email || "", full_name: p.full_name || "", phone: p.phone || "", created_at: p.created_at, orders: a.n, spent: lib.rupees(a.p) };
        })
      });
    }
    if (b.action === "update-order") {
      if (!b.id) return lib.fail(res, 400, "Missing order id.");
      if (lib.STATUSES.indexOf(b.status) === -1) return lib.fail(res, 400, "Unknown status.");
      var tracking = String(b.tracking == null ? "" : b.tracking).trim();
      if (tracking.length > 200) return lib.fail(res, 400, "Tracking note is too long (max 200 characters).");
      var upd = await lib.db("PATCH", "orders?id=" + lib.eq(b.id), { status: b.status, tracking: tracking, updated_at: new Date().toISOString() });
      if (!upd || !upd[0]) return lib.fail(res, 404, "Order not found.");
      return lib.send(res, 200, { ok: true, order: adminOrder(upd[0]) });
    }
    return lib.fail(res, 400, "Unknown action.");
  } catch (e) {
    lib.fail(res, 500, "Something went wrong. Please try again.");
  }
};

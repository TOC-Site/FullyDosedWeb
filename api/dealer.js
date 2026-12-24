// Dealer-facing API. One endpoint, POST {action, ...}, signed-in dealers only.
// Every price, discount, scheme and coupon is computed here from server-side data.
"use strict";
var lib = require("./_lib");
var P = require("./_pricing");
var C = require("./_commerce");
var notifier = require("./_notify");
var inv = require("./_invoice");

function csvCell(v) { v = String(v == null ? "" : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }

// Parses pasted/uploaded CSV text: "sku,qty" per line (header row and blank lines are ignored).
function parseBulk(text, skus) {
  var items = [], bad = [];
  String(text || "").split(/\r?\n/).forEach(function (raw, i) {
    var line = raw.trim();
    if (!line) return;
    var parts = line.split(/[,\t;]/).map(function (x) { return x.trim().replace(/^"|"$/g, ""); });
    if (i === 0 && /^sku$/i.test(parts[0])) return;
    var qty = Number(parts[1]);
    if (!parts[0] || !Number.isInteger(qty) || qty < 1) { bad.push({ row: i + 1, text: line, reason: "Needs a SKU and a whole-number quantity." }); return; }
    var sku = skus[parts[0]] ? parts[0] : Object.keys(skus).filter(function (k) { return k.toLowerCase() === parts[0].toLowerCase(); })[0];
    if (!sku) { bad.push({ row: i + 1, text: line, reason: "Unknown SKU." }); return; }
    items.push({ sku: sku, qty: qty });
  });
  return { items: items, rejected: bad };
}

function publicQuote(q, ctx) {
  var out = P.present(q);
  delete out.stockItems;
  out.lines.forEach(function (l) { delete l.candidates; l.stock = ctx.stock && ctx.stock[l.sku] != null ? ctx.stock[l.sku] : null; });
  return out;
}

module.exports = async function (req, res) {
  if (req.method !== "POST") return lib.fail(res, 405, "Method not allowed");
  var user = await lib.requireUser(req, res);
  if (!user) return;
  var b = lib.readBody(req), action = String(b.action || "");

  try {
    var dealer = await C.getDealerByUser(user.id);

    if (action === "me") {
      if (!dealer) return lib.send(res, 200, { dealer: null });
      var cats = dealer.category_id ? await lib.db("GET", "dealer_categories?select=*&id=" + lib.eq(dealer.category_id)) : [];
      var owed = await C.outstandingOf(dealer.id);
      return lib.send(res, 200, { dealer: C.mapDealer(dealer, cats && cats[0], owed) });
    }

    if (action === "register") {
      if (dealer) return lib.fail(res, 409, dealer.status === "pending" ? "Your dealer application is already under review." : "You already have a dealer account.");
      var name = lib.cleanStr ? lib.cleanStr(b.business_name, 150) : String(b.business_name || "").trim().slice(0, 150);
      if (!name) return lib.fail(res, 400, "Enter your business name.");
      var gst = String(b.gst_number || "").trim().toUpperCase();
      if (gst && !C.GST_RE.test(gst)) return lib.fail(res, 400, "That GST number doesn't look right (15 characters, e.g. 24ABCDE1234F1Z5).");
      var bill = lib.validateAddress(b.billing_address);
      if (bill.error) return lib.fail(res, 400, "Billing address: " + bill.error);
      var ship = b.shipping_address ? lib.validateAddress(b.shipping_address) : bill;
      if (ship.error) return lib.fail(res, 400, "Shipping address: " + ship.error);
      var prof = lib.validateProfile({ phone: b.phone });
      if (prof.error) return lib.fail(res, 400, prof.error);
      var rows = await lib.db("POST", "dealers", {
        user_id: user.id, business_name: name, contact_name: String(b.contact_name || "").trim().slice(0, 100), phone: prof.value.phone,
        email: user.email, gst_number: gst || null, billing_address: bill.value, shipping_address: ship.value, status: "pending"
      });
      return lib.send(res, 200, { ok: true, dealer: C.mapDealer(rows[0], null, 0) });
    }

    // Everything below needs an approved dealer.
    if (!dealer) return lib.fail(res, 403, "Apply for a dealer account first.");
    if (dealer.status !== "approved") {
      return lib.fail(res, 403, dealer.status === "pending" ? "Your dealer application is awaiting approval." : "Your dealer account isn't active. Please contact us.");
    }

    if (action === "catalogue") {
      var ctx = await C.loadContext(req, dealer);
      var st = P.mergeSettings(ctx.settings), now = Date.now();
      var rowsOut = Object.keys(ctx.skus).map(function (sku) {
        var it = ctx.skus[sku];
        if (it.priceP == null) return null;
        var line = { sku: sku, qty: 1, mrpP: it.priceP, category: it.category, brand: it.brand };
        var pr = P.priceLine(line, Object.assign({}, ctx, { settings: st, now: now }));
        return { sku: sku, name: it.name, variant: it.variant, category: it.category, brand: it.brand, mrp: it.priceP / 100, price: pr.unitP / 100, price_label: pr.label, stock: ctx.stock && ctx.stock[sku] != null ? Math.max(0, ctx.stock[sku]) : null };
      }).filter(Boolean);
      if (b.format === "csv") {
        var head = ["SKU", "Product", "Variant", "Category", "MRP", "Your price", "In stock"];
        var csv = [head].concat(rowsOut.map(function (r) { return [r.sku, r.name, r.variant, r.category, r.mrp, r.price, r.stock == null ? "" : r.stock]; }))
          .map(function (r) { return r.map(csvCell).join(","); }).join("\n");
        return lib.send(res, 200, { csv: csv, filename: "fully-dosed-dealer-price-list.csv" });
      }
      return lib.send(res, 200, { products: rowsOut, gst: { rate: st.gstRate, included: st.pricesIncludeGst } });
    }

    if (action === "quote") {
      var qctx = await C.loadContext(req, dealer, { couponCode: b.coupon });
      var q = P.quote(Object.assign({}, qctx, { lines: b.items, couponCode: b.coupon }));
      return lib.send(res, 200, publicQuote(q, qctx));
    }

    if (action === "bulk") {
      var cat = await lib.loadCatalog(req);
      var parsed = parseBulk(b.text, P.buildSkus(cat));
      return lib.send(res, 200, parsed);
    }

    if (action === "orders") {
      var os = await lib.db("GET", "dealer_orders?select=*&order=created_at.desc&limit=100&dealer_id=" + lib.eq(dealer.id));
      return lib.send(res, 200, { orders: (os || []).filter(function (o) { return !(o.status === "cancelled" && o.payment_status !== "refunded" && o.payment_status !== "paid" && !o.invoice_no); }).map(function (o) { return C.mapDealerOrder(o); }) });
    }

    if (action === "reorder") {
      var ro = await lib.db("GET", "dealer_orders?select=items&id=" + lib.eq(b.id) + "&dealer_id=" + lib.eq(dealer.id));
      if (!ro || !ro[0]) return lib.fail(res, 404, "Order not found.");
      var cur = P.buildSkus(await lib.loadCatalog(req));
      var items = [], skipped = [];
      (ro[0].items || []).forEach(function (l) { if (cur[l.sku] && cur[l.sku].priceP != null) items.push({ sku: l.sku, qty: l.qty }); else skipped.push(l.name); });
      return lib.send(res, 200, { items: items, skipped: skipped });
    }

    if (action === "invoice") {
      var io = await lib.db("GET", "dealer_orders?select=*&id=" + lib.eq(b.id) + "&dealer_id=" + lib.eq(dealer.id));
      var o = io && io[0];
      if (!o) return lib.fail(res, 404, "Order not found.");
      if (!o.invoice_no) return lib.fail(res, 409, "The invoice is issued once the order is confirmed.");
      var settings = await C.loadSettings();
      return lib.send(res, 200, { html: inv.renderInvoice(Object.assign({}, o, { items: (o.snapshot && o.snapshot.lines) || o.items }), dealer, settings.company) });
    }

    if (action === "credit") {
      var led = await lib.db("GET", "credit_ledger?select=*&order=created_at.desc&limit=200&dealer_id=" + lib.eq(dealer.id));
      var owedP = (led || []).reduce(function (a, r) { return a + Number(r.amount_paise); }, 0);
      var dm = C.mapDealer(dealer, null, owedP);
      return lib.send(res, 200, {
        enabled: dm.allow_credit, limit: dm.credit_limit, days: dm.credit_days, outstanding: dm.outstanding, available: dm.available_credit,
        ledger: (led || []).map(function (r) { return { kind: r.kind, amount: lib.rupees(r.amount_paise), due_date: r.due_date, note: r.note || "", created_at: r.created_at }; })
      });
    }

    if (action === "checkout") {
      var method = b.method === "credit" ? "credit" : "online";
      if (method === "online" && lib.missingEnv(["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET"]).length) return lib.fail(res, 503, "Online payment isn't switched on yet.");
      var cctx = await C.loadContext(req, dealer, { couponCode: b.coupon });
      if (cctx.catalog.status !== "available") return lib.fail(res, 409, "Checkout isn't open yet.");
      var cq = P.quote(Object.assign({}, cctx, { lines: b.items, couponCode: b.coupon }));
      if (!cq.ok) return lib.fail(res, 409, cq.errors[0]);
      if (cq.couponError) return lib.fail(res, 400, cq.couponError);
      var ad = lib.validateAddress(b.address || dealer.shipping_address);
      if (ad.error) return lib.fail(res, 400, ad.error);
      if (method === "credit") {
        if (!dealer.allow_credit) return lib.fail(res, 403, "Credit isn't enabled on your account.");
        var owedNow = await C.outstandingOf(dealer.id);
        if (owedNow + cq.totals.totalP > Number(dealer.credit_limit_paise || 0)) {
          return lib.fail(res, 409, "This order exceeds your available credit (" + "₹" + (Math.max(0, Number(dealer.credit_limit_paise) - owedNow) / 100).toLocaleString("en-IN") + "). Pay online or reduce the order.");
        }
      }
      var snapshot = C.snapshotOf(cq, dealer, cctx.category, cctx);
      try { await C.rpc("fd_reserve_stock", { p_items: cq.stockItems }); }
      catch (e) {
        var m = /OUT_OF_STOCK:(.+)/.exec(e.message || "");
        if (m) return lib.fail(res, 409, "Not enough stock for " + ((cctx.skus[m[1]] && cctx.skus[m[1]].name) || m[1]) + ". Please reduce the quantity.");
        throw e;
      }
      var order;
      try {
        var created = await lib.db("POST", "dealer_orders", {
          dealer_id: dealer.id, status: "pending", payment_method: method, payment_status: "unpaid",
          items: cq.lines, free_items: cq.freeItems, stock_items: cq.stockItems, snapshot: snapshot,
          subtotal_paise: cq.totals.subtotalP, discount_paise: cq.totals.discountP, taxable_paise: cq.totals.taxableP, gst_paise: cq.totals.gstP,
          shipping_paise: cq.totals.shippingP, total_paise: cq.totals.totalP, coupon_code: cq.coupon && cq.coupon.valid ? cq.coupon.code : null,
          address: ad.value, stock_state: "reserved"
        });
        order = created && created[0];
        if (!order) throw new Error("no order");
      } catch (e) {
        try { await C.rpc("fd_release_stock", { p_items: cq.stockItems }); } catch (e2) {}
        throw e;
      }
      var undo = async function (status) { try { await C.rpc("fd_release_order", { p_order: order.id, p_status: "cancelled", p_payment_status: status || "failed" }); } catch (e) {} };
      try { await C.rpc("fd_claim_usage", { p_order: order.id }); }
      catch (e) {
        await undo();
        if (/COUPON_LIMIT/.test(e.message)) return lib.fail(res, 409, "That coupon has just reached its usage limit.");
        if (/SCHEME_LIMIT/.test(e.message)) return lib.fail(res, 409, "An offer in your cart has just reached its usage limit. Please review your cart.");
        throw e;
      }

      if (method === "credit") {
        try {
          await C.rpc("fd_credit_charge", { p_order: order.id });
          var conf = await C.rpc("fd_confirm_order", { p_order: order.id });
          order = (Array.isArray(conf) ? conf[0] : conf) || order;
        } catch (e) {
          await undo("unpaid");
          if (/CREDIT_LIMIT/.test(e.message)) return lib.fail(res, 409, "This order exceeds your available credit.");
          if (/CREDIT_DISABLED/.test(e.message)) return lib.fail(res, 403, "Credit isn't enabled on your account.");
          throw e;
        }
        await notifyOrder("order_confirmed", dealer, order, cctx.notifySettings, "confirmed");
        return lib.send(res, 200, { ok: true, order: C.mapDealerOrder(order) });
      }

      var rp;
      try {
        var auth = Buffer.from(process.env.RAZORPAY_KEY_ID + ":" + process.env.RAZORPAY_KEY_SECRET).toString("base64");
        var rr = await fetch("https://api.razorpay.com/v1/orders", {
          method: "POST", headers: { Authorization: "Basic " + auth, "Content-Type": "application/json" },
          body: JSON.stringify({ amount: cq.totals.totalP, currency: "INR", receipt: "FD-D" + order.number, notes: { dealer_order_id: order.id } })
        });
        rp = await rr.json();
        if (!rr.ok || !rp || !rp.id) throw new Error("razorpay");
        await lib.db("PATCH", "dealer_orders?id=" + lib.eq(order.id), { razorpay_order_id: rp.id, updated_at: new Date().toISOString() });
      } catch (e) {
        await undo();
        return lib.fail(res, 502, "The payment provider couldn't start this payment. Please try again in a moment.");
      }
      return lib.send(res, 200, {
        orderId: order.id, number: order.number, razorpayOrderId: rp.id, amount: cq.totals.totalP, currency: "INR",
        total: lib.rupees(cq.totals.totalP), keyId: process.env.RAZORPAY_KEY_ID
      });
    }

    if (action === "verify") {
      if (lib.missingEnv(["RAZORPAY_KEY_SECRET"]).length) return lib.fail(res, 503, "Online payment isn't switched on yet.");
      var oid = String(b.razorpay_order_id || ""), pid = String(b.razorpay_payment_id || ""), sig = String(b.razorpay_signature || "");
      if (!oid || !pid || !sig || !lib.safeEqual(lib.hmac(process.env.RAZORPAY_KEY_SECRET, oid + "|" + pid), sig)) return lib.fail(res, 400, "Payment verification failed.");
      var vo = await lib.db("GET", "dealer_orders?select=id&razorpay_order_id=" + lib.eq(oid) + "&dealer_id=" + lib.eq(dealer.id));
      if (!vo || !vo[0]) return lib.fail(res, 404, "Order not found.");
      var cf = await C.rpc("fd_confirm_order", { p_order: vo[0].id, p_payment_id: pid });
      var vorder = Array.isArray(cf) ? cf[0] : cf;
      var sAll = await C.loadSettings();
      await notifyOrder("payment_confirmed", dealer, vorder, sAll.notifications, "payment received");
      return lib.send(res, 200, { ok: true, order: C.mapDealerOrder(vorder) });
    }

    return lib.fail(res, 400, "Unknown action.");
  } catch (e) {
    lib.fail(res, 500, "Something went wrong. Please try again.");
  }
};

async function notifyOrder(event, dealer, order, notifySettings, what) {
  try {
    await notifier.notify(notifySettings, {
      event: event, dealer: dealer, subject: "Order #" + order.number + " " + what,
      text: "Hi " + (dealer.contact_name || dealer.business_name) + ",\n\nYour order #" + order.number + " (" + "₹" + (Number(order.total_paise) / 100).toLocaleString("en-IN") + ") is " + what + ".\n\nFully Dosed"
    });
  } catch (e) {}
}
module.exports.parseBulk = parseBulk;

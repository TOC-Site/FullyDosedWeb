// Tax invoice as printable HTML (use the browser's "Save as PDF"). Built from the order's stored snapshot,
// so it never changes after the fact.
"use strict";
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
function inr(p) { return "₹" + (Math.round(Number(p || 0)) / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function addr(a) { a = a || {}; return [a.name, a.line1, a.line2, [a.city, a.state, a.pincode].filter(Boolean).join(", "), a.phone ? "Phone: " + a.phone : ""].filter(Boolean).map(esc).join("<br>"); }

function renderInvoice(order, dealer, company) {
  company = company || {};
  var s = order.snapshot || {}, t = s.totals || {};
  var rows = (order.items || []).map(function (l, i) {
    return "<tr><td>" + (i + 1) + "</td><td>" + esc(l.name) + "<br><small>" + esc(l.variant) + " · " + esc(l.sku) + "</small></td><td class=n>" + l.qty +
      "</td><td class=n>" + inr(l.unitP) + "</td><td class=n>" + inr(l.lineNetP) + "</td><td class=n>" + inr((l.schemeP || 0) + (l.couponP || 0)) +
      "</td><td class=n>" + inr(l.taxableP) + "</td><td class=n>" + l.gstRate + "%</td><td class=n>" + inr(l.gstP) + "</td><td class=n>" + inr(l.lineTotalP) + "</td></tr>";
  }).join("");
  var free = (order.free_items || []).map(function (f) { return "<tr><td></td><td>" + esc(f.name) + " <small>(" + esc(f.variant) + ") — FREE</small></td><td class=n>" + f.qty + "</td><td colspan=7></td></tr>"; }).join("");
  var sp = t.gstSplit;
  var gstRows = sp ? (sp.type === "IGST" ? "<tr><td>IGST</td><td class=n>" + inr(sp.igstP) + "</td></tr>"
    : "<tr><td>CGST</td><td class=n>" + inr(sp.cgstP) + "</td></tr><tr><td>SGST</td><td class=n>" + inr(sp.sgstP) + "</td></tr>") : "<tr><td>GST</td><td class=n>" + inr(order.gst_paise) + "</td></tr>";
  return "<!doctype html><html><head><meta charset=utf-8><title>Invoice " + esc(order.invoice_no || order.number) + "</title><style>" +
    "body{font:13px/1.45 Arial,sans-serif;color:#111;margin:24px}h1{font-size:20px;margin:0}table{border-collapse:collapse;width:100%}" +
    "th,td{border:1px solid #bbb;padding:5px 7px;text-align:left;vertical-align:top}th{background:#f2f2f2}.n{text-align:right;white-space:nowrap}" +
    ".h{display:flex;justify-content:space-between;gap:24px;margin-bottom:14px}.box{flex:1}small{color:#555}.tot{width:320px;margin-left:auto;margin-top:12px}.tot td{border:0;border-bottom:1px solid #ddd}" +
    "@media print{body{margin:8mm}}</style></head><body>" +
    "<div class=h><div class=box><h1>" + esc(company.name || "Fully Dosed") + "</h1>" + (company.address ? esc(company.address) + "<br>" : "") +
    (company.gstin ? "GSTIN: " + esc(company.gstin) + "<br>" : "") + (company.phone ? "Phone: " + esc(company.phone) : "") + "</div>" +
    "<div class=box style='text-align:right'><h1>TAX INVOICE</h1>Invoice no: <b>" + esc(order.invoice_no || "(issued on confirmation)") + "</b><br>Order #" + esc(order.number) +
    "<br>Date: " + esc(new Date(order.created_at).toLocaleDateString("en-IN")) + "<br>Payment: " + esc(order.payment_method) + " (" + esc(order.payment_status) + ")</div></div>" +
    "<div class=h><div class=box><b>Bill to</b><br>" + esc(dealer.business_name) + "<br>" + (dealer.gst_number ? "GSTIN: " + esc(dealer.gst_number) + "<br>" : "") + addr(dealer.billing_address) + "</div>" +
    "<div class=box><b>Ship to</b><br>" + addr(order.address) + "</div></div>" +
    "<table><thead><tr><th>#</th><th>Item</th><th>Qty</th><th>Rate</th><th>Amount</th><th>Offers</th><th>Taxable</th><th>GST</th><th>GST amt</th><th>Total</th></tr></thead><tbody>" + rows + free + "</tbody></table>" +
    "<table class=tot><tr><td>Taxable value</td><td class=n>" + inr(order.taxable_paise) + "</td></tr>" + gstRows +
    (order.shipping_paise ? "<tr><td>Shipping</td><td class=n>" + inr(order.shipping_paise) + "</td></tr>" : "") +
    "<tr><td><b>Total payable</b></td><td class=n><b>" + inr(order.total_paise) + "</b></td></tr></table>" +
    (order.coupon_code ? "<p><small>Coupon applied: " + esc(order.coupon_code) + "</small></p>" : "") +
    "<p><small>Computer-generated invoice. Prices and discounts are as applied on the order date.</small></p></body></html>";
}
module.exports = { renderInvoice: renderInvoice };

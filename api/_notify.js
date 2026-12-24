// Best-effort notifications. Never throws: a failed message must never break an order.
// Email: Resend (RESEND_API_KEY + NOTIFY_FROM). SMS / WhatsApp: your provider via NOTIFY_WEBHOOK_URL.
"use strict";
var lib = require("./_lib");

// settings: {email:true, sms:false, whatsapp:false}. msg: {event, dealer, subject, text}
async function notify(settings, msg) {
  settings = settings || {};
  var d = msg.dealer || {};
  var channels = [];
  if (settings.email !== false) channels.push("email");
  if (settings.sms) channels.push("sms");
  if (settings.whatsapp) channels.push("whatsapp");
  for (var i = 0; i < channels.length; i++) {
    var ch = channels[i], status = "skipped", error = null;
    try {
      if (ch === "email") {
        if (!d.email) error = "dealer has no email";
        else if (!process.env.RESEND_API_KEY || !process.env.NOTIFY_FROM) error = "email not configured (RESEND_API_KEY / NOTIFY_FROM)";
        else {
          var r = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: { Authorization: "Bearer " + process.env.RESEND_API_KEY, "Content-Type": "application/json" },
            body: JSON.stringify({ from: process.env.NOTIFY_FROM, to: [d.email], subject: msg.subject, text: msg.text })
          });
          if (!r.ok) throw new Error("email provider " + r.status); status = "sent";
        }
      } else {
        if (!d.phone) error = "dealer has no phone";
        else if (!process.env.NOTIFY_WEBHOOK_URL) error = "NOTIFY_WEBHOOK_URL not set";
        else {
          var w = await fetch(process.env.NOTIFY_WEBHOOK_URL, {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ channel: ch, to: "+91" + lib.normPhone(d.phone), event: msg.event, subject: msg.subject, message: msg.text })
          });
          if (!w.ok) throw new Error("webhook " + w.status); status = "sent";
        }
      }
    } catch (e) { status = "failed"; error = e.message; }
    try {
      await lib.db("POST", "notifications", { dealer_id: d.id || null, event: msg.event, channel: ch, status: status, error: error, payload: { subject: msg.subject } });
    } catch (e) {}
  }
}
module.exports = { notify: notify };

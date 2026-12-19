// Public (browser-safe) store configuration.
"use strict";
var lib = require("./_lib");

module.exports = async function (req, res) {
  if (req.method !== "GET") return lib.fail(res, 405, "Method not allowed");
  var missing = lib.missingEnv(["SUPABASE_URL", "SUPABASE_ANON_KEY", "RAZORPAY_KEY_ID"]);
  if (missing.length) return lib.fail(res, 503, "The store isn't configured on the server yet.");
  lib.send(res, 200, {
    supabaseUrl: process.env.SUPABASE_URL,
    supabaseAnonKey: process.env.SUPABASE_ANON_KEY,
    razorpayKeyId: process.env.RAZORPAY_KEY_ID
  });
};

// GET: profile + saved address + order history. POST: update profile / saved address.
"use strict";
var lib = require("./_lib");

module.exports = async function (req, res) {
  if (req.method !== "GET" && req.method !== "POST") return lib.fail(res, 405, "Method not allowed");
  var user = await lib.requireUser(req, res);
  if (!user) return;
  try {
    if (req.method === "POST") {
      var body = lib.readBody(req);
      var prof = body.profile ? lib.validateProfile(body.profile) : null;
      if (prof && prof.error) return lib.fail(res, 400, prof.error);
      var addr = body.address ? lib.validateAddress(body.address) : null;
      if (addr && addr.error) return lib.fail(res, 400, addr.error);
      if (prof) {
        await lib.db("POST", "profiles?on_conflict=id", Object.assign({ id: user.id, email: user.email }, prof.value), { Prefer: "resolution=merge-duplicates,return=representation" });
      }
      if (addr) await lib.saveDefaultAddress(user.id, addr.value);
    }
    lib.send(res, 200, await lib.accountPayload(user));
  } catch (e) {
    lib.fail(res, 500, "Something went wrong loading your account. Please try again.");
  }
};

// Shared helpers for the store API (accounts, checkout, orders).
// Files starting with "_" are not exposed as routes by Vercel.
"use strict";
var crypto = require("crypto");
var fs = require("fs");
var path = require("path");

var STATUSES = ["pending", "paid", "shipped", "delivered", "cancelled", "failed"];
var PAID_STATUSES = ["paid", "shipped", "delivered"];

function sha256(text) {
  return crypto.createHash("sha256").update(String(text == null ? "" : text)).digest("hex");
}
function hmac(secret, text) {
  return crypto.createHmac("sha256", secret).update(text).digest("hex");
}
function safeEqual(a, b) {
  var x = Buffer.from(String(a == null ? "" : a)), y = Buffer.from(String(b == null ? "" : b));
  if (x.length !== y.length) return false;
  return crypto.timingSafeEqual(x, y);
}

function send(res, status, body) {
  res.setHeader && res.setHeader("Cache-Control", "no-store");
  res.status(status).json(body);
}
function fail(res, status, message) {
  send(res, status, { error: message });
}

function parseJson(v) {
  if (v && typeof v === "object" && !Buffer.isBuffer(v)) return v;
  try { return JSON.parse(Buffer.isBuffer(v) ? v.toString("utf8") : String(v || "")); } catch (e) { return {}; }
}
function readBody(req) {
  return parseJson(req.body);
}
function readRaw(req) {
  var b = req.body;
  if (Buffer.isBuffer(b)) return Promise.resolve(b.toString("utf8"));
  if (typeof b === "string") return Promise.resolve(b);
  return new Promise(function (resolve, reject) {
    var chunks = [];
    req.on("data", function (c) { chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)); });
    req.on("end", function () { resolve(Buffer.concat(chunks).toString("utf8")); });
    req.on("error", reject);
  });
}

function missingEnv(names) {
  return names.filter(function (k) { return !process.env[k]; });
}

/* ---------- Supabase ---------- */
function sbUrl(p) { return String(process.env.SUPABASE_URL).replace(/\/+$/, "") + p; }
function sbHeaders(extra) {
  var k = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return Object.assign({ apikey: k, Authorization: "Bearer " + k, "Content-Type": "application/json", Prefer: "return=representation" }, extra || {});
}
// db("GET","orders?select=*&user_id=eq.x") → parsed JSON array (throws on non-2xx)
async function db(method, pathAndQuery, body, extraHeaders) {
  var r = await fetch(sbUrl("/rest/v1/" + pathAndQuery), {
    method: method,
    headers: sbHeaders(extraHeaders),
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  var text = await r.text();
  var json = null;
  try { json = text ? JSON.parse(text) : null; } catch (e) { json = null; }
  if (!r.ok) {
    var err = new Error((json && (json.message || json.error)) || "Database error (" + r.status + ")");
    err.status = r.status;
    throw err;
  }
  return json;
}
function eq(v) { return "eq." + encodeURIComponent(String(v)); }

// Returns {id,email} or null.
async function getUser(req) {
  var h = (req.headers && (req.headers.authorization || req.headers.Authorization)) || "";
  var m = /^Bearer\s+(.+)$/i.exec(h);
  if (!m) return null;
  try {
    var r = await fetch(sbUrl("/auth/v1/user"), { headers: { apikey: process.env.SUPABASE_ANON_KEY, Authorization: "Bearer " + m[1] } });
    if (!r.ok) return null;
    var u = await r.json();
    if (!u || !u.id) return null;
    return { id: u.id, email: u.email || "" };
  } catch (e) { return null; }
}

// Auth gate used by every user endpoint. Returns user or null (response already sent).
async function requireUser(req, res, extraEnv) {
  var missing = missingEnv(["SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"].concat(extraEnv || []));
  if (missing.length) { fail(res, 503, "The store isn't configured on the server yet."); return null; }
  var user = await getUser(req);
  if (!user) { fail(res, 401, "Please sign in."); return null; }
  return user;
}

function checkAdmin(body) {
  var want = process.env.ADMIN_PASSWORD_HASH;
  if (!want) return { status: 500, error: "Admin isn't configured on the server yet. Missing: ADMIN_PASSWORD_HASH." };
  if (!safeEqual(sha256(body && body.password), want)) return { status: 401, error: "Incorrect password." };
  return null;
}

/* ---------- money / mapping ---------- */
function rupees(paise) { return Math.round(Number(paise || 0)) / 100; }
function toPaise(r) { return Math.round(Number(r) * 100); }

function mapOrder(o) {
  return {
    id: o.id,
    number: o.number,
    status: o.status,
    subtotal: rupees(o.subtotal_paise),
    shipping: rupees(o.shipping_paise),
    total: rupees(o.total_paise),
    currency: o.currency || "INR",
    items: o.items || [],
    address: o.address || null,
    tracking: o.tracking || "",
    created_at: o.created_at,
    paid_at: o.paid_at || null
  };
}

/* ---------- catalog ---------- */
async function loadCatalog(req) {
  try {
    return JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "products.json"), "utf8"));
  } catch (e) {
    var host = req && req.headers && (req.headers["x-forwarded-host"] || req.headers.host);
    if (!host) throw new Error("Catalog unavailable");
    var r = await fetch("https://" + host + "/data/products.json?v=" + Date.now());
    if (!r.ok) throw new Error("Catalog unavailable");
    return r.json();
  }
}

function priceOf(v) {
  var n = Number(v);
  return v != null && v !== "" && isFinite(n) && n > 0 ? n : null;
}

// Resolves client lines against the catalog. Never trusts client prices.
// Returns {ok:true, items, subtotal_paise, shipping_paise, total_paise} or {ok:false, status, error}.
function priceCart(catalog, input) {
  var bad = function (msg) { return { ok: false, status: 400, error: msg }; };
  if (!Array.isArray(input) || !input.length) return bad("Your cart is empty.");
  var merged = {}, order = [];
  for (var i = 0; i < input.length; i++) {
    var l = input[i] || {};
    var qty = Number(l.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > 10) return bad("Quantity must be between 1 and 10.");
    var key = l.kind === "product" ? "p|" + l.id + "|" + l.flavour + "|" + l.size
      : l.kind === "essential" ? "e|" + l.id : null;
    if (!key) return bad("Unknown item in cart.");
    if (!merged[key]) { merged[key] = { kind: l.kind, id: String(l.id), flavour: l.flavour, size: l.size, qty: 0 }; order.push(key); }
    merged[key].qty += qty;
  }
  if (order.length > 20) return bad("Too many different items in one order (max 20).");

  var items = [], subtotal = 0;
  for (var j = 0; j < order.length; j++) {
    var m = merged[order[j]];
    if (m.qty > 10) return bad("Quantity must be between 1 and 10.");
    var name, variant, image, unit, flavourId = null, sizeId = null;
    if (m.kind === "product") {
      var p = catalog.products && catalog.products[m.id];
      var f = p && (p.flavours || []).filter(function (x) { return x.id === m.flavour; })[0];
      var s = p && (p.sizes || []).filter(function (x) { return x.id === m.size; })[0];
      if (!p || !f || !s) return bad("An item in your cart is no longer available.");
      unit = priceOf(s.price);
      name = p.name; variant = f.name + " · " + s.label; image = (f.img && f.img[s.id]) || "";
      flavourId = f.id; sizeId = s.id;
      if (unit == null) return bad(p.name + " (" + f.name + ", " + s.label + ") has no price yet.");
    } else {
      var items_ = (catalog.sections && catalog.sections.essentials && catalog.sections.essentials.items) || [];
      var e = items_.filter(function (x) { return x && x.id === m.id && x.visible !== false; })[0];
      if (!e) return bad("An item in your cart is no longer available.");
      unit = priceOf(e.price);
      name = e.name; variant = e.category || ""; image = e.image || "";
      if (unit == null) return bad(e.name + " has no price yet.");
    }
    var unitPaise = toPaise(unit);
    var linePaise = unitPaise * m.qty;
    subtotal += linePaise;
    items.push({ kind: m.kind, id: m.id, flavour: flavourId, size: sizeId, name: name, variant: variant, image: image, qty: m.qty, unit: rupees(unitPaise), line: rupees(linePaise) });
  }
  var ship = catalog.shipping || {};
  var flat = Number(ship.flat) >= 0 && isFinite(Number(ship.flat)) && ship.flat !== "" && ship.flat != null ? toPaise(ship.flat) : 0;
  var freeOver = ship.freeOver != null && ship.freeOver !== "" && isFinite(Number(ship.freeOver)) ? toPaise(ship.freeOver) : null;
  var shipping = (freeOver != null && subtotal >= freeOver) ? 0 : flat;
  return { ok: true, items: items, subtotal_paise: subtotal, shipping_paise: shipping, total_paise: subtotal + shipping };
}

/* ---------- address / profile validation ---------- */
function cleanStr(v, max) { return String(v == null ? "" : v).trim().slice(0, max); }
// Strips spaces/dashes and a +91 / 91 country code, but only when it really is a country code
// (12 digits). A plain 10-digit mobile that starts with 91 is left alone.
function normPhone(v) {
  var p = String(v == null ? "" : v).replace(/[\s-]/g, "");
  if (/^\+91\d{10}$/.test(p)) return p.slice(3);
  if (/^91\d{10}$/.test(p)) return p.slice(2);
  return p;
}
function validateAddress(a) {
  a = a || {};
  var out = {
    name: cleanStr(a.name, 100),
    phone: normPhone(a.phone),
    line1: cleanStr(a.line1, 150),
    line2: cleanStr(a.line2, 150),
    city: cleanStr(a.city, 80),
    state: cleanStr(a.state, 80),
    pincode: cleanStr(a.pincode, 10)
  };
  if (!out.name) return { error: "Enter the recipient's name." };
  if (!/^\d{10}$/.test(out.phone)) return { error: "Enter a 10-digit phone number." };
  if (!out.line1) return { error: "Enter the address line." };
  if (!out.city) return { error: "Enter the city." };
  if (!out.state) return { error: "Enter the state." };
  if (!/^\d{6}$/.test(out.pincode)) return { error: "Enter a 6-digit pincode." };
  return { value: out };
}
function validateProfile(p) {
  p = p || {};
  var phone = normPhone(p.phone);
  if (phone && !/^\d{10}$/.test(phone)) return { error: "Enter a 10-digit phone number." };
  return { value: { full_name: cleanStr(p.full_name, 100), phone: phone } };
}

async function saveDefaultAddress(userId, addr) {
  await db("DELETE", "addresses?user_id=" + eq(userId));
  var row = Object.assign({ user_id: userId, is_default: true }, addr);
  var rows = await db("POST", "addresses", row);
  return rows && rows[0];
}

async function accountPayload(user) {
  var profiles = await db("GET", "profiles?select=*&id=" + eq(user.id));
  var profile = profiles && profiles[0];
  if (!profile) {
    var created = await db("POST", "profiles?on_conflict=id", { id: user.id, email: user.email }, { Prefer: "resolution=merge-duplicates,return=representation" });
    profile = created && created[0];
  }
  var addresses = await db("GET", "addresses?select=*&order=created_at.desc&user_id=" + eq(user.id));
  var orders = await db("GET", "orders?select=*&order=created_at.desc&limit=50&status=in.(paid,shipped,delivered,cancelled)&user_id=" + eq(user.id));
  return {
    profile: { id: user.id, email: (profile && profile.email) || user.email, full_name: (profile && profile.full_name) || "", phone: (profile && profile.phone) || "" },
    addresses: (addresses || []).map(function (a) {
      return { id: a.id, name: a.name, phone: a.phone, line1: a.line1, line2: a.line2 || "", city: a.city, state: a.state, pincode: a.pincode, is_default: !!a.is_default };
    }),
    orders: (orders || []).map(mapOrder)
  };
}

module.exports = {
  STATUSES: STATUSES, PAID_STATUSES: PAID_STATUSES,
  sha256: sha256, hmac: hmac, safeEqual: safeEqual,
  send: send, fail: fail, readBody: readBody, readRaw: readRaw, parseJson: parseJson,
  missingEnv: missingEnv, db: db, eq: eq, getUser: getUser, requireUser: requireUser, checkAdmin: checkAdmin,
  rupees: rupees, toPaise: toPaise, mapOrder: mapOrder,
  loadCatalog: loadCatalog, priceCart: priceCart,
  validateAddress: validateAddress, normPhone: normPhone, validateProfile: validateProfile,
  saveDefaultAddress: saveDefaultAddress, accountPayload: accountPayload
};

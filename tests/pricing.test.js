"use strict";
var test = require("node:test"), assert = require("node:assert");
var P = require("../api/_pricing");
var catalog = require("../data/products.json");
var skus = P.buildSkus(catalog);
// give one Essentials item a price so it can be bought in tests
skus["ess:ess-bcaa-eaa"].priceP = 150000;
var ISO2 = "iso-hydro:biscoff:2lb", ISO5 = "iso-hydro:biscoff:5lb", PW2 = Object.keys(skus).filter(function (s) { return s.indexOf("pure-whey:") === 0 && /:2lb$/.test(s); })[0];
var NOW = Date.parse("2026-06-15T10:00:00Z");
var CAT_DIST = { id: "c-dist", name: "Distributor", discount_pct: 30 }, CAT_RET = { id: "c-ret", name: "Retailer", discount_pct: 20 };
function q(o) {
  return P.quote(Object.assign({ skus: skus, now: NOW, settings: { gstRate: 18, shipping: { flat: 0, freeOver: null } }, dealer: { id: "d1", category_id: "c-dist" }, category: CAT_DIST, rules: [], schemes: [], coupons: [], usage: {}, lines: [{ sku: ISO2, qty: 1 }] }, o));
}
var iso2P = skus[ISO2].priceP; // 399900
test("catalog skus exist and are priced", function () { assert.equal(iso2P, 399900); assert.ok(PW2); });

test("1 different dealer categories get different discounts", function () {
  var a = q({ category: CAT_DIST }), b = q({ category: CAT_RET, dealer: { id: "d2", category_id: "c-ret" } });
  assert.equal(a.lines[0].unitP, 279930); assert.equal(b.lines[0].unitP, 319920);
  assert.equal(a.lines[0].priceSource, "dealer_category");
});
test("2 individual dealer fixed price beats everything by default priority", function () {
  var r = q({ dealer: { id: "d1", category_id: "c-dist", discount_pct: 50 }, rules: [{ id: "r", name: "Special", target_type: "sku", target_value: ISO2, dealer_id: "d1", kind: "fixed_price", value: 3000, min_qty: 1 }] });
  assert.equal(r.lines[0].unitP, 300000); assert.equal(r.lines[0].priceSource, "dealer_price");
});
test("2b individual dealer % beats category %", function () {
  var r = q({ dealer: { id: "d1", category_id: "c-dist", discount_pct: 40 } });
  assert.equal(r.lines[0].unitP, 239940); assert.equal(r.lines[0].priceSource, "dealer_discount");
});
test("priority is configurable and 'highest' mode picks the lowest price", function () {
  var d = { id: "d1", category_id: "c-dist", discount_pct: 10 };
  var r = q({ dealer: d, settings: { priority: ["dealer_category", "dealer_discount"], shipping: {} } });
  assert.equal(r.lines[0].priceSource, "dealer_category");
  var h = q({ dealer: d, settings: { priceMode: "highest", shipping: {} } });
  assert.equal(h.lines[0].unitP, 279930);
});
test("3 product-specific discount + combine flag", function () {
  var rules = [{ id: "r", name: "Whey push", target_type: "sku", target_value: "iso-hydro", kind: "pct", value: 10, min_qty: 1 }];
  var r = q({ category: null, dealer: { id: "d1" }, rules: rules });
  assert.equal(r.lines[0].unitP, 359910); assert.equal(r.lines[0].priceSource, "product_rule");
  var c = q({ rules: rules, settings: { combineProductWithDealer: true, shipping: {} } });
  assert.equal(c.lines[0].unitP, Math.round(279930 * 0.9));
});
test("brand and category rules match; time-limited rules respect dates", function () {
  var base = { id: "r", name: "x", kind: "pct", value: 10, min_qty: 1 };
  var cat = q({ category: null, dealer: { id: "d1" }, rules: [Object.assign({}, base, { target_type: "category", target_value: "protein" })] });
  assert.equal(cat.lines[0].priceSource, "product_rule");
  var brand = q({ category: null, dealer: { id: "d1" }, rules: [Object.assign({}, base, { target_type: "brand", target_value: "Fully Dosed" })] });
  assert.equal(brand.lines[0].priceSource, "product_rule");
  var expired = q({ category: null, dealer: { id: "d1" }, rules: [Object.assign({}, base, { target_type: "all", ends_at: "2026-01-01T00:00:00Z" })] });
  assert.equal(expired.lines[0].priceSource, "standard");
  var future = q({ category: null, dealer: { id: "d1" }, rules: [Object.assign({}, base, { target_type: "all", starts_at: "2027-01-01T00:00:00Z" })] });
  assert.equal(future.lines[0].priceSource, "standard");
});
var slabScheme = { id: "s1", name: "Volume", type: "qty_slab", config: { discount_type: "pct", slabs: [{ min: 10, value: 5 }, { min: 25, value: 10 }, { min: 50, value: 15 }] }, priority: 1 };
test("4 quantity slabs trigger at the exact thresholds", function () {
  [[9, 0], [10, 5], [24, 5], [25, 10], [49, 10], [50, 15]].forEach(function (c) {
    var r = q({ category: null, dealer: { id: "d1" }, schemes: [slabScheme], lines: [{ sku: ISO2, qty: c[0] }] });
    assert.equal(r.totals.schemeDiscountP, Math.round(iso2P * c[0] * c[1] / 100), "qty " + c[0]);
  });
  var r9 = q({ category: null, dealer: { id: "d1" }, schemes: [slabScheme], lines: [{ sku: ISO2, qty: 9 }] });
  assert.match(r9.hints.join(" "), /Buy 1 more unit to get 5% off/);
});
test("5 buy X get Y adds free units, repeats, and counts toward stock", function () {
  var s = { id: "b", name: "Buy 10 get 2", type: "buy_x_get_y", config: { buy: 10, get: 2 }, priority: 1 };
  var r = q({ schemes: [s], lines: [{ sku: ISO2, qty: 25 }] });
  assert.equal(r.freeItems.length, 1); assert.equal(r.freeItems[0].qty, 4);
  assert.equal(r.stockItems[0].qty, 29);
  assert.equal(q({ schemes: [s], lines: [{ sku: ISO2, qty: 9 }] }).freeItems.length, 0);
  assert.match(q({ schemes: [s], lines: [{ sku: ISO2, qty: 9 }] }).hints[0], /Buy 1 more unit/);
  var once = q({ schemes: [Object.assign({}, s, { config: { buy: 10, get: 2, repeat: false } })], lines: [{ sku: ISO2, qty: 25 }] });
  assert.equal(once.freeItems[0].qty, 2);
});
test("6 order-value scheme slabs (rupee thresholds)", function () {
  var s = { id: "o", name: "Big order", type: "order_value", config: { discount_type: "pct", slabs: [{ min: 5000, value: 2 }, { min: 10000, value: 5 }, { min: 25000, value: 8 }] }, priority: 1 };
  var run = function (n) { return q({ category: null, dealer: { id: "d1" }, schemes: [s], lines: [{ sku: ISO2, qty: n }] }); };
  assert.equal(run(1).totals.schemeDiscountP, 0);                 // 3999 < 5000
  assert.equal(run(2).totals.schemeDiscountP, Math.round(iso2P * 2 * 0.02));  // 7998
  assert.equal(run(3).totals.schemeDiscountP, Math.round(iso2P * 3 * 0.05));  // 11997
  assert.equal(run(7).totals.schemeDiscountP, Math.round(iso2P * 7 * 0.08));  // 27993
  assert.match(run(1).hints.join(" "), /Add ₹1,001 more to unlock an extra 2% off/);
});
test("combo scheme and free product scheme", function () {
  var combo = { id: "c", name: "Duo", type: "combo", config: { components: [{ sku: ISO2, qty: 1 }, { sku: PW2, qty: 1 }], combo_price: 6500 }, priority: 1 };
  var r = q({ category: null, dealer: { id: "d1" }, schemes: [combo], lines: [{ sku: ISO2, qty: 1 }, { sku: PW2, qty: 1 }] });
  var sum = skus[ISO2].priceP + skus[PW2].priceP;
  assert.equal(r.totals.schemeDiscountP, sum - 650000);
  assert.equal(q({ category: null, dealer: { id: "d1" }, schemes: [combo], lines: [{ sku: ISO2, qty: 1 }] }).totals.schemeDiscountP, 0);
  var fp = { id: "f", name: "Free shaker", type: "free_product", config: { min_qty: 5, free_sku: "ess:ess-bcaa-eaa", free_qty: 1 }, priority: 1 };
  assert.equal(q({ schemes: [fp], lines: [{ sku: ISO2, qty: 5 }] }).freeItems[0].sku, "ess:ess-bcaa-eaa");
  assert.equal(q({ schemes: [fp], lines: [{ sku: ISO2, qty: 4 }] }).freeItems.length, 0);
});
test("category scheme", function () {
  var s = { id: "k", name: "Protein push", type: "category", config: { categories: ["Protein"], min_qty: 6, discount_type: "pct", value: 7 }, priority: 1 };
  assert.equal(q({ category: null, dealer: { id: "d1" }, schemes: [s], lines: [{ sku: ISO2, qty: 6 }] }).totals.schemeDiscountP, Math.round(iso2P * 6 * 0.07));
  assert.equal(q({ schemes: [s], lines: [{ sku: ISO2, qty: 5 }] }).totals.schemeDiscountP, 0);
});
test("8 expired / inactive / ineligible / over-limit schemes are never applied", function () {
  var s = Object.assign({}, slabScheme);
  var lines = [{ sku: ISO2, qty: 10 }];
  var run = function (sc, o) { return q(Object.assign({ category: null, dealer: { id: "d1", category_id: "c-ret" }, schemes: [sc], lines: lines }, o || {})).totals.schemeDiscountP; };
  assert.ok(run(s) > 0);
  assert.equal(run(Object.assign({}, s, { ends_at: "2026-06-01T00:00:00Z" })), 0);
  assert.equal(run(Object.assign({}, s, { starts_at: "2026-07-01T00:00:00Z" })), 0);
  assert.equal(run(Object.assign({}, s, { active: false })), 0);
  assert.equal(run(Object.assign({}, s, { eligible_categories: ["c-dist"] })), 0);
  assert.ok(run(Object.assign({}, s, { eligible_categories: ["c-ret"] })) > 0);
  assert.equal(run(Object.assign({}, s, { eligible_dealers: ["other"] })), 0);
  assert.equal(run(Object.assign({}, s, { max_uses: 5, used_count: 5 })), 0);
  assert.equal(run(Object.assign({}, s, { per_dealer_limit: 1 }), { usage: { schemeByDealer: { s1: 1 } } }), 0);
});
test("scheme stacking: all / highest / first / non-stackable / max discount", function () {
  var a = { id: "a", name: "A", type: "qty_slab", config: { discount_type: "pct", slabs: [{ min: 1, value: 10 }] }, priority: 1 };
  var b = { id: "b", name: "B", type: "qty_slab", config: { discount_type: "pct", slabs: [{ min: 1, value: 5 }] }, priority: 2 };
  var run = function (schemes, st) { return q({ category: null, dealer: { id: "d1" }, schemes: schemes, settings: Object.assign({ shipping: {} }, st) }).schemes.map(function (x) { return x.id; }).join(); };
  assert.equal(run([a, b]), "a,b");
  assert.equal(run([a, b], { schemeStacking: "highest" }), "a");
  assert.equal(run([b, a], { schemeStacking: "highest" }), "a");
  assert.equal(run([a, b], { schemeStacking: "first" }), "a");
  assert.equal(run([Object.assign({}, a, { stackable: false }), b]), "a");
  assert.equal(run([b, Object.assign({}, a, { priority: 5, stackable: false })]), "b");
  var capped = q({ category: null, dealer: { id: "d1" }, schemes: [Object.assign({}, a, { config: { discount_type: "pct", max_discount: 100, slabs: [{ min: 1, value: 10 }] } })] });
  assert.equal(capped.totals.schemeDiscountP, 10000);
});
test("dealer discount and schemes: combine off picks whichever saves more", function () {
  var s = { id: "s", name: "S", type: "qty_slab", config: { discount_type: "pct", slabs: [{ min: 1, value: 10 }] }, priority: 1 };
  var on = q({ schemes: [s] });  // 30% then 10%
  assert.equal(on.totals.schemeDiscountP, Math.round(279930 * 0.1));
  var off = q({ schemes: [s], settings: { combineSchemesWithDealer: false, shipping: {} } }); // 30% dealer beats 10% scheme
  assert.equal(off.totals.schemeDiscountP, 0); assert.equal(off.lines[0].unitP, 279930);
  var s2 = Object.assign({}, s, { config: { discount_type: "pct", slabs: [{ min: 1, value: 40 }] } });
  var off2 = q({ schemes: [s2], settings: { combineSchemesWithDealer: false, shipping: {} } });
  assert.equal(off2.lines[0].unitP, iso2P); assert.equal(off2.totals.schemeDiscountP, Math.round(iso2P * 0.4));
});
var coupon = { id: "cp1", code: "WELCOME10", discount_type: "pct", value: 10, min_cart: 0, config: {}, eligible_categories: [], eligible_dealers: [], stackable: true, active: true };
test("7 coupons validate every eligibility rule", function () {
  var run = function (c, o) { return q(Object.assign({ category: null, dealer: { id: "d1", category_id: "c-ret" }, coupons: [c], couponCode: c.code, lines: [{ sku: ISO2, qty: 2 }] }, o || {})); };
  var ok = run(coupon);
  assert.equal(ok.coupon.valid, true); assert.equal(ok.totals.couponDiscountP, Math.round(iso2P * 2 * 0.1));
  assert.equal(q({ coupons: [coupon], couponCode: "welcome10" }).coupon.valid, true, "case-insensitive");
  assert.match(q({ coupons: [coupon], couponCode: "NOPE" }).couponError, /isn't valid/);
  assert.match(run(Object.assign({}, coupon, { ends_at: "2026-06-01T00:00:00Z" })).couponError, /expired/);
  assert.match(run(Object.assign({}, coupon, { starts_at: "2027-01-01T00:00:00Z" })).couponError, /isn't active yet/);
  assert.match(run(Object.assign({}, coupon, { eligible_dealers: ["x"] })).couponError, /isn't available for your account/);
  assert.match(run(Object.assign({}, coupon, { eligible_categories: ["c-dist"] })).couponError, /dealer category/);
  assert.match(run(Object.assign({}, coupon, { min_cart: 20000 })).couponError, /minimum order/);
  assert.match(run(Object.assign({}, coupon, { max_uses: 3, used_count: 3 })).couponError, /fully redeemed/);
  assert.match(run(Object.assign({}, coupon, { id: "cp1", per_dealer_limit: 1 }), { usage: { couponByDealer: { cp1: 1 } } }).couponError, /maximum number/);
  assert.match(run(Object.assign({}, coupon, { first_order_only: true }), { usage: { dealerOrderCount: 2 } }).couponError, /first order/);
  assert.equal(run(Object.assign({}, coupon, { first_order_only: true }), { usage: { dealerOrderCount: 0 } }).coupon.valid, true);
  assert.match(run(Object.assign({}, coupon, { config: { products: [PW2] } })).couponError, /doesn't apply/);
  assert.equal(run(Object.assign({}, coupon, { value: 50, max_discount: 100 })).totals.couponDiscountP, 10000, "max discount cap");
  assert.equal(run(Object.assign({}, coupon, { discount_type: "fixed", value: 250 })).totals.couponDiscountP, 25000);
  assert.equal(run(Object.assign({}, coupon, { discount_type: "fixed", value: 999999 })).totals.couponDiscountP, iso2P * 2, "never exceeds the cart");
});
test("9 unauthorised coupon + scheme combinations are rejected", function () {
  var s = { id: "s", name: "S", type: "qty_slab", config: { discount_type: "pct", slabs: [{ min: 1, value: 10 }] }, priority: 1 };
  var r = q({ schemes: [s], coupons: [Object.assign({}, coupon, { stackable: false })], couponCode: "WELCOME10" });
  assert.match(r.couponError, /can't be combined/); assert.equal(r.totals.couponDiscountP, 0);
  var r2 = q({ schemes: [s], coupons: [coupon], couponCode: "WELCOME10", settings: { couponWithSchemes: false, shipping: {} } });
  assert.match(r2.couponError, /can't be combined/);
  var r3 = q({ schemes: [s], coupons: [coupon], couponCode: "WELCOME10" });
  assert.equal(r3.coupon.valid, true);
});
test("free-shipping coupon removes shipping", function () {
  var r = q({ settings: { shipping: { flat: 200, freeOver: null } }, coupons: [{ id: "f", code: "SHIPFREE", discount_type: "free_shipping", value: 0, config: {}, active: true }], couponCode: "shipfree" });
  assert.equal(r.totals.shippingP, 0);
  assert.equal(q({ settings: { shipping: { flat: 200, freeOver: null } } }).totals.shippingP, 20000);
});
test("10 quantities change the price and 12 GST is right (exclusive and inclusive)", function () {
  var a = q({ lines: [{ sku: ISO2, qty: 1 }] }), b = q({ lines: [{ sku: ISO2, qty: 3 }] });
  assert.equal(b.totals.subtotalP, a.totals.subtotalP * 3);
  assert.equal(a.totals.taxableP, 279930); assert.equal(a.totals.gstP, Math.round(279930 * 0.18)); assert.equal(a.totals.totalP, 279930 + 50387);
  var inc = q({ settings: { pricesIncludeGst: true, shipping: {} } });
  assert.equal(inc.totals.totalP, 279930); assert.equal(inc.totals.taxableP + inc.totals.gstP, 279930);
  assert.equal(inc.totals.taxableP, Math.round(279930 * 100 / 118));
});
test("GST split: CGST+SGST in-state, IGST out of state; per-product rate override", function () {
  var intra = q({ dealer: { id: "d1", category_id: "c-dist", shipping_address: { state: "Gujarat" } }, settings: { sellerState: "gujarat", shipping: {} } });
  assert.equal(intra.totals.gstSplit.type, "CGST+SGST");
  assert.equal(intra.totals.gstSplit.cgstP + intra.totals.gstSplit.sgstP, intra.totals.gstP);
  var inter = q({ dealer: { id: "d1", category_id: "c-dist", shipping_address: { state: "Kerala" } }, settings: { sellerState: "Gujarat", shipping: {} } });
  assert.equal(inter.totals.gstSplit.type, "IGST");
  var s2 = JSON.parse(JSON.stringify(skus)); s2[ISO2].gstRate = 12;
  assert.equal(q({ skus: s2 }).totals.gstBreakup[0].rate, 12);
});
test("totals always add up: discounts are spread without losing a paisa", function () {
  var s = { id: "s", name: "S", type: "qty_slab", config: { discount_type: "pct", slabs: [{ min: 1, value: 7 }] }, priority: 1 };
  var r = q({ category: null, dealer: { id: "d1" }, schemes: [s], coupons: [coupon], couponCode: "WELCOME10", lines: [{ sku: ISO2, qty: 3 }, { sku: PW2, qty: 7 }] });
  var sumTaxable = r.lines.reduce(function (a, l) { return a + l.taxableP; }, 0);
  assert.equal(sumTaxable, r.totals.taxableP);
  assert.equal(r.totals.taxableP, r.totals.subtotalP - r.totals.schemeDiscountP - r.totals.couponDiscountP);
  assert.equal(r.lines.reduce(function (a, l) { return a + l.schemeP; }, 0), r.totals.schemeDiscountP);
  assert.equal(r.totals.totalP, r.totals.taxableP + r.totals.gstP + r.totals.shippingP);
});
test("validation: empty cart, bad qty, unknown sku, unpriced item, stock", function () {
  assert.equal(q({ lines: [] }).ok, false);
  assert.equal(q({ lines: [{ sku: ISO2, qty: 0 }] }).ok, false);
  assert.equal(q({ lines: [{ sku: ISO2, qty: 1.5 }] }).ok, false);
  assert.equal(q({ lines: [{ sku: "nope", qty: 1 }] }).ok, false);
  var unpriced = q({ lines: [{ sku: "ess:ess-bcaa-eaa", qty: 1 }], skus: Object.assign({}, skus, { "ess:ess-bcaa-eaa": Object.assign({}, skus["ess:ess-bcaa-eaa"], { priceP: null }) }) });
  assert.match(unpriced.errors[0], /no price yet/);
  var st = q({ lines: [{ sku: ISO2, qty: 5 }], stock: { [ISO2]: 3 } });
  assert.equal(st.ok, false); assert.match(st.errors[0], /Only 3 units/);
  assert.match(q({ stock: { [ISO2]: 0 } }).errors[0], /out of stock/);
  assert.equal(q({ lines: [{ sku: ISO2, qty: 2 }, { sku: ISO2, qty: 3 }] }).lines[0].qty, 5, "duplicate lines merge");
});
test("client-supplied prices are ignored", function () {
  var r = q({ lines: [{ sku: ISO2, qty: 1, price: 1, unitP: 1, discount: 99 }] });
  assert.equal(r.lines[0].unitP, 279930);
});
test("present() converts paise to rupees", function () {
  var p = P.present(q({}));
  assert.equal(p.totals.total, 3303.17); assert.equal(p.lines[0].unit, 2799.3);
});
test("allocate keeps the exact sum", function () {
  assert.deepEqual(P.allocate(10, [1, 1, 1]).reduce(function (a, b) { return a + b; }, 0), 10);
  assert.deepEqual(P.allocate(0, [1, 2]), [0, 0]);
});

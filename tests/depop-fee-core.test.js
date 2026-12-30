// Unit tests for the Depop seller fee & net payout calculator core (no DOM, no Node APIs).
// Built and run by tests/run_depop_tests.py with QuickJS:
//   python3 tests/run_depop_tests.py
// The calculation core is extracted from depop-fee-calculator.html between
// its "pure calculation core" markers, so the tests always exercise the
// shipped code.

var MT = window.MTDEPOP;

var pass = 0;
var fails = [];

function ok(name, cond, detail) {
  if (cond) { pass++; } else { fails.push(name + (detail ? " — " + detail : "")); }
}
function near(name, actual, expected, tol) {
  var t = tol === undefined ? 0.005 : tol;
  ok(name, isFinite(actual) && Math.abs(actual - expected) <= t, "got " + actual + ", expected " + expected);
}
function has(arr, code) {
  for (var i = 0; i < arr.length; i++) { if (arr[i] === code) return true; }
  return false;
}

var D = {
  shippingMode: "buyer", boost: "none",
  price: 40, labelCost: 5.99, ownShip: 5.99, itemCost: 12, supplies: 1,
  salesTaxPct: 0, orders: 20, taxPct: 0, targetPayout: 30, monthlyGoal: 1000
};
function withP(o) {
  var q = {}, k;
  for (k in D) { if (Object.prototype.hasOwnProperty.call(D, k)) q[k] = D[k]; }
  for (k in o) { if (Object.prototype.hasOwnProperty.call(o, k)) q[k] = o[k]; }
  return q;
}

/* --- 1. constants --- */
ok("selling fee 0% (US)", MT.constants.sellingFeeRate === 0);
ok("processing 3.3%", MT.constants.processingRate === 0.033);
ok("processing fixed $0.45", MT.constants.processingFixed === 0.45);
ok("boost 12%", MT.constants.boostRate === 0.12);
ok("legacy boost 8%", MT.constants.boostLegacyRate === 0.08);
ok("marketplace fee 5%", MT.constants.marketplaceFeeRate === 0.05);
ok("marketplace fixed $1", MT.constants.marketplaceFeeFixed === 1.00);
ok("small label $1.99", MT.constants.labelSmall === 1.99);
ok("large label $5.99", MT.constants.labelLarge === 5.99);
ok("default label $5.99", MT.constants.labelDefault === 5.99);
ok("six shipping modes", MT.shippingOrder.length === 6);
ok("three boost options", MT.boostOrder.length === 3);
ok("shipping mode ids", MT.shippingOrder.join(",") === "buyer,d2,d3,d4,free,own");
ok("boost ids", MT.boostOrder.join(",") === "none,boosted,legacy");

/* --- 2. default breakdown: $40 item, buyer pays $5.99 label, organic --- */
var b = MT.breakdown(D);
ok("default active", b.active === true);
ok("default shipping charged 5.99", b.shippingCharged === 5.99);
ok("default label deduction 5.99", b.labelDeduction === 5.99);
ok("default no postage outside", b.postageOutside === 0);
ok("default shipping subsidy 0", b.shippingSubsidy === 0);
ok("default fee base 45.99", Math.abs(b.feeBase - 45.99) < 1e-9);
near("default processing 1.96767", b.processingFee, 1.96767, 1e-6);
ok("default selling fee 0", b.sellingFee === 0);
ok("default boost fee 0", b.boostFee === 0);
near("default depop payout 38.03233", b.depopPayout, 38.03233, 1e-6);
near("default net payout 38.03233", b.netPayout, 38.03233, 1e-6);
near("default profit 25.03233", b.profit, 25.03233, 1e-6);
near("default keep rate 0.9508", b.keepRate, 0.95080825, 1e-6);
near("default margin 0.6258", b.margin, 0.62580825, 1e-6);
near("default marketplace fee 3.00", b.marketplaceFee, 3.00, 1e-9);
near("default buyer total 48.99", b.buyerTotal, 48.99, 1e-9);
near("default effective fee rate", b.effectiveFeeRate, 1.96767 / 40, 1e-9);

var r = MT.compute(D);
near("compute default net payout", r.netPayout, 38.03233, 1e-6);
near("compute default monthly processing", r.monthlyProcessing, 39.3534, 1e-6);
near("compute default monthly payouts", r.monthlyPayouts, 760.6466, 1e-6);
near("compute default monthly profit", r.monthlyProfit, 500.6466, 1e-6);
near("compute default monthly costs", r.monthlyCosts, 260, 1e-9);
near("compute default yearly profit", r.yearlyProfit, 6007.7592, 1e-6);
ok("compute default no warnings", r.warnings.length === 0, r.warnings.join(","));
ok("default required price 31.70", r.requiredPrice === 31.70, "got " + r.requiredPrice);
near("default required payout 30.00623", r.requiredPayout, 30.00623, 1e-6);
ok("default break-even 14.12", r.breakEvenPrice === 14.12, "got " + r.breakEvenPrice);
near("default break-even payout 13.00637", r.breakEvenPayout, 13.00637, 1e-6);
ok("default orders for goal 40", r.ordersForGoal === 40, "got " + r.ordersForGoal);
near("default goal profit", r.goalProfit, 40 * 25.03233, 1e-6);
ok("default sales tax 0", r.salesTax === 0);

/* --- 3. free shipping --- */
var f = MT.breakdown(withP({ shippingMode: "free" }));
ok("free shipping charged 0", f.shippingCharged === 0);
ok("free label deduction 5.99", f.labelDeduction === 5.99);
ok("free shipping subsidy 5.99", f.shippingSubsidy === 5.99);
ok("free fee base 40", Math.abs(f.feeBase - 40) < 1e-9);
near("free processing 1.77", f.processingFee, 1.77, 1e-9);
near("free net payout 32.24", f.netPayout, 32.24, 1e-9);
near("free profit 19.24", f.profit, 19.24, 1e-9);
near("free vs buyer-paid diff 5.79233", MT.breakdown(D).netPayout - f.netPayout, 5.79233, 1e-6);
near("free buyer total 43.00", f.buyerTotal, 43.00, 1e-9);
near("free marketplace fee 3.00", f.marketplaceFee, 3.00, 1e-9);

/* --- 4. free shipping with price raised by the label --- */
var up = MT.breakdown(withP({ shippingMode: "free", price: 45.99 }));
near("raised price net payout 38.03233", up.netPayout, 38.03233, 1e-6);
near("raised price processing 1.96767", up.processingFee, 1.96767, 1e-6);
near("raised equals buyer-paid", up.netPayout, b.netPayout, 1e-9);
near("raised buyer total 49.2895", up.buyerTotal, 45.99 + 45.99 * 0.05 + 1, 1e-9);

/* --- 5. shipping discounts $2 / $3 / $4 --- */
var d2 = MT.breakdown(withP({ shippingMode: "d2" }));
ok("d2 buyer pays 3.99", d2.shippingCharged === 3.99);
ok("d2 subsidy 2", d2.shippingSubsidy === 2);
near("d2 base 43.99", d2.feeBase, 43.99, 1e-9);
near("d2 processing 1.90167", d2.processingFee, 1.90167, 1e-6);
near("d2 net payout 36.09833", d2.netPayout, 36.09833, 1e-6);
near("d2 vs buyer 1.934", b.netPayout - d2.netPayout, 1.934, 1e-6);

var d3 = MT.breakdown(withP({ shippingMode: "d3" }));
ok("d3 buyer pays 2.99", d3.shippingCharged === 2.99);
ok("d3 subsidy 3", d3.shippingSubsidy === 3);
near("d3 base 42.99", d3.feeBase, 42.99, 1e-9);
near("d3 net payout 35.13133", d3.netPayout, 35.13133, 1e-6);

var d4 = MT.breakdown(withP({ shippingMode: "d4" }));
near("d4 buyer pays 1.99", d4.shippingCharged, 1.99, 1e-9);
ok("d4 subsidy 4", d4.shippingSubsidy === 4);
near("d4 base 41.99", d4.feeBase, 41.99, 1e-9);
near("d4 net payout 34.16433", d4.netPayout, 34.16433, 1e-6);

/* discount larger than the label: buyer pays 0, seller covers only the label */
var d4small = MT.breakdown(withP({ shippingMode: "d4", labelCost: 1.99, price: 15 }));
ok("d4 on $1.99 label: buyer pays 0", d4small.shippingCharged === 0);
ok("d4 on $1.99 label: subsidy 1.99", Math.abs(d4small.shippingSubsidy - 1.99) < 1e-9);
near("d4 on $1.99 label: processing 0.945", d4small.processingFee, 0.945, 1e-9);
near("d4 on $1.99 label: payout 12.065", d4small.netPayout, 12.065, 1e-9);

/* --- 6. legacy own shipping ("Other") --- */
var o = MT.breakdown(withP({ shippingMode: "own" }));
ok("own shipping charged 5.99", o.shippingCharged === 5.99);
ok("own label deduction 0", o.labelDeduction === 0);
ok("own postage outside 5.99", o.postageOutside === 5.99);
ok("own subsidy 0", o.shippingSubsidy === 0);
near("own base 45.99", o.feeBase, 45.99, 1e-9);
near("own processing 1.96767", o.processingFee, 1.96767, 1e-6);
near("own depop payout 44.02233", o.depopPayout, 44.02233, 1e-6);
near("own net payout 38.03233", o.netPayout, 38.03233, 1e-6);
near("own net equals buyer-paid when postage = label", o.netPayout, b.netPayout, 1e-9);

var o2 = MT.breakdown(withP({ shippingMode: "own", ownShip: 8, labelCost: 5.5 }));
ok("own custom shipping charged 8", o2.shippingCharged === 8);
ok("own custom postage 5.5", o2.postageOutside === 5.5);
near("own custom base 48", o2.feeBase, 48, 1e-9);
near("own custom processing 2.034", o2.processingFee, 48 * 0.033 + 0.45, 1e-9);
near("own custom net 40.466", o2.netPayout, 40 + 8 - (48 * 0.033 + 0.45) - 5.5, 1e-9);

/* --- 7. boost 12% and legacy 8% --- */
var bo = MT.breakdown(withP({ boost: "boosted" }));
ok("boosted base = item price only (40)", bo.boostBase === 40);
near("boosted fee 4.80", bo.boostFee, 4.80, 1e-9);
near("boosted net payout 33.23233", bo.netPayout, 33.23233, 1e-6);
near("boosted profit 20.23233", bo.profit, 20.23233, 1e-6);
near("boosted total fees 6.76767", bo.totalFees, 1.96767 + 4.80, 1e-6);
near("boosted effective fee rate", bo.effectiveFeeRate, (1.96767 + 4.80) / 40, 1e-9);

var bl = MT.breakdown(withP({ boost: "legacy" }));
ok("legacy boost base 40", bl.boostBase === 40);
near("legacy boost fee 3.20", bl.boostFee, 3.20, 1e-9);
near("legacy boost net 34.83233", bl.netPayout, 34.83233, 1e-6);
near("legacy boost profit 21.83233", bl.profit, 21.83233, 1e-6);

var bof = MT.breakdown(withP({ boost: "boosted", shippingMode: "free" }));
ok("boosted + free: base is item price only", bof.boostBase === 40);
near("boosted + free: fee 4.80", bof.boostFee, 4.80, 1e-9);
near("boosted + free: net 27.44", bof.netPayout, 32.24 - 4.80, 1e-9);

var boo = MT.breakdown(withP({ boost: "boosted", shippingMode: "own" }));
ok("boosted + own: base includes shipping (45.99)", Math.abs(boo.boostBase - 45.99) < 1e-9);
near("boosted + own: fee 5.5188", boo.boostFee, 45.99 * 0.12, 1e-9);
near("boosted + own: fee delta 0.7188", boo.boostFee - bo.boostFee, 0.7188, 1e-6);
near("boosted + own: net 32.51353", boo.netPayout, 38.03233 - 45.99 * 0.12, 1e-6);

/* --- 8. sales tax in the processing base --- */
var t7 = MT.breakdown(withP({ salesTaxPct: 7 }));
near("7% tax amount 3.2193", t7.salesTax, 45.99 * 0.07, 1e-9);
near("7% tax base 49.2093", t7.feeBase, 49.2093, 1e-9);
near("7% tax processing 2.0739069", t7.processingFee, 49.2093 * 0.033 + 0.45, 1e-9);
near("7% tax processing rounds 2.07", Math.round(t7.processingFee * 100) / 100, 2.07, 1e-9);
near("7% tax net payout 37.9260931", t7.netPayout, 40 - t7.processingFee, 1e-9);
near("7% tax buyer total 52.2093", t7.buyerTotal, 40 + 5.99 + 3.2193 + 3.00, 1e-9);
near("7% tax delta over no tax 0.1062369", t7.processingFee - b.processingFee, 0.1062369, 1e-6);

var tf = MT.breakdown(withP({ salesTaxPct: 7, shippingMode: "free" }));
near("7% tax + free: tax on item only 2.80", tf.salesTax, 40 * 0.07, 1e-9);
near("7% tax + free: processing 1.7764", tf.processingFee, 42.80 * 0.033 + 0.45, 1e-9);
near("7% tax + free: net 32.2436", tf.netPayout, 40 - tf.processingFee - 5.99, 1e-9);

var to = MT.breakdown(withP({ salesTaxPct: 7, shippingMode: "own" }));
near("7% tax + own: tax base 45.99", to.salesTax, 45.99 * 0.07, 1e-9);

/* --- 9. small $15 tee with the $1.99 label --- */
var sm = MT.breakdown(withP({ price: 15, labelCost: 1.99, itemCost: 4, supplies: 0.5 }));
near("small base 16.99", sm.feeBase, 16.99, 1e-9);
near("small processing 1.01067", sm.processingFee, 1.01067, 1e-6);
near("small net 13.98933", sm.netPayout, 13.98933, 1e-6);
near("small effective fee 6.74%", sm.effectiveFeeRate, 1.01067 / 15, 1e-6);
near("small buyer total 18.74", sm.buyerTotal, 15 + 1.99 + 1.75, 1e-9);
near("small profit 9.48933", sm.profit, 9.48933, 1e-6);

/* --- 10. $10 sale with free shipping loses money --- */
var loss = MT.compute(withP({ shippingMode: "free", price: 10, labelCost: 5.99, itemCost: 4, supplies: 0.5, orders: 40, targetPayout: 5, monthlyGoal: 300 }));
near("loss net 3.23", loss.netPayout, 10 - (10 * 0.033 + 0.45) - 5.99, 1e-9);
near("loss profit -1.27", loss.profit, -1.27, 1e-9);
ok("loss warning present", has(loss.warnings, "loss-per-sale"));
ok("loss goal unreachable warning", has(loss.warnings, "goal-unreachable"));

/* --- 11. zero price is inactive --- */
var z = MT.breakdown(withP({ price: 0 }));
ok("zero price inactive", z.active === false);
ok("zero price payout 0", z.netPayout === 0);
ok("zero price processing 0", z.processingFee === 0);
ok("zero price buyer total 0", z.buyerTotal === 0);
ok("zero price marketplace fee 0", z.marketplaceFee === 0);
var zc = MT.compute(withP({ price: 0 }));
ok("zero price keep rate 0", zc.keepRate === 0);
ok("zero price margin 0", zc.margin === 0);

/* --- 12. clamps and negative inputs --- */
var neg = MT.breakdown(withP({ price: -50, itemCost: -5, labelCost: -3, supplies: -1 }));
ok("negative price clamped to 0", neg.price === 0);
ok("negative cost clamped to 0", neg.itemCost === 0);
ok("negative label clamped to 0", neg.labelCost === 0);
ok("negative supplies clamped to 0", neg.supplies === 0);
var bigTax = MT.breakdown(withP({ salesTaxPct: 250 }));
ok("tax rate clamped to 100%", bigTax.taxRate === 1);
var negTax = MT.breakdown(withP({ salesTaxPct: -5 }));
ok("negative tax rate clamped to 0", negTax.taxRate === 0);
var nanP = MT.breakdown(withP({ price: NaN }));
ok("NaN price treated as 0", nanP.price === 0 && nanP.active === false);
var nanLabel = MT.breakdown(withP({ labelCost: NaN }));
ok("NaN label clamps to 0", nanLabel.labelCost === 0);
var nanOwn = MT.breakdown(withP({ ownShip: NaN }));
ok("NaN ownShip clamps to 0", nanOwn.ownShip === 0);

/* --- 13. unknown ids fall back safely --- */
ok("unknown shipping mode -> buyer", MT.shippingModeFor("zzz").id === "buyer");
ok("unknown shipping mode null -> buyer", MT.shippingModeFor(null).id === "buyer");
ok("unknown boost -> none", MT.boostFor("zzz").id === "none");
ok("unknown boost undefined -> none", MT.boostFor(undefined).id === "none");
ok("resolveLabel default", MT.resolveLabel({}) === 5.99);
ok("resolveOwnShip default", MT.resolveOwnShip({}) === 5.99);

/* --- 14. priceForPayout and break-even exactness --- */
ok("priceForPayout 30 -> 31.70", MT.priceForPayout(30, D) === 31.70, "got " + MT.priceForPayout(30, D));
ok("31.70 reaches 30", MT.payoutAtPrice(31.70, D) >= 30 - 1e-9);
ok("31.69 misses 30", MT.payoutAtPrice(31.69, D) < 30 - 1e-9);
ok("priceForPayout 0 -> 0.67 (covers the $0.45 + label processing)", MT.priceForPayout(0, D) === 0.67, "got " + MT.priceForPayout(0, D));
ok("0.66 gives a negative payout", MT.payoutAtPrice(0.66, D) < 0);
ok("0.67 gives a non-negative payout", MT.payoutAtPrice(0.67, D) >= -1e-9);
ok("break-even target 13 -> 14.12", MT.priceForPayout(13, D) === 14.12, "got " + MT.priceForPayout(13, D));
ok("14.12 reaches 13", MT.payoutAtPrice(14.12, D) >= 13 - 1e-9);
ok("14.11 misses 13", MT.payoutAtPrice(14.11, D) < 13 - 1e-9);
ok("priceForPayout 30 free shipping -> 37.69", MT.priceForPayout(30, withP({ shippingMode: "free" })) === 37.69, "got " + MT.priceForPayout(30, withP({ shippingMode: "free" })));
ok("priceForPayout 30 own shipping -> 31.70", MT.priceForPayout(30, withP({ shippingMode: "own" })) === 31.70);
ok("priceForPayout 30 boosted -> 36.19", MT.priceForPayout(30, withP({ boost: "boosted" })) === 36.19, "got " + MT.priceForPayout(30, withP({ boost: "boosted" })));
ok("boosted price for organic net 38.03233 -> 45.67", MT.priceForPayout(MT.compute(D).netPayout, withP({ boost: "boosted" })) === 45.67, "got " + MT.priceForPayout(MT.compute(D).netPayout, withP({ boost: "boosted" })));
ok("legacy boost price for organic net -> 43.61", MT.priceForPayout(MT.compute(D).netPayout, withP({ boost: "legacy" })) === 43.61, "got " + MT.priceForPayout(MT.compute(D).netPayout, withP({ boost: "legacy" })));
ok("priceForPayout unreachable returns null", MT.priceForPayout(1e9, D) === null);
ok("priceForPayout target above max null", MT.priceForPayout(1e12, D) === null);
ok("priceForPayout d2 30 -> 33.70", MT.priceForPayout(30, withP({ shippingMode: "d2" })) === 33.70, "got " + MT.priceForPayout(30, withP({ shippingMode: "d2" })));
ok("priceForPayout own 30 uses own postage", MT.priceForPayout(30, withP({ shippingMode: "own", ownShip: 5.99, labelCost: 9 })) > 31.70);
ok("priceForPayout 30 with 7% tax -> 31.79", MT.priceForPayout(30, withP({ salesTaxPct: 7 })) === 31.79, "got " + MT.priceForPayout(30, withP({ salesTaxPct: 7 })));

/* --- 15. monthly goal and tax set-aside --- */
var g25 = MT.compute(withP({ taxPct: 25 }));
ok("25% tax: orders for $1000 goal is 54", g25.ordersForGoal === 54, "got " + g25.ordersForGoal);
near("25% tax: monthly take-home", g25.monthlyTakeHome, 500.6466 * 0.75, 1e-6);
near("25% tax: tax set aside", g25.taxSetAside, 500.6466 * 0.25, 1e-6);
var gb = MT.compute(withP({ boost: "boosted" }));
ok("boosted: orders for $1000 goal is 50", gb.ordersForGoal === 50, "got " + gb.ordersForGoal);
var gf = MT.compute(withP({ shippingMode: "free" }));
ok("free: orders for $1000 goal is 52", gf.ordersForGoal === 52, "got " + gf.ordersForGoal);
var gzero = MT.compute(withP({ monthlyGoal: 0 }));
ok("zero goal -> 0 orders", gzero.ordersForGoal === 0 && gzero.goalTakeHome === 0);
var gt100 = MT.compute(withP({ taxPct: 100 }));
ok("100% tax goal unreachable", gt100.ordersForGoal === null);
ok("100% tax warning", has(gt100.warnings, "tax-100"));
var gn = MT.compute(withP({ price: 10, shippingMode: "free", labelCost: 5.99, itemCost: 4, supplies: 0.5, monthlyGoal: 500 }));
ok("negative profit goal unreachable", gn.ordersForGoal === null);
var gneg = MT.compute(withP({ price: 2, shippingMode: "free", labelCost: 5.99 }));
ok("negative payout warning", has(gneg.warnings, "negative-payout"), gneg.warnings.join(","));
ok("negative payout value", gneg.netPayout < 0);

/* --- 16. shipping comparison --- */
var cmp = MT.shippingComparison(D);
ok("comparison has 5 rows", cmp.length === 5);
ok("comparison buyer selected", cmp[0].isSelected === true && cmp[0].key === "buyer");
ok("comparison d2 not selected", cmp[1].isSelected === false && cmp[1].key === "d2");
near("comparison buyer net 38.03233", cmp[0].netPayout, 38.03233, 1e-6);
near("comparison d2 net 36.09833", cmp[1].netPayout, 36.09833, 1e-6);
near("comparison free net 32.24", cmp[2].netPayout, 32.24, 1e-9);
ok("comparison raised price 45.99", cmp[3].price === 45.99);
near("comparison raised net 38.03233", cmp[3].netPayout, 38.03233, 1e-6);
near("comparison own net 38.03233", cmp[4].netPayout, 38.03233, 1e-6);
near("comparison buyer shipping paid 0", cmp[0].shippingPaid, 0, 1e-9);
near("comparison d2 shipping paid 2", cmp[1].shippingPaid, 2, 1e-9);
near("comparison free shipping paid 5.99", cmp[2].shippingPaid, 5.99, 1e-9);
near("comparison own shipping paid 5.99", cmp[4].shippingPaid, 5.99, 1e-9);

var cmpBoost = MT.shippingComparison(withP({ boost: "boosted" }));
near("comparison boosted buyer net 33.23233", cmpBoost[0].netPayout, 33.23233, 1e-6);
near("comparison boosted free net 27.44", cmpBoost[2].netPayout, 27.44, 1e-9);
near("comparison boosted raised price net 38.03233", cmpBoost[3].netPayout, 38.03233 - 0.12 * 45.99, 1e-6);

var cmpFreeSel = MT.shippingComparison(withP({ shippingMode: "free" }));
ok("comparison free selected", cmpFreeSel[2].isSelected === true && cmpFreeSel[0].isSelected === false);
var cmpOwnSel = MT.shippingComparison(withP({ shippingMode: "own" }));
ok("comparison own selected", cmpOwnSel[4].isSelected === true);

/* --- 17. boost comparison --- */
var bc = MT.boostComparison(D);
ok("boost comparison has 3 rows", bc.length === 3);
ok("boost comparison order", bc[0].key === "none" && bc[1].key === "boosted" && bc[2].key === "legacy");
ok("boost comparison none selected", bc[0].isSelected === true);
near("boost comparison organic net 38.03233", bc[0].netPayout, 38.03233, 1e-6);
near("boost comparison 12% fee 4.80", bc[1].boostFee, 4.80, 1e-9);
near("boost comparison 12% net 33.23233", bc[1].netPayout, 33.23233, 1e-6);
near("boost comparison 8% fee 3.20", bc[2].boostFee, 3.20, 1e-9);
near("boost comparison 8% net 34.83233", bc[2].netPayout, 34.83233, 1e-6);
ok("boost comparison 12% same-net price 45.67", bc[1].sameNetPrice === 45.67, "got " + bc[1].sameNetPrice);
near("boost comparison 12% extra price 5.67", bc[1].extraPrice, 5.67, 1e-9);
ok("boost comparison none same-net price null", bc[0].sameNetPrice === null && bc[0].extraPrice === null);
ok("boost comparison legacy same-net price 43.61", bc[2].sameNetPrice === 43.61, "got " + bc[2].sameNetPrice);
ok("boost comparison selected 12%", MT.boostComparison(withP({ boost: "boosted" }))[1].isSelected === true);

var bcOwn = MT.boostComparison(withP({ shippingMode: "own", boost: "boosted" }));
near("boost comparison own 12% base 45.99", bcOwn[1].boostBase, 45.99, 1e-9);
near("boost comparison own 12% fee 5.5188", bcOwn[1].boostFee, 5.5188, 1e-9);
near("boost comparison own organic net 38.03233", bcOwn[0].netPayout, 38.03233, 1e-6);

/* --- 18. price table --- */
var pt = MT.priceTable(D);
ok("price table has 10 rows at round prices", pt.length === 10);
ok("price table starts at 10", pt[0].price === 10);
ok("price table ends at 500", pt[9].price === 500);
ok("price table marks current 40", pt[3].price === 40 && pt[3].isCurrent === true);
near("price table $10 processing 0.78", pt[0].processingFee, 10 * 0.033 + 0.45 + 5.99 * 0.033, 1e-9);
near("price table $10 net 9.02", pt[0].netPayout, 10 - (15.99 * 0.033 + 0.45), 1e-9);
near("price table $40 net 38.03233", pt[3].netPayout, 38.03233, 1e-6);
near("price table $100 net 96.05", pt[6].netPayout, 100 - (105.99 * 0.033 + 0.45), 1e-9);
near("price table $500 net 482.85", pt[9].netPayout, 500 - (505.99 * 0.033 + 0.45), 1e-9);
ok("price table no row flagged twice", (function () { var c = 0; for (var i = 0; i < pt.length; i++) if (pt[i].isCurrent) c++; return c === 1; })());

var pt2 = MT.priceTable(withP({ price: 33.33 }));
ok("price table adds custom current price", pt2.length === 11);
ok("price table custom row marked", pt2.some(function (x) { return x.price === 33.33 && x.isCurrent; }));
ok("price table custom sorted", (function () { for (var i = 1; i < pt2.length; i++) if (pt2[i].price < pt2[i - 1].price) return false; return true; })());

var pt0 = MT.priceTable(withP({ price: 0 }));
ok("price table at price 0 has 10 rows", pt0.length === 10);

/* --- 19. comparisons scale with orders --- */
var r20 = MT.compute(withP({ orders: 20 }));
var r40 = MT.compute(withP({ orders: 40 }));
near("double orders doubles monthly profit", r40.monthlyProfit, r20.monthlyProfit * 2, 1e-6);
near("double orders doubles monthly payouts", r40.monthlyPayouts, r20.monthlyPayouts * 2, 1e-6);
near("double orders leaves net payout unchanged", r40.netPayout, r20.netPayout, 1e-9);
near("zero orders -> zero monthly profit", MT.compute(withP({ orders: 0 })).monthlyProfit, 0, 1e-9);

/* --- 20. buyer total never includes the seller's label deduction --- */
var bt = MT.breakdown(withP({ salesTaxPct: 8.25 }));
near("buyer total 8.25% tax", bt.buyerTotal, 40 + 5.99 + 45.99 * 0.0825 + 3.00, 1e-9);
near("buyer total excludes seller payout", bt.buyerTotal - bt.marketplaceFee - bt.salesTax - bt.shippingCharged, 40, 1e-9);

/* --- summary --- */
JSON.stringify({ pass: pass, fails: fails });

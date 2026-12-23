// Unit tests for the Substack fee & net payout calculator core (no DOM, no Node APIs).
// Built and run by tests/run_substack_tests.py with QuickJS:
//   python3 tests/run_substack_tests.py
// The calculation core is extracted from substack-fee-calculator.html between
// its "pure calculation core" markers, so the tests always exercise the
// shipped code.

var MT = window.MTSubstack;

var pass = 0;
var fails = [];

function ok(name, cond, detail) {
  if (cond) { pass++; } else { fails.push(name + (detail ? " — " + detail : "")); }
}
function near(name, actual, expected, tol) {
  var t = tol === undefined ? 0.005 : tol;
  ok(name, isFinite(actual) && Math.abs(actual - expected) <= t, "got " + actual + ", expected " + expected);
}
function withP(o) {
  var q = {}, k;
  for (k in D) { if (Object.prototype.hasOwnProperty.call(D, k)) q[k] = D[k]; }
  for (k in o) { if (Object.prototype.hasOwnProperty.call(o, k)) q[k] = o[k]; }
  return q;
}

var D = {
  price: 8, subscribers: 100, platformFeePct: 10, procPct: 2.9, procFixed: 0.30, billingPct: 0.7,
  intlSharePct: 0, intlFeePct: 1.5, fxSharePct: 0, fxPct: 1, annualSharePct: 0, annualDiscountPct: 20,
  iosSharePct: 0, appleFeePct: 30, raiseIos: true, monthlyCosts: 0, incomeTaxPct: 0,
  targetNetPerSub: 5, monthlyGoal: 3000
};

/* --- 1. default scenario: $8 a month, 100 subscribers, US cards, 10% + 2.9% + $0.30 + 0.7% --- */
var d = MT.compute(D);
near("default net per subscriber 6.612", d.netPerSub, 6.612, 1e-9);
near("default fees per subscriber 1.388", d.feesPerSub, 1.388, 1e-9);
near("default gross per subscriber 8", d.grossPerSub, 8, 1e-9);
near("default gross 800", d.gross, 800);
near("default list value 800", d.listValue, 800);
near("default iOS gross-up 0", d.iosGrossUp, 0);
near("default platform fee 80", d.platformFee, 80);
near("default platform rate 10%", d.platformRate, 0.10, 1e-12);
near("default processing 53.20", d.processing, 53.2);
near("default international component 0", d.intlFee, 0);
near("default Billing 5.60", d.billing, 5.6);
near("default conversion 0", d.conversion, 0);
near("default Apple fee 0", d.appleFee, 0);
near("default total fees 138.80", d.totalFees, 138.8);
near("default effective fee rate 17.35%", d.effectiveFeeRate, 0.1735, 1e-12);
near("default balance 661.20", d.balance, 661.2);
near("default profit before tax 661.20", d.profitBeforeTax, 661.2);
near("default tax 0", d.taxSetAside, 0);
near("default take-home 661.20", d.takeHome, 661.2);
near("default take-home per subscriber 6.612", d.takeHomePerSub, 6.612, 1e-9);
near("default keep rate 82.65%", d.keepRate, 0.8265, 1e-12);
near("default balance per subscriber 6.612", d.balancePerSub, 6.612, 1e-9);
near("default yearly take-home 7,934.40", d.takeHome * 12, 7934.4, 1e-9);
ok("default parts.monthlyNet 6.612", Math.abs(d.parts.monthlyNet - 6.612) < 1e-9);
near("default parts.monthlyPlatform 0.80", d.parts.monthlyPlatform, 0.80, 1e-9);
near("default parts.monthlyProc 0.532", d.parts.monthlyProc, 0.532, 1e-9);
near("default parts.monthlyBilling 0.056", d.parts.monthlyBilling, 0.056, 1e-9);
near("default parts.monthlyFx 0", d.parts.monthlyFx, 0, 1e-12);
near("default parts.monthlyIntl 0", d.parts.monthlyIntl, 0, 1e-12);
near("default parts.annualGrossYear 76.80", d.parts.annualGrossYear, 76.80, 1e-9);
near("default parts.annualPlatformYear 7.68", d.parts.annualPlatformYear, 7.68, 1e-9);
near("default parts.annualProcYear 2.5272", d.parts.annualProcYear, 2.5272, 1e-9);
near("default parts.annualBillingYear 0.5376", d.parts.annualBillingYear, 0.5376, 1e-9);
near("default parts.annualNetYear 66.0552", d.parts.annualNetYear, 66.0552, 1e-9);
near("default parts.annualNet 5.5046", d.parts.annualNet, 5.5046, 1e-9);
near("default parts.iosPrice 11.428571", d.parts.iosPrice, 8 / 0.70, 1e-9);
near("default parts.iosApple 3.428571", d.parts.iosApple, 8 / 0.70 * 0.30, 1e-9);
near("default parts.iosPlatform 0.80", d.parts.iosPlatform, 0.80, 1e-9);
near("default parts.iosNet 7.20", d.parts.iosNet, 7.20, 1e-9);

/* --- 2. published totals: 1,000 and 5,000 subscribers at $8 --- */
var d1000 = MT.compute(withP({ subscribers: 1000 }));
near("1,000 subscribers: net per subscriber 6.612", d1000.netPerSub, 6.612, 1e-9);
near("1,000 subscribers: monthly take-home 6,612", d1000.takeHome, 6612);
near("1,000 subscribers: yearly take-home 79,344", d1000.takeHome * 12, 79344);
var d5000 = MT.compute(withP({ subscribers: 5000 }));
near("5,000 subscribers: monthly take-home 33,060", d5000.takeHome, 33060);
near("5,000 subscribers: yearly take-home 396,720", d5000.takeHome * 12, 396720);

/* --- 3. pricing targets & solvers (default) --- */
near("default required price for $5 net 6.14", d.requiredPrice, 6.14, 1e-9);
near("default required price fees 1.13504", d.requiredPriceFees, 1.13504, 1e-9);
near("default required price reader pays 6.14", d.requiredPricePays, 6.14, 1e-9);
near("default required price net 5.00496", d.requiredPriceNet, 5.00496, 1e-9);
near("default required price effective rate 18.49%", d.requiredPriceFees / d.requiredPricePays, 0.18486, 0.0001);
ok("default required subscribers for $3,000 454", d.requiredSubscribers === 454, String(d.requiredSubscribers));
ok("default break-even subscribers 0", d.breakEvenSubscribers === 0, String(d.breakEvenSubscribers));
ok("default target net 5", d.targetNetPerSub === 5);
ok("default monthly goal 3000", d.monthlyGoal === 3000);
var d8 = MT.compute(withP({ targetNetPerSub: 8 }));
near("$8 net per subscriber needs 9.61 price", d8.requiredPrice, 9.61, 1e-9);
var d3 = MT.compute(withP({ targetNetPerSub: 3 }));
near("$3 net per subscriber needs 3.82 price", d3.requiredPrice, 3.82, 1e-9);
var d4 = MT.compute(withP({ targetNetPerSub: 4 }));
near("$4 net per subscriber needs 4.98 price", d4.requiredPrice, 4.98, 1e-9);
var d661 = MT.compute(withP({ targetNetPerSub: 6.61 }));
near("$6.61 net per subscriber needs $8.00 price", d661.requiredPrice, 8.00, 1e-9);
var d15 = MT.compute(withP({ targetNetPerSub: 15 }));
near("$15 net per subscriber needs 17.71 price", d15.requiredPrice, 17.71, 1e-9);
var d1 = MT.compute(withP({ targetNetPerSub: 1 }));
near("$1 net per subscriber needs 1.51 price", d1.requiredPrice, 1.51, 1e-9);
var d0t = MT.compute(withP({ targetNetPerSub: 0 }));
near("$0 net target needs 0 price", d0t.requiredPrice, 0, 1e-9);
near("$0 net target fees 0", d0t.requiredPriceFees, 0, 1e-9);
var d0g = MT.compute(withP({ monthlyGoal: 0 }));
ok("$0 goal needs 0 subscribers", d0g.requiredSubscribers === 0, String(d0g.requiredSubscribers));
var g1000 = MT.compute(withP({ monthlyGoal: 1000 }));
ok("$1,000 goal needs 152 subscribers", g1000.requiredSubscribers === 152, String(g1000.requiredSubscribers));
var g10000 = MT.compute(withP({ monthlyGoal: 10000 }));
ok("$10,000 goal needs 1513 subscribers", g10000.requiredSubscribers === 1513, String(g10000.requiredSubscribers));
var price0target = MT.compute(withP({ price: 0, targetNetPerSub: 5 }));
near("price 0 still solves target price 6.14", price0target.requiredPrice, 6.14, 1e-9);
near("price 0 net per subscriber -0.30 (fixed fee)", price0target.netPerSub, -0.30, 1e-9);

/* --- 4. price ladder at 100 subscribers --- */
var t5 = MT.compute(withP({ price: 5 }));
near("$5 fees per subscriber 0.98", t5.feesPerSub, 0.98, 1e-9);
near("$5 net per subscriber 4.02", t5.netPerSub, 4.02, 1e-9);
near("$5 effective rate 19.6%", t5.effectiveFeeRate, 0.196, 1e-12);
near("$5 take-home 402", t5.takeHome, 402);
near("$5 keep rate 80.4%", t5.keepRate, 0.804, 1e-12);
var t3 = MT.compute(withP({ price: 3 }));
near("$3 fees per subscriber 0.708", t3.feesPerSub, 0.708, 1e-9);
near("$3 net per subscriber 2.292", t3.netPerSub, 2.292, 1e-9);
near("$3 effective rate 23.6%", t3.effectiveFeeRate, 0.236, 1e-12);
near("$3 take-home 229.20", t3.takeHome, 229.20);
var t1 = MT.compute(withP({ price: 1 }));
near("$1 fees per subscriber 0.436", t1.feesPerSub, 0.436, 1e-9);
near("$1 net per subscriber 0.564", t1.netPerSub, 0.564, 1e-9);
near("$1 effective rate 43.6%", t1.effectiveFeeRate, 0.436, 1e-12);
near("$1 take-home 56.40", t1.takeHome, 56.40);
near("$1 keep rate 56.4%", t1.keepRate, 0.564, 1e-12);
var t10 = MT.compute(withP({ price: 10 }));
near("$10 fees per subscriber 1.66", t10.feesPerSub, 1.66, 1e-9);
near("$10 net per subscriber 8.34", t10.netPerSub, 8.34, 1e-9);
near("$10 effective rate 16.6%", t10.effectiveFeeRate, 0.166, 1e-12);
near("$10 take-home 834", t10.takeHome, 834);
var t15 = MT.compute(withP({ price: 15 }));
near("$15 fees per subscriber 2.34", t15.feesPerSub, 2.34, 1e-9);
near("$15 net per subscriber 12.66", t15.netPerSub, 12.66, 1e-9);
near("$15 effective rate 15.6%", t15.effectiveFeeRate, 0.156, 1e-12);
near("$15 take-home 1266", t15.takeHome, 1266);
var t25 = MT.compute(withP({ price: 25 }));
near("$25 fees per subscriber 3.70", t25.feesPerSub, 3.70, 1e-9);
near("$25 net per subscriber 21.30", t25.netPerSub, 21.30, 1e-9);
near("$25 effective rate 14.8%", t25.effectiveFeeRate, 0.148, 1e-12);
near("$25 take-home 2130", t25.takeHome, 2130);
var t50 = MT.compute(withP({ price: 50 }));
near("$50 fees per subscriber 7.10", t50.feesPerSub, 7.10, 1e-9);
near("$50 net per subscriber 42.90", t50.netPerSub, 42.90, 1e-9);
near("$50 effective rate 14.2%", t50.effectiveFeeRate, 0.142, 1e-12);
near("$50 take-home 4290", t50.takeHome, 4290);
var t100 = MT.compute(withP({ price: 100 }));
near("$100 fees per subscriber 13.90", t100.feesPerSub, 13.90, 1e-9);
near("$100 net per subscriber 86.10", t100.netPerSub, 86.10, 1e-9);
near("$100 effective rate 13.9%", t100.effectiveFeeRate, 0.139, 1e-12);
near("$100 platform fee 1000", t100.platformFee, 1000, 1e-9);
near("$100 processing 320", t100.processing, 320, 1e-9);
near("$100 Billing 70", t100.billing, 70, 1e-9);
near("$100 total fees 1390", t100.totalFees, 1390, 1e-9);
near("$100 take-home 8610", t100.takeHome, 8610);

/* --- 5. annual billing --- */
var ann100 = MT.compute(withP({ annualSharePct: 100 }));
near("annual only: gross per month 6.40", ann100.grossPerSub, 6.40, 1e-9);
near("annual only: net per subscriber 5.5046", ann100.netPerSub, 5.5046, 1e-9);
near("annual only: fees per subscriber 0.8954", ann100.feesPerSub, 0.8954, 1e-9);
near("annual only: effective rate 13.990625%", ann100.effectiveFeeRate, 0.13990625, 1e-12);
near("annual only: monthly take-home 550.46", ann100.takeHome, 550.46, 1e-9);
near("annual only: monthly reader payments 640", ann100.gross, 640, 1e-9);
near("annual only: monthly fees 89.54", ann100.totalFees, 89.54, 1e-9);
var ann40 = MT.compute(withP({ annualSharePct: 40, subscribers: 200 }));
near("annual 40% of 200: gross 1472", ann40.gross, 1472, 1e-9);
near("annual 40% of 200: fees 238.192", ann40.totalFees, 238.192, 1e-9);
near("annual 40% of 200: take-home 1233.808", ann40.takeHome, 1233.808, 1e-9);
near("annual 40% of 200: net per subscriber 6.16904", ann40.netPerSub, 6.16904, 1e-9);
near("annual 40% of 200: effective rate 16.1815%", ann40.effectiveFeeRate, 0.161815217391, 1e-9);
near("annual 40% of 200: parts.monthlyPart 0.6", ann40.parts.monthlyPart, 0.6, 1e-12);
near("annual 40% of 200: parts.annualPart 0.4", ann40.parts.annualPart, 0.4, 1e-12);
near("all monthly 200 subscribers: take-home 1322.40", MT.compute(withP({ subscribers: 200 })).takeHome, 1322.40, 1e-9);
near("annual 40% gives up 88.592 a month", MT.compute(withP({ subscribers: 200 })).takeHome - ann40.takeHome, 88.592, 1e-9);
var annSolve = MT.compute(withP({ annualSharePct: 40, targetNetPerSub: 5 }));
near("annual 40%: $5 net needs 6.53 price", annSolve.requiredPrice, 6.53, 1e-9);

/* --- 6. iOS in-app purchases --- */
var iosRaised = MT.compute(withP({ iosSharePct: 100 }));
near("iOS raised: in-app price 11.428571", iosRaised.parts.iosPrice, 8 / 0.70, 1e-9);
near("iOS raised: Apple fee per subscriber 3.428571", iosRaised.parts.iosApple, 8 / 0.70 * 0.30, 1e-9);
near("iOS raised: Substack fee on web price 0.80", iosRaised.parts.iosPlatform, 0.80, 1e-9);
near("iOS raised: net per subscriber 7.20", iosRaised.netPerSub, 7.20, 1e-9);
near("iOS raised: fees per subscriber 4.228571", iosRaised.feesPerSub, 11.428571428571429 - 7.20, 1e-9);
near("iOS raised: effective rate 37%", iosRaised.effectiveFeeRate, 0.37, 1e-9);
near("iOS raised: take-home at 100 subscribers 720", iosRaised.takeHome, 720, 1e-9);
near("iOS raised: no Stripe processing or Billing", iosRaised.processing + iosRaised.billing, 0, 1e-12);
var iosAbsorb = MT.compute(withP({ iosSharePct: 100, raiseIos: false }));
near("iOS absorbed: in-app price 8", iosAbsorb.parts.iosPrice, 8, 1e-9);
near("iOS absorbed: Apple fee per subscriber 2.40", iosAbsorb.parts.iosApple, 2.40, 1e-9);
near("iOS absorbed: Substack fee 0.80", iosAbsorb.parts.iosPlatform, 0.80, 1e-9);
near("iOS absorbed: net per subscriber 4.80", iosAbsorb.netPerSub, 4.80, 1e-9);
near("iOS absorbed: fees per subscriber 3.20", iosAbsorb.feesPerSub, 3.20, 1e-9);
near("iOS absorbed: effective rate 40%", iosAbsorb.effectiveFeeRate, 0.40, 1e-12);
near("iOS absorbed: take-home at 100 subscribers 480", iosAbsorb.takeHome, 480, 1e-9);
var iosRaised15 = MT.compute(withP({ iosSharePct: 100, appleFeePct: 15 }));
near("iOS raised at 15%: in-app price 9.411765", iosRaised15.parts.iosPrice, 8 / 0.85, 1e-9);
near("iOS raised at 15%: Apple fee per subscriber 1.411765", iosRaised15.parts.iosApple, 8 / 0.85 * 0.15, 1e-9);
near("iOS raised at 15%: net per subscriber 7.20", iosRaised15.netPerSub, 7.20, 1e-9);
var iosAbsorb15 = MT.compute(withP({ iosSharePct: 100, raiseIos: false, appleFeePct: 15 }));
near("iOS absorbed at 15%: Apple fee per subscriber 1.20", iosAbsorb15.parts.iosApple, 1.20, 1e-9);
near("iOS absorbed at 15%: net per subscriber 6.00", iosAbsorb15.netPerSub, 6.00, 1e-9);
var ios50 = MT.compute(withP({ iosSharePct: 50, subscribers: 200 }));
near("iOS 50% of 200: gross 1942.857143", ios50.gross, 800 + 100 * 8 / 0.70, 1e-6);
near("iOS 50% of 200: ios gross-up 342.857143", ios50.iosGrossUp, 100 * (8 / 0.70 - 8), 1e-6);
near("iOS 50% of 200: total fees 561.657143", ios50.totalFees, 138.8 + 100 * (8 / 0.70 * 0.30 + 0.80), 1e-6);
near("iOS 50% of 200: take-home 1381.20", ios50.takeHome, 1381.20, 1e-6);
near("iOS 50% of 200: net per subscriber 6.906", ios50.netPerSub, 6.906, 1e-6);
var ios50Abs = MT.compute(withP({ iosSharePct: 50, subscribers: 200, raiseIos: false }));
near("iOS 50% absorbed of 200: ios gross-up 0", ios50Abs.iosGrossUp, 0, 1e-12);
near("iOS 50% absorbed of 200: take-home 1141.20", ios50Abs.takeHome, 1141.20, 1e-9);
var ios10 = MT.compute(withP({ price: 10, iosSharePct: 100 }));
near("iOS $10 raised: in-app price 14.285714", ios10.parts.iosPrice, 10 / 0.70, 1e-9);
near("iOS $10 raised: Apple fee per subscriber 4.285714", ios10.parts.iosApple, 10 / 0.70 * 0.30, 1e-9);
near("iOS $10 raised: net 9.00", ios10.netPerSub, 9.00, 1e-9);
near("iOS $10 web net 8.34", ios10.parts.monthlyNet, 8.34, 1e-9);
var ios10Abs = MT.compute(withP({ price: 10, iosSharePct: 100, raiseIos: false }));
near("iOS $10 absorbed: net 6.00", ios10Abs.netPerSub, 6.00, 1e-9);
var iosSolve = MT.compute(withP({ iosSharePct: 50, targetNetPerSub: 5 }));
near("iOS 50% raised: $5 net needs 5.84 price", iosSolve.requiredPrice, 5.84, 1e-9);
var iosAbsSolve = MT.compute(withP({ iosSharePct: 50, raiseIos: false, targetNetPerSub: 5 }));
near("iOS 50% absorbed: $5 net needs 7.04 price", iosAbsSolve.requiredPrice, 7.04, 1e-9);
var iosSolve8 = MT.compute(withP({ iosSharePct: 50, targetNetPerSub: 8 }));
near("iOS 50% raised: $8 net needs 9.25 price", iosSolve8.requiredPrice, 9.25, 1e-9);

/* --- 7. international cards and currency conversion --- */
var intl100 = MT.compute(withP({ intlSharePct: 100 }));
near("100% international: surcharge per subscriber 0.12", intl100.parts.monthlyIntl, 0.12, 1e-9);
near("100% international: processing per subscriber 0.652", intl100.parts.monthlyProc, 0.652, 1e-9);
near("100% international: fees per subscriber 1.508", intl100.feesPerSub, 1.508, 1e-9);
near("100% international: net per subscriber 6.492", intl100.netPerSub, 6.492, 1e-9);
near("100% international: effective rate 18.85%", intl100.effectiveFeeRate, 0.1885, 1e-12);
near("100% international: international fee at 100 subs 12", intl100.intlFee, 12, 1e-9);
var intl40 = MT.compute(withP({ intlSharePct: 40 }));
near("40% international: surcharge per subscriber 0.048", intl40.parts.monthlyIntl, 0.048, 1e-9);
near("40% international: processing per subscriber 0.58", intl40.parts.monthlyProc, 0.58, 1e-9);
near("40% international: fees per subscriber 1.436", intl40.feesPerSub, 1.436, 1e-9);
near("40% international: net per subscriber 6.564", intl40.netPerSub, 6.564, 1e-9);
near("40% international: effective rate 17.95%", intl40.effectiveFeeRate, 0.1795, 1e-12);
near("40% international: international fee at 100 subs 4.80", intl40.intlFee, 4.80, 1e-9);
var fx20 = MT.compute(withP({ fxSharePct: 20, fxPct: 1 }));
near("20% conversion at 1%: per subscriber 0.016", fx20.parts.monthlyFx, 0.016, 1e-9);
near("20% conversion at 1%: net per subscriber 6.596", fx20.netPerSub, 6.596, 1e-9);
near("20% conversion at 1%: fees per subscriber 1.404", fx20.feesPerSub, 1.404, 1e-9);
near("20% conversion at 1%: conversion at 100 subs 1.60", fx20.conversion, 1.60, 1e-9);
var intlFx = MT.compute(withP({ intlSharePct: 40, fxSharePct: 20, fxPct: 1 }));
near("intl 40% + fx 20%: net per subscriber 6.548", intlFx.netPerSub, 6.548, 1e-9);
near("intl 40% + fx 20%: fees per subscriber 1.452", intlFx.feesPerSub, 1.452, 1e-9);
near("intl 40% + fx 20%: effective rate 18.15%", intlFx.effectiveFeeRate, 0.1815, 1e-12);
near("intl 40% + fx 20%: conversion fee at 100 subs 1.60", intlFx.conversion, 1.60, 1e-9);
var intlOff = MT.compute(withP({ intlSharePct: 100, intlFeePct: 0 }));
near("international surcharge 0%: net back to 6.612", intlOff.netPerSub, 6.612, 1e-9);
var intlSolve = MT.compute(withP({ intlSharePct: 100, targetNetPerSub: 5 }));
near("100% international: $5 net needs 6.25 price", intlSolve.requiredPrice, 6.25, 1e-9);
var fxSolve = MT.compute(withP({ fxSharePct: 100, fxPct: 2, targetNetPerSub: 5 }));
near("100% conversion at 2%: $5 net needs 6.28 price", fxSolve.requiredPrice, 6.28, 1e-9);
var annualFx = MT.compute(withP({ annualSharePct: 100, intlSharePct: 100, fxSharePct: 100, fxPct: 2 }));
near("annual + intl + fx: annual proc year 3.368", annualFx.parts.annualProcYear, 76.8 * 0.044 + 0.30, 1e-9);
near("annual + intl + fx: annual fx year 1.536", annualFx.parts.annualFxYear, 76.8 * 0.02, 1e-9);
near("annual + intl + fx: annual net year 64.88", annualFx.parts.annualNetYear, 76.8 - 7.68 - (76.8 * 0.044 + 0.30) - 0.5376 - 1.536, 1e-9);

/* --- 8. costs, tax and break-even --- */
var costs100 = MT.compute(withP({ monthlyCosts: 100 }));
near("costs 100: profit before tax 561.20", costs100.profitBeforeTax, 561.20, 1e-9);
near("costs 100: tax 0", costs100.taxSetAside, 0, 1e-12);
near("costs 100: take-home 561.20", costs100.takeHome, 561.20, 1e-9);
ok("costs 100: break-even 16 subscribers", costs100.breakEvenSubscribers === 16, String(costs100.breakEvenSubscribers));
var tax20 = MT.compute(withP({ incomeTaxPct: 20 }));
near("tax 20%: tax set-aside 132.24", tax20.taxSetAside, 132.24, 1e-9);
near("tax 20%: take-home 528.96", tax20.takeHome, 528.96, 1e-9);
near("tax 20%: keep rate 66.12%", tax20.keepRate, 0.6612, 1e-12);
ok("tax 20%: $3,000 goal needs 568 subscribers", tax20.requiredSubscribers === 568, String(tax20.requiredSubscribers));
var costs200 = MT.compute(withP({ monthlyCosts: 200 }));
ok("costs 200: $3,000 goal needs 484 subscribers", costs200.requiredSubscribers === 484, String(costs200.requiredSubscribers));
var costsTax = MT.compute(withP({ monthlyCosts: 200, incomeTaxPct: 20 }));
near("costs 200 + tax 20%: profit 461.20", costsTax.profitBeforeTax, 461.20, 1e-9);
near("costs 200 + tax 20%: tax 92.24", costsTax.taxSetAside, 92.24, 1e-9);
near("costs 200 + tax 20%: take-home 368.96", costsTax.takeHome, 368.96, 1e-9);
var costs500none = MT.compute(withP({ subscribers: 0, monthlyCosts: 500 }));
near("0 subscribers, costs 500: take-home -500", costs500none.takeHome, -500, 1e-9);
ok("0 subscribers, costs 500: break-even 76", costs500none.breakEvenSubscribers === 76, String(costs500none.breakEvenSubscribers));
var lossTax = MT.compute(withP({ subscribers: 0, monthlyCosts: 50, incomeTaxPct: 30 }));
near("loss: tax set-aside 0", lossTax.taxSetAside, 0, 1e-12);
near("loss: take-home -50", lossTax.takeHome, -50, 1e-9);

/* --- 9. Stripe-direct comparison --- */
near("compare direct take-home 741.20", d.compare.direct.takeHome, 741.20, 1e-9);
near("compare direct delta +80", d.compare.direct.delta, 80, 1e-9);
ok("compare direct platform fee 0", d.compare.direct.platformFeePct === 0);
near("compare standard take-home 661.20", d.compare.standard.takeHome, 661.20, 1e-9);
near("compare standard delta 0", d.compare.standard.delta, 0, 1e-12);
ok("compare standard platform fee 10", d.compare.standard.platformFeePct === 10);
var noPlat = MT.compute(withP({ platformFeePct: 0 }));
near("0% platform fee: net per subscriber 7.412", noPlat.netPerSub, 7.412, 1e-9);
near("0% platform fee: fees per subscriber 0.588", noPlat.feesPerSub, 0.588, 1e-9);
near("0% platform fee: effective rate 7.35%", noPlat.effectiveFeeRate, 0.0735, 1e-12);
near("0% platform fee: take-home 741.20", noPlat.takeHome, 741.20, 1e-9);
near("0% platform fee: direct delta 0", noPlat.compare.direct.delta, 0, 1e-12);
near("0% platform fee: standard delta -80", noPlat.compare.standard.delta, -80, 1e-9);
var noPlatSolve = MT.compute(withP({ platformFeePct: 0, targetNetPerSub: 5 }));
near("0% platform fee: $5 net needs 5.50 price", noPlatSolve.requiredPrice, 5.50, 1e-9);

/* --- 10. platform-fee variations --- */
var plat5 = MT.compute(withP({ platformFeePct: 5 }));
near("5% platform fee: platform fee 40 at 100 subs", plat5.platformFee, 40, 1e-9);
near("5% platform fee: net per subscriber 7.012", plat5.netPerSub, 7.012, 1e-9);
near("5% platform fee: fees per subscriber 0.988", plat5.feesPerSub, 0.988, 1e-9);
near("5% platform fee: take-home 701.20", plat5.takeHome, 701.20, 1e-9);
var plat100 = MT.compute(withP({ platformFeePct: 100 }));
near("100% platform fee: net per subscriber -0.588", plat100.netPerSub, -0.588, 1e-9);
near("100% platform fee: effective rate 107.35%", plat100.effectiveFeeRate, 1.0735, 1e-12);
ok("100% platform fee: no price reaches $5 net", plat100.requiredPrice === null, String(plat100.requiredPrice));
ok("100% platform fee: no subscriber count reaches $3,000", plat100.requiredSubscribers === null, String(plat100.requiredSubscribers));
var noBilling = MT.compute(withP({ billingPct: 0 }));
near("0% Billing: fees per subscriber 1.332", noBilling.feesPerSub, 1.332, 1e-9);
near("0% Billing: net per subscriber 6.668", noBilling.netPerSub, 6.668, 1e-9);
var noFixed = MT.compute(withP({ procFixed: 0 }));
near("no fixed card fee: fees per subscriber 1.088", noFixed.feesPerSub, 1.088, 1e-9);
near("no fixed card fee: net per subscriber 6.912", noFixed.netPerSub, 6.912, 1e-9);
var proc25 = MT.compute(withP({ procPct: 2.5 }));
near("2.5% card rate: processing per subscriber 0.50", proc25.parts.monthlyProc, 0.50, 1e-9);
near("2.5% card rate: net per subscriber 6.644", proc25.netPerSub, 6.644, 1e-9);

/* --- 11. zero subscribers and edge cases --- */
var zeroSubs = MT.compute(withP({ subscribers: 0 }));
near("0 subscribers: gross 0", zeroSubs.gross, 0);
near("0 subscribers: total fees 0", zeroSubs.totalFees, 0);
near("0 subscribers: take-home 0", zeroSubs.takeHome, 0);
near("0 subscribers: net per subscriber still 6.612", zeroSubs.netPerSub, 6.612, 1e-9);
ok("0 subscribers: $3,000 goal still 454", zeroSubs.requiredSubscribers === 454, String(zeroSubs.requiredSubscribers));
near("0 subscribers: effective fee rate 0", zeroSubs.effectiveFeeRate, 0, 1e-12);
near("0 subscribers: keep rate 0", zeroSubs.keepRate, 0, 1e-12);
near("0 subscribers: take-home per subscriber 0", zeroSubs.takeHomePerSub, 0, 1e-12);
var clamped = MT.compute(withP({ price: -5, subscribers: -10, platformFeePct: 150, procPct: -2, procFixed: -1,
  billingPct: -1, intlSharePct: -5, intlFeePct: 200, fxSharePct: 150, fxPct: -1, annualSharePct: 150,
  annualDiscountPct: -5, iosSharePct: -5, appleFeePct: 200, incomeTaxPct: -10, monthlyCosts: -100,
  targetNetPerSub: -4, monthlyGoal: -100 }));
near("clamps: negative price and fixed fee -> 0 net per subscriber", clamped.netPerSub, 0, 1e-9);
near("clamps: negative subscribers -> 0 gross", clamped.gross, 0);
near("clamps: platform pct capped at 100", clamped.parts.platformPct, 100);
near("clamps: proc pct -2 -> 0", clamped.parts.procPct, 0);
near("clamps: proc fixed -1 -> 0", clamped.parts.procFixed, 0);
near("clamps: billing -1 -> 0", clamped.parts.billingPct, 0);
near("clamps: intl share -5 -> 0", clamped.parts.intlShare, 0, 1e-12);
near("clamps: intl fee 200 -> 100", clamped.parts.intlFeePct, 100);
near("clamps: fx share 150 -> 100%", clamped.parts.fxShare, 1, 1e-12);
near("clamps: fx pct -1 -> 0", clamped.parts.fxPct, 0);
near("clamps: annual share 150 -> 100%", clamped.parts.annualShare, 1, 1e-12);
near("clamps: annual discount -5 -> 0", clamped.parts.annualDiscount, 0);
near("clamps: ios share -5 -> 0", clamped.parts.iosShare, 0, 1e-12);
near("clamps: Apple fee 200 -> 100", clamped.parts.appleFeePct, 100);
near("clamps: income tax -10 -> 0", clamped.incomeTaxPct, 0);
near("clamps: monthly costs -100 -> 0", clamped.monthlyCosts, 0);
ok("clamps: target -4 -> 0", clamped.targetNetPerSub === 0);
ok("clamps: goal -100 -> 0", clamped.monthlyGoal === 0);
ok("clamps: goal 0 -> 0 subscribers", clamped.requiredSubscribers === 0);
near("clamps: target 0 -> 0 price", clamped.requiredPrice, 0, 1e-12);
var clamped2 = MT.compute(withP({ platformFeePct: 150, intlSharePct: 150, fxSharePct: 150, annualSharePct: 150,
  annualDiscountPct: 200, iosSharePct: 150, appleFeePct: 150 }));
ok("clamps2: ios share 150 -> 100%", clamped2.parts.iosShare === 1);
near("clamps2: annual discount 200 -> 100%", clamped2.parts.annualDiscount, 1, 1e-12);
near("clamps2: platform 150 -> 100%", clamped2.parts.platformPct, 100);
var apple100 = MT.compute(withP({ iosSharePct: 100, appleFeePct: 100, raiseIos: true }));
near("Apple fee 100% raised: in-app price stays price", apple100.parts.iosPrice, 8, 1e-9);
near("Apple fee 100% raised: Apple takes whole price", apple100.parts.iosApple, 8, 1e-9);
near("Apple fee 100% raised: total Apple fee 800 at 100 subs", apple100.appleFee, 800, 1e-9);
near("Apple fee 100% raised: net -0.80", apple100.netPerSub, -0.80, 1e-9);
var noRaiseFlag = MT.compute(withP({ iosSharePct: 100, raiseIos: undefined }));
near("missing raiseIos defaults to adjusted pricing (net 7.20)", noRaiseFlag.netPerSub, 7.20, 1e-9);
var discount100 = MT.compute(withP({ annualSharePct: 100, annualDiscountPct: 100 }));
near("100% annual discount: yearly payment 0", discount100.parts.annualGrossYear, 0, 1e-12);
near("100% annual discount: one fixed fee / 12", discount100.parts.annualProc, 0.30 / 12, 1e-9);
near("100% annual discount: net per month -0.025", discount100.parts.annualNet, -0.025, 1e-9);
var noDiscount = MT.compute(withP({ annualSharePct: 100, annualDiscountPct: 0 }));
near("0% annual discount: yearly payment 96", noDiscount.parts.annualGrossYear, 96, 1e-9);
near("0% annual discount: net per year 96 - 9.6 - (2.784+0.30) - 0.672 = 82.644", noDiscount.parts.annualNetYear, 82.644, 1e-9);
near("0% annual discount: net per month 6.887", noDiscount.parts.annualNet, 6.887, 1e-9);
near("0% annual discount: beats monthly 6.612", noDiscount.parts.annualNet - noDiscount.parts.monthlyNet, 0.275, 1e-9);

/* --- 12. table --- */
var table = MT.table(D);
ok("table returns 9 standard rows for $8 price", table.length === 9, String(table.length));
ok("table first row $1", table[0].price === 1);
ok("table last row $100", table[8].price === 100);
ok("table marks $8 as current", table[3].isCurrent === true && table[3].price === 8);
ok("table marks only one row as current", table.filter(function (r) { return r.isCurrent; }).length === 1);
near("table $1 fees 0.436", table[0].feesPerSub, 0.436, 1e-9);
near("table $1 net 0.564", table[0].netPerSub, 0.564, 1e-9);
near("table $3 fees 0.708", table[1].feesPerSub, 0.708, 1e-9);
near("table $3 effective 23.6%", table[1].effectiveFeeRate, 0.236, 1e-12);
near("table $8 take-home 661.20", table[3].takeHome, 661.20, 1e-9);
near("table $10 fees 1.66", table[4].feesPerSub, 1.66, 1e-9);
near("table $15 take-home 1266", table[5].takeHome, 1266, 1e-9);
near("table $100 take-home 8610", table[8].takeHome, 8610, 1e-9);
var tableCustom = MT.table(withP({ price: 12.5, subscribers: 50 }));
ok("table adds custom $12.50 row (10 rows)", tableCustom.length === 10, String(tableCustom.length));
ok("table custom row is marked current", tableCustom[5].price === 12.5 && tableCustom[5].isCurrent === true);
near("table custom $12.50 net 10.50", tableCustom[5].netPerSub, 10.50, 1e-9);
near("table custom $12.50 fees 2.00", tableCustom[5].feesPerSub, 2.00, 1e-9);
near("table custom $12.50 take-home at 50 subs 525", tableCustom[5].takeHome, 525, 1e-9);
var tableZero = MT.table(withP({ price: 0, subscribers: 0 }));
ok("table with $0 price returns the 9 standard rows", tableZero.length === 9, String(tableZero.length));
ok("table with $0 price marks no row current", tableZero.filter(function (r) { return r.isCurrent; }).length === 0);
var table50 = MT.table(withP({ subscribers: 50 }));
near("table with 50 subscribers: $8 take-home 330.60", table50[3].takeHome, 330.60, 1e-9);

/* --- 13. perSub helper returns the same numbers as compute --- */
var pm = MT.perSub(withP({ price: 15 }));
near("perSub $15 monthly net 12.66", pm.monthlyNet, 12.66, 1e-9);
near("perSub $15 net 12.66", pm.net, 12.66, 1e-9);
near("perSub $15 fees 2.34", pm.totalFees, 2.34, 1e-9);
near("compute $15 net per subscriber matches perSub", MT.core(withP({ price: 15 })).netPerSub, pm.net, 1e-12);
var pmIntl = MT.perSub(withP({ intlSharePct: 50 }));
near("perSub 50% international: intl component 0.06", pmIntl.intl, 0.06, 1e-9);
near("perSub 50% international: processing 0.592", pmIntl.processing, 8 * 0.0365 + 0.30, 1e-9);

/* --- 14. exports --- */
ok("platformPct exported as 10", MT.platformPct === 10);
ok("compute exported", typeof MT.compute === "function");
ok("core exported", typeof MT.core === "function");
ok("perSub exported", typeof MT.perSub === "function");
ok("table exported", typeof MT.table === "function");

/* --- done --- */
JSON.stringify({ pass: pass, fails: fails });

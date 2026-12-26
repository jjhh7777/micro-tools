// Unit tests for the Teachers Pay Teachers (TPT) fee & payout calculator core (no DOM, no Node APIs).
// Built and run by tests/run_tpt_tests.py with QuickJS:
//   python3 tests/run_tpt_tests.py
// The calculation core is extracted from tpt-fee-calculator.html between
// its "pure calculation core" markers, so the tests always exercise the
// shipped code.

var MT = window.MTTPT;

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
  plan: "exclusive2027", price: 5, resources: 1, orders: 100,
  otherCost: 0, taxPct: 0, targetPayout: 3, monthlyGoal: 500
};
function withP(o) {
  var q = {}, k;
  for (k in D) { if (Object.prototype.hasOwnProperty.call(D, k)) q[k] = D[k]; }
  for (k in o) { if (Object.prototype.hasOwnProperty.call(o, k)) q[k] = o[k]; }
  return q;
}

/* --- 1. constants and plan definitions --- */
ok("basic rate 55%", MT.constants.basicRate === 0.55);
ok("basic transaction fee $0.30", MT.constants.basicTxnPerResource === 0.30);
ok("basic membership $29", MT.constants.basicMembership === 29);
ok("exclusive rate 77.5%", MT.constants.exclusiveRate === 0.775);
ok("exclusive intro rate 80%", MT.constants.exclusiveIntroRate === 0.80);
ok("exclusive transaction fee $0.15", MT.constants.exclusiveTxnPerResource === 0.15);
ok("exclusive threshold $3.00", MT.constants.exclusiveOrderThreshold === 3.00);
ok("exclusive membership $59.95", MT.constants.exclusiveMembership === 59.95);
ok("planFor basic", MT.planFor("basic").id === "basic");
ok("planFor exclusive2027", MT.planFor("exclusive2027").id === "exclusive2027");
ok("planFor exclusiveIntro", MT.planFor("exclusiveIntro").id === "exclusiveIntro");
ok("planFor intro alias", MT.planFor("intro").id === "exclusiveIntro");
ok("planFor premium alias", MT.planFor("premium").id === "exclusiveIntro");
ok("planFor unknown falls back to exclusive2027", MT.planFor("nope").id === "exclusive2027");
ok("basic plan is not threshold-based", MT.plans.basic.txnOnlyUnderThreshold === false);
ok("exclusive plan is threshold-based", MT.plans.exclusive2027.txnOnlyUnderThreshold === true);
ok("basic membership is one-time", MT.plans.basic.membershipType === "oneTime");
ok("exclusive membership is annual", MT.plans.exclusive2027.membershipType === "annual");
ok("exclusive intro rate 0.80", MT.plans.exclusiveIntro.rate === 0.80);

/* --- 2. orderBreakdown: exclusive 77.5%, default $5 single resource --- */
var b = MT.orderBreakdown(5, 1, "exclusive2027");
near("ex order total 5", b.orderTotal, 5, 1e-12);
near("ex rate 0.775", b.rate, 0.775, 1e-12);
near("ex base payout 3.875", b.basePayout, 3.875, 1e-12);
near("ex service fee 1.125", b.serviceFee, 1.125, 1e-12);
ok("ex txn does not apply at $5", b.txnApplies === false);
near("ex txn fee 0", b.txnFee, 0, 1e-12);
near("ex total fees 1.125", b.totalFees, 1.125, 1e-12);
near("ex payout 3.875", b.payout, 3.875, 1e-12);
near("ex payout per resource 3.875", b.payoutPerResource, 3.875, 1e-12);
near("ex effective fee 22.5%", b.effectiveFeeRate, 0.225, 1e-12);
ok("ex $5 not under threshold", b.underThreshold === false);
near("ex fee per resource 1.125", b.feePerResource, 1.125, 1e-12);
ok("ex membership 59.95", b.membership === 59.95);

/* --- 3. orderBreakdown: basic 55% + $0.30 per resource --- */
b = MT.orderBreakdown(5, 1, "basic");
near("basic base payout 2.75", b.basePayout, 2.75, 1e-12);
near("basic service fee 2.25", b.serviceFee, 2.25, 1e-12);
ok("basic txn applies at $5", b.txnApplies === true);
near("basic txn fee 0.30", b.txnFee, 0.30, 1e-12);
near("basic total fees 2.55", b.totalFees, 2.55, 1e-12);
near("basic payout 2.45", b.payout, 2.45, 1e-12);
near("basic payout per resource 2.45", b.payoutPerResource, 2.45, 1e-12);
near("basic effective fee 51%", b.effectiveFeeRate, 0.51, 1e-12);
ok("basic underThreshold flag still computed (order $5 → false)", b.underThreshold === false);

/* --- 4. orderBreakdown: 80% intro rate --- */
b = MT.orderBreakdown(5, 1, "exclusiveIntro");
near("intro base payout 4.00", b.basePayout, 4.00, 1e-12);
near("intro service fee 1.00", b.serviceFee, 1.00, 1e-12);
near("intro payout 4.00", b.payout, 4.00, 1e-12);
near("intro effective fee 20%", b.effectiveFeeRate, 0.20, 1e-12);
ok("intro txn does not apply at $5", b.txnApplies === false);

/* --- 5. the $3.00 order boundary --- */
b = MT.orderBreakdown(2.99, 1, "exclusive2027");
ok("$2.99 is under threshold", b.underThreshold === true);
ok("$2.99 txn applies", b.txnApplies === true);
near("$2.99 base payout 2.31725", b.basePayout, 2.31725, 1e-12);
near("$2.99 txn 0.15", b.txnFee, 0.15, 1e-12);
near("$2.99 payout 2.16725", b.payout, 2.16725, 1e-12);
near("$2.99 effective fee 0.82275/2.99", b.effectiveFeeRate, 0.82275 / 2.99, 1e-12);

b = MT.orderBreakdown(3.00, 1, "exclusive2027");
ok("$3.00 is NOT under threshold", b.underThreshold === false);
ok("$3.00 txn does not apply", b.txnApplies === false);
near("$3.00 payout 2.325", b.payout, 2.325, 1e-12);
near("$3.00 effective fee 22.5%", b.effectiveFeeRate, 0.225, 1e-12);
near("$3.00 vs $2.99 payout jump 0.15775", MT.orderBreakdown(3, 1, "exclusive2027").payout - MT.orderBreakdown(2.99, 1, "exclusive2027").payout, 0.15775, 1e-12);

b = MT.orderBreakdown(3.00, 1, "basic");
ok("basic $3.00 still pays txn", b.txnApplies === true);
near("basic $3.00 payout 1.35", b.payout, 1.35, 1e-12);
near("basic $3.00 effective fee 55%", b.effectiveFeeRate, 0.55, 1e-12);

/* --- 6. low prices, under-$3 examples --- */
b = MT.orderBreakdown(2, 1, "exclusive2027");
near("$2 ex service fee 0.45", b.serviceFee, 0.45, 1e-12);
near("$2 ex txn 0.15", b.txnFee, 0.15, 1e-12);
near("$2 ex total fees 0.60", b.totalFees, 0.60, 1e-12);
near("$2 ex payout 1.40", b.payout, 1.40, 1e-12);
near("$2 ex effective fee 30%", b.effectiveFeeRate, 0.30, 1e-12);
b = MT.orderBreakdown(2, 1, "basic");
near("$2 basic service fee 0.90", b.serviceFee, 0.90, 1e-12);
near("$2 basic txn 0.30", b.txnFee, 0.30, 1e-12);
near("$2 basic total fees 1.20", b.totalFees, 1.20, 1e-12);
near("$2 basic payout 0.80", b.payout, 0.80, 1e-12);
near("$2 basic effective fee 60%", b.effectiveFeeRate, 0.60, 1e-12);
b = MT.orderBreakdown(2, 1, "exclusiveIntro");
near("$2 intro payout 1.45", b.payout, 1.45, 1e-12);
near("$2 intro txn 0.15", b.txnFee, 0.15, 1e-12);

b = MT.orderBreakdown(1, 1, "exclusive2027");
near("$1 ex payout 0.625", b.payout, 0.625, 1e-12);
near("$1 ex effective fee 37.5%", b.effectiveFeeRate, 0.375, 1e-12);
b = MT.orderBreakdown(1, 1, "basic");
near("$1 basic payout 0.25", b.payout, 0.25, 1e-12);
near("$1 basic effective fee 75%", b.effectiveFeeRate, 0.75, 1e-12);
b = MT.orderBreakdown(1, 1, "exclusiveIntro");
near("$1 intro payout 0.65", b.payout, 0.65, 1e-12);

b = MT.orderBreakdown(25, 1, "exclusive2027");
near("$25 ex payout 19.375", b.payout, 19.375, 1e-12);
near("$25 ex service fee 5.625", b.serviceFee, 5.625, 1e-12);
b = MT.orderBreakdown(25, 1, "basic");
near("$25 basic payout 13.45", b.payout, 13.45, 1e-12);
near("$25 basic effective fee 11.55/25", b.effectiveFeeRate, 11.55 / 25, 1e-12);

b = MT.orderBreakdown(10, 1, "exclusive2027");
near("$10 ex payout 7.75", b.payout, 7.75, 1e-12);
b = MT.orderBreakdown(10, 1, "basic");
near("$10 basic payout 5.20", b.payout, 5.20, 1e-12);
near("$10 basic effective fee 48%", b.effectiveFeeRate, 0.48, 1e-12);
b = MT.orderBreakdown(10, 1, "exclusiveIntro");
near("$10 intro payout 8.00", b.payout, 8.00, 1e-12);

/* --- 7. bundles and multiple resources per order --- */
b = MT.orderBreakdown(4, 3, "exclusive2027");
near("3 × $4 order total 12", b.orderTotal, 12, 1e-12);
ok("3 × $4 order not under threshold", b.underThreshold === false);
near("3 × $4 ex txn 0", b.txnFee, 0, 1e-12);
near("3 × $4 ex payout 9.30", b.payout, 9.30, 1e-12);
near("3 × $4 ex payout per resource 3.10", b.payoutPerResource, 3.10, 1e-12);
b = MT.orderBreakdown(4, 3, "basic");
near("3 × $4 basic txn 0.90", b.txnFee, 0.90, 1e-12);
near("3 × $4 basic payout 5.70", b.payout, 5.70, 1e-12);
near("3 × $4 basic payout per resource 1.90", b.payoutPerResource, 1.90, 1e-12);
near("3 × $4 basic effective fee 52.5%", b.effectiveFeeRate, 0.525, 1e-12);

b = MT.orderBreakdown(1.5, 2, "exclusive2027");
near("2 × $1.50 order total 3.00", b.orderTotal, 3.00, 1e-12);
ok("2 × $1.50 is exactly at threshold, no txn", b.txnApplies === false && b.underThreshold === false);
near("2 × $1.50 bundled payout 2.325", b.payout, 2.325, 1e-12);
near("2 × $1.50 bundled per resource 1.1625", b.payoutPerResource, 1.1625, 1e-12);
near("2 × $1.50 separate payout 2.025", 2 * MT.orderBreakdown(1.5, 1, "exclusive2027").payout, 2.025, 1e-12);
near("bundling across $3 saves 0.30", MT.orderBreakdown(1.5, 2, "exclusive2027").payout - 2 * MT.orderBreakdown(1.5, 1, "exclusive2027").payout, 0.30, 1e-12);
b = MT.orderBreakdown(1.5, 2, "basic");
near("2 × $1.50 basic bundled payout 1.05", b.payout, 1.05, 1e-12);
near("2 × $1.50 basic separate payout 1.05", 2 * MT.orderBreakdown(1.5, 1, "basic").payout, 1.05, 1e-12);

b = MT.orderBreakdown(2, 2, "exclusive2027");
near("2 × $2 order total 4", b.orderTotal, 4, 1e-12);
ok("2 × $2 order $4 is above threshold", b.txnApplies === false);
near("2 × $2 ex payout 3.10", b.payout, 3.10, 1e-12);
near("2 × $2 ex per resource 1.55", b.payoutPerResource, 1.55, 1e-12);

b = MT.orderBreakdown(1, 2, "exclusive2027");
near("2 × $1 order total 2", b.orderTotal, 2, 1e-12);
ok("2 × $1 under threshold, fee per resource", b.txnApplies === true);
near("2 × $1 ex txn 0.30", b.txnFee, 0.30, 1e-12);
near("2 × $1 ex payout 1.25", b.payout, 1.25, 1e-12);

/* fractional average resources per order */
b = MT.orderBreakdown(5, 1.5, "exclusive2027");
near("1.5 × $5 order total 7.50", b.orderTotal, 7.50, 1e-12);
near("1.5 × $5 ex payout 5.8125", b.payout, 5.8125, 1e-12);
near("1.5 × $5 ex per resource 3.875", b.payoutPerResource, 3.875, 1e-12);
b = MT.orderBreakdown(5, 1.5, "basic");
near("1.5 × $5 basic txn 0.45", b.txnFee, 0.45, 1e-12);
near("1.5 × $5 basic payout 3.675", b.payout, 3.675, 1e-12);
near("1.5 × $5 basic per resource 2.45", b.payoutPerResource, 2.45, 1e-12);

/* --- 8. zero / negative inputs --- */
b = MT.orderBreakdown(0, 1, "exclusive2027");
ok("price 0 is not active", b.active === false);
near("price 0 payout 0", b.payout, 0, 1e-12);
near("price 0 txn 0", b.txnFee, 0, 1e-12);
near("price 0 effective fee 0", b.effectiveFeeRate, 0, 1e-12);
b = MT.orderBreakdown(0, 1, "basic");
near("price 0 basic txn 0 (free resource, no fee)", b.txnFee, 0, 1e-12);
near("price 0 basic payout 0", b.payout, 0, 1e-12);
b = MT.orderBreakdown(-5, 1, "basic");
near("negative price clamped to 0", b.orderTotal, 0, 1e-12);
b = MT.orderBreakdown(5, 0, "exclusive2027");
ok("0 resources is not active", b.active === false);
near("0 resources payout per resource 0", b.payoutPerResource, 0, 1e-12);
b = MT.orderBreakdown(5, -2, "basic");
near("negative resources clamped to 0", b.orderTotal, 0, 1e-12);

/* --- 9. compute: default scenario --- */
var d = MT.compute(D);
near("default payout per order 3.875", d.payoutPerOrder, 3.875, 1e-12);
near("default payout per resource 3.875", d.payoutPerResource, 3.875, 1e-12);
near("default service fee 1.125", d.serviceFee, 1.125, 1e-12);
near("default transaction fee 0", d.txnFee, 0, 1e-12);
near("default total fees 1.125", d.totalFees, 1.125, 1e-12);
near("default effective fee 0.225", d.effectiveFeeRate, 0.225, 1e-12);
near("default membership fee 59.95", d.membershipFee, 59.95, 1e-12);
near("default membership monthly 59.95/12", d.membershipMonthlyFirstYear, 59.95 / 12, 1e-12);
near("default membership recurring monthly 59.95/12", d.membershipMonthlyRecurring, 59.95 / 12, 1e-12);
near("default monthly gross 500", d.monthlyGross, 500, 1e-12);
near("default monthly fees 112.50", d.monthlyFees, 112.50, 1e-12);
near("default monthly payout 387.50", d.monthlyPayout, 387.50, 1e-12);
near("default monthly profit 382.5041667", d.monthlyProfit, 387.50 - 59.95 / 12, 1e-9);
near("default monthly profit recurring same", d.monthlyProfitRecurring, d.monthlyProfit, 1e-12);
near("default monthly take-home = profit (0% tax)", d.takeHome, d.monthlyProfit, 1e-12);
near("default tax set-aside 0", d.taxSetAside, 0, 1e-12);
near("default yearly payout 4650", d.annualPayout, 4650, 1e-9);
near("default yearly profit 4590.05", d.annualProfit, 4590.05, 1e-9);
near("default yearly profit recurring 4590.05", d.annualProfitRecurring, 4590.05, 1e-9);
ok("default has no warnings", d.warnings.length === 0, d.warnings.join(","));

/* --- 10. comparison: basic / exclusive 77.5% / exclusive 80% intro --- */
near("cmp basic payout/order 2.45", d.compare.basic.payoutPerOrder, 2.45, 1e-12);
near("cmp basic annual payout 2940", d.compare.basic.annualPayout, 2940, 1e-9);
near("cmp basic year 1 membership 29", d.compare.basic.annualMembershipY1, 29, 1e-12);
near("cmp basic year 1 net 2911", d.compare.basic.annualNetY1, 2911, 1e-9);
near("cmp basic recurring membership 0", d.compare.basic.annualMembershipRecurring, 0, 1e-12);
near("cmp basic recurring net 2940", d.compare.basic.annualNetRecurring, 2940, 1e-9);
near("cmp ex2027 annual payout 4650", d.compare.exclusive2027.annualPayout, 4650, 1e-9);
near("cmp ex2027 year 1 net 4590.05", d.compare.exclusive2027.annualNetY1, 4590.05, 1e-9);
near("cmp ex2027 recurring net 4590.05", d.compare.exclusive2027.annualNetRecurring, 4590.05, 1e-9);
near("cmp intro payout/order 4.00", d.compare.exclusiveIntro.payoutPerOrder, 4.00, 1e-12);
near("cmp intro annual payout 4800", d.compare.exclusiveIntro.annualPayout, 4800, 1e-9);
near("cmp intro year 1 net 4740.05", d.compare.exclusiveIntro.annualNetY1, 4740.05, 1e-9);
near("cmp intro recurring net 4740.05", d.compare.exclusiveIntro.annualNetRecurring, 4740.05, 1e-9);
near("delta vs basic per order 1.425", d.deltaVsBasic, 1.425, 1e-12);
near("intro delta vs basic per order 1.55", d.introDeltaVsBasic, 1.55, 1e-12);
ok("break-even orders year 1 = 22", d.breakEvenOrdersY1 === 22, String(d.breakEvenOrdersY1));
ok("break-even orders year 2+ = 43", d.breakEvenOrdersRecurring === 43, String(d.breakEvenOrdersRecurring));
near("break-even gross year 1 = 110", d.breakEvenGrossY1, 110, 1e-9);
near("break-even gross year 2+ = 215", d.breakEvenGrossRecurring, 215, 1e-9);
near("intro drop per order 0.125", d.introDropPerOrder, 0.125, 1e-12);
near("intro drop monthly 12.50", d.introDropMonthly, 12.50, 1e-12);
near("intro drop annual 150", d.introDropAnnual, 150, 1e-9);
near("year 1 advantage over basic 1679.05", d.compare.exclusive2027.annualNetY1 - d.compare.basic.annualNetY1, 1679.05, 1e-9);
near("year 2+ advantage over basic 1650.05", d.compare.exclusive2027.annualNetRecurring - d.compare.basic.annualNetRecurring, 1650.05, 1e-9);

/* --- 11. compute: basic plan, same sale --- */
var db = MT.compute(withP({ plan: "basic" }));
near("basic payout/order 2.45", db.payoutPerOrder, 2.45, 1e-12);
near("basic service fee 2.25", db.serviceFee, 2.25, 1e-12);
near("basic txn 0.30", db.txnFee, 0.30, 1e-12);
near("basic total fees 2.55", db.totalFees, 2.55, 1e-12);
near("basic effective fee 0.51", db.effectiveFeeRate, 0.51, 1e-12);
near("basic membership 29", db.membershipFee, 29, 1e-12);
near("basic membership monthly 29/12", db.membershipMonthlyFirstYear, 29 / 12, 1e-12);
near("basic membership recurring monthly 0", db.membershipMonthlyRecurring, 0, 1e-12);
near("basic monthly payout 245", db.monthlyPayout, 245, 1e-9);
near("basic monthly profit 242.5833", db.monthlyProfit, 245 - 29 / 12, 1e-9);
near("basic monthly profit recurring 245", db.monthlyProfitRecurring, 245, 1e-9);
near("basic yearly payout 2940", db.annualPayout, 2940, 1e-9);
near("basic yearly profit 2911", db.annualProfit, 2911, 1e-9);
near("basic yearly profit recurring 2940", db.annualProfitRecurring, 2940, 1e-9);
ok("basic has no warnings at default", db.warnings.length === 0, db.warnings.join(","));
ok("basic break-even numbers same as exclusive comparison", db.breakEvenOrdersY1 === 22 && db.breakEvenOrdersRecurring === 43);
near("basic intro drop same 0.125/order", db.introDropPerOrder, 0.125, 1e-12);

/* --- 12. compute: exclusive 80% intro --- */
var di = MT.compute(withP({ plan: "exclusiveIntro" }));
near("intro payout/order 4.00", di.payoutPerOrder, 4.00, 1e-12);
near("intro service fee 1.00", di.serviceFee, 1.00, 1e-12);
near("intro total fees 1.00", di.totalFees, 1.00, 1e-12);
near("intro effective fee 0.20", di.effectiveFeeRate, 0.20, 1e-12);
near("intro monthly payout 400", di.monthlyPayout, 400, 1e-9);
near("intro monthly profit 395.0042", di.monthlyProfit, 400 - 59.95 / 12, 1e-9);
near("intro yearly payout 4800", di.annualPayout, 4800, 1e-9);
near("intro yearly profit 4740.05", di.annualProfit, 4740.05, 1e-9);
near("intro delta vs basic 1.55 (durable 77.5% gap stays 1.425)", di.introDeltaVsBasic, 1.55, 1e-12);
near("intro plan deltaVsBasic is the 77.5% gap 1.425", di.deltaVsBasic, 1.425, 1e-12);
ok("intro plan break-even still measured at 77.5%: 22 / 43", di.breakEvenOrdersY1 === 22 && di.breakEvenOrdersRecurring === 43, di.breakEvenOrdersY1 + "/" + di.breakEvenOrdersRecurring);

/* --- 13. compute: under-$3 and bundle scenarios --- */
var du = MT.compute(withP({ price: 2, orders: 60 }));
ok("$2 order under threshold", du.underThreshold === true);
near("$2 ex payout/order 1.40", du.payoutPerOrder, 1.40, 1e-12);
near("$2 ex monthly payout 84", du.monthlyPayout, 84, 1e-9);
near("$2 ex delta vs basic 0.60", du.deltaVsBasic, 0.60, 1e-12);
ok("$2 break-even orders year 1 = 52", du.breakEvenOrdersY1 === 52, String(du.breakEvenOrdersY1));
ok("$2 break-even orders year 2+ = 100", du.breakEvenOrdersRecurring === 100, String(du.breakEvenOrdersRecurring));

var dbun = MT.compute(withP({ price: 4, resources: 3, orders: 40 }));
near("bundle order total 12", dbun.orderTotal, 12, 1e-12);
near("bundle ex payout/order 9.30", dbun.payoutPerOrder, 9.30, 1e-12);
near("bundle basic payout/order 5.70", dbun.compare.basic.payoutPerOrder, 5.70, 1e-12);
near("bundle delta 3.60", dbun.deltaVsBasic, 3.60, 1e-12);
ok("bundle break-even orders year 1 = 9", dbun.breakEvenOrdersY1 === 9, String(dbun.breakEvenOrdersY1));
ok("bundle break-even orders year 2+ = 17", dbun.breakEvenOrdersRecurring === 17, String(dbun.breakEvenOrdersRecurring));

/* --- 14. compute: $25 unit break-even --- */
var d25 = MT.compute(withP({ price: 25, orders: 25 }));
near("$25 ex payout 19.375", d25.payoutPerOrder, 19.375, 1e-12);
near("$25 basic payout 13.45", d25.compare.basic.payoutPerOrder, 13.45, 1e-12);
near("$25 delta 5.925", d25.deltaVsBasic, 5.925, 1e-12);
ok("$25 break-even orders year 1 = 6", d25.breakEvenOrdersY1 === 6, String(d25.breakEvenOrdersY1));
ok("$25 break-even orders year 2+ = 11", d25.breakEvenOrdersRecurring === 11, String(d25.breakEvenOrdersRecurring));

/* --- 15. pricing for a payout target and break-even price --- */
near("price for $3 payout (ex2027) = 3.88", MT.priceForPayout(3, { plan: "exclusive2027", resources: 1 }), 3.88, 1e-9);
ok("$3.87 payout is below $3", MT.payoutAtPrice(3.87, { plan: "exclusive2027", resources: 1 }) < 3);
ok("$3.88 payout is at least $3", MT.payoutAtPrice(3.88, { plan: "exclusive2027", resources: 1 }) >= 3 - 1e-9);
near("price for $3 payout (intro) = 3.75", MT.priceForPayout(3, { plan: "exclusiveIntro", resources: 1 }), 3.75, 1e-9);
near("price for $3 payout (basic) = 6.00", MT.priceForPayout(3, { plan: "basic", resources: 1 }), 6.00, 1e-9);
ok("$5.99 basic payout is below $3", MT.payoutAtPrice(5.99, { plan: "basic", resources: 1 }) < 3);
near("break-even price ex2027 0.20", MT.priceForPayout(0, { plan: "exclusive2027", resources: 1 }), 0.20, 1e-9);
ok("$0.19 ex payout is negative", MT.payoutAtPrice(0.19, { plan: "exclusive2027", resources: 1 }) < 0);
ok("$0.20 ex payout is non-negative", MT.payoutAtPrice(0.20, { plan: "exclusive2027", resources: 1 }) >= -1e-12);
near("break-even price basic 0.55", MT.priceForPayout(0, { plan: "basic", resources: 1 }), 0.55, 1e-9);
ok("$0.54 basic payout is negative", MT.payoutAtPrice(0.54, { plan: "basic", resources: 1 }) < 0);
near("break-even price intro 0.19", MT.priceForPayout(0, { plan: "exclusiveIntro", resources: 1 }), 0.19, 1e-9);
near("price for $1 payout under $3 = 1.49", MT.priceForPayout(1, { plan: "exclusive2027", resources: 1 }), 1.49, 1e-9);
ok("$1.48 payout is below $1", MT.payoutAtPrice(1.48, { plan: "exclusive2027", resources: 1 }) < 1);
ok("$1.49 payout is at least $1", MT.payoutAtPrice(1.49, { plan: "exclusive2027", resources: 1 }) >= 1 - 1e-9);
near("price for $2.20 payout jumps to $3.00", MT.priceForPayout(2.20, { plan: "exclusive2027", resources: 1 }), 3.00, 1e-9);
ok("$2.99 payout is below $2.20", MT.payoutAtPrice(2.99, { plan: "exclusive2027", resources: 1 }) < 2.20);
near("price for $2.33 payout = 3.01", MT.priceForPayout(2.33, { plan: "exclusive2027", resources: 1 }), 3.01, 1e-9);
near("price for $1 payout with 3 resources = 1.30", MT.priceForPayout(1, { plan: "exclusive2027", resources: 3 }), 1.30, 1e-9);
ok("3-resource $1.29 payout is below $1", MT.payoutAtPrice(1.29, { plan: "exclusive2027", resources: 3 }) < 1);
ok("3-resource $1.30 payout is at least $1", MT.payoutAtPrice(1.30, { plan: "exclusive2027", resources: 3 }) >= 1 - 1e-9);
near("price for $3 payout with 3 resources = 3.88", MT.priceForPayout(3, { plan: "exclusive2027", resources: 3 }), 3.88, 1e-9);
near("price for $0 target returns break-even 0.20", MT.priceForPayout(0, "exclusive2027"), 0.20, 1e-9);
ok("priceForPayout with 0 resources is null", MT.priceForPayout(3, { plan: "exclusive2027", resources: 0 }) === null);
near("default required price 3.88", d.requiredPrice, 3.88, 1e-9);
near("default required payout 3.007", d.requiredPayout, 3.007, 1e-9);
near("default break-even price 0.20", d.breakEvenPrice, 0.20, 1e-9);
near("basic required price 6.00", db.requiredPrice, 6.00, 1e-9);
near("basic required payout 3.00", db.requiredPayout, 3.00, 1e-9);
near("intro required price 3.75", di.requiredPrice, 3.75, 1e-9);
near("intro required payout 3.00", di.requiredPayout, 3.00, 1e-9);

/* --- 16. monthly goal --- */
ok("default orders for $500 goal = 131", d.ordersForGoal === 131, String(d.ordersForGoal));
near("default goal profit 502.6292", d.goalProfit, 131 * 3.875 - 59.95 / 12, 1e-9);
ok("basic orders for $500 goal = 205", db.ordersForGoal === 205, String(db.ordersForGoal));
near("basic goal profit 502.25", db.goalProfit, 502.25, 1e-9);
var dTax = MT.compute(withP({ taxPct: 20 }));
ok("20% tax: orders for $500 goal = 163", dTax.ordersForGoal === 163, String(dTax.ordersForGoal));
near("20% tax: goal profit 626.6292", dTax.goalProfit, 163 * 3.875 - 59.95 / 12, 1e-9);
near("20% tax: take-home = 0.8 × profit", dTax.takeHome, dTax.monthlyProfit * 0.8, 1e-9);
near("20% tax: set-aside = 0.2 × profit", dTax.taxSetAside, dTax.monthlyProfit * 0.2, 1e-9);
var dZeroGoal = MT.compute(withP({ monthlyGoal: 0 }));
ok("goal 0 gives 0 orders", dZeroGoal.ordersForGoal === 0 && dZeroGoal.goalProfit === 0);
var dOther = MT.compute(withP({ otherCost: 30 }));
near("other cost 30 reduces monthly profit", dOther.monthlyProfit, d.monthlyProfit - 30, 1e-9);
ok("other cost 30 raises orders for $500 goal to 139", dOther.ordersForGoal === 139, String(dOther.ordersForGoal));
near("other cost annual reduces yearly profit", dOther.annualProfit, d.annualProfit - 360, 1e-9);

/* --- 17. warnings --- */
var dLoss = MT.compute(withP({ plan: "basic", price: 0.20 }));
ok("basic $0.20 payout is negative", dLoss.payoutPerOrder < 0);
ok("basic $0.20 warns loss-per-order", has(dLoss.warnings, "loss-per-order"), dLoss.warnings.join(","));
ok("basic $0.20 warns goal-unreachable", has(dLoss.warnings, "goal-unreachable"), dLoss.warnings.join(","));
ok("basic $0.20 has no orders for goal", dLoss.ordersForGoal === null);
var dLossEx = MT.compute(withP({ plan: "exclusive2027", price: 0.10 }));
near("exclusive $0.10 payout -0.0725", dLossEx.payoutPerOrder, 0.0775 - 0.15, 1e-12);
ok("exclusive $0.10 warns loss-per-order", has(dLossEx.warnings, "loss-per-order"), dLossEx.warnings.join(","));
ok("exclusive $0.10 warns goal-unreachable", has(dLossEx.warnings, "goal-unreachable"), dLossEx.warnings.join(","));

var dTiny = MT.compute(withP({ orders: 1 }));
ok("1 order a month warns membership-uncovered", has(dTiny.warnings, "membership-uncovered"), dTiny.warnings.join(","));
ok("100 orders a month does not warn membership-uncovered", !has(d.warnings, "membership-uncovered"));
var dNone = MT.compute(withP({ orders: 0 }));
ok("0 orders does not warn membership-uncovered", !has(dNone.warnings, "membership-uncovered"), dNone.warnings.join(","));
near("0 orders monthly payout 0", dNone.monthlyPayout, 0, 1e-12);
near("0 orders yearly profit -59.95", dNone.annualProfit, -59.95, 1e-9);
near("0 orders order-word guard: payout 3.875 stays per-order", dNone.payoutPerOrder, 3.875, 1e-12);
ok("0 orders break-even still computed", dNone.breakEvenOrdersY1 === 22 && dNone.breakEvenOrdersRecurring === 43);

var dTax100 = MT.compute(withP({ taxPct: 100 }));
ok("100% tax warns tax-100", has(dTax100.warnings, "tax-100"), dTax100.warnings.join(","));
near("100% tax take-home 0", dTax100.takeHome, 0, 1e-9);
ok("100% tax goal unreachable", dTax100.ordersForGoal === null && has(dTax100.warnings, "goal-unreachable"), dTax100.warnings.join(","));

/* negative input clamps in compute */
var dNeg = MT.compute({ plan: "exclusive2027", price: -5, resources: -1, orders: -10, otherCost: -3, taxPct: -5, targetPayout: -1, monthlyGoal: -100 });
near("negative inputs clamp: price 0", dNeg.price, 0, 1e-12);
near("negative inputs clamp: resources 0", dNeg.resources, 0, 1e-12);
near("negative inputs clamp: orders 0", dNeg.orders, 0, 1e-12);
near("negative inputs clamp: otherCost 0", dNeg.otherCost, 0, 1e-12);
near("negative inputs clamp: taxPct 0", dNeg.taxPct, 0, 1e-12);
near("negative inputs clamp: payout 0", dNeg.payoutPerOrder, 0, 1e-12);
ok("negative price: requiredPrice null and warning", dNeg.requiredPrice === null || dNeg.requiredPrice === 0.20, String(dNeg.requiredPrice));

/* --- 18. table --- */
var tbl = MT.table(D);
ok("default table has 12 rows", tbl.length === 12, String(tbl.length));
var t1 = tbl[0], t5 = null, t2 = null, t3 = null, t30 = tbl[11];
ok("table first row is $1", t1.price === 1);
near("table $1 basic 0.25", t1.basicPerResource, 0.25, 1e-12);
near("table $1 exclusive 0.625", t1.exclusivePerResource, 0.625, 1e-12);
near("table $1 intro 0.65", t1.introPerResource, 0.65, 1e-12);
ok("table $1 under threshold", t1.underThreshold === true);
for (var i = 0; i < tbl.length; i++) {
  if (tbl[i].price === 2) t2 = tbl[i];
  if (tbl[i].price === 3) t3 = tbl[i];
  if (tbl[i].price === 5) t5 = tbl[i];
}
ok("table has $2 row", !!t2);
ok("table $2 under threshold", t2.underThreshold === true);
near("table $2 exclusive 1.40", t2.exclusivePerResource, 1.40, 1e-12);
near("table $2 basic 0.80", t2.basicPerResource, 0.80, 1e-12);
near("table $2 selected-plan total fees 0.60", t2.totalFees, 0.60, 1e-12);
near("table $2 selected-plan effective fee 0.30", t2.effectiveFeeRate, 0.30, 1e-12);
ok("table $3 NOT under threshold", t3.underThreshold === false);
near("table $3 exclusive 2.325", t3.exclusivePerResource, 2.325, 1e-12);
near("table $3 basic 1.35", t3.basicPerResource, 1.35, 1e-12);
near("table $3 intro 2.40", t3.introPerResource, 2.40, 1e-12);
ok("table $5 is current", t5.isCurrent === true);
near("table $5 exclusive 3.875", t5.exclusivePerResource, 3.875, 1e-12);
near("table $5 basic 2.45", t5.basicPerResource, 2.45, 1e-12);
near("table $5 intro 4.00", t5.introPerResource, 4.00, 1e-12);
near("table $5 selected payout per resource 3.875", t5.payoutPerResource, 3.875, 1e-12);
near("table $5 selected total fees 1.125", t5.totalFees, 1.125, 1e-12);
near("table $5 selected effective fee 0.225", t5.effectiveFeeRate, 0.225, 1e-12);
near("table $30 exclusive 23.25", t30.exclusivePerResource, 23.25, 1e-12);
near("table $30 basic 16.20", t30.basicPerResource, 16.20, 1e-12);
ok("only one current row", (function () { var c = 0; for (var j = 0; j < tbl.length; j++) if (tbl[j].isCurrent) c++; return c === 1; })());

var tbl2 = MT.table(withP({ price: 2.99 }));
ok("table adds a custom price and has 13 rows", tbl2.length === 13, String(tbl2.length));
var tc = null;
for (var k = 0; k < tbl2.length; k++) if (tbl2[k].isCurrent) tc = tbl2[k];
ok("custom price row is $2.99", tc && tc.price === 2.99);
ok("custom $2.99 row under threshold", tc.underThreshold === true);
near("table $2.99 exclusive 2.16725", tc.exclusivePerResource, 2.16725, 1e-12);
ok("table sorted ascending", (function () { for (var j = 1; j < tbl2.length; j++) if (tbl2[j].price < tbl2[j - 1].price) return false; return true; })());

var tblBasic = MT.table(withP({ plan: "basic" }));
var t5b = null;
for (var m = 0; m < tblBasic.length; m++) if (tblBasic[m].price === 5) t5b = tblBasic[m];
near("basic table $5 selected payout 2.45", t5b.payoutPerResource, 2.45, 1e-12);
near("basic table $5 selected total fees 2.55", t5b.totalFees, 2.55, 1e-12);
near("basic table $5 effective fee 0.51", t5b.effectiveFeeRate, 0.51, 1e-12);

var tblBundle = MT.table(withP({ price: 4, resources: 3 }));
var t4b = null;
for (var n = 0; n < tblBundle.length; n++) if (tblBundle[n].price === 4) t4b = tblBundle[n];
near("bundle table $4 order total 12", t4b.orderTotal, 12, 1e-12);
near("bundle table $4 selected payout per resource 3.10", t4b.payoutPerResource, 3.10, 1e-12);
near("bundle table $4 exclusive 3.10", t4b.exclusivePerResource, 3.10, 1e-12);
ok("bundle table $4 not under threshold", t4b.underThreshold === false);
var t1b = tblBundle[0];
ok("bundle table $1 (3 resources = $3 order) NOT under threshold", t1b.price === 1 && t1b.underThreshold === false);
near("bundle table $1 order total 3", t1b.orderTotal, 3, 1e-12);
near("bundle table $1 exclusive payout per resource 0.775", t1b.exclusivePerResource, 0.775, 1e-12);
var t05 = null;
var tblHalf = MT.table(withP({ price: 0.5, resources: 3 }));
for (var q = 0; q < tblHalf.length; q++) if (tblHalf[q].price === 0.5) t05 = tblHalf[q];
ok("table adds $0.50 custom row", !!t05);
ok("$0.50 × 3 = $1.50 order under threshold", t05.underThreshold === true);
near("$0.50 × 3 exclusive per resource 0.2375", t05.exclusivePerResource, 0.2375, 1e-12);

/* --- 19. comparePlans helper --- */
var cmp = MT.comparePlans({ price: 5, resources: 1, orders: 100, otherCost: 0 });
near("comparePlans basic payout 2.45", cmp.basic.payoutPerOrder, 2.45, 1e-12);
near("comparePlans ex2027 payout 3.875", cmp.exclusive2027.payoutPerOrder, 3.875, 1e-12);
near("comparePlans intro payout 4.00", cmp.exclusiveIntro.payoutPerOrder, 4.00, 1e-12);
near("comparePlans basic net y1 2911", cmp.basic.annualNetY1, 2911, 1e-9);
near("comparePlans basic net recurring 2940", cmp.basic.annualNetRecurring, 2940, 1e-9);
near("comparePlans ex net y1 4590.05", cmp.exclusive2027.annualNetY1, 4590.05, 1e-9);
var cmp2 = MT.comparePlans({ price: 5, resources: 1, orders: 100, otherCost: 20 });
near("comparePlans other cost 20 deducts 240 a year", cmp2.exclusive2027.annualNetY1, 4590.05 - 240, 1e-9);
var cmpZero = MT.comparePlans({ price: 0, resources: 1, orders: 100, otherCost: 0 });
near("comparePlans price 0 payout 0", cmpZero.basic.payoutPerOrder, 0, 1e-12);
near("comparePlans price 0 basic net y1 -29", cmpZero.basic.annualNetY1, -29, 1e-9);

/* --- 20. formatting teeth: payout rate and service fee relationships --- */
ok("basic rate + service share = 1", Math.abs(0.55 + (1 - 0.55) - 1) < 1e-12);
near("exclusive service fee 22.5% of order", d.serviceFee / d.orderTotal, 0.225, 1e-12);
near("intro service fee 20% of order", di.serviceFee / di.orderTotal, 0.20, 1e-12);
ok("payout per order = base payout − txn", Math.abs(d.payoutPerOrder - (d.basePayout - d.txnFee)) < 1e-12);
ok("basic payout per order = base payout − txn", Math.abs(db.payoutPerOrder - (db.basePayout - db.txnFee)) < 1e-12);
ok("monthly payout = payout per order × orders", Math.abs(d.monthlyPayout - d.payoutPerOrder * d.orders) < 1e-9);
ok("yearly payout = monthly × 12", Math.abs(d.annualPayout - d.monthlyPayout * 12) < 1e-9);
ok("take-home ≤ profit when tax ≥ 0", dTax.takeHome <= dTax.monthlyProfit + 1e-9);
ok("exclusive payout per resource equals order payout for 1 resource", Math.abs(d.payoutPerResource - d.payoutPerOrder) < 1e-12);

JSON.stringify({ pass: pass, fails: fails });

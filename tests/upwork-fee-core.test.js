// Unit tests for the Upwork fee calculator core (no DOM, no Node APIs).
// Built and run by tests/run_upwork_tests.py with QuickJS:
//   python3 tests/run_upwork_tests.py
// The calculation core is extracted from upwork-fee-calculator.html between its
// "pure calculation core" markers, so the tests always exercise the shipped code.

var U = window.MTUpwork;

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

// The page's defaults: Basic plan, 10% marketplace contract, $3,000 billed,
// 80 hours, 25% tax set-aside, 20 Connects, 4 withdrawals at $0.99.
var D = {
  plan: "basic", gross: 3000, feePct: 10, hours: 80, taxPct: 25,
  connectsUsed: 20, withdrawals: 4, withdrawalFee: 0.99, otherCosts: 0
};

// ---- exported constants match the published 2026 rates ----
near("Connect price is $0.15", U.CONNECT_PRICE, 0.15, 1e-9);
near("Plus is $19.99/month", U.PLUS_PRICE, 19.99, 1e-9);
ok("Basic includes 10 free Connects", U.FREE_CONNECTS.basic === 10);
ok("Plus includes 100 free Connects", U.FREE_CONNECTS.plus === 100);

// ---- the default month, checked line by line ----
var r = U.compute(D);
near("service fee is 10% of billings", r.serviceFee, 300);
near("no Plus charge on Basic", r.planCost, 0);
near("10 of 20 Connects are bought", r.connectsBought, 10);
near("Connects cost $1.50", r.connectsCost, 1.5);
near("four withdrawals at $0.99", r.withdrawalCost, 3.96);
near("fixed costs are $5.46", r.fixedCosts, 5.46);
near("net before tax is $2,694.54", r.netBeforeTax, 2694.54);
near("tax is 25% of net before tax", r.tax, 673.635);
near("take-home is 75% of net before tax", r.takeHome, 2020.905);
near("keep rate is 67.36% of billings", r.takeRate * 100, 67.3635, 0.001);
near("effective hourly is $25.26", r.hourly, 25.2613125, 0.001);
near("billed hourly is $37.50", r.grossHourly, 37.5, 1e-9);
near("break-even billings are fixed costs / (1 - fee)", r.breakEven, 6.066666, 0.001);

// ---- plan handling ----
var plus = U.compute(withP({ plan: "plus" }));
near("Plus costs $19.99", plus.planCost, 19.99);
near("Plus buys no Connects at 20 used", plus.connectsCost, 0);
near("Plus leave allowance is 100", plus.connectsBought, 0);
near("Plus fixed costs", plus.fixedCosts, 23.95);
near("Plus net before tax", plus.netBeforeTax, 3000 - 300 - 23.95);
near("Plus take-home", plus.takeHome, (3000 - 300 - 23.95) * 0.75);

var plusBig = U.compute(withP({ plan: "plus", connectsUsed: 150 }));
near("Plus buys Connects past 100", plusBig.connectsBought, 50);
near("50 Connects at $0.15", plusBig.connectsCost, 7.5);

var basicLow = U.compute(withP({ connectsUsed: 6 }));
near("Connects under the allowance cost nothing", basicLow.connectsCost, 0);
near("free allowance is still 10 on Basic", basicLow.freeConnects, 10);

var unknownPlan = U.compute(withP({ plan: "gold" }));
near("an unknown plan is treated as Basic", unknownPlan.planCost, 0);

// ---- fee rates ----
var zeroFee = U.compute(withP({ feePct: 0 }));
near("a 0% contract pays no service fee", zeroFee.serviceFee, 0);
near("0% net before tax", zeroFee.netBeforeTax, 3000 - 5.46);

var maxFee = U.compute(withP({ feePct: 15 }));
near("a 15% contract charges $450", maxFee.serviceFee, 450);

var legacyFee = U.compute(withP({ feePct: 20 }));
near("a legacy 20% rate is honoured, not clamped to 15", legacyFee.serviceFee, 600);

var zeroFeeAll = U.compute(withP({ feePct: 0, taxPct: 0, withdrawals: 0, connectsUsed: 0 }));
near("no fee, no tax, no costs: billings are take-home", zeroFeeAll.takeHome, 3000);

// ---- tax handling ----
var noTax = U.compute(withP({ taxPct: 0 }));
near("with no set-aside take-home equals net", noTax.takeHome, noTax.netBeforeTax);
near("with no set-aside no tax is shown", noTax.tax, 0);

var fullTax = U.compute(withP({ taxPct: 100 }));
near("a 100% set-aside leaves nothing", fullTax.takeHome, 0);

var negative = U.compute(withP({ gross: 5, taxPct: 25 }));
ok("a month smaller than its fixed costs goes negative", negative.takeHome < 0);
near("no tax is charged on a negative month", negative.tax, 0);

// ---- withdrawal methods ----
var freeBank = U.compute(withP({ withdrawalFee: 0 }));
near("a free withdrawal method costs nothing", freeBank.withdrawalCost, 0);

var wire = U.compute(withP({ withdrawalFee: 50, withdrawals: 1 }));
near("one $50 wire", wire.withdrawalCost, 50);

var noWithdrawal = U.compute(withP({ withdrawals: 0 }));
near("no withdrawals, no withdrawal fee", noWithdrawal.withdrawalCost, 0);

// ---- guards and degenerate input ----
var none = U.compute(withP({ gross: 0 }));
near("a month with no billings loses its fixed costs", none.takeHome, -5.46);
near("zero billings give a zero keep rate", none.takeRate, 0);
ok("zero billings still show a break-even", isFinite(none.breakEven));
near("the loss is spread over the hours worked", none.hourly, -5.46 / 80, 1e-9);

var zeroHours = U.compute(withP({ hours: 0 }));
ok("zero hours leave the hourly rate empty", zeroHours.hourly === null);

var badNumbers = U.compute(withP({ gross: NaN, feePct: NaN, hours: NaN, taxPct: NaN,
                                   connectsUsed: NaN, withdrawals: NaN,
                                   withdrawalFee: NaN, otherCosts: NaN }));
near("NaN inputs fall back to zero", badNumbers.gross, 0);
near("NaN fee falls back to zero", badNumbers.serviceFee, 0);

var negativeInputs = U.compute(withP({ gross: -500, hours: -10, connectsUsed: -4,
                                       withdrawals: -2, otherCosts: -30, feePct: -5 }));
near("negative billings clamp to zero", negativeInputs.gross, 0);
near("negative fee clamps to zero", negativeInputs.feePct, 0);
near("negative costs clamp to zero", negativeInputs.fixedCosts, 0);
ok("negative hours give no hourly rate", negativeInputs.hourly === null);

var huge = U.compute(withP({ gross: 1e9 }));
near("large billings keep the 10% fee", huge.serviceFee, 1e8);

// ---- the reverse calculation ----
var needed = U.solveGross(D, 2500);
near("bill $3,709.77 for a $2,500 take-home", needed, 3709.77, 0.01);
near("that is $46.37 an hour over 80 hours", needed / 80, 46.3721, 0.001);

var check = U.compute(withP({ gross: needed }));
near("the solved gross really yields the target", check.takeHome, 2500, 0.02);

var neededZero = U.solveGross(D, 0);
near("a zero target needs only the fixed costs covered", neededZero, 6.07, 0.01);
near("which is the break-even billings", neededZero, Math.round(check.breakEven * 100) / 100 + 0, 1);

var neededNoTax = U.solveGross(withP({ taxPct: 0 }), 3000);
near("with no tax the fee alone scales the target", neededNoTax, (3000 + 5.46) / 0.9, 0.01);

var impossible = U.solveGross(withP({ feePct: 100 }), 2500);
ok("a 100% fee makes the target unreachable", impossible === null);

var impossibleTax = U.solveGross(withP({ taxPct: 100 }), 2500);
ok("a 100% set-aside makes the target unreachable", impossibleTax === null);

var neededZeroFee = U.solveGross(withP({ feePct: 0 }), 3000);
near("at a 0% fee the target is tax grossed up plus fixed costs", neededZeroFee, 3000 / 0.75 + 5.46, 0.01);

var rounded = U.solveGross(D, 1234.56);
ok("solutions come back rounded to cents", Math.abs(rounded * 100 - Math.round(rounded * 100)) < 1e-9);

// ---- the fee ladder is monotonic ----
var prev = null;
var monotonic = true;
[0, 5, 10, 15].forEach(function (f) {
  var x = U.compute(withP({ feePct: f })).takeHome;
  if (prev !== null && x > prev) monotonic = false;
  prev = x;
});
ok("take-home falls as the service fee rises", monotonic);

JSON.stringify({ pass: pass, fails: fails });

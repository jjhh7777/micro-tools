// Unit tests for the Fiverr fee & profit calculator core (no DOM, no Node APIs).
// Built and run by tests/run_fiverr_tests.py with QuickJS:
//   python3 tests/run_fiverr_tests.py
// The calculation core is extracted from fiverr-fee-calculator.html between
// its "pure calculation core" markers, so the tests always exercise the
// shipped code.

var MT = window.MTFiverr;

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
  price: 100, extras: 0, orders: 4,
  sellerFeePct: 20, buyerFeePct: 5.5, smallOrderFee: 3.5, smallOrderThreshold: 200,
  withdrawalFee: 0, withdrawals: 1, earlyPayout: false,
  costPerOrder: 0, taxPct: 20, fxPct: 0,
  targetPerOrder: 100, monthlyGoal: 2000, withdrawalMin: 1
};

/* --- 1. default scenario --- */
var d = MT.compute(D);
near("purchase 100", d.purchase, 100);
near("seller fee 20", d.sellerFee, 20);
near("earnings 80", d.earnings, 80);
near("buyer service 5.50", d.buyerServiceFee, 5.50);
near("small-order fee 3.50", d.smallOrderFee, 3.50);
near("buyer pays 109.00", d.buyerPays, 109.00);
near("total Fiverr fees both sides 29.00", d.totalFeesPerOrder, 29.00);
near("effective fee rate 29%", d.effectiveFeeRate * 100, 29, 1e-9);
near("buyer markup 9%", d.buyerMarkupRate * 100, 9, 1e-9);
near("monthly sales volume 400", d.grossVolume, 400);
near("monthly seller fees 80", d.sellerFeesMonthly, 80);
near("monthly earnings 320", d.earningsMonthly, 320);
near("no early fee by default", d.earlyFee, 0);
near("no fx fee by default", d.fxFee, 0);
near("no withdrawal fee by default", d.withdrawalFees, 0);
near("no delivery costs by default", d.deliveryCosts, 0);
near("net before tax 320", d.netBeforeTax, 320);
near("tax 64", d.tax, 64);
near("take-home 256", d.takeHome, 256);
near("take-home per order 64", d.takeHomePerOrder, 64);
near("margin before tax 80%", d.margin * 100, 80, 1e-9);
near("take-home margin 64%", d.takeHomeMargin * 100, 64, 1e-9);
near("target price for 100 earnings is 125", d.requiredPrice, 125);
near("buyer pays at 125 is 135.375", d.requiredBuyerPays, 135.375);
near("monthly volume needed for 2000 is 3125", d.requiredVolume, 3125);
ok("orders needed for 2000 is 32", d.requiredOrders === 32, String(d.requiredOrders));
ok("no minimum warning at default", d.minWarning === false);

/* --- 2. price tiers, the $200 cliff and boundaries --- */
var t199 = MT.compute(withP({ price: 199, orders: 1 }));
near("199 seller fee 39.80", t199.sellerFee, 39.80);
near("199 earnings 159.20", t199.earnings, 159.20);
near("199 buyer service 10.945", t199.buyerServiceFee, 10.945, 1e-9);
near("199 small fee applies", t199.smallOrderFee, 3.5);
near("199 buyer pays 213.445", t199.buyerPays, 213.445, 1e-9);
near("199 total fees 54.245", t199.totalFeesPerOrder, 54.245, 1e-9);

var t200 = MT.compute(withP({ price: 200, orders: 1 }));
near("200 seller fee 40", t200.sellerFee, 40);
near("200 earnings 160", t200.earnings, 160);
near("200 buyer service 11", t200.buyerServiceFee, 11);
near("200 small fee does not apply", t200.smallOrderFee, 0);
near("200 buyer pays 211", t200.buyerPays, 211);
near("200 total fees 51", t200.totalFeesPerOrder, 51);
ok("200 buyer pays less than at 199", t200.buyerPays < t199.buyerPays);
ok("200 seller earns more than at 199", t200.earnings > t199.earnings);

var t19999 = MT.compute(withP({ price: 199.99, orders: 1 }));
near("199.99 still pays small fee", t19999.smallOrderFee, 3.5);
near("199.99 buyer pays 214.48945", t19999.buyerPays, 214.48945, 1e-6);

var t25 = MT.compute(withP({ price: 25, orders: 1 }));
near("25 seller fee 5", t25.sellerFee, 5);
near("25 earnings 20", t25.earnings, 20);
near("25 buyer service 1.375", t25.buyerServiceFee, 1.375, 1e-9);
near("25 buyer pays 29.875", t25.buyerPays, 29.875, 1e-9);

var t10 = MT.compute(withP({ price: 10, orders: 1 }));
near("10 buyer pays 14.05", t10.buyerPays, 14.05);
near("10 buyer markup 40.5%", t10.buyerMarkupRate * 100, 40.5, 1e-9);

var t1000 = MT.compute(withP({ price: 1000, orders: 1 }));
near("1000 earnings 800", t1000.earnings, 800);
near("1000 buyer service 55", t1000.buyerServiceFee, 55);
near("1000 buyer pays 1055", t1000.buyerPays, 1055);

/* --- 3. extras and tips: 20% seller fee applies to them too --- */
var e1 = MT.compute(withP({ price: 100, extras: 20, orders: 1 }));
near("extras: purchase 120", e1.purchase, 120);
near("extras: seller fee 24", e1.sellerFee, 24);
near("extras: earnings 96", e1.earnings, 96);
near("extras: buyer service 6.60", e1.buyerServiceFee, 6.60);
near("extras: small fee 3.50", e1.smallOrderFee, 3.5);
near("extras: buyer pays 130.10", e1.buyerPays, 130.10);
near("extras: total fees 34.10", e1.totalFeesPerOrder, 34.10);

var e2 = MT.compute(withP({ price: 0, extras: 20, orders: 1 }));
near("20 tip alone credits 16", e2.earnings, 16);
near("20 tip buyer pays 24.60", e2.buyerPays, 24.60);

var e3 = MT.compute(withP({ price: 100, extras: 20, orders: 1, targetPerOrder: 100 }));
near("target with 20 extras needs base price 105", e3.requiredPrice, 105);
near("target with 20 extras buyer pays 135.375", e3.requiredBuyerPays, 135.375, 1e-6);

var e4 = MT.compute(withP({ price: 100, extras: 150, orders: 1, targetPerOrder: 100 }));
near("extras alone cover target, base price floors at 0", e4.requiredPrice, 0);

/* --- 4. Early Payout 1% --- */
var ep = MT.compute(withP({ earlyPayout: true }));
near("early fee 3.20", ep.earlyFee, 3.20);
near("early net before tax 316.80", ep.netBeforeTax, 316.80);
near("early tax 63.36", ep.tax, 63.36);
near("early take-home 253.44", ep.takeHome, 253.44);

/* --- 5. withdrawal fees, FX and delivery costs --- */
var w4 = MT.compute(withP({ withdrawalFee: 3, withdrawals: 4 }));
near("4 x $3 withdrawal fees 12", w4.withdrawalFees, 12);
near("after $12 fees net 308", w4.netBeforeTax, 308);
near("after $12 fees take-home 246.40", w4.takeHome, 246.40);

var w0 = MT.compute(withP({ withdrawalFee: 3, withdrawals: 0 }));
near("zero withdrawals pay no fee", w0.withdrawalFees, 0);
near("zero withdrawals net 320", w0.netBeforeTax, 320);
near("zero withdrawals per-withdrawal balance 0", w0.perWithdrawalBalance, 0);
ok("zero withdrawals never warns about minimum", w0.minWarning === false);

var fx = MT.compute(withP({ fxPct: 2 }));
near("2% fx fee 6.40", fx.fxFee, 6.40);
near("2% fx net 313.60", fx.netBeforeTax, 313.60);
near("2% fx take-home 250.88", fx.takeHome, 250.88);

var dc = MT.compute(withP({ costPerOrder: 10 }));
near("delivery costs 40", dc.deliveryCosts, 40);
near("delivery net before tax 280", dc.netBeforeTax, 280);
near("delivery tax 56", dc.tax, 56);
near("delivery take-home 224", dc.takeHome, 224);
near("delivery per order profit before tax 70", dc.netPerOrder, 70);

var combo = MT.compute(withP({ earlyPayout: true, withdrawalFee: 3, withdrawals: 1, fxPct: 2, costPerOrder: 10 }));
// 320 - 3.20 = 316.80; fx 2% = 6.336 -> 310.464; wd 3 -> 307.464; delivery 40 -> 267.464; tax 20% -> 53.4928; take 213.9712
near("combo fx fee 6.336", combo.fxFee, 6.336, 1e-6);
near("combo net before tax 267.464", combo.netBeforeTax, 267.464, 1e-6);
near("combo tax 53.4928", combo.tax, 53.4928, 1e-6);
near("combo take-home 213.9712", combo.takeHome, 213.9712, 1e-6);

/* --- 6. reverse: target per order --- */
var tg = MT.compute(withP({ targetPerOrder: 80 }));
near("target 80 -> price 100", tg.requiredPrice, 100);
near("target 80 buyer pays 109", tg.requiredBuyerPays, 109);

var tg2 = MT.compute(withP({ price: 100, targetPerOrder: 50, sellerFeePct: 10 }));
near("10% fee target 50 -> price 55.5556", tg2.requiredPrice, 50 / 0.9, 1e-6);

var tgn = MT.compute(withP({ targetPerOrder: 0 }));
near("target 0 -> price 0", tgn.requiredPrice, 0);
near("target 0 -> buyer pays 3.50 small fee on 0? no: purchase 0 means no fee", tgn.requiredBuyerPays, 0);

/* --- 7. monthly goal reverse --- */
var g1 = MT.compute(withP({ monthlyGoal: 2000, withdrawalFee: 3, withdrawals: 1 }));
// (2500 + 3) / 0.8 = 3128.75
near("goal 2000 with $3 withdrawal needs 3128.75 sales", g1.requiredVolume, 3128.75, 1e-6);
ok("goal 2000 with $3 withdrawal needs 32 orders", g1.requiredOrders === 32, String(g1.requiredOrders));

var g2 = MT.compute(withP({ monthlyGoal: 2000, costPerOrder: 10 }));
// 2500 / (0.8 - 0.1) = 3571.4286
near("goal 2000 with $10 delivery needs 3571.43 sales", g2.requiredVolume, 2500 / 0.7, 1e-6);
ok("goal 2000 with $10 delivery needs 36 orders", g2.requiredOrders === 36, String(g2.requiredOrders));
var g2check = MT.compute(withP({ orders: 36, costPerOrder: 10 }));
near("36 orders at $10 delivery yields 2016 take-home", g2check.takeHome, 2016);

var g3 = MT.compute(withP({ monthlyGoal: 0 }));
near("goal 0 needs 0 sales", g3.requiredVolume, 0);
ok("goal 0 needs 0 orders", g3.requiredOrders === 0, String(g3.requiredOrders));

var g4 = MT.compute(withP({ taxPct: 0, monthlyGoal: 2000 }));
near("goal 2000 with no tax needs 2500 sales", g4.requiredVolume, 2500);
ok("goal 2000 with no tax needs 25 orders", g4.requiredOrders === 25, String(g4.requiredOrders));

var g5 = MT.compute(withP({ earlyPayout: true, fxPct: 2, monthlyGoal: 2000 }));
// c = 0.8 * 0.99 * 0.98 = 0.77616; 2500 / 0.77616 = 3220.985...
near("goal with early + 2% fx needs 2500/(0.8*0.99*0.98) sales", g5.requiredVolume, 2500 / (0.8 * 0.99 * 0.98), 1e-6);
ok("goal with early + 2% fx needs 33 orders", g5.requiredOrders === 33, String(g5.requiredOrders));

/* --- 8. loss, minimum warning and edge clamping --- */
var loss = MT.compute(withP({ costPerOrder: 90 }));
near("delivery 90 loses 40 a month", loss.netBeforeTax, -40);
near("loss has no tax", loss.tax, 0);
near("loss take-home -40", loss.takeHome, -40);
ok("loss goal is unreachable", loss.requiredVolume === null && loss.requiredOrders === null);
near("loss margin is negative 10%", loss.margin * 100, -10, 1e-9);

var minw = MT.compute(withP({ price: 10, orders: 1, withdrawals: 1, withdrawalFee: 3, withdrawalMin: 10 }));
near("small balance is 8", minw.balance, 8);
ok("warns when balance is below payout minimum", minw.minWarning === true);
var minw2 = MT.compute(withP({ price: 10, orders: 2, withdrawals: 1, withdrawalFee: 3, withdrawalMin: 10 }));
near("two small orders balance 16", minw2.balance, 16);
ok("no warning when balance clears the minimum", minw2.minWarning === false);

var fee100 = MT.compute(withP({ sellerFeePct: 100 }));
near("100% fee leaves 0", fee100.earnings, 0);
ok("100% fee: no target price exists", fee100.requiredPrice === null);
ok("100% fee: no buyer price for target", fee100.requiredBuyerPays === null);
ok("100% fee: goal unreachable", fee100.requiredVolume === null);

var clamp = MT.compute(withP({ price: -50, extras: -10, orders: -2, sellerFeePct: 150, buyerFeePct: -5, taxPct: 200 }));
near("negative price clamps to 0", clamp.purchase, 0);
near("fee over 100 clamps to 100", clamp.feePct, 100);
near("negative buyer fee clamps to 0", clamp.buyerFeePct, 0);
near("tax over 100 clamps to 100", clamp.taxPct, 100);
ok("tax 100% makes goal unreachable", clamp.requiredVolume === null);

var zeroOrders = MT.compute(withP({ orders: 0 }));
near("zero orders: no volume", zeroOrders.grossVolume, 0);
near("zero orders: no earnings", zeroOrders.earningsMonthly, 0);
near("zero orders: no withdrawal fee", zeroOrders.withdrawalFees, 0);
near("zero orders: per-order net is 0", zeroOrders.netPerOrder, 0);

var noSmall = MT.compute(withP({ smallOrderFee: 0 }));
near("zero small fee: buyer pays 105.50", noSmall.buyerPays, 105.50);
var thr0 = MT.compute(withP({ smallOrderThreshold: 0 }));
near("threshold 0 disables small fee", thr0.smallOrderFee, 0);

/* --- 9. price tiers table --- */
var tiers = MT.tiers(D);
ok("9 tiers", tiers.length === 9, String(tiers.length));
ok("tier prices ascending", tiers[0].price === 25 && tiers[8].price === 1000);
var r199 = tiers[4], r200 = tiers[5];
ok("tier 199 is $199", r199.price === 199);
near("tier 199 earnings 159.20", r199.earnings, 159.20);
near("tier 199 buyer pays 213.445", r199.buyerPays, 213.445, 1e-9);
ok("tier 200 is $200", r200.price === 200);
near("tier 200 earnings 160", r200.earnings, 160);
near("tier 200 buyer pays 211", r200.buyerPays, 211);
near("tier 100 earnings 80", tiers[2].earnings, 80);
near("tier 100 buyer pays 109", tiers[2].buyerPays, 109);

/* --- done --- */
JSON.stringify({ pass: pass, fails: fails });

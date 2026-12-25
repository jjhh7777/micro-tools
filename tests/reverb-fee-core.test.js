// Unit tests for the Reverb seller fee & net payout calculator core (no DOM, no Node APIs).
// Built and run by tests/run_reverb_tests.py with QuickJS:
//   python3 tests/run_reverb_tests.py
// The calculation core is extracted from reverb-fee-calculator.html between
// its "pure calculation core" markers, so the tests always exercise the
// shipped code.

var MT = window.MTReverb;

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
  itemPrice: 1000, shipping: 50, salesTax: 0, account: "standard",
  crossBorder: false, currencyConvert: false, bumpPct: 0, vatPct: 0,
  itemCost: 550, shipLabelCost: 30, suppliesCost: 5,
  monthlySales: 5, taxPct: 0, targetProfit: 200, monthlyGoal: 1000
};
function withP(o) {
  var q = {}, k;
  for (k in D) { if (Object.prototype.hasOwnProperty.call(D, k)) q[k] = D[k]; }
  for (k in o) { if (Object.prototype.hasOwnProperty.call(o, k)) q[k] = o[k]; }
  return q;
}

/* --- 1. constants --- */
ok("selling rate 5%", MT.constants.sellingRate === 0.05);
ok("selling min 0.50", MT.constants.sellingMin === 0.50);
ok("selling max 500", MT.constants.sellingMax === 500);
ok("selling max sale 10000", MT.constants.sellingMaxSale === 10000);
ok("processing rate 3.19%", MT.constants.processingRate === 0.0319);
ok("preferred processing rate 2.99%", MT.constants.processingRatePreferred === 0.0299);
ok("processing fixed 0.49", MT.constants.processingFixed === 0.49);
ok("cross-border rate 1%", MT.constants.crossBorderRate === 0.01);
ok("currency conversion 2.5%", MT.constants.currencyConversionRate === 0.025);
ok("bump max 30%", MT.constants.bumpMaxPct === 30);

/* --- 2. default scenario: $1,000 item, $50 shipping, standard account --- */
var d = MT.compute(D);
near("default fee base 1050", d.base, 1050, 1e-9);
near("default order total 1050", d.orderTotal, 1050, 1e-9);
near("default selling fee 52.50", d.sellingFee, 52.50, 1e-9);
ok("default selling fee not capped", d.sellingFeeCapped === false);
ok("default selling fee not at min", d.sellingFeeAtMin === false);
near("default processing fee 33.985", d.processingFee, 33.985, 1e-9);
near("default processing rate 0.0319", d.processingRate, 0.0319, 1e-12);
near("default cross-border 0", d.crossBorderFee, 0, 1e-12);
near("default bump 0", d.bumpFee, 0, 1e-12);
near("default vat 0", d.vatFee, 0, 1e-12);
near("default currency fee 0", d.currencyFee, 0, 1e-12);
near("default reverb fees 86.485", d.reverbFees, 86.485, 1e-9);
near("default total fees 86.485", d.totalFees, 86.485, 1e-9);
near("default net payout 963.515", d.netPayout, 963.515, 1e-9);
near("default effective fee rate 86.485/1050", d.effectiveFeeRate, 86.485 / 1050, 1e-12);
near("default payout share 91.76%", d.netPayout / d.base * 100, 91.7633, 1e-3);
near("default cost basis 585", d.costBasis, 585, 1e-9);
near("default profit per sale 378.515", d.profitPerSale, 378.515, 1e-9);
near("default margin 0.378515", d.margin, 0.378515, 1e-12);
near("default return on cost 378.515/585", d.roi, 378.515 / 585, 1e-12);
ok("default accounts order total = fee base", d.orderTotal === d.base);
near("default monthly payout 4817.575", d.monthlyPayout, 4817.575, 1e-9);
near("default monthly fees 432.425", d.monthlyFees, 432.425, 1e-9);
near("default monthly profit 1892.575", d.monthlyProfit, 1892.575, 1e-9);
near("default annual profit 22710.90", d.annualProfit, 22710.90, 1e-9);
near("default tax set-aside 0", d.taxSetAside, 0, 1e-12);
near("default take-home 1892.575", d.takeHome, 1892.575, 1e-9);
near("default preferred saving 2.10", d.preferredSaving, 2.10, 1e-9);
ok("default orders for $1,000 goal = 3", d.ordersForGoal === 3, String(d.ordersForGoal));
ok("default required price 805.57", Math.abs(d.requiredPrice - 805.57) < 1e-9, String(d.requiredPrice));
ok("default required profit >= 200", d.requiredProfit >= 200 - 1e-9 && d.requiredProfit < 200.02, String(d.requiredProfit));
ok("default break-even price 587.72", Math.abs(d.breakEvenPrice - 587.72) < 1e-9, String(d.breakEvenPrice));
ok("default has no warnings", d.warnings.length === 0, d.warnings.join(","));

/* rounding check: the next cent down misses the target */
ok("profit at 805.56 is below $200", MT.profitAtPrice(805.56, D) < 200, String(MT.profitAtPrice(805.56, D)));
ok("profit at 805.57 is at least $200", MT.profitAtPrice(805.57, D) >= 200 - 1e-9);
ok("profit at 587.71 is below $0", MT.profitAtPrice(587.71, D) < 0, String(MT.profitAtPrice(587.71, D)));
ok("profit at 587.72 is at least $0", MT.profitAtPrice(587.72, D) >= -1e-9);
near("profit at 168.38 with no costs is 200.0047", MT.profitAtPrice(168.38, withP({ itemCost: 0, shipLabelCost: 0, suppliesCost: 0 })), 200.004678, 1e-5);

/* --- 3. sellingFeeFor: minimum, flat 5% and the $500 cap --- */
var sf = MT.sellingFeeFor(0);
near("base 0 fee 0", sf.fee, 0, 1e-12);
ok("base 0 not at min", sf.atMin === false && sf.capped === false);
sf = MT.sellingFeeFor(-10);
near("negative base fee 0", sf.fee, 0, 1e-12);
sf = MT.sellingFeeFor(8);
near("base 8 raw 0.40", sf.raw, 0.40, 1e-12);
near("base 8 fee min 0.50", sf.fee, 0.50, 1e-12);
near("base 8 min top-up 0.10", sf.minTopUp, 0.10, 1e-12);
ok("base 8 at min", sf.atMin === true && sf.capped === false);
sf = MT.sellingFeeFor(9.99);
near("base 9.99 raw 0.4995", sf.raw, 0.4995, 1e-12);
near("base 9.99 fee min 0.50", sf.fee, 0.50, 1e-12);
near("base 9.99 min top-up 0.0005", sf.minTopUp, 0.0005, 1e-12);
sf = MT.sellingFeeFor(10);
near("base 10 fee exactly 0.50", sf.fee, 0.50, 1e-12);
ok("base 10 not at min", sf.atMin === false);
sf = MT.sellingFeeFor(100);
near("base 100 fee 5.00", sf.fee, 5, 1e-12);
sf = MT.sellingFeeFor(1050);
near("base 1050 fee 52.50", sf.fee, 52.50, 1e-12);
sf = MT.sellingFeeFor(10000);
near("base 10000 fee 500 (not capped)", sf.fee, 500, 1e-9);
ok("base 10000 not capped", sf.capped === false);
near("base 10000 cap saving 0", sf.capSaving, 0, 1e-9);
sf = MT.sellingFeeFor(10050);
near("base 10050 raw 502.50", sf.raw, 502.50, 1e-9);
near("base 10050 fee capped 500", sf.fee, 500, 1e-9);
near("base 10050 cap saving 2.50", sf.capSaving, 2.50, 1e-9);
ok("base 10050 capped", sf.capped === true && sf.atMin === false);
sf = MT.sellingFeeFor(12100);
near("base 12100 raw 605", sf.raw, 605, 1e-9);
near("base 12100 fee capped 500", sf.fee, 500, 1e-9);
near("base 12100 cap saving 105", sf.capSaving, 105, 1e-9);
sf = MT.sellingFeeFor(1000000);
near("base 1,000,000 fee capped 500", sf.fee, 500, 1e-9);
near("base 1,000,000 cap saving 49,500", sf.capSaving, 49500, 1e-9);

/* --- 4. cap scenario: $12,000 item + $100 shipping --- */
var cap = MT.compute(withP({ itemPrice: 12000, shipping: 100, itemCost: 7000, shipLabelCost: 80, suppliesCost: 20, monthlySales: 1 }));
near("cap fee base 12100", cap.base, 12100, 1e-9);
near("cap selling fee 500", cap.sellingFee, 500, 1e-9);
ok("cap flagged", cap.sellingFeeCapped === true);
near("cap saving 105", cap.sellingFeeCapSaving, 105, 1e-9);
near("cap processing 386.48", cap.processingFee, 0.0319 * 12100 + 0.49, 1e-9);
near("cap processing 386.48 exact", cap.processingFee, 386.48, 1e-9);
near("cap total fees 886.48", cap.totalFees, 886.48, 1e-9);
near("cap net payout 11213.52", cap.netPayout, 11213.52, 1e-9);
near("cap effective fee rate 886.48/12100", cap.effectiveFeeRate, 886.48 / 12100, 1e-12);
near("cap effective rate 7.326%", cap.effectiveFeeRate * 100, 7.32628, 1e-4);
near("cap profit 11213.52 - 7100 = 4113.52", cap.profitPerSale, 4113.52, 1e-9);

/* --- 5. minimum fee scenario: $8 item, no shipping, no costs --- */
var mn = MT.compute(withP({ itemPrice: 8, shipping: 0, itemCost: 0, shipLabelCost: 0, suppliesCost: 0 }));
near("min fee base 8", mn.base, 8, 1e-9);
near("min selling fee 0.50", mn.sellingFee, 0.50, 1e-12);
ok("min flagged", mn.sellingFeeAtMin === true);
near("min top-up 0.10", mn.sellingFeeMinTopUp, 0.10, 1e-12);
near("min processing 0.7452", mn.processingFee, 0.0319 * 8 + 0.49, 1e-12);
near("min processing 0.7452 exact", mn.processingFee, 0.7452, 1e-9);
near("min total fees 1.2452", mn.totalFees, 1.2452, 1e-9);
near("min net payout 6.7548", mn.netPayout, 6.7548, 1e-9);
near("min effective fee rate 15.565%", mn.effectiveFeeRate * 100, 1.2452 / 8 * 100, 1e-9);

/* --- 6. Preferred Seller: 2.99% + $0.49 --- */
var pr = MT.compute(withP({ account: "preferred" }));
ok("preferred flagged", pr.preferred === true);
near("preferred processing rate 0.0299", pr.processingRate, 0.0299, 1e-12);
near("preferred processing 31.885", pr.processingFee, 31.885, 1e-9);
near("preferred total fees 84.385", pr.totalFees, 84.385, 1e-9);
near("preferred net payout 965.615", pr.netPayout, 965.615, 1e-9);
near("preferred saving 2.10", pr.preferredSaving, 2.10, 1e-9);
near("preferred fee rate 84.385/1050", pr.effectiveFeeRate, 84.385 / 1050, 1e-12);
near("preferred profit 965.615 - 585 = 380.615", pr.profitPerSale, 380.615, 1e-9);
var prCb = MT.compute(withP({ account: "preferred", crossBorder: true }));
near("preferred + cross-border processing 31.885", prCb.processingFee, 31.885, 1e-9);
near("preferred + cross-border fee 10.50", prCb.crossBorderFee, 10.50, 1e-9);
near("preferred + cross-border total 94.885", prCb.totalFees, 94.885, 1e-9);
near("preferred + cross-border net 955.115", prCb.netPayout, 955.115, 1e-9);

/* --- 7. sales tax: in the processing base, not the selling-fee base --- */
var tx = MT.compute(withP({ salesTax: 80 }));
near("tax base stays 1050", tx.base, 1050, 1e-9);
near("tax order total 1130", tx.orderTotal, 1130, 1e-9);
near("tax selling fee unchanged 52.50", tx.sellingFee, 52.50, 1e-9);
near("tax processing 36.537", tx.processingFee, 0.0319 * 1130 + 0.49, 1e-9);
near("tax processing 36.537 exact", tx.processingFee, 36.537, 1e-9);
near("tax total fees 89.037", tx.totalFees, 89.037, 1e-9);
near("tax net payout 960.963", tx.netPayout, 960.963, 1e-9);
near("tax costs 3.19% of the $80 tax = 2.552", d.netPayout - tx.netPayout, 2.552, 1e-9);
near("tax effective rate 89.037/1050", tx.effectiveFeeRate, 89.037 / 1050, 1e-12);
near("tax does not change preferred saving to 0.20% × 1130 = 2.26", tx.preferredSaving, 2.26, 1e-9);
var txMin = MT.compute(withP({ itemPrice: 8, shipping: 0, salesTax: 0, itemCost: 0, shipLabelCost: 0, suppliesCost: 0 }));
ok("no tax at all still allows the plain minimum case", txMin.sellingFeeAtMin === true);

/* --- 8. cross-border: 1% of the order total --- */
var cb = MT.compute(withP({ crossBorder: true }));
ok("cross-border flagged", cb.crossBorder === true);
near("cross-border fee 10.50", cb.crossBorderFee, 10.50, 1e-9);
near("cross-border total fees 96.985", cb.totalFees, 96.985, 1e-9);
near("cross-border net payout 953.015", cb.netPayout, 953.015, 1e-9);
near("cross-border effective rate 96.985/1050", cb.effectiveFeeRate, 96.985 / 1050, 1e-12);
var cbTx = MT.compute(withP({ crossBorder: true, salesTax: 80 }));
near("cross-border includes tax: 1% × 1130 = 11.30", cbTx.crossBorderFee, 11.30, 1e-9);

/* --- 9. Bump: 1%-30% of item + shipping, no tax --- */
var bp = MT.compute(withP({ bumpPct: 5 }));
near("bump 5% fee 52.50", bp.bumpFee, 52.50, 1e-9);
near("bump total fees 138.985", bp.totalFees, 138.985, 1e-9);
near("bump net payout 911.015", bp.netPayout, 911.015, 1e-9);
near("bump effective rate 13.2367%", bp.effectiveFeeRate * 100, 138.985 / 1050 * 100, 1e-9);
near("bump profit 326.015", bp.profitPerSale, 326.015, 1e-9);
var bpTx = MT.compute(withP({ bumpPct: 5, salesTax: 80 }));
near("bump excludes sales tax: still 52.50", bpTx.bumpFee, 52.50, 1e-9);
var bpHigh = MT.compute(withP({ bumpPct: 50 }));
near("bump above 30% clamps to 30%", bpHigh.bumpPct, 30, 1e-12);
near("bump 30% fee 315", bpHigh.bumpFee, 315, 1e-9);
var bpNeg = MT.compute(withP({ bumpPct: -5 }));
near("bump negative clamps to 0", bpNeg.bumpFee, 0, 1e-12);
var bpZero = MT.compute(withP({ bumpPct: 0 }));
near("bump 0 fee 0", bpZero.bumpFee, 0, 1e-12);

/* --- 10. VAT on Reverb's fees --- */
var vt = MT.compute(withP({ vatPct: 20 }));
near("vat 20% fee 17.297", vt.vatFee, 17.297, 1e-9);
near("vat total fees 103.782", vt.totalFees, 103.782, 1e-9);
near("vat net payout 946.218", vt.netPayout, 946.218, 1e-9);
near("vat effective rate 103.782/1050", vt.effectiveFeeRate, 103.782 / 1050, 1e-12);
near("vat on fees does not apply to the sale price", vt.vatFee, 0.20 * 86.485, 1e-9);

/* --- 11. currency conversion: 2.5% of the payout after the other fees --- */
var fx = MT.compute(withP({ currencyConvert: true }));
ok("currency conversion flagged", fx.currencyConvert === true);
near("currency fee 24.087875", fx.currencyFee, 0.025 * 963.515, 1e-9);
near("currency total fees 110.572875", fx.totalFees, 110.572875, 1e-9);
near("currency net payout 939.427125", fx.netPayout, 939.427125, 1e-9);
near("currency effective rate 110.572875/1050", fx.effectiveFeeRate, 110.572875 / 1050, 1e-12);
var fxPref = MT.compute(withP({ account: "preferred", currencyConvert: true }));
near("preferred + conversion fee 2.5% × 965.615 = 24.140375", fxPref.currencyFee, 24.140375, 1e-9);
near("preferred + conversion net 941.474625", fxPref.netPayout, 941.474625, 1e-9);

/* --- 12. all optional fees stacked --- */
var combo = MT.compute(withP({ crossBorder: true, bumpPct: 5, vatPct: 20 }));
near("combo vat base 149.485", combo.sellingFee + combo.processingFee + combo.crossBorderFee + combo.bumpFee, 149.485, 1e-9);
near("combo vat 29.897", combo.vatFee, 29.897, 1e-9);
near("combo total fees 179.382", combo.totalFees, 179.382, 1e-9);
near("combo net payout 870.618", combo.netPayout, 870.618, 1e-9);
var comboFx = MT.compute(withP({ crossBorder: true, bumpPct: 5, vatPct: 20, currencyConvert: true }));
near("combo + fx currency fee 2.5% × 870.618 = 21.76545", comboFx.currencyFee, 21.76545, 1e-9);
near("combo + fx total fees 201.14745", comboFx.totalFees, 201.14745, 1e-9);
near("combo + fx net 848.85255", comboFx.netPayout, 848.85255, 1e-9);

/* --- 13. profit, tax set-aside and the monthly goal --- */
var tax20 = MT.compute(withP({ taxPct: 20 }));
near("tax 20% set-aside 378.515", tax20.taxSetAside, 378.515, 1e-9);
near("tax 20% take-home 1514.06", tax20.takeHome, 1514.06, 1e-9);
near("tax 20% annual before tax unchanged 22710.90", tax20.annualProfit, 22710.90, 1e-9);
ok("tax 20% orders for $1,000 after tax = 4", tax20.ordersForGoal === 4, String(tax20.ordersForGoal));
var loss = MT.compute(withP({ itemPrice: 100, itemCost: 200, shipLabelCost: 0, suppliesCost: 0 }));
near("loss: net payout 100 + 50 - fees = 137.225", loss.netPayout, 150 - (7.5 + 0.0319 * 150 + 0.49), 1e-9);
near("loss: profit -62.775", loss.profitPerSale, 137.225 - 200, 1e-9);
ok("loss flagged", has(loss.warnings, "loss-per-sale"));
near("loss: monthly profit -313.875", loss.monthlyProfit, -313.875, 1e-9);
near("loss: tax set-aside 0", loss.taxSetAside, 0, 1e-9);
ok("loss: monthly goal not reachable", loss.ordersForGoal === null);
ok("loss: goal-unreachable warning", has(loss.warnings, "goal-unreachable"));
var tax100 = MT.compute(withP({ taxPct: 150 }));
near("tax above 100% clamps to 100", tax100.taxPct, 100, 1e-12);
near("100% tax leaves 0 take-home", tax100.takeHome, 0, 1e-9);
ok("100% tax goal not reachable", tax100.ordersForGoal === null);
ok("100% tax warning", has(tax100.warnings, "tax-100"));
var zeroGoal = MT.compute(withP({ monthlyGoal: 0 }));
ok("zero monthly goal needs 0 sales", zeroGoal.ordersForGoal === 0);

/* --- 14. reverse solve: item price for a profit target --- */
var t100 = MT.compute(withP({ targetProfit: 100 }));
ok("price for $100 profit = 696.64", Math.abs(t100.requiredPrice - 696.64) < 1e-9, String(t100.requiredPrice));
ok("profit at 696.63 < 100", MT.profitAtPrice(696.63, D) < 100);
var t500 = MT.compute(withP({ targetProfit: 500 }));
ok("price for $500 profit = 1132.33", Math.abs(t500.requiredPrice - 1132.33) < 1e-9, String(t500.requiredPrice));
var t1000 = MT.compute(withP({ targetProfit: 1000 }));
ok("price for $1,000 profit = 1676.93", Math.abs(t1000.requiredPrice - 1676.93) < 1e-9, String(t1000.requiredPrice));
ok("price for $1,000 profit: profit at that price >= 1000", t1000.requiredProfit >= 1000 - 1e-9, String(t1000.requiredProfit));
var tPref = MT.compute(withP({ targetProfit: 200, account: "preferred" }));
ok("preferred price for $200 profit = 803.71", Math.abs(tPref.requiredPrice - 803.71) < 1e-9, String(tPref.requiredPrice));
var tBump = MT.compute(withP({ targetProfit: 200, bumpPct: 5 }));
ok("bump 5% price for $200 profit = 854.84", Math.abs(tBump.requiredPrice - 854.84) < 1e-9, String(tBump.requiredPrice));
var tCb = MT.compute(withP({ targetProfit: 200, crossBorder: true }));
ok("cross-border price for $200 profit = 814.99", Math.abs(tCb.requiredPrice - 814.99) < 1e-9, String(tCb.requiredPrice));
var tZero = MT.compute(withP({ targetProfit: 0 }));
ok("target 0 returns the break-even price 587.72", Math.abs(tZero.requiredPrice - 587.72) < 1e-9, String(tZero.requiredPrice));
var tNoCost = MT.compute(withP({ targetProfit: 200, itemCost: 0, shipLabelCost: 0, suppliesCost: 0 }));
ok("no-cost $200 profit price = 168.38", Math.abs(tNoCost.requiredPrice - 168.38) < 1e-9, String(tNoCost.requiredPrice));
var tRound = MT.compute(withP({ itemPrice: t500.requiredPrice }));
near("round-trip: profit at required price equals the target", tRound.profitPerSale, 500, 0.02);
/* the cap is respected by the solver at high targets */
var tBig = MT.compute(withP({ targetProfit: 12000 }));
ok("high target solved", tBig.requiredPrice !== null);
ok("high target price is above the cap threshold", tBig.requiredPrice > 10000, String(tBig.requiredPrice));
ok("high target profit meets target", MT.profitAtPrice(tBig.requiredPrice, D) >= 12000 - 1e-9);
ok("high target price one cent lower misses", MT.profitAtPrice(tBig.requiredPrice - 0.01, D) < 12000);

/* --- 15. table --- */
var tbl = MT.table(D);
ok("table has 11 rows for the default price", tbl.length === 11, String(tbl.length));
var row1000 = null, row10000 = null, row12500 = null, row50 = null;
for (var i = 0; i < tbl.length; i++) {
  if (tbl[i].price === 1000) row1000 = tbl[i];
  if (tbl[i].price === 10000) row10000 = tbl[i];
  if (tbl[i].price === 12500) row12500 = tbl[i];
  if (tbl[i].price === 50) row50 = tbl[i];
}
ok("table has the $1,000 row marked current", row1000 && row1000.isCurrent === true);
near("table $1,000 net payout 963.515", row1000.netPayout, 963.515, 1e-9);
near("table $1,000 profit 378.515", row1000.profitPerSale, 378.515, 1e-9);
near("table $50 selling fee 5.00", row50.sellingFee, 5.00, 1e-9);
near("table $50 processing 0.0319×100+0.49 = 3.68", row50.processingFee, 3.68, 1e-9);
near("table $50 net payout 91.32", row50.netPayout, 91.32, 1e-9);
ok("table $10,000 row is capped (base 10050)", row10000.capped === true);
near("table $10,000 selling fee 500", row10000.sellingFee, 500, 1e-9);
near("table $10,000 net payout 9228.915", row10000.netPayout, 9228.915, 1e-9);
near("table $10,000 processing 321.085", row10000.processingFee, 321.085, 1e-9);
ok("table $12,500 row is capped", row12500.capped === true);
near("table $12,500 selling fee 500", row12500.sellingFee, 500, 1e-9);
near("table $12,500 processing 400.835", row12500.processingFee, 400.835, 1e-9);
near("table $12,500 net payout 11649.165", row12500.netPayout, 11649.165, 1e-9);
near("table $12,500 effective rate 900.835/12550 = 7.18%", row12500.effectiveFeeRate * 100, 900.835 / 12550 * 100, 1e-6);
var tblOdd = MT.table(withP({ itemPrice: 333 }));
ok("table adds an unlisted current price", tblOdd.length === 12, String(tblOdd.length));
var found333 = false;
for (var j = 0; j < tblOdd.length; j++) if (tblOdd[j].price === 333 && tblOdd[j].isCurrent) found333 = true;
ok("added $333 row is current", found333);
var tblPref = MT.table(withP({ account: "preferred" }));
var tp1000 = null;
for (var k = 0; k < tblPref.length; k++) if (tblPref[k].price === 1000) tp1000 = tblPref[k];
near("table respects the preferred account (1000 net 965.615)", tp1000.netPayout, 965.615, 1e-9);

/* --- 16. edge cases and clamps --- */
var zero = MT.compute(withP({ itemPrice: 0, shipping: 0, itemCost: 0, shipLabelCost: 0, suppliesCost: 0 }));
near("zero sale: selling fee 0 (no $0.50 minimum)", zero.sellingFee, 0, 1e-12);
near("zero sale: processing 0 (no $0.49 fee)", zero.processingFee, 0, 1e-12);
near("zero sale: net 0", zero.netPayout, 0, 1e-12);
near("zero sale: effective rate 0", zero.effectiveFeeRate, 0, 1e-12);
near("zero sale: margin 0", zero.margin, 0, 1e-12);
ok("zero sale: roi null when cost is 0", zero.roi === null);
var neg = MT.compute(withP({ itemPrice: -100, shipping: -5, salesTax: -10, monthlySales: -2, targetProfit: -5, monthlyGoal: -1 }));
near("negative price clamps to 0", neg.price, 0, 1e-12);
near("negative shipping clamps to 0", neg.shipping, 0, 1e-12);
near("negative sales tax clamps to 0", neg.salesTax, 0, 1e-12);
near("negative sales clamps to 0", neg.orders, 0, 1e-12);
near("negative target clamps to 0", neg.targetProfit, 0, 1e-12);
near("negative goal clamps to 0", neg.monthlyGoal, 0, 1e-12);
ok("zero-sale goal needs 0 sales", neg.ordersForGoal === 0);
var vatClamp = MT.compute(withP({ vatPct: 150 }));
near("vat above 100% clamps to 100", vatClamp.vatPct, 100, 1e-12);
var shipOnly = MT.compute(withP({ itemPrice: 0, shipping: 50, itemCost: 0, shipLabelCost: 0, suppliesCost: 0 }));
near("shipping-only base 50 selling fee 2.50", shipOnly.sellingFee, 2.50, 1e-9);
near("shipping-only processing 0.0319×50+0.49 = 2.085", shipOnly.processingFee, 2.085, 1e-9);
near("shipping-only net 45.415", shipOnly.netPayout, 45.415, 1e-9);
ok("shipping-only break-even is $0 (shipping covers the fees)", shipOnly.breakEvenPrice === 0, String(shipOnly.breakEvenPrice));
var noCost = MT.compute(withP({ itemCost: 0, shipLabelCost: 0, suppliesCost: 0 }));
near("no-cost profit equals net payout", noCost.profitPerSale, noCost.netPayout, 1e-12);
ok("no-cost roi is null", noCost.roi === null);
var taxOnly = MT.compute(withP({ itemPrice: 0, shipping: 0, salesTax: 80, itemCost: 0, shipLabelCost: 0, suppliesCost: 0 }));
near("tax-only processing 0.0319×80+0.49 = 3.042", taxOnly.processingFee, 3.042, 1e-9);
near("tax-only net payout -3.042", taxOnly.netPayout, -3.042, 1e-9);
ok("tax-only negative payout warning", has(taxOnly.warnings, "negative-payout"));
var fxLoss = MT.compute(withP({ itemPrice: 5, shipping: 0, itemCost: 0, shipLabelCost: 0, suppliesCost: 0, currencyConvert: true }));
ok("currency conversion is charged on a positive payout", fxLoss.currencyFee > 0);
ok("currency fee is 2.5% of the payout before conversion", Math.abs(fxLoss.currencyFee - 0.025 * (fxLoss.netPayout + fxLoss.currencyFee)) < 1e-9);

/* --- 17. exports --- */
ok("compute exported", typeof MT.compute === "function");
ok("table exported", typeof MT.table === "function");
ok("feeBreakdown exported", typeof MT.feeBreakdown === "function");
ok("sellingFeeFor exported", typeof MT.sellingFeeFor === "function");
ok("profitAtPrice exported", typeof MT.profitAtPrice === "function");
ok("priceForProfit exported", typeof MT.priceForProfit === "function");
ok("constants exported", typeof MT.constants === "object");

/* --- done --- */
JSON.stringify({ pass: pass, fails: fails });

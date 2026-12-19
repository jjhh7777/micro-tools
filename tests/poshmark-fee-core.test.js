// Unit tests for the Poshmark fee & profit calculator core (no DOM, no Node APIs).
// Built and run by tests/run_poshmark_tests.py with QuickJS:
//   python3 tests/run_poshmark_tests.py
// The calculation core is extracted from poshmark-fee-calculator.html between
// its "pure calculation core" markers, so the tests always exercise the
// shipped code.

var MT = window.MTPoshmark;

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
  price: 25, itemCost: 5, supplies: 0.5, shipDiscount: 0, labelUpgrade: 0,
  feeTaxPct: 0, feePct: 20, flatFee: 2.95, threshold: 15,
  orders: 8, promoBudget: 0, taxPct: 0,
  targetPayout: 20, monthlyGoal: 200, standardShipping: 6.49
};

/* --- 1. default scenario: $25 sale, $5 item, $0.50 supplies --- */
var d = MT.compute(D);
near("default fee 5", d.sellingFee, 5);
near("default payout 20", d.payout, 20);
near("default profit 14.50", d.profitPerSale, 14.50);
near("default item+supplies 5.50", d.itemPlusSupplies, 5.50);
near("default margin 58%", d.margin * 100, 58, 1e-9);
near("default ROI 290%", d.roi * 100, 290, 1e-9);
near("default effective fee rate 20%", d.effectiveFeeRate * 100, 20, 1e-9);
near("default total cost rate 20%", d.totalCostRate * 100, 20, 1e-9);
ok("default tier is percent", d.tier === "percent" && d.flatZone === false);
near("buyer shipping 6.49", d.buyerShipping, 6.49);
near("buyer pays 31.49", d.buyerPays, 31.49);
near("monthly sales 200", d.salesVolume, 200);
near("monthly fees 40", d.monthlyFees, 40);
near("monthly fee tax 0", d.monthlyFeeTax, 0);
near("monthly shipping extras 0", d.monthlyShipping, 0);
near("monthly item costs 44", d.monthlyItemCosts, 44);
near("net before tax 116", d.netBeforeTax, 116);
near("tax 0", d.tax, 0);
near("take-home 116", d.takeHome, 116);
near("net per sale 14.50", d.netPerSale, 14.50);
near("take-home margin 58%", d.takeHomeMargin * 100, 58, 1e-9);
near("target payout 20 needs price 25", d.requiredPrice, 25);
near("fee at target price 5", d.requiredFee, 5);
near("buyer pays at target price 31.49", d.requiredBuyerPays, 31.49);
near("break-even price 8.45", d.breakEvenPrice, 8.45);
ok("orders needed for 200 goal is 14", d.requiredOrders === 14, String(d.requiredOrders));

/* --- 2. the $15 boundary --- */
var p1499 = MT.compute(withP({ price: 14.99, orders: 1 }));
near("14.99 fee 2.95", p1499.sellingFee, 2.95);
near("14.99 payout 12.04", p1499.payout, 12.04);
near("14.99 profit 6.54", p1499.profitPerSale, 6.54);
ok("14.99 is flat zone", p1499.flatZone === true && p1499.tier === "flat");
near("14.99 buyer pays 21.48", p1499.buyerPays, 21.48);

var p15 = MT.compute(withP({ price: 15, orders: 1 }));
near("15.00 fee 3.00", p15.sellingFee, 3.00);
near("15.00 payout 12.00", p15.payout, 12.00);
near("15.00 profit 6.50", p15.profitPerSale, 6.50);
ok("15.00 is percent zone", p15.tier === "percent");
ok("14.99 keeps more than 15.00", p1499.payout > p15.payout);

var p1504 = MT.compute(withP({ price: 15.04, orders: 1 }));
near("15.04 fee 3.008", p1504.sellingFee, 3.008, 1e-9);
near("15.04 payout 12.032", p1504.payout, 12.032, 1e-9);
ok("15.04 keeps no more than 14.99", p1504.payout <= p1499.payout + 1e-9);

var p1505 = MT.compute(withP({ price: 15.05, orders: 1 }));
near("15.05 fee 3.01", p1505.sellingFee, 3.01, 1e-9);
near("15.05 payout 12.04", p1505.payout, 12.04, 1e-9);

var p1499b = MT.compute(withP({ price: 14.75, orders: 1 }));
near("14.75 fee 2.95 is exactly 20%", p1499b.effectiveFeeRate * 100, 20, 1e-9);

var p10 = MT.compute(withP({ price: 10, orders: 1 }));
near("10 fee 2.95", p10.sellingFee, 2.95);
near("10 payout 7.05", p10.payout, 7.05);
near("10 effective rate 29.5%", p10.effectiveFeeRate * 100, 29.5, 1e-9);
near("10 profit 1.55", p10.profitPerSale, 1.55);
near("10 buyer pays 16.49", p10.buyerPays, 16.49);

var p5 = MT.compute(withP({ price: 5, orders: 1 }));
near("5 fee 2.95", p5.sellingFee, 2.95);
near("5 payout 2.05", p5.payout, 2.05);
near("5 effective rate 59%", p5.effectiveFeeRate * 100, 59, 1e-9);
near("5 profit -3.45", p5.profitPerSale, -3.45);

var p14 = MT.compute(withP({ price: 14, orders: 1 }));
near("14 fee 2.95", p14.sellingFee, 2.95);
near("14 effective rate 21.07%", p14.effectiveFeeRate * 100, 21.0714, 1e-3);

/* --- 3. shipping discounts and label upgrades --- */
var s499 = MT.compute(withP({ price: 25, shipDiscount: 1.50, orders: 1 }));
near("4.99 shipping: deductions 6.50", s499.totalDeductions, 6.50);
near("4.99 shipping: payout 18.50", s499.payout, 18.50);
near("4.99 shipping: profit 13.00", s499.profitPerSale, 13.00);
near("4.99 shipping: buyer shipping 4.99", s499.buyerShipping, 4.99);
near("4.99 shipping: buyer pays 29.99", s499.buyerPays, 29.99);
near("4.99 shipping: fee unchanged at 5", s499.sellingFee, 5);
ok("4.99 shipping: tier stays percent", s499.tier === "percent");

var sFree = MT.compute(withP({ price: 25, shipDiscount: 6.49, orders: 1 }));
near("free shipping: payout 13.51", sFree.payout, 13.51);
near("free shipping: profit 8.01", sFree.profitPerSale, 8.01);
near("free shipping: buyer shipping 0", sFree.buyerShipping, 0);
near("free shipping: buyer pays 25", sFree.buyerPays, 25);

var s50 = MT.compute(withP({ price: 50, shipDiscount: 6.49, orders: 1 }));
near("50 free shipping: fee 10", s50.sellingFee, 10);
near("50 free shipping: payout 33.51", s50.payout, 33.51);

var up = MT.compute(withP({ price: 25, labelUpgrade: 10, orders: 1 }));
near("upgrade 10: deductions 15", up.totalDeductions, 15);
near("upgrade 10: payout 10", up.payout, 10);
near("upgrade 10: profit 4.50", up.profitPerSale, 4.50);
near("upgrade 10: buyer still pays 31.49", up.buyerPays, 31.49);

var both = MT.compute(withP({ price: 30, shipDiscount: 1.50, labelUpgrade: 10, orders: 1 }));
near("combined: fee 6", both.sellingFee, 6);
near("combined: deductions 17.50", both.totalDeductions, 17.50);
near("combined: payout 12.50", both.payout, 12.50);

/* --- 4. pricing for a target payout --- */
var tFree = MT.compute(withP({ targetPayout: 20, shipDiscount: 6.49 }));
near("target 20 with free shipping: price 33.1125", tFree.requiredPrice, 33.1125, 1e-6);
near("target 20 with free shipping: fee 6.6225", tFree.requiredFee, 6.6225, 1e-6);
near("target 20 with free shipping: buyer pays 33.1125", tFree.requiredBuyerPays, 33.1125, 1e-6);

var t499 = MT.compute(withP({ targetPayout: 20, shipDiscount: 1.50 }));
near("target 20 with 4.99 shipping: price 26.875", t499.requiredPrice, 26.875, 1e-6);
near("target 20 with 4.99 shipping: fee 5.375", t499.requiredFee, 5.375, 1e-6);
near("target 20 with 4.99 shipping: buyer pays 26.875+4.99", t499.requiredBuyerPays, 31.865, 1e-6);

var tUp = MT.compute(withP({ targetPayout: 20, labelUpgrade: 10 }));
near("target 20 with upgrade: price 37.50", tUp.requiredPrice, 37.50, 1e-6);

var tSmall = MT.compute(withP({ targetPayout: 5 }));
near("target 5 stays in flat zone: 7.95", tSmall.requiredPrice, 7.95, 1e-9);

var tEdge1 = MT.compute(withP({ targetPayout: 12 }));
near("target 12: flat price 14.95", tEdge1.requiredPrice, 14.95, 1e-9);
var chk1 = MT.compute(withP({ price: 14.95, orders: 1 }));
near("check: 14.95 pays 12.00", chk1.payout, 12.00, 1e-9);

var tEdge2 = MT.compute(withP({ targetPayout: 12.04 }));
near("target 12.04: flat price 14.99", tEdge2.requiredPrice, 14.99, 1e-9);

var tEdge3 = MT.compute(withP({ targetPayout: 12.05 }));
near("target 12.05 crosses to percent: 15.0625", tEdge3.requiredPrice, 15.0625, 1e-6);
var chk3 = MT.compute(withP({ price: 15.0625, orders: 1 }));
near("check: 15.0625 pays 12.05", chk3.payout, 12.05, 1e-6);
ok("check: 15.00 does not pay 12.05", p15.payout < 12.05);

var tBreak = MT.compute(withP({ shipDiscount: 1.50, orders: 1 }));
near("break-even with 1.50 shipping discount: 9.95", tBreak.breakEvenPrice, 9.95, 1e-9);
var chkBreak = MT.compute(withP({ price: 9.95, shipDiscount: 1.50, orders: 1 }));
near("check break-even profit 0", chkBreak.profitPerSale, 0, 1e-9);

/* --- 5. sales tax on the fee (Texas / Canada) --- */
var tx = MT.compute(withP({ feeTaxPct: 10, orders: 1 }));
near("fee tax 10%: fee 5", tx.sellingFee, 5);
near("fee tax 10%: tax 0.50", tx.feeTax, 0.50);
near("fee tax 10%: deductions 5.50", tx.totalDeductions, 5.50);
near("fee tax 10%: payout 19.50", tx.payout, 19.50);
near("fee tax 10%: profit 14.00", tx.profitPerSale, 14.00);

var txT = MT.compute(withP({ feeTaxPct: 10, orders: 1 }));
near("fee tax 10%: target 20 needs 25.6410256", txT.requiredPrice, 20 / 0.78, 1e-6);
var txFlat = MT.compute(withP({ feeTaxPct: 10, targetPayout: 5 }));
near("fee tax 10%: flat-zone target 5 needs 8.245", txFlat.requiredPrice, 8.245, 1e-9);
var txBreak = MT.compute(withP({ feeTaxPct: 10 }));
near("fee tax 10%: break-even 8.745", txBreak.breakEvenPrice, 8.745, 1e-9);
var chkTx = MT.compute(withP({ price: 8.745, feeTaxPct: 10, orders: 1 }));
near("check: 8.745 with fee tax breaks even", chkTx.profitPerSale, 0, 1e-9);

/* --- 6. monthly profit, tax set-aside, promo budget, goal --- */
var four = MT.compute(withP({ orders: 4 }));
near("4 sales: volume 100", four.salesVolume, 100);
near("4 sales: fees 20", four.monthlyFees, 20);
near("4 sales: item costs 22", four.monthlyItemCosts, 22);
near("4 sales: net 58", four.netBeforeTax, 58);
near("4 sales: take-home 58", four.takeHome, 58);
ok("4 sales: 200 goal needs 14 sales", four.requiredOrders === 14, String(four.requiredOrders));

var taxed = MT.compute(withP({ taxPct: 20 }));
near("tax 20%: net still 116", taxed.netBeforeTax, 116);
near("tax 20%: tax 23.20", taxed.tax, 23.20);
near("tax 20%: take-home 92.80", taxed.takeHome, 92.80);
near("tax 20%: take-home margin 46.4%", taxed.takeHomeMargin * 100, 46.4, 1e-9);
ok("tax 20%: 200 goal needs 18 sales", taxed.requiredOrders === 18, String(taxed.requiredOrders));

var promo = MT.compute(withP({ promoBudget: 20 }));
near("promo 20: net before tax 96", promo.netBeforeTax, 96);
near("promo 20: net per sale 12", promo.netPerSale, 12);
ok("promo 20: 200 goal needs 16 sales", promo.requiredOrders === 16, String(promo.requiredOrders));

var goal0 = MT.compute(withP({ monthlyGoal: 0 }));
ok("goal 0 needs 0 sales", goal0.requiredOrders === 0);

var loss = MT.compute(withP({ price: 10, itemCost: 9, supplies: 0.5 }));
near("loss: payout 7.05", loss.payout, 7.05);
near("loss: profit -2.45", loss.profitPerSale, -2.45);
near("loss: monthly net -19.60", loss.netBeforeTax, -19.60);
near("loss: no tax on negative profit", loss.tax, 0);
near("loss: take-home equals net", loss.takeHome, -19.60);
ok("loss: goal unreachable", loss.requiredOrders === null);
near("loss: break-even 12.45", loss.breakEvenPrice, 12.45, 1e-9);
var chkLoss = MT.compute(withP({ price: 12.45, itemCost: 9, supplies: 0.5, orders: 1 }));
near("loss: at 12.45 profit is 0", chkLoss.profitPerSale, 0, 1e-9);

var noCost = MT.compute(withP({ itemCost: 0 }));
ok("no item cost: ROI is null", noCost.roi === null);
near("no item cost: profit 19.50", noCost.profitPerSale, 19.50);

var zeroOrders = MT.compute(withP({ orders: 0 }));
near("zero orders: volume 0", zeroOrders.salesVolume, 0);
near("zero orders: net 0", zeroOrders.netBeforeTax, 0);
near("zero orders: net per sale 0", zeroOrders.netPerSale, 0);
near("zero orders: take-home margin 0", zeroOrders.takeHomeMargin, 0);

/* --- 7. clamping and edge cases --- */
var zeroPrice = MT.compute(withP({ price: 0, orders: 1 }));
near("price 0: fee 0", zeroPrice.sellingFee, 0);
near("price 0: payout 0", zeroPrice.payout, 0);
near("price 0: profit -5.50", zeroPrice.profitPerSale, -5.50);
ok("price 0: tier none", zeroPrice.tier === "none");
near("price 0: effective fee rate 0", zeroPrice.effectiveFeeRate, 0);
near("price 0: buyer pays just the label", zeroPrice.buyerPays, 6.49);

var clamp = MT.compute(withP({ price: -50, itemCost: -10, supplies: -3, shipDiscount: -4, labelUpgrade: -5,
  feePct: 150, flatFee: -1, threshold: -5, orders: -2, promoBudget: -10, taxPct: 200 }));

/* note: threshold -5 clamps to 0, so every positive price is in the percent tier and feePct clamps to 100 */
near("negative price clamps to 0", clamp.price, 0);
near("negative item cost clamps to 0", clamp.itemCost, 0);
near("negative supplies clamp to 0", clamp.supplies, 0);
near("negative ship discount clamps to 0", clamp.shipDiscount, 0);
near("negative upgrade clamps to 0", clamp.labelUpgrade, 0);
near("fee over 100 clamps to 100", clamp.feePct, 100);
near("negative flat fee clamps to 0", clamp.flatFee, 0);
near("negative threshold clamps to 0", clamp.threshold, 0);
near("negative orders clamp to 0", clamp.orders, 0);
near("negative promo clamps to 0", clamp.promoBudget, 0);
near("tax over 100 clamps to 100", clamp.taxPct, 100);

var fullFee = MT.compute(withP({ feePct: 100 }));
near("100% fee: fee 25", fullFee.sellingFee, 25);
near("100% fee: payout 0", fullFee.payout, 0);
near("100% fee: profit -5.50", fullFee.profitPerSale, -5.50);
ok("100% fee: target payout unreachable", fullFee.requiredPrice === null);

var fullFeeSmall = MT.compute(withP({ feePct: 100, targetPayout: 5 }));
near("100% fee still allows flat-zone target 5 at 7.95", fullFeeSmall.requiredPrice, 7.95, 1e-9);

var freeShipOver = MT.compute(withP({ price: 25, shipDiscount: 8, orders: 1 }));
near("discount larger than label: buyer shipping 0", freeShipOver.buyerShipping, 0);
near("discount larger than label: buyer pays 25", freeShipOver.buyerPays, 25);
near("discount larger than label: payout 12.00", freeShipOver.payout, 12.00);

/* --- 8. price tier table --- */
var tiers = MT.tiers(D);
ok("10 tiers", tiers.length === 10, String(tiers.length));
ok("tier prices ascend", tiers[0].price === 5 && tiers[9].price === 150);
ok("14.99 and 15 are adjacent", tiers[2].price === 14.99 && tiers[3].price === 15);

var r5 = tiers[0], r10 = tiers[1], r1499 = tiers[2], r15t = tiers[3], r25t = tiers[5], r100t = tiers[8];
near("tier 5 fee 2.95", r5.fee, 2.95);
near("tier 5 payout 2.05", r5.payout, 2.05);
near("tier 5 profit -3.45", r5.profit, -3.45);
ok("tier 5 is flat", r5.flatZone === true);
near("tier 10 rate 29.5%", r10.effectiveRate * 100, 29.5, 1e-9);
near("tier 14.99 payout 12.04", r1499.payout, 12.04);
near("tier 14.99 with 4.99 shipping 10.54", r1499.with499, 10.54);
near("tier 14.99 with free shipping 5.55", r1499.withFree, 5.55);
ok("tier 14.99 is flat", r1499.flatZone === true);
near("tier 15 fee 3.00", r15t.fee, 3.00);
near("tier 15 payout 12.00", r15t.payout, 12.00);
near("tier 15 profit 6.50", r15t.profit, 6.50);
ok("tier 15 is percent", r15t.flatZone === false);
near("tier 25 fee 5", r25t.fee, 5);
near("tier 25 payout 20", r25t.payout, 20);
near("tier 25 profit 14.50", r25t.profit, 14.50);
near("tier 25 with 4.99 shipping 18.50", r25t.with499, 18.50);
near("tier 25 with free shipping 13.51", r25t.withFree, 13.51);
near("tier 100 fee 20", r100t.fee, 20);
near("tier 100 payout 80", r100t.payout, 80);
near("tier 100 profit 74.50", r100t.profit, 74.50);
near("tier 100 with 4.99 shipping 78.50", r100t.with499, 78.50);
near("tier 100 with free shipping 73.51", r100t.withFree, 73.51);
near("tier 150 fee 30", tiers[9].fee, 30);
near("tier 150 payout 120", tiers[9].payout, 120);

/* --- done --- */
JSON.stringify({ pass: pass, fails: fails });

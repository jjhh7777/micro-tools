// Unit tests for the Mercari seller fee & net payout calculator core (no DOM, no Node APIs).
// Built and run by tests/run_mercari_tests.py with QuickJS:
//   python3 tests/run_mercari_tests.py
// The calculation core is extracted from mercari-fee-calculator.html between
// its "pure calculation core" markers, so the tests always exercise the
// shipped code.

var MT = window.MTMERCARI;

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
  shippingMode: "buyer", cashout: "deposit", addon: "none",
  price: 40, labelCost: 7.99, itemCost: 12, supplies: 1,
  withdrawals: 1, orders: 20, taxPct: 0, targetPayout: 30, monthlyGoal: 1000
};
function withP(o) {
  var q = {}, k;
  for (k in D) { if (Object.prototype.hasOwnProperty.call(D, k)) q[k] = D[k]; }
  for (k in o) { if (Object.prototype.hasOwnProperty.call(o, k)) q[k] = o[k]; }
  return q;
}

/* --- 1. constants --- */
ok("selling fee 10%", MT.constants.sellingFeeRate === 0.10);
ok("buyer protection 3.6%", MT.constants.buyerProtectionRate === 0.036);
ok("Instant Pay $3", MT.constants.instantPayFee === 3.00);
ok("Instant Pay cap $600", MT.constants.instantPayMonthlyCap === 600);
ok("Direct Deposit $0", MT.constants.directDepositFee === 0);
ok("failed deposit $2", MT.constants.failedDepositFee === 2.00);
ok("cancellation fee 5%", MT.constants.cancelFeeRate === 0.05);
ok("cancellation fee cap $25", MT.constants.cancelFeeMax === 25.00);
ok("Authenticate $5", MT.constants.authenticateFee === 5.00);
ok("Certificate $10", MT.constants.certificateFee === 10.00);
ok("default label $7.99", MT.constants.labelDefault === 7.99);
ok("max price cents 10,000,000", MT.constants.maxPriceCents === 10000000);
ok("USPS 4 oz $5.39", MT.constants.labelRates.uspsGround4oz === 5.39);
ok("USPS 8 oz $5.99", MT.constants.labelRates.uspsGround8oz === 5.99);
ok("USPS 1 lb $7.99", MT.constants.labelRates.uspsGround1lb === 7.99);
ok("USPS 2 lb $13.09", MT.constants.labelRates.uspsGround2lb === 13.09);
ok("Media Mail 1 lb $4.47", MT.constants.labelRates.mediaMail1lb === 4.47);

/* --- 2. shipping modes / cashout / addons --- */
ok("three shipping modes", MT.shippingOrder.length === 3 && MT.shippingOrder[0] === "buyer" && MT.shippingOrder[1] === "free" && MT.shippingOrder[2] === "own");
ok("shippingModeFor buyer", MT.shippingModeFor("buyer").id === "buyer");
ok("shippingModeFor free", MT.shippingModeFor("free").id === "free");
ok("shippingModeFor own", MT.shippingModeFor("own").id === "own");
ok("shippingModeFor unknown → buyer", MT.shippingModeFor("nope").id === "buyer");
ok("shippingModeFor undefined → buyer", MT.shippingModeFor(undefined).id === "buyer");
ok("shipping short names", MT.shippingModes.buyer.short === "Buyer pays shipping" && MT.shippingModes.free.short === "Free shipping" && MT.shippingModes.own.short === "Ship on your own");
ok("cashout deposit", MT.cashoutFor("deposit").id === "deposit" && MT.cashoutFor("deposit").feePerWithdrawal === 0);
ok("cashout instant", MT.cashoutFor("instant").id === "instant" && MT.cashoutFor("instant").feePerWithdrawal === 3);
ok("cashout unknown → deposit", MT.cashoutFor("wire").id === "deposit");
ok("cashout undefined → deposit", MT.cashoutFor(undefined).id === "deposit");
ok("addon none fee 0", MT.addonFor("none").fee === 0);
ok("addon auth fee 5", MT.addonFor("auth").fee === 5);
ok("addon both fee 15", MT.addonFor("both").fee === 15);
ok("addon unknown → none", MT.addonFor("cert").fee === 0);
ok("resolveLabel default 7.99", MT.resolveLabel({}) === 7.99);
ok("resolveLabel null → default", MT.resolveLabel({ labelCost: null }) === 7.99);
ok("resolveLabel 0 stays 0", MT.resolveLabel({ labelCost: 0 }) === 0);
ok("resolveLabel negative → 0", MT.resolveLabel({ labelCost: -5 }) === 0);
ok("resolveLabel NaN → 0", MT.resolveLabel({ labelCost: NaN }) === 0);
ok("resolveLabel keeps 13.09", MT.resolveLabel({ labelCost: 13.09 }) === 13.09);

/* --- 3. breakdown: default $40 item, buyer pays $7.99 label --- */
var b = MT.breakdown(withP({}));
ok("default mode buyer", b.shippingMode === "buyer" && b.shippingModeShort === "Buyer pays shipping");
ok("default cashout deposit", b.cashout === "deposit");
ok("default addon none", b.addon === "none" && b.addonFee === 0);
ok("default active", b.active === true);
near("default price 40", b.price, 40, 1e-12);
near("default label 7.99", b.labelCost, 7.99, 1e-12);
near("default shipping charged 7.99", b.shippingCharged, 7.99, 1e-12);
near("default fee base 47.99", b.feeBase, 47.99, 1e-9);
near("default selling fee 4.799", b.sellingFee, 4.799, 1e-9);
near("default label deduction 7.99", b.labelDeduction, 7.99, 1e-12);
near("default postage outside 0", b.postageOutside, 0, 1e-12);
near("default mercari balance 35.201", b.mercariBalance, 35.201, 1e-9);
near("default payout 35.201", b.payout, 35.201, 1e-9);
near("default buyer protection 1.72764", b.buyerProtection, 1.72764, 1e-9);
near("default buyer total 49.71764", b.buyerTotal, 49.71764, 1e-9);
near("default cashout share 0", b.cashoutShare, 0, 1e-12);
near("default net payout 35.201", b.netPayout, 35.201, 1e-9);
near("default profit 22.201", b.profit, 22.201, 1e-9);
near("default effective fee rate 11.9975%", b.effectiveFeeRate, 4.799 / 40, 1e-12);
near("default keep rate 88.0025%", b.keepRate, 35.201 / 40, 1e-12);
near("default margin 55.5025%", b.margin, 22.201 / 40, 1e-12);
near("default cancellation fee 2.00", b.cancelFee, 2.00, 1e-9);
ok("default cancellation fee not capped", b.cancelFeeCapped === false);

/* --- 4. breakdown: free shipping and ship on your own --- */
var bf = MT.breakdown(withP({ shippingMode: "free" }));
ok("free mode", bf.shippingMode === "free");
near("free shipping charged 0", bf.shippingCharged, 0, 1e-12);
near("free fee base 40", bf.feeBase, 40, 1e-12);
near("free selling fee 4.00", bf.sellingFee, 4.00, 1e-9);
near("free label deduction 7.99", bf.labelDeduction, 7.99, 1e-12);
near("free balance 28.01", bf.mercariBalance, 28.01, 1e-9);
near("free payout 28.01", bf.payout, 28.01, 1e-9);
near("free profit 15.01", bf.profit, 15.01, 1e-9);
near("free buyer protection 1.44", bf.buyerProtection, 1.44, 1e-9);
near("free buyer total 41.44", bf.buyerTotal, 41.44, 1e-9);
near("free effective fee rate 10%", bf.effectiveFeeRate, 0.10, 1e-12);
near("free keep rate 70.025%", bf.keepRate, 0.70025, 1e-12);
near("free margin 37.525%", bf.margin, 0.37525, 1e-12);
var bo = MT.breakdown(withP({ shippingMode: "own" }));
ok("own mode", bo.shippingMode === "own");
near("own selling fee 4.00", bo.sellingFee, 4.00, 1e-9);
near("own label deduction 0", bo.labelDeduction, 0, 1e-12);
near("own postage outside 7.99", bo.postageOutside, 7.99, 1e-12);
near("own mercari balance 36.00", bo.mercariBalance, 36.00, 1e-9);
near("own payout 28.01", bo.payout, 28.01, 1e-9);
near("own profit 15.01", bo.profit, 15.01, 1e-9);
near("own buyer total 41.44", bo.buyerTotal, 41.44, 1e-9);
near("free vs own payout gap 0", bf.payout - bo.payout, 0, 1e-12);

/* --- 5. breakdown: raising the price by the label equals buyer-paid shipping --- */
var br = MT.breakdown(withP({ shippingMode: "free", price: 47.99 }));
near("raised fee base 47.99", br.feeBase, 47.99, 1e-9);
near("raised selling fee 4.799", br.sellingFee, 4.799, 1e-9);
near("raised balance 35.201", br.mercariBalance, 35.201, 1e-9);
near("raised payout equals buyer-paid payout", br.payout, b.payout, 1e-9);
near("raised profit equals buyer-paid profit", br.profit, b.profit, 1e-9);
near("raised buyer total equals buyer-paid buyer total", br.buyerTotal, b.buyerTotal, 1e-9);
near("raised effective fee rate 10%", br.effectiveFeeRate, 0.10, 1e-12);

/* --- 6. breakdown: other prices and labels --- */
var b20 = MT.breakdown(withP({ price: 20 }));
near("$20 fee base 27.99", b20.feeBase, 27.99, 1e-9);
near("$20 selling fee 2.799", b20.sellingFee, 2.799, 1e-9);
near("$20 balance 17.201", b20.mercariBalance, 17.201, 1e-9);
near("$20 profit 4.201", b20.profit, 4.201, 1e-9);
near("$20 buyer protection 1.00764", b20.buyerProtection, 1.00764, 1e-9);
near("$20 buyer total 28.99764", b20.buyerTotal, 28.99764, 1e-9);
near("$20 effective fee rate 13.995%", b20.effectiveFeeRate, 0.13995, 1e-12);
near("$20 keep rate 86.005%", b20.keepRate, 0.86005, 1e-12);
var b10 = MT.breakdown(withP({ price: 10, labelCost: 5.39, itemCost: 6, supplies: 0.5 }));
near("$10/4oz fee base 15.39", b10.feeBase, 15.39, 1e-9);
near("$10/4oz selling fee 1.539", b10.sellingFee, 1.539, 1e-9);
near("$10/4oz balance 8.461", b10.mercariBalance, 8.461, 1e-9);
near("$10/4oz profit 1.961", b10.profit, 1.961, 1e-9);
near("$10/4oz effective fee rate 15.39%", b10.effectiveFeeRate, 0.1539, 1e-12);
near("$10/4oz keep rate 84.61%", b10.keepRate, 0.8461, 1e-12);
var b0 = MT.breakdown(withP({ price: 40, labelCost: 0 }));
near("$40 label 0 fee 4.00", b0.sellingFee, 4.00, 1e-9);
near("$40 label 0 payout 36.00", b0.payout, 36.00, 1e-9);
near("$40 label 0 profit 23.00", b0.profit, 23.00, 1e-9);
near("$40 label 0 buyer protection 1.44", b0.buyerProtection, 1.44, 1e-9);
var b5555 = MT.breakdown(withP({ price: 55.55 }));
near("$55.55 fee base 63.54", b5555.feeBase, 63.54, 1e-9);
near("$55.55 selling fee 6.354", b5555.sellingFee, 6.354, 1e-9);
near("$55.55 balance 49.196", b5555.mercariBalance, 49.196, 1e-9);
near("$55.55 profit 36.196", b5555.profit, 36.196, 1e-9);

/* --- 7. breakdown: cancellation fee and cap --- */
var bc = MT.breakdown(withP({ price: 250 }));
near("$250 cancellation fee 12.50", bc.cancelFee, 12.50, 1e-9);
ok("$250 not capped", bc.cancelFeeCapped === false);
var bc500 = MT.breakdown(withP({ price: 500 }));
near("$500 cancellation fee 25.00", bc500.cancelFee, 25.00, 1e-9);
ok("$500 exactly at cap not flagged", bc500.cancelFeeCapped === false);
var bc600 = MT.breakdown(withP({ price: 600 }));
near("$600 cancellation fee capped at 25", bc600.cancelFee, 25.00, 1e-9);
ok("$600 capped flag", bc600.cancelFeeCapped === true);

/* --- 8. breakdown: addons --- */
var ba = MT.breakdown(withP({ addon: "auth" }));
near("auth addon fee 5", ba.addonFee, 5, 1e-12);
near("auth payout unchanged 35.201", ba.netPayout, 35.201, 1e-9);
near("auth profit 17.201", ba.profit, 17.201, 1e-9);
var bab = MT.breakdown(withP({ addon: "both" }));
near("both addon fee 15", bab.addonFee, 15, 1e-12);
near("both profit 7.201", bab.profit, 7.201, 1e-9);

/* --- 9. breakdown: Instant Pay share --- */
var bi = MT.breakdown(withP({ cashout: "instant" }));
ok("instant cashout", bi.cashout === "instant");
near("instant share 0.15 (3 × 1 ÷ 20)", bi.cashoutShare, 0.15, 1e-12);
near("instant net payout 35.051", bi.netPayout, 35.051, 1e-9);
near("instant profit 22.051", bi.profit, 22.051, 1e-9);
near("instant margin 55.1275%", bi.margin, 0.551275, 1e-12);
var bi20 = MT.breakdown(withP({ cashout: "instant", withdrawals: 20 }));
near("instant every-sale share 3.00", bi20.cashoutShare, 3.00, 1e-9);
near("instant every-sale net payout 32.201", bi20.netPayout, 32.201, 1e-9);
near("instant every-sale profit 19.201", bi20.profit, 19.201, 1e-9);
var biZeroOrders = MT.breakdown(withP({ cashout: "instant", orders: 0 }));
near("instant with 0 orders → share 0", biZeroOrders.cashoutShare, 0, 1e-12);
var biZeroWithdrawals = MT.breakdown(withP({ cashout: "instant", withdrawals: 0 }));
near("instant with 0 withdrawals → share 0", biZeroWithdrawals.cashoutShare, 0, 1e-12);

/* --- 10. breakdown: negative payout and inactive sale --- */
var bn = MT.breakdown(withP({ shippingMode: "free", price: 2, itemCost: 0, supplies: 0 }));
near("$2 free: fee 0.20", bn.sellingFee, 0.20, 1e-9);
near("$2 free: payout -6.19", bn.payout, -6.19, 1e-9);
near("$2 free: net payout -6.19", bn.netPayout, -6.19, 1e-9);
near("$2 free: profit -6.19", bn.profit, -6.19, 1e-9);
near("$2 free: buyer protection 0.072", bn.buyerProtection, 0.072, 1e-9);
near("$2 free: buyer total 2.072", bn.buyerTotal, 2.072, 1e-9);
var bz = MT.breakdown(withP({ price: 0 }));
ok("$0 inactive", bz.active === false);
near("$0 fee base 0", bz.feeBase, 0, 1e-12);
near("$0 selling fee 0", bz.sellingFee, 0, 1e-12);
near("$0 payout 0", bz.payout, 0, 1e-12);
near("$0 profit 0", bz.profit, 0, 1e-12);
near("$0 cancellation fee 0", bz.cancelFee, 0, 1e-12);
near("$0 buyer total 0", bz.buyerTotal, 0, 1e-12);

/* --- 11. compute: default scenario --- */
var r = MT.compute(D);
ok("default compute buyer", r.shippingMode === "buyer");
near("default selling fee 4.799", r.sellingFee, 4.799, 1e-9);
near("default net payout 35.201", r.netPayout, 35.201, 1e-9);
near("default profit 22.201", r.profit, 22.201, 1e-9);
near("default base profit per sale 22.201", r.baseProfitPerSale, 22.201, 1e-9);
near("default monthly item sales 800", r.monthlyItemSales, 800, 1e-9);
near("default monthly fee base 959.80", r.monthlyFeeBase, 959.80, 1e-9);
near("default monthly selling fees 95.98", r.monthlySellingFees, 95.98, 1e-9);
near("default monthly labels 159.80", r.monthlyLabels, 159.80, 1e-9);
near("default monthly addon fees 0", r.monthlyAddonFees, 0, 1e-12);
near("default monthly balance 704.02", r.monthlyBalance, 704.02, 1e-9);
near("default monthly cashout fees 0", r.monthlyCashoutFees, 0, 1e-12);
near("default monthly payouts 704.02", r.monthlyPayouts, 704.02, 1e-9);
near("default monthly costs 260", r.monthlyCosts, 260, 1e-9);
near("default monthly profit 444.02", r.monthlyProfit, 444.02, 1e-9);
near("default tax set aside 0", r.taxSetAside, 0, 1e-12);
near("default monthly take-home 444.02", r.monthlyTakeHome, 444.02, 1e-9);
near("default yearly sales 9600", r.yearlyItemSales, 9600, 1e-9);
near("default yearly selling fees 1151.76", r.yearlySellingFees, 1151.76, 1e-9);
near("default yearly payouts 8448.24", r.yearlyPayouts, 8448.24, 1e-9);
near("default yearly profit 5328.24", r.yearlyProfit, 5328.24, 1e-9);
near("default yearly take-home 5328.24", r.yearlyTakeHome, 5328.24, 1e-9);
near("default target $30 → $34.23", r.requiredPrice, 34.23, 1e-9);
near("default target payout 30.008", r.requiredPayout, 30.008, 1e-9);
near("default break-even $15.34", r.breakEvenPrice, 15.34, 1e-9);
near("default break-even payout 13.007", r.breakEvenPayout, 13.007, 1e-9);
ok("default goal 46 sales", r.ordersForGoal === 46);
near("default goal profit 1021.246", r.goalProfit, 1021.246, 1e-9);
near("default goal take-home 1021.246", r.goalTakeHome, 1021.246, 1e-9);
ok("default no warnings", r.warnings.length === 0, "got " + r.warnings.join(","));

/* --- 12. compute: free shipping, own shipping, raised price --- */
var rFree = MT.compute(withP({ shippingMode: "free" }));
near("free net payout 28.01", rFree.netPayout, 28.01, 1e-9);
near("free profit 15.01", rFree.profit, 15.01, 1e-9);
near("free monthly fees 80", rFree.monthlySellingFees, 80, 1e-9);
near("free monthly labels 159.80", rFree.monthlyLabels, 159.80, 1e-9);
near("free monthly balance 560.20", rFree.monthlyBalance, 560.20, 1e-9);
near("free monthly payouts 560.20", rFree.monthlyPayouts, 560.20, 1e-9);
near("free monthly profit 300.20", rFree.monthlyProfit, 300.20, 1e-9);
near("free yearly profit 3602.40", rFree.yearlyProfit, 3602.40, 1e-9);
near("free target $30 → $42.22", rFree.requiredPrice, 42.22, 1e-9);
near("free target payout 30.008", rFree.requiredPayout, 30.008, 1e-9);
near("free break-even $23.33", rFree.breakEvenPrice, 23.33, 1e-9);
near("free break-even payout 13.007", rFree.breakEvenPayout, 13.007, 1e-9);
ok("free goal 67 sales", rFree.ordersForGoal === 67);
near("free goal profit 1005.67", rFree.goalProfit, 1005.67, 1e-9);
ok("free no warnings", rFree.warnings.length === 0);
var rOwn = MT.compute(withP({ shippingMode: "own" }));
near("own net payout 28.01", rOwn.netPayout, 28.01, 1e-9);
near("own profit 15.01", rOwn.profit, 15.01, 1e-9);
near("own monthly balance 720", rOwn.monthlyBalance, 720, 1e-9);
near("own monthly payouts 560.20", rOwn.monthlyPayouts, 560.20, 1e-9);
near("own monthly profit 300.20", rOwn.monthlyProfit, 300.20, 1e-9);
near("own target $30 → $42.22", rOwn.requiredPrice, 42.22, 1e-9);
near("own break-even $23.33", rOwn.breakEvenPrice, 23.33, 1e-9);
var rRaised = MT.compute(withP({ shippingMode: "free", price: 47.99 }));
near("raised net payout 35.201", rRaised.netPayout, 35.201, 1e-9);
near("raised profit 22.201", rRaised.profit, 22.201, 1e-9);
near("raised monthly selling fees 95.98", rRaised.monthlySellingFees, 95.98, 1e-9);
near("raised monthly profit 444.02", rRaised.monthlyProfit, 444.02, 1e-9);

/* --- 13. compute: Instant Pay --- */
var rInst = MT.compute(withP({ cashout: "instant" }));
near("instant share 0.15", rInst.cashoutShare, 0.15, 1e-12);
near("instant net payout 35.051", rInst.netPayout, 35.051, 1e-9);
near("instant profit 22.051", rInst.profit, 22.051, 1e-9);
near("instant monthly cashout fees 3", rInst.monthlyCashoutFees, 3, 1e-9);
near("instant monthly payouts 701.02", rInst.monthlyPayouts, 701.02, 1e-9);
near("instant monthly profit 441.02", rInst.monthlyProfit, 441.02, 1e-9);
ok("instant goal 46 sales", rInst.ordersForGoal === 46);
near("instant goal profit 1018.246", rInst.goalProfit, 1018.246, 1e-9);
near("instant target $30 → $34.39", rInst.requiredPrice, 34.39, 1e-9);
near("instant target payout 30.002", rInst.requiredPayout, 30.002, 1e-9);
ok("instant monthly balance above cap → warning", has(rInst.warnings, "instant-cap"));
ok("instant no frequency warning", !has(rInst.warnings, "instant-frequency"));
var rEvery = MT.compute(withP({ cashout: "instant", withdrawals: 20 }));
near("every-sale share 3.00", rEvery.cashoutShare, 3.00, 1e-9);
near("every-sale net payout 32.201", rEvery.netPayout, 32.201, 1e-9);
near("every-sale profit 19.201", rEvery.profit, 19.201, 1e-9);
near("every-sale monthly cashout fees 60", rEvery.monthlyCashoutFees, 60, 1e-9);
near("every-sale monthly payouts 644.02", rEvery.monthlyPayouts, 644.02, 1e-9);
near("every-sale monthly profit 384.02", rEvery.monthlyProfit, 384.02, 1e-9);
ok("every-sale goal 48 sales", rEvery.ordersForGoal === 48);
near("every-sale goal profit 1005.648", rEvery.goalProfit, 1005.648, 1e-9);
var rInst10 = MT.compute(withP({ cashout: "instant", orders: 10 }));
near("instant 10 orders: balance 352.01", rInst10.monthlyBalance, 352.01, 1e-9);
ok("instant 10 orders: under $600 cap → no cap warning", !has(rInst10.warnings, "instant-cap"));
near("instant 10 orders: share 0.30", rInst10.cashoutShare, 0.30, 1e-9);
near("instant 10 orders: net payout 34.901", rInst10.netPayout, 34.901, 1e-9);
near("instant 10 orders: profit 21.901", rInst10.profit, 21.901, 1e-9);
near("instant 10 orders: monthly profit 219.01", rInst10.monthlyProfit, 219.01, 1e-9);
var rInst31 = MT.compute(withP({ cashout: "instant", withdrawals: 31, orders: 60 }));
ok("instant 31 withdrawals → frequency warning", has(rInst31.warnings, "instant-frequency"));
var rInst0 = MT.compute(withP({ cashout: "instant", orders: 0 }));
near("instant 0 orders: cashout share 0", rInst0.cashoutShare, 0, 1e-12);
near("instant 0 orders: monthly fees 0", rInst0.monthlyCashoutFees, 0, 1e-12);
near("instant 0 orders: monthly profit 0", rInst0.monthlyProfit, 0, 1e-12);
ok("instant 0 orders: no cap warning", !has(rInst0.warnings, "instant-cap"));
ok("instant 0 orders: goal 46 sales", rInst0.ordersForGoal === 46);

/* --- 14. compute: tax set-aside --- */
var rTax = MT.compute(withP({ taxPct: 25 }));
near("25% tax: set aside 111.005", rTax.taxSetAside, 111.005, 1e-9);
near("25% tax: monthly take-home 333.015", rTax.monthlyTakeHome, 333.015, 1e-9);
near("25% tax: yearly take-home 3996.18", rTax.yearlyTakeHome, 3996.18, 1e-9);
ok("25% tax: goal 61 sales", rTax.ordersForGoal === 61);
near("25% tax: goal profit 1354.261", rTax.goalProfit, 1354.261, 1e-9);
near("25% tax: goal take-home 1015.69575", rTax.goalTakeHome, 1015.69575, 1e-9);
var rTax100 = MT.compute(withP({ taxPct: 100 }));
ok("100% tax: warning raised", has(rTax100.warnings, "tax-100"));
ok("100% tax: goal unreachable", rTax100.ordersForGoal === null && has(rTax100.warnings, "goal-unreachable"));
near("100% tax: take-home 0", rTax100.monthlyTakeHome, 0, 1e-12);

/* --- 15. compute: loss scenario --- */
var rLoss = MT.compute(withP({ shippingMode: "free", price: 10, itemCost: 6, supplies: 0.5, orders: 40, targetPayout: 5, monthlyGoal: 300 }));
near("loss: selling fee 1.00", rLoss.sellingFee, 1.00, 1e-9);
near("loss: payout 1.01", rLoss.payout, 1.01, 1e-9);
near("loss: profit -5.49", rLoss.profit, -5.49, 1e-9);
near("loss: monthly profit -219.60", rLoss.monthlyProfit, -219.60, 1e-9);
near("loss: take-home equals loss", rLoss.monthlyTakeHome, -219.60, 1e-9);
ok("loss: loss warning", has(rLoss.warnings, "loss-per-sale"));
ok("loss: goal unreachable warning", has(rLoss.warnings, "goal-unreachable"));
near("loss: target $5 → $14.44", rLoss.requiredPrice, 14.44, 1e-9);
near("loss: target payout 5.006", rLoss.requiredPayout, 5.006, 1e-9);
near("loss: break-even $16.10", rLoss.breakEvenPrice, 16.10, 1e-9);
near("loss: break-even payout 6.50", rLoss.breakEvenPayout, 6.50, 1e-9);
var rNeg = MT.compute(withP({ shippingMode: "free", price: 2, itemCost: 0, supplies: 0 }));
near("$2 free: payout -6.19", rNeg.payout, -6.19, 1e-9);
ok("$2 free: negative-payout warning", has(rNeg.warnings, "negative-payout"));
ok("$2 free: loss warning", has(rNeg.warnings, "loss-per-sale"));

/* --- 16. compute: $10 sale with the 4 oz label (profitable) --- */
var rLow = MT.compute(withP({ price: 10, labelCost: 5.39, itemCost: 6, supplies: 0.5, orders: 40, targetPayout: 5, monthlyGoal: 300 }));
near("low: fee 1.539", rLow.sellingFee, 1.539, 1e-9);
near("low: balance 8.461", rLow.mercariBalance, 8.461, 1e-9);
near("low: profit 1.961", rLow.profit, 1.961, 1e-9);
near("low: margin 19.61%", rLow.margin, 0.1961, 1e-12);
near("low: monthly selling fees 61.56", rLow.monthlySellingFees, 61.56, 1e-9);
near("low: monthly labels 215.60", rLow.monthlyLabels, 215.60, 1e-9);
near("low: monthly payouts 338.44", rLow.monthlyPayouts, 338.44, 1e-9);
near("low: monthly costs 260", rLow.monthlyCosts, 260, 1e-9);
near("low: monthly profit 78.44", rLow.monthlyProfit, 78.44, 1e-9);
near("low: yearly profit 941.28", rLow.yearlyProfit, 941.28, 1e-9);
near("low: target $5 → $6.16", rLow.requiredPrice, 6.16, 1e-9);
near("low: target payout 5.005", rLow.requiredPayout, 5.005, 1e-9);
near("low: break-even $7.83", rLow.breakEvenPrice, 7.83, 1e-9);
ok("low: goal 153 sales", rLow.ordersForGoal === 153);
near("low: goal profit 300.033", rLow.goalProfit, 300.033, 1e-9);
near("low: buyer total 15.94404", rLow.buyerTotal, 15.94404, 1e-9);

/* --- 17. compute: $25 top and $100 boots --- */
var rTop = MT.compute(withP({ price: 25, itemCost: 8, supplies: 0.75, orders: 30, targetPayout: 18, monthlyGoal: 500 }));
near("top: fee 3.299", rTop.sellingFee, 3.299, 1e-9);
near("top: balance 21.701", rTop.mercariBalance, 21.701, 1e-9);
near("top: profit 12.951", rTop.profit, 12.951, 1e-9);
near("top: monthly fees 98.97", rTop.monthlySellingFees, 98.97, 1e-9);
near("top: monthly labels 239.70", rTop.monthlyLabels, 239.70, 1e-9);
near("top: monthly payouts 651.03", rTop.monthlyPayouts, 651.03, 1e-9);
near("top: monthly costs 262.50", rTop.monthlyCosts, 262.50, 1e-9);
near("top: monthly profit 388.53", rTop.monthlyProfit, 388.53, 1e-9);
near("top: buyer total 34.17764", rTop.buyerTotal, 34.17764, 1e-9);
near("top: target $18 → $20.89", rTop.requiredPrice, 20.89, 1e-9);
near("top: target payout 18.002", rTop.requiredPayout, 18.002, 1e-9);
near("top: break-even $10.61", rTop.breakEvenPrice, 10.61, 1e-9);
near("top: break-even payout 8.75", rTop.breakEvenPayout, 8.75, 1e-9);
ok("top: goal 39 sales", rTop.ordersForGoal === 39);
near("top: goal profit 505.089", rTop.goalProfit, 505.089, 1e-9);
var rHund = MT.compute(withP({ price: 100, itemCost: 35, supplies: 1.5, orders: 12, targetPayout: 80, monthlyGoal: 1200 }));
near("hundred: fee 10.799", rHund.sellingFee, 10.799, 1e-9);
near("hundred: balance 89.201", rHund.mercariBalance, 89.201, 1e-9);
near("hundred: profit 52.701", rHund.profit, 52.701, 1e-9);
near("hundred: monthly fees 129.588", rHund.monthlySellingFees, 129.588, 1e-9);
near("hundred: monthly labels 95.88", rHund.monthlyLabels, 95.88, 1e-9);
near("hundred: monthly payouts 1070.412", rHund.monthlyPayouts, 1070.412, 1e-9);
near("hundred: monthly costs 438", rHund.monthlyCosts, 438, 1e-9);
near("hundred: monthly profit 632.412", rHund.monthlyProfit, 632.412, 1e-9);
near("hundred: buyer total 111.87764", rHund.buyerTotal, 111.87764, 1e-9);
near("hundred: target $80 → $89.78", rHund.requiredPrice, 89.78, 1e-9);
near("hundred: target payout 80.003", rHund.requiredPayout, 80.003, 1e-9);
near("hundred: break-even $41.45", rHund.breakEvenPrice, 41.45, 1e-9);
ok("hundred: goal 23 sales", rHund.ordersForGoal === 23);
near("hundred: goal profit 1212.123", rHund.goalProfit, 1212.123, 1e-9);

/* --- 18. compute: Mercari Authenticate add-on --- */
var rAuth = MT.compute(withP({ price: 150, labelCost: 13.09, itemCost: 90, supplies: 2, addon: "auth", orders: 6, targetPayout: 100, monthlyGoal: 800 }));
near("auth: fee base 163.09", rAuth.feeBase, 163.09, 1e-9);
near("auth: selling fee 16.309", rAuth.sellingFee, 16.309, 1e-9);
near("auth: balance 133.691", rAuth.mercariBalance, 133.691, 1e-9);
near("auth: addon fee 5", rAuth.addonFee, 5, 1e-12);
near("auth: profit 36.691", rAuth.profit, 36.691, 1e-9);
near("auth: monthly selling fees 97.854", rAuth.monthlySellingFees, 97.854, 1e-9);
near("auth: monthly labels 78.54", rAuth.monthlyLabels, 78.54, 1e-9);
near("auth: monthly addon fees 30", rAuth.monthlyAddonFees, 30, 1e-9);
near("auth: monthly balance 802.146", rAuth.monthlyBalance, 802.146, 1e-9);
near("auth: monthly payouts 802.146", rAuth.monthlyPayouts, 802.146, 1e-9);
near("auth: monthly costs 582", rAuth.monthlyCosts, 582, 1e-9);
near("auth: monthly profit 220.146", rAuth.monthlyProfit, 220.146, 1e-9);
near("auth: buyer total 168.96124", rAuth.buyerTotal, 168.96124, 1e-9);
near("auth: target $100 → $112.57", rAuth.requiredPrice, 112.57, 1e-9);
near("auth: target payout 100.004", rAuth.requiredPayout, 100.004, 1e-9);
near("auth: break-even $109.24", rAuth.breakEvenPrice, 109.24, 1e-9);
near("auth: break-even payout 97.007", rAuth.breakEvenPayout, 97.007, 1e-9);
ok("auth: goal 22 sales", rAuth.ordersForGoal === 22);
near("auth: goal profit 807.202", rAuth.goalProfit, 807.202, 1e-9);
var rBoth = MT.compute(withP({ addon: "both" }));
near("both: addon fee 15", rBoth.addonFee, 15, 1e-12);
near("both: profit 7.201", rBoth.profit, 7.201, 1e-9);
near("both: monthly addon fees 300", rBoth.monthlyAddonFees, 300, 1e-9);
near("both: monthly costs 560", rBoth.monthlyCosts, 560, 1e-9);
near("both: monthly profit 144.02", rBoth.monthlyProfit, 144.02, 1e-9);
near("both: break-even $32.00 (covers $12 + $1 + $15)", rBoth.breakEvenPrice, 32.00, 1e-9);
near("both: break-even payout 28.001", rBoth.breakEvenPayout, 28.001, 1e-9);

/* --- 19. compute: $600 handbag, cancellation fee cap --- */
var rBag = MT.compute(withP({ price: 600, labelCost: 13.09, itemCost: 300, supplies: 2, orders: 4, targetPayout: 450, monthlyGoal: 1500 }));
near("bag: fee base 613.09", rBag.feeBase, 613.09, 1e-9);
near("bag: selling fee 61.309", rBag.sellingFee, 61.309, 1e-9);
near("bag: balance 538.691", rBag.mercariBalance, 538.691, 1e-9);
near("bag: profit 236.691", rBag.profit, 236.691, 1e-9);
near("bag: buyer protection 22.07124", rBag.buyerProtection, 22.07124, 1e-9);
near("bag: buyer total 635.16124", rBag.buyerTotal, 635.16124, 1e-9);
near("bag: cancellation fee 25", rBag.cancelFee, 25, 1e-9);
ok("bag: cancellation fee capped", rBag.cancelFeeCapped === true);
near("bag: monthly fees 245.236", rBag.monthlySellingFees, 245.236, 1e-9);
near("bag: monthly labels 52.36", rBag.monthlyLabels, 52.36, 1e-9);
near("bag: monthly payouts 2154.764", rBag.monthlyPayouts, 2154.764, 1e-9);
near("bag: monthly costs 1208", rBag.monthlyCosts, 1208, 1e-9);
near("bag: monthly profit 946.764", rBag.monthlyProfit, 946.764, 1e-9);
near("bag: yearly profit 11361.168", rBag.yearlyProfit, 11361.168, 1e-9);
near("bag: target $450 → $501.46", rBag.requiredPrice, 501.46, 1e-9);
near("bag: target payout 450.005", rBag.requiredPayout, 450.005, 1e-9);
near("bag: break-even $337.01", rBag.breakEvenPrice, 337.01, 1e-9);
near("bag: break-even payout 302.00", rBag.breakEvenPayout, 302.00, 1e-9);
ok("bag: goal 7 sales", rBag.ordersForGoal === 7);
near("bag: goal profit 1656.837", rBag.goalProfit, 1656.837, 1e-9);

/* --- 20. compute: empty / NaN / zero goal --- */
var rEmpty = MT.compute({});
ok("empty: buyer mode", rEmpty.shippingMode === "buyer");
ok("empty: inactive", rEmpty.active === false);
near("empty: payout 0", rEmpty.payout, 0, 1e-12);
near("empty: monthly profit 0", rEmpty.monthlyProfit, 0, 1e-12);
ok("empty: finite outputs", isFinite(rEmpty.netPayout) && isFinite(rEmpty.profit) && isFinite(rEmpty.monthlyProfit) && isFinite(rEmpty.requiredPrice) && isFinite(rEmpty.breakEvenPrice));
ok("empty: no warnings", rEmpty.warnings.length === 0, "got " + rEmpty.warnings.join(","));
near("empty: required price $0.89 (payout ≥ 0)", rEmpty.requiredPrice, 0.89, 1e-9);
near("empty: payout at $0.89 is 0.002", rEmpty.requiredPayout, 0.002, 1e-9);
var rNaN = MT.compute(withP({ price: NaN, orders: NaN, taxPct: NaN, targetPayout: NaN, monthlyGoal: NaN, labelCost: NaN, withdrawals: NaN }));
ok("NaN inputs: finite outputs", isFinite(rNaN.netPayout) && isFinite(rNaN.profit) && isFinite(rNaN.monthlyProfit) && isFinite(rNaN.monthlyTakeHome) && isFinite(rNaN.requiredPrice) && isFinite(rNaN.breakEvenPrice));
ok("NaN price: inactive", rNaN.active === false);
var rZeroGoal = MT.compute(withP({ monthlyGoal: 0 }));
ok("zero goal: 0 sales", rZeroGoal.ordersForGoal === 0);
near("zero goal: profit 0", rZeroGoal.goalProfit, 0, 1e-12);
ok("zero goal: no warning", !has(rZeroGoal.warnings, "goal-unreachable"));
var rHugeGoal = MT.compute(withP({ monthlyGoal: 100000 }));
ok("huge goal: reachable", rHugeGoal.ordersForGoal !== null && rHugeGoal.ordersForGoal > 4000);
ok("huge goal: goal profit covers goal", rHugeGoal.goalProfit >= 100000 - 1e-6);
near("huge goal: 4505 sales", rHugeGoal.ordersForGoal, 4505, 1e-9);

/* --- 21. priceForPayout / payoutAtPrice --- */
near("price for $30 default: 34.23", MT.priceForPayout(30, D), 34.23, 1e-9);
ok("at $34.23 payout ≥ 30", MT.payoutAtPrice(34.23, D) >= 30 - 1e-9);
ok("at $34.22 payout < 30", MT.payoutAtPrice(34.22, D) < 30);
near("price for $0 default: 0.89", MT.priceForPayout(0, D), 0.89, 1e-9);
ok("at $0.89 payout ≥ 0", MT.payoutAtPrice(0.89, D) >= -1e-9);
ok("at $0.88 payout < 0", MT.payoutAtPrice(0.88, D) < 0);
near("price for $150 default: 167.56", MT.priceForPayout(150, D), 167.56, 1e-9);
ok("at $167.56 payout ≥ 150", MT.payoutAtPrice(167.56, D) >= 150 - 1e-9);
ok("at $167.55 payout < 150", MT.payoutAtPrice(167.55, D) < 150);
near("price for $30 free shipping: 42.22", MT.priceForPayout(30, withP({ shippingMode: "free" })), 42.22, 1e-9);
ok("free at $42.22 payout ≥ 30", MT.payoutAtPrice(42.22, withP({ shippingMode: "free" })) >= 30 - 1e-9);
ok("free at $42.21 payout < 30", MT.payoutAtPrice(42.21, withP({ shippingMode: "free" })) < 30);
near("price for $30 own shipping: 42.22", MT.priceForPayout(30, withP({ shippingMode: "own" })), 42.22, 1e-9);
near("price for $0 free shipping: 8.88", MT.priceForPayout(0, withP({ shippingMode: "free" })), 8.88, 1e-9);
ok("free at $8.88 payout ≥ 0", MT.payoutAtPrice(8.88, withP({ shippingMode: "free" })) >= -1e-9);
ok("free at $8.87 payout < 0", MT.payoutAtPrice(8.87, withP({ shippingMode: "free" })) < 0);
near("price for $30 with Instant Pay: 34.39", MT.priceForPayout(30, withP({ cashout: "instant" })), 34.39, 1e-9);
ok("instant at $34.39 payout ≥ 30", MT.payoutAtPrice(34.39, withP({ cashout: "instant" })) >= 30 - 1e-9);
ok("instant at $34.38 payout < 30", MT.payoutAtPrice(34.38, withP({ cashout: "instant" })) < 30);
near("price for $100 net payout (add-on is a cost, not a fee): 112.00", MT.priceForPayout(100, withP({ addon: "auth" })), 112.00, 1e-9);
near("price for $30 at label 0: 33.34", MT.priceForPayout(30, withP({ labelCost: 0 })), 33.34, 1e-9);
ok("label 0 at $33.34 payout ≥ 30", MT.payoutAtPrice(33.34, withP({ labelCost: 0 })) >= 30 - 1e-9);
ok("label 0 at $33.33 payout < 30", MT.payoutAtPrice(33.33, withP({ labelCost: 0 })) < 30);
ok("unreachable target returns null", MT.priceForPayout(1000000, D) === null);
ok("target $90,000 above max payout returns null", MT.priceForPayout(90000, D) === null);
ok("target $89,999 reachable", MT.priceForPayout(89999, D) !== null);
near("payoutAtPrice $40 default = 35.201", MT.payoutAtPrice(40, D), 35.201, 1e-9);
near("payoutAtPrice $40 free = 28.01", MT.payoutAtPrice(40, withP({ shippingMode: "free" })), 28.01, 1e-9);
near("payoutAtPrice $40 own = 28.01", MT.payoutAtPrice(40, withP({ shippingMode: "own" })), 28.01, 1e-9);
near("payoutAtPrice $40 instant = 35.051", MT.payoutAtPrice(40, withP({ cashout: "instant" })), 35.051, 1e-9);

/* --- 22. shippingComparison --- */
var cmp = MT.shippingComparison(D);
ok("comparison has four rows", cmp.length === 4);
ok("comparison keys", cmp[0].key === "buyer" && cmp[1].key === "free" && cmp[2].key === "raised" && cmp[3].key === "own");
ok("comparison default selects buyer", cmp[0].isSelected === true && cmp[1].isSelected === false && cmp[2].isSelected === false && cmp[3].isSelected === false);
near("comparison buyer fee base 47.99", cmp[0].feeBase, 47.99, 1e-9);
near("comparison buyer fee 4.799", cmp[0].sellingFee, 4.799, 1e-9);
near("comparison buyer payout 35.201", cmp[0].payout, 35.201, 1e-9);
near("comparison buyer netPayout 35.201", cmp[0].netPayout, 35.201, 1e-9);
near("comparison buyer profit 22.201", cmp[0].profit, 22.201, 1e-9);
near("comparison buyer buyerTotal 49.71764", cmp[0].buyerTotal, 49.71764, 1e-9);
near("comparison free fee base 40", cmp[1].feeBase, 40, 1e-12);
near("comparison free fee 4", cmp[1].sellingFee, 4, 1e-9);
near("comparison free payout 28.01", cmp[1].payout, 28.01, 1e-9);
near("comparison free profit 15.01", cmp[1].profit, 15.01, 1e-9);
near("comparison free buyerTotal 41.44", cmp[1].buyerTotal, 41.44, 1e-9);
near("comparison raised price 47.99", cmp[2].price, 47.99, 1e-9);
near("comparison raised fee 4.799", cmp[2].sellingFee, 4.799, 1e-9);
near("comparison raised payout 35.201", cmp[2].payout, 35.201, 1e-9);
near("comparison raised profit 22.201", cmp[2].profit, 22.201, 1e-9);
near("comparison own balance 36", cmp[3].mercariBalance, 36, 1e-9);
near("comparison own postage 7.99", cmp[3].postageOutside, 7.99, 1e-12);
near("comparison own payout 28.01", cmp[3].payout, 28.01, 1e-9);
near("comparison own profit 15.01", cmp[3].profit, 15.01, 1e-9);
var cmpFree = MT.shippingComparison(withP({ shippingMode: "free" }));
ok("comparison selects free", cmpFree[1].isSelected === true && cmpFree[0].isSelected === false);
ok("comparison never selects raised", cmpFree[2].isSelected === false);
var cmpOwn = MT.shippingComparison(withP({ shippingMode: "own" }));
ok("comparison selects own", cmpOwn[3].isSelected === true && cmpOwn[0].isSelected === false);
var cmpInst = MT.shippingComparison(withP({ cashout: "instant" }));
near("comparison instant buyer profit 22.051", cmpInst[0].profit, 22.051, 1e-9);
near("comparison instant free profit 14.86", cmpInst[1].profit, 14.86, 1e-9);
near("comparison instant raised profit 22.051", cmpInst[2].profit, 22.051, 1e-9);
var cmpBag = MT.shippingComparison(withP({ price: 600, labelCost: 13.09 }));
near("comparison bag raised price 613.09", cmpBag[2].price, 613.09, 1e-9);

/* --- 23. cashoutComparison --- */
var cco = MT.cashoutComparison(D);
ok("cashout comparison two rows", cco.length === 2 && cco[0].key === "deposit" && cco[1].key === "instant");
ok("cashout comparison selects deposit", cco[0].isSelected === true && cco[1].isSelected === false);
near("deposit fee per withdrawal 0", cco[0].feePerWithdrawal, 0, 1e-12);
near("deposit monthly fees 0", cco[0].monthlyFees, 0, 1e-12);
near("deposit share 0", cco[0].sharePerSale, 0, 1e-12);
near("deposit net payout 35.201", cco[0].netPayout, 35.201, 1e-9);
near("deposit profit 22.201", cco[0].profit, 22.201, 1e-9);
near("deposit monthly payouts 704.02", cco[0].monthlyPayouts, 704.02, 1e-9);
near("deposit monthly profit 444.02", cco[0].monthlyProfit, 444.02, 1e-9);
ok("deposit not capped", cco[0].capExceeded === false);
near("instant fee per withdrawal 3", cco[1].feePerWithdrawal, 3, 1e-12);
near("instant monthly fees 3", cco[1].monthlyFees, 3, 1e-9);
near("instant share 0.15", cco[1].sharePerSale, 0.15, 1e-12);
near("instant net payout 35.051", cco[1].netPayout, 35.051, 1e-9);
near("instant profit 22.051", cco[1].profit, 22.051, 1e-9);
near("instant monthly payouts 701.02", cco[1].monthlyPayouts, 701.02, 1e-9);
near("instant monthly profit 441.02", cco[1].monthlyProfit, 441.02, 1e-9);
ok("instant cap exceeded at $704.02 balance", cco[1].capExceeded === true);
var ccoInst = MT.cashoutComparison(withP({ cashout: "instant", withdrawals: 20 }));
ok("cashout comparison selects instant", ccoInst[1].isSelected === true && ccoInst[0].isSelected === false);
near("instant 20 withdrawals: monthly fees 60", ccoInst[1].monthlyFees, 60, 1e-9);
near("instant 20 withdrawals: share 3", ccoInst[1].sharePerSale, 3, 1e-9);
near("instant 20 withdrawals: net payout 32.201", ccoInst[1].netPayout, 32.201, 1e-9);
near("instant 20 withdrawals: monthly payouts 644.02", ccoInst[1].monthlyPayouts, 644.02, 1e-9);
var cco10 = MT.cashoutComparison(withP({ cashout: "instant", orders: 10 }));
ok("instant 10 orders: under cap", cco10[1].capExceeded === false);
near("instant 10 orders: share 0.30", cco10[1].sharePerSale, 0.30, 1e-9);
near("instant 10 orders: monthly payouts 349.01", cco10[1].monthlyPayouts, 349.01, 1e-9);
var cco0 = MT.cashoutComparison(withP({ orders: 0 }));
near("0 orders: instant monthly fees 0", cco0[1].monthlyFees, 0, 1e-12);
near("0 orders: instant share 0", cco0[1].sharePerSale, 0, 1e-12);
near("0 orders: instant monthly payouts 0", cco0[1].monthlyPayouts, 0, 1e-12);

/* --- 24. priceTable --- */
var pt = MT.priceTable(D);
ok("price table has 10 rows ($40 already listed)", pt.length === 10, "got " + pt.length);
var expPrices = [10, 20, 25, 40, 50, 75, 100, 150, 250, 500];
for (var pi = 0; pi < expPrices.length; pi++) {
  ok("price row " + pi + " is $" + expPrices[pi], pt[pi].price === expPrices[pi], "got " + pt[pi].price);
}
ok("only $40 row is current", pt[3].isCurrent === true && pt[0].isCurrent === false && pt[9].isCurrent === false);
near("$10 row: buyer total 18.63764", pt[0].buyerTotal, 18.63764, 1e-9);
near("$10 row: selling fee 1.799", pt[0].sellingFee, 1.799, 1e-9);
near("$10 row: label 7.99", pt[0].labelCost, 7.99, 1e-12);
near("$10 row: net payout 8.201", pt[0].netPayout, 8.201, 1e-9);
near("$10 row: fee rate 17.99%", pt[0].effectiveFeeRate, 0.1799, 1e-12);
near("$10 row: keep rate 82.01%", pt[0].keepRate, 0.8201, 1e-12);
near("$20 row: buyer total 28.99764", pt[1].buyerTotal, 28.99764, 1e-9);
near("$20 row: fee 2.799", pt[1].sellingFee, 2.799, 1e-9);
near("$20 row: net payout 17.201", pt[1].netPayout, 17.201, 1e-9);
near("$20 row: fee rate 13.995%", pt[1].effectiveFeeRate, 0.13995, 1e-12);
near("$25 row: fee 3.299", pt[2].sellingFee, 3.299, 1e-9);
near("$25 row: net payout 21.701", pt[2].netPayout, 21.701, 1e-9);
near("$25 row: fee rate 13.196%", pt[2].effectiveFeeRate, 0.13196, 1e-12);
near("$40 row: buyer total 49.71764", pt[3].buyerTotal, 49.71764, 1e-9);
near("$40 row: fee 4.799", pt[3].sellingFee, 4.799, 1e-9);
near("$40 row: net payout 35.201", pt[3].netPayout, 35.201, 1e-9);
near("$40 row: fee rate 11.9975%", pt[3].effectiveFeeRate, 0.119975, 1e-12);
near("$40 row: keep rate 88.0025%", pt[3].keepRate, 0.880025, 1e-12);
near("$50 row: fee 5.799", pt[4].sellingFee, 5.799, 1e-9);
near("$50 row: net payout 44.201", pt[4].netPayout, 44.201, 1e-9);
near("$75 row: fee 8.299", pt[5].sellingFee, 8.299, 1e-9);
near("$75 row: net payout 66.701", pt[5].netPayout, 66.701, 1e-9);
near("$100 row: fee 10.799", pt[6].sellingFee, 10.799, 1e-9);
near("$100 row: net payout 89.201", pt[6].netPayout, 89.201, 1e-9);
near("$100 row: fee rate 10.799%", pt[6].effectiveFeeRate, 0.10799, 1e-12);
near("$150 row: fee 15.799", pt[7].sellingFee, 15.799, 1e-9);
near("$150 row: net payout 134.201", pt[7].netPayout, 134.201, 1e-9);
near("$250 row: fee 25.799", pt[8].sellingFee, 25.799, 1e-9);
near("$250 row: net payout 224.201", pt[8].netPayout, 224.201, 1e-9);
near("$500 row: fee 50.799", pt[9].sellingFee, 50.799, 1e-9);
near("$500 row: net payout 449.201", pt[9].netPayout, 449.201, 1e-9);
near("$500 row: keep rate 89.8402%", pt[9].keepRate, 0.898402, 1e-12);
var ptCustom = MT.priceTable(withP({ price: 33.33 }));
ok("custom $33.33 adds an 11th row", ptCustom.length === 11, "got " + ptCustom.length);
ok("custom $33.33 sorted in and highlighted", ptCustom[2].price === 25 && ptCustom[3].price === 33.33 && ptCustom[3].isCurrent === true && ptCustom[4].price === 40);
near("custom $33.33: fee base implied 41.32 → fee 4.132", ptCustom[3].sellingFee, 4.132, 1e-9);
near("custom $33.33: net payout 29.198", ptCustom[3].netPayout, 29.198, 1e-9);
var ptFree = MT.priceTable(withP({ shippingMode: "free" }));
near("free table $10: fee 1", ptFree[0].sellingFee, 1, 1e-9);
near("free table $10: buyer total 10.36", ptFree[0].buyerTotal, 10.36, 1e-9);
near("free table $10: net payout 1.01", ptFree[0].netPayout, 1.01, 1e-9);
near("free table $10: keep rate 10.1%", ptFree[0].keepRate, 0.101, 1e-12);
near("free table $500: net payout 442.01", ptFree[9].netPayout, 442.01, 1e-9);
near("free table $500: keep rate 88.402%", ptFree[9].keepRate, 0.88402, 1e-12);
var ptOwn = MT.priceTable(withP({ shippingMode: "own" }));
near("own table $10: net payout 1.01", ptOwn[0].netPayout, 1.01, 1e-9);
near("own table $40: net payout 28.01", ptOwn[3].netPayout, 28.01, 1e-9);
var ptInst = MT.priceTable(withP({ cashout: "instant" }));
near("instant table $40: net payout 35.051", ptInst[3].netPayout, 35.051, 1e-9);
near("instant table $10: net payout 8.051", ptInst[0].netPayout, 8.051, 1e-9);
var ptZero = MT.priceTable(withP({ price: 0 }));
ok("price 0: 10 rows, none current", ptZero.length === 10 && ptZero[0].isCurrent === false);
var ptAuth = MT.priceTable(withP({ price: 150, labelCost: 13.09, addon: "auth" }));
ok("price table with $150 current: still 10 rows, $150 highlighted", ptAuth.length === 10 && ptAuth[7].isCurrent === true && ptAuth[7].price === 150);
near("auth table $150: net payout 133.691", ptAuth[7].netPayout, 133.691, 1e-9);
near("auth table $150: buyer total 168.96124", ptAuth[7].buyerTotal, 168.96124, 1e-9);

/* --- summary --- */
JSON.stringify({ pass: pass, fails: fails });

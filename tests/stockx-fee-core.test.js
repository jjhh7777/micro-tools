// Unit tests for the StockX seller fee & net payout calculator core (no DOM, no Node APIs).
// Built and run by tests/run_stockx_tests.py with QuickJS:
//   python3 tests/run_stockx_tests.py
// The calculation core is extracted from stockx-fee-calculator.html between
// its "pure calculation core" markers, so the tests always exercise the
// shipped code.

var MT = window.MTSTOCKX;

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
  marketplace: "verified", level: "auto", payoutMethod: "balance",
  liveDiscount: false, applyMinFee: true,
  price: 150, itemCost: 95, supplies: 1.5, shippingFee: 5,
  quarterCount: 8, quarterSales: 1200, orders: 20, taxPct: 0, targetPayout: 120, monthlyGoal: 1000
};
function withP(o) {
  var q = {}, k;
  for (k in D) { if (Object.prototype.hasOwnProperty.call(D, k)) q[k] = D[k]; }
  for (k in o) { if (Object.prototype.hasOwnProperty.call(o, k)) q[k] = o[k]; }
  return q;
}

/* --- 1. constants --- */
ok("processing rate 3%", MT.constants.processingRate === 0.03);
ok("US minimum seller fee $5.00", MT.constants.minSellerFeeUS === 5.00);
ok("US standard shipping base $5.00", MT.constants.usShippingBase === 5.00);
ok("Live offset 2 points", MT.constants.liveOffset === 0.02);
ok("Live launch discount 50%", MT.constants.liveLaunchDiscount === 0.5);
ok("payout debit rate 2%", MT.constants.payoutDebitRate === 0.02);
ok("payout debit min $1.95", MT.constants.payoutDebitMin === 1.95);
ok("payout debit max $9.95", MT.constants.payoutDebitMax === 9.95);
ok("payout bank fee $2.00", MT.constants.payoutBankFee === 2.00);
ok("Flex storage free days 30", MT.constants.flexStorageFreeDays === 30);
ok("Flex US storage tiers 0/1/2/3", MT.constants.flexStorageUS.length === 4 &&
  MT.constants.flexStorageUS[0] === 0 && MT.constants.flexStorageUS[1] === 1 &&
  MT.constants.flexStorageUS[2] === 2 && MT.constants.flexStorageUS[3] === 3);
ok("Flex return fee $5.00", MT.constants.flexReturnFeeUS === 5.00);
ok("max price cents 10,000,000", MT.constants.maxPriceCents === 10000000);

/* --- 2. Seller Levels --- */
var VERIFIED = [0.09, 0.085, 0.08, 0.075, 0.07];
var LIVE = [0.07, 0.065, 0.06, 0.055, 0.05];
var MINS = [0, 12, 40, 200, 800];
var VALS = [0, 1500, 5000, 25000, 100000];
ok("five levels", MT.levels.length === 5);
for (var li = 0; li < 5; li++) {
  ok("level " + li + " id", MT.levels[li].id === "level" + (li + 1));
  ok("level " + li + " number", MT.levels[li].level === li + 1);
  ok("level " + li + " name", MT.levels[li].name === "Level " + (li + 1));
  ok("level " + li + " min sales", MT.levels[li].minSales === MINS[li], "got " + MT.levels[li].minSales);
  ok("level " + li + " min value", MT.levels[li].minValue === VALS[li], "got " + MT.levels[li].minValue);
  ok("level " + li + " verified rate", MT.levels[li].verifiedRate === VERIFIED[li], "got " + MT.levels[li].verifiedRate);
  ok("level " + li + " live rate", MT.levels[li].liveRate === LIVE[li], "got " + MT.levels[li].liveRate);
  near("level " + li + " live = verified − 2 points", MT.levels[li].verifiedRate - MT.levels[li].liveRate, 0.02, 1e-12);
}
ok("level 1 req label", MT.levels[0].reqLabel === "None (starting level)");
ok("level 2 req label", MT.levels[1].reqLabel === "12 sales or $1,500");
ok("level 3 req label", MT.levels[2].reqLabel === "40 sales or $5,000");
ok("level 4 req label", MT.levels[3].reqLabel === "200 sales or $25,000");
ok("level 5 req label", MT.levels[4].reqLabel === "800 sales or $100,000");

/* --- 3. selling methods --- */
ok("four methods", MT.methodOrder.length === 4);
ok("method order", MT.methodOrder[0] === "verified" && MT.methodOrder[1] === "flex" &&
  MT.methodOrder[2] === "live" && MT.methodOrder[3] === "listings");
ok("methodFor verified", MT.methodFor("verified").id === "verified");
ok("methodFor flex", MT.methodFor("flex").id === "flex");
ok("methodFor live", MT.methodFor("live").id === "live");
ok("methodFor listings", MT.methodFor("listings").id === "listings");
ok("methodFor unknown falls back to verified", MT.methodFor("nope").id === "verified");
ok("methodFor undefined falls back to verified", MT.methodFor(undefined).id === "verified");
ok("method short names", MT.methods.verified.short === "Verified standard" && MT.methods.flex.short === "Verified Flex" &&
  MT.methods.live.short === "StockX Live" && MT.methods.listings.short === "Listings");

/* --- 4. payout methods --- */
ok("payout balance", MT.payoutMethodFor("balance") === "balance");
ok("payout paypal is fee-free balance", MT.payoutMethodFor("paypal") === "balance");
ok("payout venmo is fee-free balance", MT.payoutMethodFor("venmo") === "balance");
ok("payout bank", MT.payoutMethodFor("bank") === "bank");
ok("payout debit", MT.payoutMethodFor("debit") === "debit");
ok("payout undefined is balance", MT.payoutMethodFor(undefined) === "balance");
ok("payout unknown is balance", MT.payoutMethodFor("wire") === "balance");

/* --- 5. levelIndexFor: count OR value, boundaries --- */
var LB = [
  [0, 0, 0], [1, 0, 0], [11, 1499.99, 0], [11, 1500, 1], [12, 0, 1], [12, 1499.99, 1],
  [39, 4999.99, 1], [39, 5000, 2], [40, 0, 2], [0, 5000, 2],
  [199, 24999.99, 2], [199, 25000, 3], [200, 0, 3], [0, 25000, 3],
  [799, 99999.99, 3], [799, 100000, 4], [800, 0, 4], [0, 100000, 4],
  [5000, 0, 4], [0, 1000000, 4], [-5, -500, 0], [NaN, NaN, 0], [Infinity, 0, 0]
];
for (var bi = 0; bi < LB.length; bi++) {
  var gotLv = MT.levelIndexFor(LB[bi][0], LB[bi][1]);
  ok("level for " + LB[bi][0] + " sales / " + LB[bi][1] + " = " + LB[bi][2], gotLv === LB[bi][2], "got " + gotLv);
}

/* --- 6. resolveLevelIndex: auto vs manual --- */
ok("resolve auto string", MT.resolveLevelIndex({ level: "auto", quarterCount: 15, quarterSales: 0 }) === 1);
ok("resolve undefined level", MT.resolveLevelIndex({ quarterCount: 45, quarterSales: 0 }) === 2);
ok("resolve empty level", MT.resolveLevelIndex({ level: "", quarterCount: 0, quarterSales: 6000 }) === 2);
ok("resolve null level", MT.resolveLevelIndex({ level: null, quarterCount: 8, quarterSales: 1200 }) === 0);
ok("resolve manual number 1", MT.resolveLevelIndex({ level: 1, quarterCount: 900, quarterSales: 120000 }) === 0);
ok("resolve manual number 5", MT.resolveLevelIndex({ level: 5, quarterCount: 0, quarterSales: 0 }) === 4);
ok("resolve manual string '2'", MT.resolveLevelIndex({ level: "2" }) === 1);
ok("resolve manual string '4'", MT.resolveLevelIndex({ level: "4" }) === 3);
ok("resolve manual clamps high", MT.resolveLevelIndex({ level: 99 }) === 4);
ok("resolve manual clamps low ('0' behaves as auto)", MT.resolveLevelIndex({ level: "0", quarterCount: 8, quarterSales: 1200 }) === 0);
ok("resolve manual negative is auto", MT.resolveLevelIndex({ level: -3, quarterCount: 45, quarterSales: 0 }) === 2);
ok("resolve manual garbage is auto", MT.resolveLevelIndex({ level: "abc", quarterCount: 0, quarterSales: 5000 }) === 2);

/* --- 7. transactionRateFor --- */
for (var ri = 0; ri < 5; ri++) {
  ok("verified rate level index " + ri, MT.transactionRateFor("verified", ri, false) === VERIFIED[ri]);
  ok("flex rate level index " + ri, MT.transactionRateFor("flex", ri, false) === VERIFIED[ri]);
  ok("live full rate level index " + ri, MT.transactionRateFor("live", ri, false) === LIVE[ri]);
  near("live discount rate level index " + ri, MT.transactionRateFor("live", ri, true), LIVE[ri] / 2, 1e-12);
  ok("listings rate level index " + ri, MT.transactionRateFor("listings", ri, false) === 0);
  ok("listings ignore discount level index " + ri, MT.transactionRateFor("listings", ri, true) === 0);
}
ok("discount ignored outside live", MT.transactionRateFor("verified", 0, true) === 0.09);
ok("rate clamps high index", MT.transactionRateFor("verified", 99, false) === 0.07);
ok("rate clamps low index", MT.transactionRateFor("verified", -5, false) === 0.09);
ok("rate undefined index is Level 1", MT.transactionRateFor("verified", undefined, false) === 0.09);
ok("rate unknown method is verified", MT.transactionRateFor("nope", 0, false) === 0.09);

/* --- 8. orderBreakdown: default $150 Verified standard at Level 1 --- */
var b = MT.orderBreakdown(withP({}));
ok("default method verified", b.method === "verified" && b.methodName.indexOf("Verified") === 0);
ok("default level index 0", b.levelIndex === 0 && b.levelName === "Level 1" && b.levelId === "level1");
ok("default rate 9%", b.rate === 0.09 && b.baseRate === 0.09);
ok("default live discount off", b.isLive === false && b.liveDiscount === false);
ok("default active", b.active === true);
near("default transaction fee 13.50", b.transaction, 13.50, 1e-9);
near("default transaction percent 13.50", b.transactionPercent, 13.50, 1e-9);
ok("default min fee not applied", b.minFeeApplied === false);
near("default processing 4.50", b.processing, 4.50, 1e-9);
near("default shipping 5.00", b.shipping, 5.00, 1e-9);
near("default total fees 23.00", b.totalFees, 23.00, 1e-9);
near("default payout before payout fee 127.00", b.payoutBeforePayoutFee, 127.00, 1e-9);
ok("default payout method balance", b.payoutMethod === "balance");
near("default payout fee 0", b.payoutFee, 0, 1e-12);
near("default net payout 127.00", b.payout, 127.00, 1e-9);
near("default effective fee rate", b.effectiveFeeRate, 23 / 150, 1e-12);
near("default all-in fee rate", b.allInFeeRate, 23 / 150, 1e-12);
near("default effective transaction rate", b.effectiveTransactionRate, 0.09, 1e-12);
near("default keep rate", b.keepRate, 127 / 150, 1e-12);
near("default profit 30.50", b.profit, 30.50, 1e-9);
near("default margin", b.margin, 30.5 / 150, 1e-12);

/* --- 9. $5.00 US minimum seller fee --- */
var b40 = MT.orderBreakdown(withP({ price: 40 }));
ok("$40: min fee applied", b40.minFeeApplied === true);
near("$40: percentage would be 3.60", b40.transactionPercent, 3.60, 1e-9);
near("$40: transaction fee 5.00", b40.transaction, 5.00, 1e-9);
near("$40: processing 1.20", b40.processing, 1.20, 1e-9);
near("$40: total fees 11.20", b40.totalFees, 11.20, 1e-9);
near("$40: payout 28.80", b40.payout, 28.80, 1e-9);
near("$40: effective fee rate 28%", b40.effectiveFeeRate, 0.28, 1e-12);
near("$40: effective transaction rate 12.5%", b40.effectiveTransactionRate, 0.125, 1e-12);
var b5555 = MT.orderBreakdown(withP({ price: 55.55 }));
ok("$55.55: min fee applies", b5555.minFeeApplied === true);
near("$55.55: transaction 5.00", b5555.transaction, 5.00, 1e-9);
var b5556 = MT.orderBreakdown(withP({ price: 55.56 }));
ok("$55.56: percentage takes over", b5556.minFeeApplied === false);
near("$55.56: transaction 5.0004", b5556.transaction, 5.0004, 1e-9);
var b50 = MT.orderBreakdown(withP({ price: 50 }));
ok("$50: min fee applies", b50.minFeeApplied === true);
near("$50: transaction 5.00", b50.transaction, 5.00, 1e-9);
near("$50: total fees 11.50", b50.totalFees, 11.50, 1e-9);
near("$50: payout 38.50", b50.payout, 38.50, 1e-9);
near("$50: effective fee rate 23%", b50.effectiveFeeRate, 0.23, 1e-12);
var bNoMin = MT.orderBreakdown(withP({ price: 40, applyMinFee: false }));
ok("$40 without minimum: percent only", bNoMin.minFeeApplied === false);
near("$40 without minimum: transaction 3.60", bNoMin.transaction, 3.60, 1e-9);
near("$40 without minimum: payout 30.20", bNoMin.payout, 30.20, 1e-9);
var bL5small = MT.orderBreakdown(withP({ level: "5", price: 70 }));
ok("Level 5 $70: min fee applies (7% = 4.90)", bL5small.minFeeApplied === true);
near("Level 5 $70: transaction 5.00", bL5small.transaction, 5.00, 1e-9);
var bL5edge = MT.orderBreakdown(withP({ level: "5", price: 71.42 }));
ok("Level 5 $71.42: min fee applies", bL5edge.minFeeApplied === true);
near("Level 5 $71.42: transaction 5.00", bL5edge.transaction, 5.00, 1e-9);
var bL5over = MT.orderBreakdown(withP({ level: "5", price: 71.43 }));
ok("Level 5 $71.43: percent takes over", bL5over.minFeeApplied === false);
near("Level 5 $71.43: transaction 5.0001", bL5over.transaction, 5.0001, 1e-9);
var bL4edge = MT.orderBreakdown(withP({ level: "4", price: 66.67 }));
ok("Level 4 $66.67: percent takes over (7.5% = 5.00025)", bL4edge.minFeeApplied === false);
var bL3edge = MT.orderBreakdown(withP({ level: "3", price: 62.50 }));
ok("Level 3 $62.50: exactly $5.00 is percent, not minimum", bL3edge.minFeeApplied === false);
near("Level 3 $62.50: transaction 5.00", bL3edge.transaction, 5.00, 1e-9);
var bL2edge = MT.orderBreakdown(withP({ level: "2", price: 58.82 }));
ok("Level 2 $58.82: min fee applies (8.5% = 4.9997)", bL2edge.minFeeApplied === true);

/* --- 10. Flex --- */
var bFlex = MT.orderBreakdown(withP({ marketplace: "flex", price: 100, shippingFee: 5 }));
ok("flex method", bFlex.method === "flex");
near("flex $100: transaction 9.00", bFlex.transaction, 9.00, 1e-9);
near("flex $100: processing 3.00", bFlex.processing, 3.00, 1e-9);
near("flex $100: no shipping fee", bFlex.shipping, 0, 1e-12);
near("flex $100: fees 12.00", bFlex.totalFees, 12.00, 1e-9);
near("flex $100: payout 88.00 (StockX example)", bFlex.payout, 88.00, 1e-9);
var bStd100 = MT.orderBreakdown(withP({ price: 100 }));
near("standard $100: fees 17.00", bStd100.totalFees, 17.00, 1e-9);
near("standard $100: payout 83.00", bStd100.payout, 83.00, 1e-9);
near("flex beats standard by the $5 label", bFlex.payout - bStd100.payout, 5.00, 1e-9);
var bFlex40 = MT.orderBreakdown(withP({ marketplace: "flex", price: 40 }));
ok("flex $40: minimum applied when box ticked", bFlex40.minFeeApplied === true);
near("flex $40: payout 33.80 with minimum", bFlex40.payout, 33.80, 1e-9);
var bFlex40no = MT.orderBreakdown(withP({ marketplace: "flex", price: 40, applyMinFee: false }));
ok("flex $40 without minimum: not applied", bFlex40NoCheck(bFlex40no));
near("flex $40 without minimum: payout 35.20", bFlex40no.payout, 35.20, 1e-9);
function bFlex40NoCheck(x) { return x.minFeeApplied === false && Math.abs(x.transaction - 3.60) < 1e-9; }
var bFlexL5 = MT.orderBreakdown(withP({ marketplace: "flex", level: "5", price: 180 }));
near("flex Level 5 $180: transaction 12.60", bFlexL5.transaction, 12.60, 1e-9);
near("flex Level 5 $180: payout 162.00", bFlexL5.payout, 162.00, 1e-9);

/* --- 11. StockX Live --- */
var bLive = MT.orderBreakdown(withP({ marketplace: "live", level: "2", price: 160 }));
ok("live method", bLive.method === "live" && bLive.isLive === true);
ok("live full: no discount", bLive.liveDiscount === false);
near("live Level 2 full: rate 6.5%", bLive.rate, 0.065, 1e-12);
near("live Level 2 full: transaction 10.40", bLive.transaction, 10.40, 1e-9);
near("live Level 2 full: processing 4.80", bLive.processing, 4.80, 1e-9);
near("live Level 2 full: no shipping", bLive.shipping, 0, 1e-12);
near("live Level 2 full: payout 144.80", bLive.payout, 144.80, 1e-9);
var bLive50 = MT.orderBreakdown(withP({ marketplace: "live", level: "2", price: 160, liveDiscount: true }));
ok("live discounted: flag on", bLive50.liveDiscount === true);
near("live discounted: base rate 6.5%", bLive50.baseRate, 0.065, 1e-12);
near("live discounted: rate 3.25%", bLive50.rate, 0.0325, 1e-12);
near("live discounted: transaction 5.20", bLive50.transaction, 5.20, 1e-9);
near("live discounted: payout 150.00", bLive50.payout, 150.00, 1e-9);
near("live discount saves 5.20 per sale", bLive50.payout - bLive.payout, 5.20, 1e-9);
var bLiveSmall = MT.orderBreakdown(withP({ marketplace: "live", price: 30 }));
ok("live $30: no minimum fee", bLiveSmall.minFeeApplied === false);
near("live $30: transaction 2.10 (7%)", bLiveSmall.transaction, 2.10, 1e-9);
near("live $30: processing 0.90", bLiveSmall.processing, 0.90, 1e-9);
near("live $30: payout 27.00", bLiveSmall.payout, 27.00, 1e-9);
var bLiveSmallDisc = MT.orderBreakdown(withP({ marketplace: "live", price: 30, liveDiscount: true }));
near("live $30 discounted: transaction 1.05", bLiveSmallDisc.transaction, 1.05, 1e-9);
near("live $30 discounted: payout 28.05", bLiveSmallDisc.payout, 28.05, 1e-9);
var bLiveL1 = MT.orderBreakdown(withP({ marketplace: "live", price: 150 }));
near("live Level 1 full rate 7%", bLiveL1.rate, 0.07, 1e-12);
near("live Level 1 $150: payout 135.00", bLiveL1.payout, 135.00, 1e-9);
var bLiveL5 = MT.orderBreakdown(withP({ marketplace: "live", level: "5", price: 150 }));
near("live Level 5 full rate 5%", bLiveL5.rate, 0.05, 1e-12);
near("live Level 5 $150: payout 138.00", bLiveL5.payout, 138.00, 1e-9);
ok("discount flag ignored on other methods", MT.orderBreakdown(withP({ marketplace: "flex", liveDiscount: true })).rate === 0.09);

/* --- 12. Listings Marketplace --- */
var bList = MT.orderBreakdown(withP({ marketplace: "listings", price: 300, itemCost: 190, supplies: 1.5 }));
ok("listings method", bList.method === "listings");
ok("listings rate 0", bList.rate === 0);
near("listings transaction 0", bList.transaction, 0, 1e-12);
near("listings processing 0", bList.processing, 0, 1e-12);
near("listings shipping 0", bList.shipping, 0, 1e-12);
near("listings total fees 0", bList.totalFees, 0, 1e-12);
near("listings payout = full price 300", bList.payout, 300, 1e-9);
near("listings keep rate 100%", bList.keepRate, 1, 1e-12);
near("listings profit 300 − 190 − 1.5 = 108.50", bList.profit, 108.50, 1e-9);
var bListMin = MT.orderBreakdown(withP({ marketplace: "listings", price: 5 }));
ok("listings $5: no minimum fee", bListMin.minFeeApplied === false);
near("listings $5: payout 5.00", bListMin.payout, 5.00, 1e-9);

/* --- 13. payout-method fees --- */
var iBank = MT.orderBreakdown(withP({ payoutMethod: "bank" }));
near("bank: fee 2.00", iBank.payoutFee, 2.00, 1e-12);
near("bank: net payout 125.00", iBank.payout, 125.00, 1e-9);
near("bank: profit 28.50", iBank.profit, 28.50, 1e-9);
var iDebit = MT.orderBreakdown(withP({ payoutMethod: "debit" }));
near("debit: 2% of 127 = 2.54", iDebit.payoutFee, 2.54, 1e-9);
near("debit: net payout 124.46", iDebit.payout, 124.46, 1e-9);
near("debit: all-in fee rate includes payout fee", iDebit.allInFeeRate, (23 + 2.54) / 150, 1e-12);
near("debit: effective fee rate excludes payout fee", iDebit.effectiveFeeRate, 23 / 150, 1e-12);
var iDebitMin = MT.orderBreakdown(withP({ payoutMethod: "debit", price: 60 }));
near("debit $60: payout before fee 47.80", iDebitMin.payoutBeforePayoutFee, 47.80, 1e-9);
near("debit $60: 2% = 0.956 → min 1.95", iDebitMin.payoutFee, 1.95, 1e-9);
near("debit $60: payout 45.85", iDebitMin.payout, 45.85, 1e-9);
var iDebitMax = MT.orderBreakdown(withP({ payoutMethod: "debit", price: 700 }));
near("debit $700: payout before fee 611.00", iDebitMax.payoutBeforePayoutFee, 611.00, 1e-9);
near("debit $700: 2% = 12.22 → cap 9.95", iDebitMax.payoutFee, 9.95, 1e-9);
near("debit $700: payout 601.05", iDebitMax.payout, 601.05, 1e-9);
var iDebitEdge = MT.orderBreakdown(withP({ payoutMethod: "debit", price: 250 }));
near("debit $250: payout before fee 215.00", iDebitEdge.payoutBeforePayoutFee, 215.00, 1e-9);
near("debit $250: 2% = 4.30", iDebitEdge.payoutFee, 4.30, 1e-9);
var iPaypal = MT.orderBreakdown(withP({ payoutMethod: "paypal" }));
near("paypal: no payout fee", iPaypal.payoutFee, 0, 1e-12);
near("paypal: payout equals balance payout", iPaypal.payout, b.payout, 1e-12);
var iVenmo = MT.orderBreakdown(withP({ payoutMethod: "venmo" }));
near("venmo: no payout fee", iVenmo.payoutFee, 0, 1e-12);
var iListDebit = MT.orderBreakdown(withP({ marketplace: "listings", price: 300, payoutMethod: "debit" }));
near("listings + debit: 2% of 300 = 6.00", iListDebit.payoutFee, 6.00, 1e-9);
near("listings + debit: payout 294.00", iListDebit.payout, 294.00, 1e-9);

/* --- 14. inactive / empty price --- */
var bZero = MT.orderBreakdown(withP({ price: 0 }));
ok("$0: inactive", bZero.active === false);
near("$0: no fees", bZero.totalFees, 0, 1e-12);
near("$0: payout 0", bZero.payout, 0, 1e-12);
near("$0: profit 0", bZero.profit, 0, 1e-12);
ok("$0: no min-fee flag", bZero.minFeeApplied === false);
ok("$0: no payout fee", bZero.payoutFee === 0);

/* --- 15. compute: default scenario --- */
var r = MT.compute(D);
ok("default level Level 1", r.levelIndex === 0 && r.levelName === "Level 1");
ok("default level not manual", r.levelManual === false);
ok("default auto level Level 1", r.autoLevelIndex === 0 && r.autoLevelName === "Level 1");
near("default net payout 127.00", r.payout, 127.00, 1e-9);
near("default profit 30.50", r.profit, 30.50, 1e-9);
near("default monthly sales 3000", r.monthlySales, 3000, 1e-9);
near("default monthly transaction 270", r.monthlyTransaction, 270, 1e-9);
near("default monthly processing 90", r.monthlyProcessing, 90, 1e-9);
near("default monthly shipping 100", r.monthlyShipping, 100, 1e-9);
near("default monthly fees 460", r.monthlyFees, 460, 1e-9);
near("default monthly payout fees 0", r.monthlyPayoutFees, 0, 1e-12);
near("default monthly payouts 2540", r.monthlyPayouts, 2540, 1e-9);
near("default monthly item+supply costs 1930", r.monthlyItemCosts, 1930, 1e-9);
near("default monthly profit 610", r.monthlyProfit, 610, 1e-9);
near("default tax set aside 0", r.taxSetAside, 0, 1e-12);
near("default monthly take-home 610", r.monthlyTakeHome, 610, 1e-9);
near("default yearly sales 36000", r.yearlySales, 36000, 1e-9);
near("default yearly fees 5520", r.yearlyFees, 5520, 1e-9);
near("default yearly payouts 30480", r.yearlyPayouts, 30480, 1e-9);
near("default yearly profit 7320", r.yearlyProfit, 7320, 1e-9);
near("default yearly take-home 7320", r.yearlyTakeHome, 7320, 1e-9);
ok("default pace: 60 sales a quarter", r.paceCount === 60);
near("default pace: $9,000 a quarter", r.paceValue, 9000, 1e-9);
ok("default pace: Level 3", r.paceLevelIndex === 2 && r.paceLevelName === "Level 3");
ok("default next is Level 2", r.next !== null && r.next.name === "Level 2" && r.next.level === 2);
ok("default next: 4 more sales", r.next.gapCount === 4);
near("default next: $300 more value", r.next.gapValue, 300, 1e-9);
ok("default next: 2 more $150 sales hit $1,500", r.next.gapValueSales === 2 && r.next.extraSalesNeeded === 2);
near("default next: rate 8.5%", r.next.rate, 0.085, 1e-12);
near("default next: $0.75 less fee per sale", r.next.savingPerSale, 0.75, 1e-9);
near("default next: $15 a month more profit", r.next.savingPerMonth, 15, 1e-9);
near("default target $120 payout → $142.05", r.requiredPrice, 142.05, 1e-9);
ok("default target payout reached at $142.05", r.requiredPayout >= 120 - 1e-9);
near("default target payout actual 120.004", r.requiredPayout, 120.004, 1e-9);
near("default break-even $115.35", r.breakEvenPrice, 115.35, 1e-9);
near("default break-even payout 96.508", r.breakEvenPayout, 96.508, 1e-9);
ok("default goal: 33 sales a month", r.ordersForGoal === 33);
near("default goal profit 1006.50", r.goalProfit, 1006.50, 1e-9);
near("default goal take-home 1006.50", r.goalTakeHome, 1006.50, 1e-9);
ok("default no warnings", r.warnings.length === 0, "got " + r.warnings.join(","));

/* --- 16. compute: tax set-aside --- */
var rTax = MT.compute(withP({ taxPct: 25 }));
near("25% tax: set aside 152.50", rTax.taxSetAside, 152.50, 1e-9);
near("25% tax: monthly take-home 457.50", rTax.monthlyTakeHome, 457.50, 1e-9);
near("25% tax: yearly take-home 5490", rTax.yearlyTakeHome, 5490, 1e-9);
ok("25% tax: goal 44 sales", rTax.ordersForGoal === 44);
near("25% tax: goal profit 1342", rTax.goalProfit, 1342, 1e-9);
near("25% tax: goal take-home 1006.50", rTax.goalTakeHome, 1006.50, 1e-9);
var rTax100 = MT.compute(withP({ taxPct: 100 }));
ok("100% tax: warning raised", has(rTax100.warnings, "tax-100"));
ok("100% tax: goal unreachable", rTax100.ordersForGoal === null && has(rTax100.warnings, "goal-unreachable"));
near("100% tax: take-home 0", rTax100.monthlyTakeHome, 0, 1e-12);

/* --- 17. compute: loss and negative payout --- */
var rUnder = MT.compute(withP({ price: 20, itemCost: 10, supplies: 1, orders: 100 }));
near("$20: transaction 5.00 min", rUnder.transaction, 5.00, 1e-9);
near("$20: fees 10.60", rUnder.totalFees, 10.60, 1e-9);
near("$20: payout 9.40", rUnder.payout, 9.40, 1e-9);
near("$20: profit -1.60", rUnder.profit, -1.60, 1e-9);
ok("$20: loss warning", has(rUnder.warnings, "loss-per-sale"));
ok("$20: goal unreachable warning", has(rUnder.warnings, "goal-unreachable"));
near("$20: monthly profit -160", rUnder.monthlyProfit, -160, 1e-9);
near("$20: take-home equals loss (no tax on negative)", rUnder.monthlyTakeHome, -160, 1e-9);
var rNeg = MT.compute(withP({ price: 2, itemCost: 0, supplies: 0 }));
near("$2: fees 10.06", rNeg.totalFees, 10.06, 1e-9);
near("$2: payout -8.06", rNeg.payout, -8.06, 1e-9);
ok("$2: negative payout warning", has(rNeg.warnings, "negative-payout"));
ok("$2: loss warning too", has(rNeg.warnings, "loss-per-sale"));

/* --- 18. compute: manual level and auto label --- */
var rManual = MT.compute(withP({ level: "2" }));
ok("manual level: Level 2 used", rManual.levelIndex === 1 && rManual.levelName === "Level 2");
ok("manual level: flagged", rManual.levelManual === true);
ok("manual level: auto still reported as Level 1", rManual.autoLevelIndex === 0 && rManual.autoLevelName === "Level 1");
near("manual Level 2: rate 8.5%", rManual.rate, 0.085, 1e-12);
near("manual Level 2: transaction 12.75", rManual.transaction, 12.75, 1e-9);
near("manual Level 2: payout 127.75", rManual.payout, 127.75, 1e-9);
near("manual Level 2: profit 31.25", rManual.profit, 31.25, 1e-9);
ok("manual Level 2: next is Level 3", rManual.next !== null && rManual.next.name === "Level 3");
ok("manual Level 2 with Level 1 quarter: Level 3 needs 26 more $150 sales", rManual.next.extraSalesNeeded === 26);
var rAuto2 = MT.compute(withP({ quarterCount: 12, quarterSales: 1200 }));
ok("auto Level 2 at 12 sales", rAuto2.levelIndex === 1 && rAuto2.levelManual === false);
near("auto Level 2: payout 127.75", rAuto2.payout, 127.75, 1e-9);
var rAuto2v = MT.compute(withP({ quarterCount: 0, quarterSales: 1500 }));
ok("auto Level 2 at $1,500 value", rAuto2v.levelIndex === 1);
var rAuto5 = MT.compute(withP({ quarterCount: 900, quarterSales: 120000, price: 180, itemCost: 110, orders: 150 }));
ok("auto Level 5 at 900 sales", rAuto5.levelIndex === 4 && rAuto5.levelName === "Level 5");
ok("Level 5: no next level", rAuto5.next === null);
near("Level 5 $180: transaction 12.60", rAuto5.transaction, 12.60, 1e-9);
near("Level 5 $180: payout 157.00", rAuto5.payout, 157.00, 1e-9);
near("Level 5 $180: profit 45.50", rAuto5.profit, 45.50, 1e-9);
near("Level 5 $180: monthly profit 6825", rAuto5.monthlyProfit, 6825, 1e-9);

/* --- 19. compute: Flex and Live scenarios --- */
var rFlex = MT.compute(withP({ marketplace: "flex", price: 220, itemCost: 140, supplies: 0, orders: 40, targetPayout: 180, monthlyGoal: 1500 }));
near("flex $220: transaction 19.80", rFlex.transaction, 19.80, 1e-9);
near("flex $220: payout 193.60", rFlex.payout, 193.60, 1e-9);
near("flex $220: profit 53.60", rFlex.profit, 53.60, 1e-9);
near("flex $220: monthly profit 2144", rFlex.monthlyProfit, 2144, 1e-9);
near("flex $220: target $180 payout → $204.55", rFlex.requiredPrice, 204.55, 1e-9);
ok("flex $220: goal 28 sales", rFlex.ordersForGoal === 28);
var rLive = MT.compute(withP({ marketplace: "live", level: "2", quarterCount: 15, quarterSales: 2400, price: 160, itemCost: 100, orders: 25, monthlyGoal: 1200 }));
ok("live50: Level 2", rLive.levelIndex === 1);
near("live full: rate 6.5%", rLive.rate, 0.065, 1e-12);
near("live full: payout 144.80", rLive.payout, 144.80, 1e-9);
near("live full: profit 43.30", rLive.profit, 43.30, 1e-9);
near("live full: target $120 payout → $132.60", rLive.requiredPrice, 132.60, 1e-9);
ok("live full: goal 28 sales", rLive.ordersForGoal === 28);
ok("live full: next Level 3", rLive.next.name === "Level 3");
ok("live full: Level 3 gap 25 sales / $2,600", rLive.next.gapCount === 25 && Math.abs(rLive.next.gapValue - 2600) < 1e-9);
ok("live full: extra sales 17 at $160", rLive.next.extraSalesNeeded === 17);
var rLive50 = MT.compute(withP({ marketplace: "live", level: "2", liveDiscount: true, quarterCount: 15, quarterSales: 2400, price: 160, itemCost: 100, orders: 25, monthlyGoal: 1200 }));
near("live50: rate 3.25%", rLive50.rate, 0.0325, 1e-12);
near("live50: base rate 6.5%", rLive50.baseRate, 0.065, 1e-12);
near("live50: transaction 5.20", rLive50.transaction, 5.20, 1e-9);
near("live50: total fees 10.00", rLive50.totalFees, 10.00, 1e-9);
near("live50: payout 150.00", rLive50.payout, 150.00, 1e-9);
near("live50: profit 48.50", rLive50.profit, 48.50, 1e-9);
near("live50: monthly profit 1212.50", rLive50.monthlyProfit, 1212.50, 1e-9);
near("live50: target $120 payout → $128.00", rLive50.requiredPrice, 128.00, 1e-9);
ok("live50: goal 25 sales", rLive50.ordersForGoal === 25);
near("live50: next rate 3.00% (6% half off)", rLive50.next.rate, 0.03, 1e-12);
near("live50: next saves 0.40 per sale", rLive50.next.savingPerSale, 0.40, 1e-9);
near("live50: next saves $10 a month", rLive50.next.savingPerMonth, 10, 1e-9);
ok("live50: next extra sales 17", rLive50.next.extraSalesNeeded === 17);

/* --- 20. compute: Listings, debit, bank, grail, climb, underwater --- */
var rList = MT.compute(withP({ marketplace: "listings", price: 300, itemCost: 190, supplies: 1.5, orders: 12, targetPayout: 250, monthlyGoal: 1500 }));
near("listings: payout 300", rList.payout, 300, 1e-9);
near("listings: profit 108.50", rList.profit, 108.50, 1e-9);
near("listings: target $250 payout → $250.00", rList.requiredPrice, 250.00, 1e-9);
near("listings: break-even $191.50", rList.breakEvenPrice, 191.50, 1e-9);
ok("listings: goal 14 sales", rList.ordersForGoal === 14);
near("listings: monthly profit 1302", rList.monthlyProfit, 1302, 1e-9);
near("listings: monthly payout fees 0", rList.monthlyPayoutFees, 0, 1e-12);
var rDebit = MT.compute(withP({ payoutMethod: "debit", price: 90, itemCost: 55, orders: 30, targetPayout: 65, monthlyGoal: 600 }));
near("debit $90: transaction 8.10", rDebit.transaction, 8.10, 1e-9);
near("debit $90: payout before fee 74.20", rDebit.payoutBeforePayoutFee, 74.20, 1e-9);
near("debit $90: payout fee min 1.95", rDebit.payoutFee, 1.95, 1e-9);
near("debit $90: payout 72.25", rDebit.payout, 72.25, 1e-9);
near("debit $90: profit 15.75", rDebit.profit, 15.75, 1e-9);
near("debit $90: monthly payout fees 58.50", rDebit.monthlyPayoutFees, 58.50, 1e-9);
near("debit $90: target $65 payout → $81.77", rDebit.requiredPrice, 81.77, 1e-9);
ok("debit $90: goal 39 sales", rDebit.ordersForGoal === 39);
near("debit $90: all-in fee rate", rDebit.allInFeeRate, (15.80 + 1.95) / 90, 1e-12);
var rBank = MT.compute(withP({ payoutMethod: "bank", price: 100, itemCost: 60, orders: 25 }));
near("bank $100: payout before fee 83.00", rBank.payoutBeforePayoutFee, 83.00, 1e-9);
near("bank $100: payout 81.00", rBank.payout, 81.00, 1e-9);
near("bank $100: profit 19.50", rBank.profit, 19.50, 1e-9);
near("bank $100: monthly payout fees 50", rBank.monthlyPayoutFees, 50, 1e-9);
near("bank $100: monthly profit 487.50", rBank.monthlyProfit, 487.50, 1e-9);
var rGrail = MT.compute(withP({ level: "4", quarterCount: 220, quarterSales: 30000, price: 800, itemCost: 520, supplies: 2, orders: 10, targetPayout: 650 }));
ok("grail: Level 4", rGrail.levelIndex === 3 && rGrail.levelManual === true);
near("grail: transaction 60.00", rGrail.transaction, 60.00, 1e-9);
near("grail: fees 89.00", rGrail.totalFees, 89.00, 1e-9);
near("grail: payout 711.00", rGrail.payout, 711.00, 1e-9);
near("grail: profit 189.00", rGrail.profit, 189.00, 1e-9);
near("grail: target $650 payout → $731.85", rGrail.requiredPrice, 731.85, 1e-9);
near("grail: break-even $588.83", rGrail.breakEvenPrice, 588.83, 1e-9);
ok("grail: next Level 5", rGrail.next.name === "Level 5");
ok("grail: Level 5 gap 580 sales / $70,000", rGrail.next.gapCount === 580 && Math.abs(rGrail.next.gapValue - 70000) < 1e-9);
ok("grail: extra sales 88 at $800", rGrail.next.extraSalesNeeded === 88);
var rClimb = MT.compute(withP({ quarterCount: 10, quarterSales: 1350 }));
ok("climb: Level 1", rClimb.levelIndex === 0);
ok("climb: 2 more sales or $150 more", rClimb.next.gapCount === 2 && Math.abs(rClimb.next.gapValue - 150) < 1e-9);
ok("climb: one more $150 sale meets $1,500", rClimb.next.extraSalesNeeded === 1 && rClimb.next.gapValueSales === 1);
var rUnder2 = MT.compute(withP({ price: 20, itemCost: 10, supplies: 1, orders: 100, targetPayout: 10, monthlyGoal: 500 }));
near("underwater: target $10 payout → $20.62", rUnder2.requiredPrice, 20.62, 1e-9);
near("underwater: break-even $21.65", rUnder2.breakEvenPrice, 21.65, 1e-9);
ok("underwater: goal unreachable", rUnder2.ordersForGoal === null && has(rUnder2.warnings, "goal-unreachable"));

/* --- 21. compute: empty / NaN input is safe --- */
var rEmpty = MT.compute({});
ok("empty input: verified method", rEmpty.method === "verified");
ok("empty input: Level 1", rEmpty.levelIndex === 0);
ok("empty input: inactive", rEmpty.active === false);
near("empty input: payout 0", rEmpty.payout, 0, 1e-12);
near("empty input: monthly profit 0", rEmpty.monthlyProfit, 0, 1e-12);
ok("empty input: no NaN", isFinite(rEmpty.payout) && isFinite(rEmpty.profit) && isFinite(rEmpty.monthlyProfit) && isFinite(rEmpty.requiredPrice));
ok("empty input: no warnings", rEmpty.warnings.length === 0, "got " + rEmpty.warnings.join(","));
var rNaN = MT.compute(withP({ price: NaN, orders: NaN, quarterCount: NaN, quarterSales: NaN, taxPct: NaN, targetPayout: NaN, monthlyGoal: NaN }));
ok("NaN inputs: finite outputs", isFinite(rNaN.payout) && isFinite(rNaN.profit) && isFinite(rNaN.requiredPrice));
ok("NaN price: inactive sale", rNaN.active === false);
ok("NaN inputs: no NaN in monthly take-home", isFinite(rNaN.monthlyTakeHome));
var rZeroGoal = MT.compute(withP({ monthlyGoal: 0 }));
ok("zero monthly goal needs 0 sales", rZeroGoal.ordersForGoal === 0);
near("zero monthly goal profit 0", rZeroGoal.goalProfit, 0, 1e-12);
ok("zero monthly goal has no warning", !has(rZeroGoal.warnings, "goal-unreachable"));
var rHugeGoal = MT.compute(withP({ monthlyGoal: 100000 }));
ok("very high goal still reachable at positive profit", rHugeGoal.ordersForGoal !== null && rHugeGoal.ordersForGoal > 3000);
ok("goal profit at count covers the goal", rHugeGoal.goalProfit >= 100000 - 1e-6);

/* --- 22. priceForPayout / payoutAtPrice --- */
near("price for $120 default: 142.05", MT.priceForPayout(120, D), 142.05, 1e-9);
ok("at $142.05 payout >= 120", MT.payoutAtPrice(142.05, D) >= 120 - 1e-9);
ok("at $142.04 payout < 120", MT.payoutAtPrice(142.04, D) < 120);
near("price for $150 default: 176.14", MT.priceForPayout(150, D), 176.14, 1e-9);
ok("at $176.14 payout >= 150", MT.payoutAtPrice(176.14, D) >= 150 - 1e-9);
ok("at $176.13 payout < 150", MT.payoutAtPrice(176.13, D) < 150);
near("price for $0 payout default (min fee branch): 10.31", MT.priceForPayout(0, D), 10.31, 1e-9);
ok("at $10.31 payout >= 0", MT.payoutAtPrice(10.31, D) >= -1e-9);
ok("at $10.30 payout < 0", MT.payoutAtPrice(10.30, D) < 0);
near("price for $0 payout with no min fee: 5.69", MT.priceForPayout(0, withP({ applyMinFee: false })), 5.69, 1e-9);
var optsList = withP({ marketplace: "listings", itemCost: 190, supplies: 1.5 });
near("listings: price for $250 payout = $250", MT.priceForPayout(250, optsList), 250.00, 1e-9);
near("listings: break-even $191.50", MT.priceForPayout(191.50, optsList), 191.50, 1e-9);
var optsFlex = withP({ marketplace: "flex" });
near("flex: price for $180 payout = 204.55", MT.priceForPayout(180, optsFlex), 204.55, 1e-9);
near("flex: price for $180 with no min fee = 204.55", MT.priceForPayout(180, withP({ marketplace: "flex", applyMinFee: false })), 204.55, 1e-9);
var optsDebit = withP({ payoutMethod: "debit" });
near("debit: price for $65 payout = 81.77", MT.priceForPayout(65, optsDebit), 81.77, 1e-9);
ok("debit: $81.77 pays >= 65", MT.payoutAtPrice(81.77, optsDebit) >= 65 - 1e-9);
ok("debit: $81.76 pays < 65", MT.payoutAtPrice(81.76, optsDebit) < 65);
var optsLive = withP({ marketplace: "live", level: "2" });
near("live full: price for $120 payout = 132.60", MT.priceForPayout(120, optsLive), 132.60, 1e-9);
var optsLive50 = withP({ marketplace: "live", level: "2", liveDiscount: true });
near("live discount: price for $120 payout = 128.00", MT.priceForPayout(120, optsLive50), 128.00, 1e-9);
ok("unreachable target returns null", MT.priceForPayout(1e9, D) === null);
var optsBe = withP({ level: "4", price: 800, itemCost: 520, supplies: 2 });
near("Level 4 break-even for $522 = 588.83", MT.priceForPayout(522, optsBe), 588.83, 1e-9);
near("payoutAtPrice $100 at Level 1 = 83.00", MT.payoutAtPrice(100, D), 83.00, 1e-9);
near("payoutAtPrice $100 on Flex = 88.00", MT.payoutAtPrice(100, withP({ marketplace: "flex" })), 88.00, 1e-9);

/* --- 23. marketplaceComparison --- */
var cmp = MT.marketplaceComparison(D);
ok("comparison has five rows", cmp.length === 5);
ok("comparison keys", cmp[0].key === "verified" && cmp[1].key === "flex" && cmp[2].key === "liveFull" &&
  cmp[3].key === "liveDiscount" && cmp[4].key === "listings");
ok("comparison default selects Verified", cmp[0].isSelected === true && cmp[1].isSelected === false &&
  cmp[2].isSelected === false && cmp[3].isSelected === false && cmp[4].isSelected === false);
near("comparison verified payout 127", cmp[0].payout, 127.00, 1e-9);
near("comparison flex payout 132", cmp[1].payout, 132.00, 1e-9);
near("comparison live full payout 135", cmp[2].payout, 135.00, 1e-9);
near("comparison live discount payout 140.25", cmp[3].payout, 140.25, 1e-9);
near("comparison listings payout 150", cmp[4].payout, 150.00, 1e-9);
near("comparison verified profit 30.50", cmp[0].profit, 30.50, 1e-9);
near("comparison flex profit 35.50", cmp[1].profit, 35.50, 1e-9);
near("comparison live full profit 38.50", cmp[2].profit, 38.50, 1e-9);
near("comparison live discount profit 43.75", cmp[3].profit, 43.75, 1e-9);
near("comparison listings profit 53.50", cmp[4].profit, 53.50, 1e-9);
near("comparison live full rate 7%", cmp[2].rate, 0.07, 1e-12);
near("comparison live discount rate 3.5%", cmp[3].rate, 0.035, 1e-12);
ok("comparison flex no shipping", cmp[1].shipping === 0);
ok("comparison live rows no shipping", cmp[2].shipping === 0 && cmp[3].shipping === 0);
ok("comparison listings no fees", cmp[4].totalFees === 0);
var cmpFlex = MT.marketplaceComparison(withP({ marketplace: "flex" }));
ok("comparison selects Flex", cmpFlex[1].isSelected === true && cmpFlex[0].isSelected === false);
var cmpLive = MT.marketplaceComparison(withP({ marketplace: "live" }));
ok("comparison live (no discount) selects liveFull", cmpLive[2].isSelected === true && cmpLive[3].isSelected === false);
var cmpLive50 = MT.marketplaceComparison(withP({ marketplace: "live", liveDiscount: true }));
ok("comparison live discount selects liveDiscount", cmpLive50[3].isSelected === true && cmpLive50[2].isSelected === false);
var cmpList = MT.marketplaceComparison(withP({ marketplace: "listings" }));
ok("comparison selects Listings", cmpList[4].isSelected === true && cmpList[0].isSelected === false);
var cmpLow = MT.marketplaceComparison(withP({ price: 40 }));
ok("comparison $40: verified min fee flagged", cmpLow[0].minFeeApplied === true);
ok("comparison $40: flex min fee flagged (box ticked)", cmpLow[1].minFeeApplied === true);
ok("comparison $40: live never min fee", cmpLow[2].minFeeApplied === false && cmpLow[3].minFeeApplied === false);
near("comparison $40: verified payout 28.80", cmpLow[0].payout, 28.80, 1e-9);
near("comparison $40: flex payout 33.80", cmpLow[1].payout, 33.80, 1e-9);
var cmpDebit = MT.marketplaceComparison(withP({ payoutMethod: "debit" }));
near("comparison debit: verified payout 124.46", cmpDebit[0].payout, 124.46, 1e-9);
near("comparison debit: listings payout 147.00", cmpDebit[4].payout, 147.00, 1e-9);

/* --- 24. levelLadder --- */
var lad = MT.levelLadder(D);
ok("ladder has five rows", lad.length === 5);
ok("ladder current is Level 1", lad[0].isCurrent === true && lad[1].isCurrent === false && lad[4].isCurrent === false);
for (var lj = 0; lj < 5; lj++) {
  ok("ladder rate " + lj, lad[lj].rate === VERIFIED[lj], "got " + lad[lj].rate);
  ok("ladder name " + lj, lad[lj].name === MT.levels[lj].name);
  ok("ladder req label " + lj, lad[lj].reqLabel === MT.levels[lj].reqLabel);
  ok("ladder verified rate field " + lj, lad[lj].verifiedRate === VERIFIED[lj]);
  ok("ladder live rate field " + lj, lad[lj].liveRate === LIVE[lj]);
}
near("ladder L1 transaction 13.50", lad[0].transaction, 13.50, 1e-9);
near("ladder L2 transaction 12.75", lad[1].transaction, 12.75, 1e-9);
near("ladder L3 transaction 12.00", lad[2].transaction, 12.00, 1e-9);
near("ladder L4 transaction 11.25", lad[3].transaction, 11.25, 1e-9);
near("ladder L5 transaction 10.50", lad[4].transaction, 10.50, 1e-9);
near("ladder L1 payout 127.00", lad[0].payout, 127.00, 1e-9);
near("ladder L2 payout 127.75", lad[1].payout, 127.75, 1e-9);
near("ladder L3 payout 128.50", lad[2].payout, 128.50, 1e-9);
near("ladder L4 payout 129.25", lad[3].payout, 129.25, 1e-9);
near("ladder L5 payout 130.00", lad[4].payout, 130.00, 1e-9);
near("ladder L1 profit 30.50", lad[0].profit, 30.50, 1e-9);
near("ladder L5 profit 33.50", lad[4].profit, 33.50, 1e-9);
near("ladder L1 monthly profit 610", lad[0].monthlyProfit, 610, 1e-9);
near("ladder L2 monthly profit 625", lad[1].monthlyProfit, 625, 1e-9);
near("ladder L3 monthly profit 640", lad[2].monthlyProfit, 640, 1e-9);
near("ladder L4 monthly profit 655", lad[3].monthlyProfit, 655, 1e-9);
near("ladder L5 monthly profit 670", lad[4].monthlyProfit, 670, 1e-9);
near("ladder L1 delta 0", lad[0].deltaMonthly, 0, 1e-9);
near("ladder L2 delta +15", lad[1].deltaMonthly, 15, 1e-9);
near("ladder L5 delta +60", lad[4].deltaMonthly, 60, 1e-9);
var ladL2 = MT.levelLadder(withP({ quarterCount: 15, quarterSales: 2400 }));
ok("ladder current Level 2 at 15 sales", ladL2[1].isCurrent === true && ladL2[0].isCurrent === false);
near("ladder Level 2 context: Level 1 delta -15", ladL2[0].deltaMonthly, -15, 1e-9);
near("ladder Level 2 context: Level 5 delta +45", ladL2[4].deltaMonthly, 45, 1e-9);
var ladLive = MT.levelLadder(withP({ marketplace: "live", level: "2", liveDiscount: true }));
ok("live ladder current Level 2", ladLive[1].isCurrent === true);
near("live ladder L1 rate 3.5%", ladLive[0].rate, 0.035, 1e-12);
near("live ladder L2 rate 3.25%", ladLive[1].rate, 0.0325, 1e-12);
near("live ladder L5 rate 2.5%", ladLive[4].rate, 0.025, 1e-12);
var ladList = MT.levelLadder(withP({ marketplace: "listings" }));
near("listings ladder: every rate 0", ladList[0].rate + ladList[4].rate, 0, 1e-12);

/* --- 25. priceTable --- */
var pt = MT.priceTable(D);
ok("price table has 10 rows (current $150 already a row)", pt.length === 10, "got " + pt.length);
var expPrices = [25, 50, 75, 100, 150, 250, 500, 1000, 2500, 5000];
for (var pi = 0; pi < expPrices.length; pi++) {
  ok("price row " + pi + " price " + expPrices[pi], pt[pi].price === expPrices[pi], "got " + pt[pi].price);
}
ok("only the $150 row is current", pt[4].isCurrent === true && pt[0].isCurrent === false && pt[9].isCurrent === false);
ok("$25 row min fee applied", pt[0].minFeeApplied === true);
near("$25: transaction 5.00", pt[0].transaction, 5.00, 1e-9);
near("$25: processing 0.75", pt[0].processing, 0.75, 1e-9);
near("$25: shipping 5.00", pt[0].shipping, 5.00, 1e-9);
near("$25: total fees 10.75", pt[0].totalFees, 10.75, 1e-9);
near("$25: payout 14.25", pt[0].payout, 14.25, 1e-9);
near("$25: effective fee rate 43%", pt[0].effectiveFeeRate, 0.43, 1e-12);
ok("$50 row min fee applied", pt[1].minFeeApplied === true);
near("$50: transaction 5.00", pt[1].transaction, 5.00, 1e-9);
near("$50: total fees 11.50", pt[1].totalFees, 11.50, 1e-9);
near("$50: payout 38.50", pt[1].payout, 38.50, 1e-9);
ok("$75 row: 6.75% = 5.0625 → no min", pt[2].minFeeApplied === false);
near("$75: transaction 6.75", pt[2].transaction, 6.75, 1e-9);
near("$75: payout 61.00", pt[2].payout, 61.00, 1e-9);
ok("$100 row no min", pt[3].minFeeApplied === false);
near("$100: transaction 9.00", pt[3].transaction, 9.00, 1e-9);
near("$100: processing 3.00", pt[3].processing, 3.00, 1e-9);
near("$100: total fees 17.00", pt[3].totalFees, 17.00, 1e-9);
near("$100: payout 83.00", pt[3].payout, 83.00, 1e-9);
near("$100: keep rate 83%", pt[3].keepRate, 0.83, 1e-12);
near("$150: transaction 13.50", pt[4].transaction, 13.50, 1e-9);
near("$150: payout 127.00", pt[4].payout, 127.00, 1e-9);
near("$250: total fees 35.00", pt[5].totalFees, 35.00, 1e-9);
near("$250: payout 215.00", pt[5].payout, 215.00, 1e-9);
near("$500: total fees 65.00", pt[6].totalFees, 65.00, 1e-9);
near("$500: payout 435.00", pt[6].payout, 435.00, 1e-9);
near("$1000: total fees 125.00", pt[7].totalFees, 125.00, 1e-9);
near("$1000: payout 875.00", pt[7].payout, 875.00, 1e-9);
near("$2500: total fees 305.00", pt[8].totalFees, 305.00, 1e-9);
near("$2500: payout 2195.00", pt[8].payout, 2195.00, 1e-9);
near("$5000: total fees 605.00", pt[9].totalFees, 605.00, 1e-9);
near("$5000: payout 4395.00", pt[9].payout, 4395.00, 1e-9);
var ptCustom = MT.priceTable(withP({ price: 40 }));
ok("price table adds custom $40 (11 rows)", ptCustom.length === 11, "got " + ptCustom.length);
ok("custom $40 sorted after $25 and highlighted", ptCustom[0].price === 25 && ptCustom[1].price === 40 && ptCustom[1].isCurrent === true);
ok("custom $40 min fee applied", ptCustom[1].minFeeApplied === true);
near("custom $40 payout 28.80", ptCustom[1].payout, 28.80, 1e-9);
var ptFlex = MT.priceTable(withP({ marketplace: "flex" }));
ok("flex price table: $25 min fee flagged", ptFlex[0].minFeeApplied === true);
near("flex $25: shipping 0", ptFlex[0].shipping, 0, 1e-12);
near("flex $25: payout 19.25", ptFlex[0].payout, 19.25, 1e-9);
near("flex $150: payout 132.00", ptFlex[4].payout, 132.00, 1e-9);
var ptLive = MT.priceTable(withP({ marketplace: "live", level: "2" }));
ok("live price table: no min fees", ptLive[0].minFeeApplied === false);
near("live L2 $25: transaction 1.625", ptLive[0].transaction, 1.625, 1e-9);
near("live L2 $25: shipping 0", ptLive[0].shipping, 0, 1e-12);
var ptList = MT.priceTable(withP({ marketplace: "listings" }));
near("listings $25: payout 25", ptList[0].payout, 25, 1e-9);
near("listings $5000: payout 5000", ptList[9].payout, 5000, 1e-9);
var ptDebit = MT.priceTable(withP({ payoutMethod: "debit" }));
near("debit table $25: payout 14.25 − 1.95 min = 12.30", ptDebit[0].payout, 12.30, 1e-9);
near("debit table $5000: payout 4395 − 9.95 cap = 4385.05", ptDebit[9].payout, 4385.05, 1e-9);

/* --- summary --- */
JSON.stringify({ pass: pass, fails: fails });

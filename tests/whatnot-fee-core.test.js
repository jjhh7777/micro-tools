// Unit tests for the Whatnot seller fee & net payout calculator core (no DOM, no Node APIs).
// Built and run by tests/run_whatnot_tests.py with QuickJS:
//   python3 tests/run_whatnot_tests.py
// The calculation core is extracted from whatnot-fee-calculator.html between
// its "pure calculation core" markers, so the tests always exercise the
// shipped code.

var MT = window.MTWHATNOT;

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
  group: "tcg", highValueCap: true, price: 50, buyerShipping: 5, taxRatePct: 8,
  itemCost: 20, supplies: 0.5, sellerShipping: 0, fourWeekSales: 5000,
  orders: 100, taxPct: 0, targetPayout: 40, monthlyGoal: 500
};
function withP(o) {
  var q = {}, k;
  for (k in D) { if (Object.prototype.hasOwnProperty.call(D, k)) q[k] = D[k]; }
  for (k in o) { if (Object.prototype.hasOwnProperty.call(o, k)) q[k] = o[k]; }
  return q;
}

/* --- 1. constants --- */
ok("processing rate 2.9%", MT.constants.processingRate === 0.029);
ok("processing fixed $0.30", MT.constants.processingFixed === 0.30);
ok("high-value threshold $1,500", MT.constants.highValueThreshold === 1500);
near("EU/UK processing rate 2.42%", MT.constants.europeProcessingRate, 0.0242, 1e-12);
ok("EU/UK processing fixed 0.25", MT.constants.europeProcessingFixed === 0.25);
ok("Japan commission 8%", MT.constants.japanCommissionRate === 0.08);
ok("Japan coins commission 4%", MT.constants.japanCoinsCommissionRate === 0.04);
ok("lowest custom rate 3%", MT.constants.lowestCustomRate === 0.03);
ok("28 days per period", MT.constants.daysPerPeriod === 28);
near("days per month 365/12", MT.constants.daysPerMonth, 365 / 12, 1e-12);

/* --- 2. tiers --- */
ok("seven tiers", MT.tiers.length === 7);
ok("tier ids", MT.tiers[0].id === "standard" && MT.tiers[1].id === "tier1" && MT.tiers[6].id === "tier6");
ok("tier names", MT.tiers[0].name === "Standard" && MT.tiers[1].name === "Tier 1" && MT.tiers[2].name === "Tier 2" &&
  MT.tiers[3].name === "Tier 3" && MT.tiers[4].name === "Tier 4" && MT.tiers[5].name === "Tier 5" && MT.tiers[6].name === "Tier 6");
var MINS = [0, 15000, 35000, 50000, 100000, 250000, 500000];
var NEXTS = [15000, 35000, 50000, 100000, 250000, 500000, null];
for (var ti = 0; ti < 7; ti++) {
  ok("tier " + ti + " min", MT.tiers[ti].min === MINS[ti], "got " + MT.tiers[ti].min);
  ok("tier " + ti + " next", MT.tiers[ti].next === NEXTS[ti], "got " + MT.tiers[ti].next);
}
ok("standard label", MT.tiers[0].label === "$0 – $14,999");
ok("tier 1 label", MT.tiers[1].label === "$15,000 – $34,999");
ok("tier 4 label", MT.tiers[4].label === "$100,000 – $249,999");
ok("tier 6 label", MT.tiers[6].label === "$500,000+");

/* --- 3. rate rows (US rate card effective 21 Sep 2026) --- */
var SPORTS = [0.08, 0.0775, 0.075, 0.0725, 0.07, 0.0675, 0.065];
var FASHION = [0.08, 0.07, 0.065, 0.055, 0.05, 0.045, 0.045];
var COLLECT = [0.08, 0.0725, 0.065, 0.06, 0.05, 0.05, 0.05];
var COINS = [0.04, 0.039, 0.038, 0.037, 0.036, 0.0355, 0.035];
var OTHER = [0.08, 0.07, 0.065, 0.055, 0.04, 0.04, 0.04];
var rowNames = ["sports", "tcg", "fashion", "otherCollectibles", "coins", "other"];
ok("six rate rows", MT.groupOrder.length === 6);
for (var gi = 0; gi < rowNames.length; gi++) {
  ok("group order " + gi, MT.groupOrder[gi] === rowNames[gi]);
}
for (var si = 0; si < 7; si++) {
  ok("sports rate " + si, MT.groups.sports.rates[si] === SPORTS[si], "got " + MT.groups.sports.rates[si]);
  ok("tcg rate " + si, MT.groups.tcg.rates[si] === SPORTS[si], "got " + MT.groups.tcg.rates[si]);
  ok("fashion rate " + si, MT.groups.fashion.rates[si] === FASHION[si], "got " + MT.groups.fashion.rates[si]);
  ok("collectibles rate " + si, MT.groups.otherCollectibles.rates[si] === COLLECT[si], "got " + MT.groups.otherCollectibles.rates[si]);
  ok("coins rate " + si, MT.groups.coins.rates[si] === COINS[si], "got " + MT.groups.coins.rates[si]);
  ok("other rate " + si, MT.groups.other.rates[si] === OTHER[si], "got " + MT.groups.other.rates[si]);
}
ok("group names", MT.groups.sports.name === "Sports" && MT.groups.tcg.name === "TCG" && MT.groups.fashion.name === "Fashion" &&
  MT.groups.otherCollectibles.name === "Other Collectibles" && MT.groups.coins.name === "Coins" && MT.groups.other.name === "Other");
ok("8 high-value categories", MT.highValueCategories.length === 8);
ok("high-value has TCG", has(MT.highValueCategories, "Trading Card Games"));
ok("high-value has Coins", has(MT.highValueCategories, "Coins & Money"));
ok("high-value has Sports Singles", has(MT.highValueCategories, "Sports Singles"));
ok("high-value has Bags", has(MT.highValueCategories, "Bags & Accessories"));
ok("high-value has Jewelry", has(MT.highValueCategories, "Jewelry & Watches"));
ok("high-value has Comics", has(MT.highValueCategories, "Comics & Anime"));
ok("high-value has Toys", has(MT.highValueCategories, "Toys & Hobbies"));
ok("high-value has Entertainment Cards", has(MT.highValueCategories, "Entertainment Cards"));

/* --- 4. groupFor aliases --- */
ok("groupFor tcg", MT.groupFor("tcg").id === "tcg");
ok("groupFor sports", MT.groupFor("sports").id === "sports");
ok("groupFor fashion", MT.groupFor("fashion").id === "fashion");
ok("groupFor otherCollectibles", MT.groupFor("otherCollectibles").id === "otherCollectibles");
ok("groupFor coins", MT.groupFor("coins").id === "coins");
ok("groupFor other", MT.groupFor("other").id === "other");
ok("groupFor coinsMoney alias", MT.groupFor("coinsMoney").id === "coins");
ok("groupFor coin alias", MT.groupFor("coin").id === "coins");
ok("groupFor collectibles alias", MT.groupFor("collectibles").id === "otherCollectibles");
ok("groupFor unknown falls back to other", MT.groupFor("nope").id === "other");
ok("groupFor undefined falls back to other", MT.groupFor(undefined).id === "other");

/* --- 5. tierIndexForSales boundaries --- */
var TB = [
  [0, 0], [1, 0], [14999, 0], [14999.99, 0], [15000, 1], [34999.99, 1], [35000, 2], [49999.99, 2],
  [50000, 3], [99999.99, 3], [100000, 4], [249999.99, 4], [250000, 5], [499999.99, 5],
  [500000, 6], [1000000, 6], [-50, 0], [NaN, 0], [Infinity, 0]
];
for (var bi = 0; bi < TB.length; bi++) {
  ok("tier for sales " + TB[bi][0], MT.tierIndexForSales(TB[bi][0]) === TB[bi][1], "got " + MT.tierIndexForSales(TB[bi][0]));
}

/* --- 6. rateFor --- */
ok("rateFor tcg 0", MT.rateFor("tcg", 0) === 0.08);
ok("rateFor tcg 1", MT.rateFor("tcg", 1) === 0.0775);
ok("rateFor tcg 3", MT.rateFor("tcg", 3) === 0.0725);
ok("rateFor tcg 6", MT.rateFor("tcg", 6) === 0.065);
ok("rateFor fashion 1", MT.rateFor("fashion", 1) === 0.07);
ok("rateFor fashion 4", MT.rateFor("fashion", 4) === 0.05);
ok("rateFor fashion 5", MT.rateFor("fashion", 5) === 0.045);
ok("rateFor fashion 6 flat at lowest public 4.5%", MT.rateFor("fashion", 6) === 0.045);
ok("rateFor coins 0", MT.rateFor("coins", 0) === 0.04);
ok("rateFor coins 4", MT.rateFor("coins", 4) === 0.036);
ok("rateFor coins 5", MT.rateFor("coins", 5) === 0.0355);
ok("rateFor coins 6", MT.rateFor("coins", 6) === 0.035);
ok("rateFor other 3", MT.rateFor("other", 3) === 0.055);
ok("rateFor other 4", MT.rateFor("other", 4) === 0.04);
ok("rateFor other 6", MT.rateFor("other", 6) === 0.04);
ok("rateFor collectibles 1", MT.rateFor("otherCollectibles", 1) === 0.0725);
ok("rateFor collectibles 3", MT.rateFor("otherCollectibles", 3) === 0.06);
ok("rateFor sports 6", MT.rateFor("sports", 6) === 0.065);
ok("rateFor clamps high tier", MT.rateFor("tcg", 99) === 0.065);
ok("rateFor clamps low tier", MT.rateFor("tcg", -5) === 0.08);
ok("rateFor undefined tier is Standard", MT.rateFor("tcg", undefined) === 0.08);
ok("rateFor unknown group is Other row", MT.rateFor("nope", 0) === 0.08);

/* --- 7. orderBreakdown: the default $50 TCG sale at Standard --- */
var b = MT.orderBreakdown(withP({}));
ok("default group is tcg", b.group === "tcg" && b.groupName === "TCG");
ok("default tier index 0", b.tierIndex === 0 && b.tierName === "Standard" && b.tierId === "standard");
ok("default rate 8%", b.rate === 0.08);
near("tax 8% of 55 = 4.40", b.tax, 4.40, 1e-9);
near("buyer total 59.40", b.buyerTotal, 59.40, 1e-9);
ok("active", b.active === true);
near("commission 4.00", b.commission, 4.00, 1e-9);
near("commission full 4.00", b.commissionFull, 4.00, 1e-9);
ok("cap not applied at $50", b.capApplied === false);
near("cap saving 0", b.capSaving, 0, 1e-12);
near("processing 2.9% x 59.40 + 0.30 = 2.0226", b.processing, 2.0226, 1e-9);
near("total fees 6.0226", b.totalFees, 6.0226, 1e-9);
near("effective fee rate 12.045%", b.effectiveFeeRate, 6.0226 / 50, 1e-12);
near("fee rate of buyer total", b.feeRateOfBuyerTotal, 6.0226 / 59.4, 1e-12);
near("effective commission rate 8%", b.effectiveCommissionRate, 0.08, 1e-12);
near("earnings 43.9774", b.earnings, 43.9774, 1e-9);
near("keep rate", b.keepRate, 43.9774 / 50, 1e-12);
near("profit 23.4774", b.profit, 23.4774, 1e-9);
near("margin 46.9548%", b.margin, 23.4774 / 50, 1e-12);
ok("item cost and supplies echoed", b.itemCost === 20 && b.supplies === 0.5);
ok("seller shipping default 0", b.sellerShipping === 0);

/* --- 8. taxRate alias accepted --- */
var bAlias = MT.orderBreakdown({ group: "tcg", tierIndex: 0, price: 50, buyerShipping: 5, taxRate: 8, sellerShipping: 0, highValueCap: false });
near("taxRate alias gives same tax 4.40", bAlias.tax, 4.40, 1e-9);
near("taxRate alias gives same earnings", bAlias.earnings, 43.9774, 1e-9);

/* --- 9. no shipping, no tax --- */
var b0 = MT.orderBreakdown({ group: "tcg", tierIndex: 0, price: 50, buyerShipping: 0, taxRatePct: 0, sellerShipping: 0, highValueCap: false });
near("no ship/tax buyer total 50", b0.buyerTotal, 50, 1e-9);
near("no ship/tax processing 1.75", b0.processing, 1.75, 1e-9);
near("no ship/tax earnings 44.25", b0.earnings, 44.25, 1e-9);
near("buyer shipping adds 2.9% of 9.40 = 0.2726 to processing", b.processing - b0.processing, 0.2726, 1e-9);
near("shipping + tax lower earnings by 0.2726", b0.earnings - b.earnings, 0.2726, 1e-9);
ok("buyer shipping is not in earnings base", b.earnings < 50 - 4 && b.earnings > 43);

/* --- 10. seller-paid shipping --- */
var bShip = MT.orderBreakdown(withP({ sellerShipping: 5.25 }));
near("seller shipping 5.25 reduces earnings", bShip.earnings, 43.9774 - 5.25, 1e-9);
near("seller shipping reduces profit", bShip.profit, 23.4774 - 5.25, 1e-9);
near("seller shipping does not change processing", bShip.processing, 2.0226, 1e-9);
near("seller shipping does not change commission", bShip.commission, 4, 1e-9);

/* --- 11. 0% commission over $1,500 --- */
var g = MT.orderBreakdown(withP({ group: "tcg", tierIndex: 1, price: 2000, buyerShipping: 10, itemCost: 900 }));
ok("grail cap applied", g.capApplied === true);
near("grail cap base 1500", g.capBase, 1500, 1e-12);
near("grail commission 7.75% x 1500 = 116.25", g.commission, 116.25, 1e-9);
near("grail commission full 7.75% x 2000 = 155", g.commissionFull, 155, 1e-9);
near("grail cap saving 38.75", g.capSaving, 38.75, 1e-9);
near("grail tax 8% of 2010 = 160.80", g.tax, 160.80, 1e-9);
near("grail buyer total 2170.80", g.buyerTotal, 2170.80, 1e-9);
near("grail processing 2.9% x 2170.80 + 0.30 = 63.2532", g.processing, 63.2532, 1e-9);
near("grail total fees 179.5032", g.totalFees, 179.5032, 1e-9);
near("grail earnings 1820.4968", g.earnings, 1820.4968, 1e-9);
near("grail effective commission rate 5.8125%", g.effectiveCommissionRate, 116.25 / 2000, 1e-12);
near("grail profit 919.9968", g.profit, 919.9968, 1e-9);
var gNoCap = MT.orderBreakdown(withP({ group: "tcg", tierIndex: 1, price: 2000, buyerShipping: 10, itemCost: 900, highValueCap: false }));
ok("cap off: capApplied false", gNoCap.capApplied === false);
near("cap off: commission 155", gNoCap.commission, 155, 1e-9);
near("cap off: earnings 1781.7468", gNoCap.earnings, 1781.7468, 1e-9);
near("cap saves the same amount in earnings", g.earnings - gNoCap.earnings, 38.75, 1e-9);
near("processing is identical with and without cap", g.processing, gNoCap.processing, 1e-12);
var gAt1500 = MT.orderBreakdown(withP({ group: "tcg", tierIndex: 0, price: 1500, buyerShipping: 5, highValueCap: true }));
ok("exactly $1,500: cap not applied", gAt1500.capApplied === false);
near("exactly $1,500: commission 120", gAt1500.commission, 120, 1e-9);
near("exactly $1,500: cap saving 0", gAt1500.capSaving, 0, 1e-12);
var gAbove = MT.orderBreakdown(withP({ group: "tcg", tierIndex: 0, price: 1500.01, buyerShipping: 5, highValueCap: true }));
ok("$1,500.01: cap applied", gAbove.capApplied === true);
near("$1,500.01: commission 120", gAbove.commission, 120, 1e-9);
near("$1,500.01: cap saving 0.0008", gAbove.capSaving, 0.0008, 1e-9);
var gCoins = MT.orderBreakdown(withP({ group: "coins", tierIndex: 0, price: 2000, buyerShipping: 10, highValueCap: true }));
near("coins cap: 4% x 1500 = 60", gCoins.commission, 60, 1e-9);
near("coins cap: full would be 80", gCoins.commissionFull, 80, 1e-9);
var gFashion = MT.orderBreakdown(withP({ group: "fashion", tierIndex: 1, price: 2000, buyerShipping: 10, highValueCap: false }));
near("fashion $2,000 tier 1: 7% x 2000 = 140", gFashion.commission, 140, 1e-9);
near("fashion $2,000 tier 1: earnings 1796.7468", gFashion.earnings, 1796.7468, 1e-9);
ok("a $2,000 fashion sale keeps less than the capped TCG grail", gFashion.earnings < g.earnings);

/* --- 12. coins --- */
var bc = MT.orderBreakdown(withP({ group: "coins", price: 50 }));
ok("coins standard rate 4%", bc.rate === 0.04);
near("coins commission 2.00", bc.commission, 2, 1e-9);
near("coins processing same 2.0226", bc.processing, 2.0226, 1e-9);
near("coins earnings 45.9774", bc.earnings, 45.9774, 1e-9);
near("coins effective fee rate 8.045%", bc.effectiveFeeRate, 4.0226 / 50, 1e-12);

/* --- 13. low price: processing dominates --- */
var bl = MT.orderBreakdown(withP({ group: "coins", price: 5, buyerShipping: 4.47, itemCost: 1, supplies: 0.25, fourWeekSales: 2000 }));
near("$5 coin tax 0.7576", bl.tax, 0.7576, 1e-9);
near("$5 coin buyer total 10.2276", bl.buyerTotal, 10.2276, 1e-9);
near("$5 coin commission 0.20", bl.commission, 0.20, 1e-9);
near("$5 coin processing 0.5966004", bl.processing, 0.5966004, 1e-9);
near("$5 coin total fees 0.7966004", bl.totalFees, 0.7966004, 1e-9);
near("$5 coin effective fee rate 15.932%", bl.effectiveFeeRate, 0.7966 / 5, 1e-6);
near("$5 coin earnings 4.2033996", bl.earnings, 4.2033996, 1e-9);
near("$5 coin profit 2.9533996", bl.profit, 2.9533996, 1e-9);
ok("processing is larger than commission on the $5 coin", bl.processing > bl.commission);

/* --- 14. free shipping vs buyer-paid shipping --- */
var bFree = MT.orderBreakdown(withP({ price: 40, buyerShipping: 0, sellerShipping: 5.25, itemCost: 15 }));
var bPaid = MT.orderBreakdown(withP({ price: 40, buyerShipping: 5.25, sellerShipping: 0, itemCost: 15 }));
near("free shipping tax 3.20", bFree.tax, 3.20, 1e-9);
near("free shipping buyer total 43.20", bFree.buyerTotal, 43.20, 1e-9);
near("free shipping processing 1.5528", bFree.processing, 1.5528, 1e-9);
near("free shipping earnings 29.9972", bFree.earnings, 29.9972, 1e-9);
near("buyer-paid shipping buyer total 48.87", bPaid.buyerTotal, 48.87, 1e-9);
near("buyer-paid shipping processing 1.71723", bPaid.processing, 1.71723, 1e-9);
near("buyer-paid shipping earnings 35.08277", bPaid.earnings, 35.08277, 1e-9);
near("free shipping costs the seller 5.08557 on the sale", bPaid.earnings - bFree.earnings, 5.08557, 1e-9);
near("processing saved by free shipping 0.16443", bPaid.processing - bFree.processing, 0.16443, 1e-9);
near("commission unchanged by who pays shipping", bFree.commission, bPaid.commission, 1e-12);

/* --- 15. zero-price order, clamps --- */
var bz = MT.orderBreakdown({ group: "tcg", price: 0, buyerShipping: 0, taxRatePct: 8, sellerShipping: 0, highValueCap: true });
ok("zero order inactive", bz.active === false);
near("zero order processing 0", bz.processing, 0, 1e-12);
near("zero order earnings 0", bz.earnings, 0, 1e-12);
near("zero order profit 0", bz.profit, 0, 1e-12);
var bclamp = MT.orderBreakdown({ group: "nope", tierIndex: 99, price: -5, buyerShipping: -1, taxRatePct: 500, highValueCap: false });
ok("unknown group → other row", bclamp.group === "other");
ok("tier clamps to 6", bclamp.tierIndex === 6);
ok("other tier 6 rate 4%", bclamp.rate === 0.04);
near("negative price clamps to 0", bclamp.price, 0, 1e-12);
near("negative shipping clamps to 0", bclamp.buyerShipping, 0, 1e-12);
near("tax rate clamps to 100", bclamp.taxRatePct, 100, 1e-12);
near("clamped order earnings 0", bclamp.earnings, 0, 1e-12);
var bTax = MT.orderBreakdown(withP({ taxRatePct: 0 }));
near("0% tax → no tax", bTax.tax, 0, 1e-12);
near("0% tax processing 1.895", bTax.processing, 1.895, 1e-9);

/* --- 16. compute: default scenario --- */
var r = MT.compute(withP({}));
ok("compute default tier Standard", r.tierName === "Standard" && r.tierIndex === 0);
ok("compute default rate 8%", r.rate === 0.08);
near("monthly GMV 5000", r.monthlyGMV, 5000, 1e-9);
near("monthly commission 400", r.monthlyCommission, 400, 1e-9);
near("monthly processing 202.26", r.monthlyProcessing, 202.26, 1e-9);
near("monthly fees 602.26", r.monthlyFees, 602.26, 1e-9);
near("monthly earnings 4397.74", r.monthlyEarnings, 4397.74, 1e-9);
near("monthly item & supply costs 2050", r.monthlyItemCosts, 2050, 1e-9);
near("monthly profit 2347.74", r.monthlyProfit, 2347.74, 1e-9);
near("no tax set-aside", r.taxSetAside, 0, 1e-12);
near("monthly take-home 2347.74", r.monthlyTakeHome, 2347.74, 1e-9);
near("yearly earnings 52772.88", r.yearlyEarnings, 52772.88, 1e-9);
near("yearly profit 28172.88", r.yearlyProfit, 28172.88, 1e-9);
near("yearly GMV 60000", r.yearlyGMV, 60000, 1e-9);
ok("no warnings in default scenario", r.warnings.length === 0);
near("28-day pace 4602.74", r.paceSales4w, 5000 * 28 / (365 / 12), 1e-9);
near("28-day pace numeric 4602.7397", r.paceSales4w, 4602.7397, 1e-3);
ok("pace tier Standard", r.paceTierIndex === 0 && r.paceTierName === "Standard");
ok("next tier is Tier 1", r.next && r.next.name === "Tier 1");
near("next tier threshold 15000", r.next.threshold, 15000, 1e-9);
near("next tier gap 10000", r.next.gap, 10000, 1e-9);
ok("next tier gap orders 200", r.next.gapOrders === 200);
near("next tier rate 7.75%", r.next.rate, 0.0775, 1e-12);
near("next tier saving per order 0.125", r.next.savingPerOrder, 0.125, 1e-9);
near("next tier rate drop 0.25 pt", r.next.rateDrop, 0.0025, 1e-12);
near("required price for $40 earnings is 45.53", r.requiredPrice, 45.53, 1e-9);
ok("required payout reaches $40", r.requiredPayout >= 40 - 1e-9 && r.requiredPayout < 40.05);
near("break-even price 23.59", r.breakEvenPrice, 23.59, 1e-9);
ok("break-even profit >= 0", MT.earningsAtPrice(r.breakEvenPrice, { group: "tcg", tierIndex: 0, buyerShipping: 5, taxRatePct: 8, sellerShipping: 0, highValueCap: true }) - 20.5 >= -1e-9);
ok("orders for $500 goal is 22", r.ordersForGoal === 22);
near("profit at goal count 516.5028", r.goalProfit, 516.5028, 1e-9);
near("take-home at goal count 516.5028", r.goalTakeHome, 516.5028, 1e-9);

/* --- 17. compute with a 25% tax set-aside --- */
var rTax = MT.compute(withP({ taxPct: 25 }));
near("tax set-aside 25% of 2347.74 = 586.935", rTax.taxSetAside, 586.935, 1e-9);
near("take-home after 25% 1760.805", rTax.monthlyTakeHome, 1760.805, 1e-9);
ok("orders for goal with 25% set-aside is 29", rTax.ordersForGoal === 29);
near("goal profit 680.8446", rTax.goalProfit, 680.8446, 1e-9);
near("goal take-home 510.63345", rTax.goalTakeHome, 510.63345, 1e-9);
near("goal take-home reaches $500", rTax.goalTakeHome >= 500 ? 1 : 0, 1, 0);
ok("goal take-home is not below the goal", rTax.goalTakeHome >= 500);

/* --- 18. compute: the $2,000 grail at Tier 1 --- */
var rg = MT.compute(withP({ group: "tcg", fourWeekSales: 20000, price: 2000, buyerShipping: 10, itemCost: 900, orders: 4 }));
ok("grail tier Tier 1", rg.tierName === "Tier 1" && rg.tierIndex === 1);
near("grail rate 7.75%", rg.rate, 0.0775, 1e-12);
ok("grail cap applied", rg.capApplied === true);
near("grail commission 116.25", rg.commission, 116.25, 1e-9);
near("grail cap saving 38.75", rg.capSaving, 38.75, 1e-9);
near("grail processing 63.2532", rg.processing, 63.2532, 1e-9);
near("grail earnings 1820.4968", rg.earnings, 1820.4968, 1e-9);
near("grail profit 919.9968", rg.profit, 919.9968, 1e-9);
near("grail margin 45.99984%", rg.margin, 0.4599984, 1e-9);
near("grail monthly profit 3679.9872", rg.monthlyProfit, 3679.9872, 1e-6);
near("grail yearly profit 44159.8464", rg.yearlyProfit, 44159.8464, 1e-6);
ok("grail next tier Tier 2", rg.next.name === "Tier 2" && rg.next.threshold === 35000);
near("grail next gap 15000", rg.next.gap, 15000, 1e-9);
near("grail next tier saving 3.75", rg.next.savingPerOrder, 3.75, 1e-9);
var rgCloth = MT.compute(withP({ group: "fashion", highValueCap: false, fourWeekSales: 20000, price: 2000, buyerShipping: 10, itemCost: 900, orders: 4 }));
ok("clothing $2,000 tier 1 Rate 7%", rgCloth.rate === 0.07 && rgCloth.capApplied === false);
near("clothing $2,000 commission 140", rgCloth.commission, 140, 1e-9);
near("clothing $2,000 earnings 1796.7468", rgCloth.earnings, 1796.7468, 1e-9);
near("clothing $2,000 profit 896.2468", rgCloth.profit, 896.2468, 1e-9);

/* --- 19. compute: tier boundaries --- */
var r14999 = MT.compute(withP({ fourWeekSales: 14999.99 }));
var r15000 = MT.compute(withP({ fourWeekSales: 15000 }));
ok("$14,999.99 → Standard", r14999.tierIndex === 0 && r14999.rate === 0.08);
ok("$15,000 → Tier 1", r15000.tierIndex === 1 && r15000.rate === 0.0775);
near("$15,000 TCG commission 3.875", r15000.commission, 3.875, 1e-9);
near("$15,000 tier 1 saving at 100 orders 12.50", (r.commission - r15000.commission) * 100, 12.50, 1e-9);
ok("Tier 2 at $35,000", MT.compute(withP({ fourWeekSales: 35000 })).tierIndex === 2);
ok("Tier 3 at $50,000", MT.compute(withP({ fourWeekSales: 50000 })).tierIndex === 3);
ok("Tier 4 at $100,000", MT.compute(withP({ fourWeekSales: 100000 })).tierIndex === 4);
ok("Tier 5 at $250,000", MT.compute(withP({ fourWeekSales: 250000 })).tierIndex === 5);
ok("Tier 6 at $500,000", MT.compute(withP({ fourWeekSales: 500000 })).tierIndex === 6);
ok("rate by row at Tier 1", MT.compute(withP({ group: "sports", fourWeekSales: 20000 })).rate === 0.0775 &&
  MT.compute(withP({ group: "fashion", fourWeekSales: 20000 })).rate === 0.07 &&
  MT.compute(withP({ group: "otherCollectibles", fourWeekSales: 20000 })).rate === 0.0725 &&
  MT.compute(withP({ group: "coins", fourWeekSales: 20000 })).rate === 0.039 &&
  MT.compute(withP({ group: "other", fourWeekSales: 20000 })).rate === 0.07);
ok("rate by row at Tier 3", MT.compute(withP({ group: "fashion", fourWeekSales: 60000 })).rate === 0.055 &&
  MT.compute(withP({ group: "otherCollectibles", fourWeekSales: 60000 })).rate === 0.06 &&
  MT.compute(withP({ group: "other", fourWeekSales: 60000 })).rate === 0.055);
ok("rate by row at Tier 4", MT.compute(withP({ group: "fashion", fourWeekSales: 100000 })).rate === 0.05 &&
  MT.compute(withP({ group: "other", fourWeekSales: 100000 })).rate === 0.04 &&
  MT.compute(withP({ group: "coins", fourWeekSales: 100000 })).rate === 0.036);
ok("rate by row at Tier 5", MT.compute(withP({ group: "fashion", fourWeekSales: 250000 })).rate === 0.045 &&
  MT.compute(withP({ group: "otherCollectibles", fourWeekSales: 250000 })).rate === 0.05 &&
  MT.compute(withP({ group: "coins", fourWeekSales: 250000 })).rate === 0.0355);
ok("rate by row at Tier 6", MT.compute(withP({ group: "sports", fourWeekSales: 500000 })).rate === 0.065 &&
  MT.compute(withP({ group: "coins", fourWeekSales: 500000 })).rate === 0.035);
var rTop = MT.compute(withP({ fourWeekSales: 500000 }));
ok("top tier has no next", rTop.next === null);
var rFash48 = MT.compute(withP({ group: "fashion", highValueCap: false, fourWeekSales: 48000, price: 60, itemCost: 25, supplies: 0.5 }));
ok("fashion $48,000 is Tier 2", rFash48.tierName === "Tier 2" && rFash48.rate === 0.065);
ok("fashion $48,000 next is Tier 3 at $50,000", rFash48.next.name === "Tier 3" && rFash48.next.threshold === 50000);
near("fashion $48,000 gap 2000", rFash48.next.gap, 2000, 1e-9);
ok("fashion gap orders at $60 = 34", rFash48.next.gapOrders === 34);
near("fashion Tier 2 → 3 rate drop 5.5%", rFash48.next.rate, 0.055, 1e-12);
near("fashion Tier 2 → 3 saving per $60 sale 0.60", rFash48.next.savingPerOrder, 0.60, 1e-9);

/* --- 20. compute: warnings --- */
var rLoss = MT.compute(withP({ price: 10, itemCost: 20, orders: 10 }));
near("loss per order -12.0698", rLoss.profit, -12.0698, 1e-9);
ok("loss warning raised", has(rLoss.warnings, "loss-per-order"));
ok("goal unreachable warning raised on a losing sale", has(rLoss.warnings, "goal-unreachable"));
ok("orders for goal null on a losing sale", rLoss.ordersForGoal === null);
var rNeg = MT.compute(withP({ price: 10, buyerShipping: 0, taxRatePct: 0, itemCost: 20, supplies: 0.5, sellerShipping: 50, orders: 10 }));
near("negative earnings -41.39", rNeg.earnings, -41.39, 1e-9);
ok("negative earnings warning raised", has(rNeg.warnings, "negative-earnings"));
ok("negative earnings still raises loss warning", has(rNeg.warnings, "loss-per-order"));
var rTax100 = MT.compute(withP({ taxPct: 100 }));
ok("100% tax warning raised", has(rTax100.warnings, "tax-100"));
near("100% tax set-aside equals profit", rTax100.taxSetAside, 2347.74, 1e-9);
near("100% tax leaves 0 take-home", rTax100.monthlyTakeHome, 0, 1e-9);
ok("100% tax leaves goal unreachable", has(rTax100.warnings, "goal-unreachable") && rTax100.ordersForGoal === null);
var rUnreach = MT.compute(withP({ targetPayout: 1e9 }));
ok("unreachable target returns null price", rUnreach.requiredPrice === null);
ok("unreachable target warning raised", has(rUnreach.warnings, "target-unreachable"));
var rGoal0 = MT.compute(withP({ monthlyGoal: 0 }));
ok("zero monthly goal needs 0 orders", rGoal0.ordersForGoal === 0);
near("zero monthly goal profit 0", rGoal0.goalProfit, 0, 1e-12);
ok("zero monthly goal has no goal warning", !has(rGoal0.warnings, "goal-unreachable"));
var rNoGoal = MT.compute(withP({ monthlyGoal: 50000 }));
ok("very high goal still reachable at positive profit", rNoGoal.ordersForGoal !== null && rNoGoal.ordersForGoal > 2000);
ok("goal profit at count covers the goal", rNoGoal.goalProfit >= 50000 - 1e-6);

/* --- 21. compute: empty / NaN input is safe --- */
var rEmpty = MT.compute({});
ok("empty input: group other", rEmpty.group === "other");
ok("empty input: inactive", rEmpty.active === false);
near("empty input: earnings 0", rEmpty.earnings, 0, 1e-12);
near("empty input: monthly profit 0", rEmpty.monthlyProfit, 0, 1e-12);
ok("empty input: no NaN in earnings", isFinite(rEmpty.earnings) && isFinite(rEmpty.profit) && isFinite(rEmpty.monthlyProfit));
ok("empty input: tier Standard", rEmpty.tierIndex === 0);
var rNaN = MT.compute(withP({ price: NaN, orders: NaN, fourWeekSales: NaN, taxPct: NaN, targetPayout: NaN, monthlyGoal: NaN }));
ok("NaN inputs: finite outputs", isFinite(rNaN.earnings) && isFinite(rNaN.profit) && isFinite(rNaN.requiredPrice));
ok("NaN price with $5 buyer shipping leaves negative earnings", has(rNaN.warnings, "negative-earnings"));
ok("NaN inputs: loss warning raised too", has(rNaN.warnings, "loss-per-order"));

/* --- 22. priceForEarnings and earningsAtPrice --- */
var optsCap = { group: "tcg", tierIndex: 1, buyerShipping: 5, taxRatePct: 8, sellerShipping: 0, highValueCap: true };
var optsNoCap = { group: "tcg", tierIndex: 1, buyerShipping: 5, taxRatePct: 8, sellerShipping: 0, highValueCap: false };
var pCap = MT.priceForEarnings(1500, optsCap);
var pNoCap = MT.priceForEarnings(1500, optsNoCap);
near("price for $1,500 earnings with cap 1668.98", pCap, 1668.98, 1e-9);
near("price for $1,500 earnings without cap 1683.68", pNoCap, 1683.68, 1e-9);
ok("cap makes the target reachable at a lower price", pCap < pNoCap);
ok("with cap: earnings at price >= 1500", MT.earningsAtPrice(pCap, optsCap) >= 1500 - 1e-9);
ok("with cap: one cent less is below target", MT.earningsAtPrice(pCap - 0.01, optsCap) < 1500);
ok("without cap: earnings at price >= 1500", MT.earningsAtPrice(pNoCap, optsNoCap) >= 1500 - 1e-9);
ok("without cap: one cent less is below target", MT.earningsAtPrice(pNoCap - 0.01, optsNoCap) < 1500);
near("price for $40 earnings at Tier 1 is 45.40", MT.priceForEarnings(40, optsCap), 45.40, 1e-9);
ok("Tier 1 $45.40 reaches $40 earnings", MT.earningsAtPrice(45.40, optsCap) >= 40 - 1e-9);
ok("Tier 1 $45.39 is below $40 earnings", MT.earningsAtPrice(45.39, optsCap) < 40);
var p0 = MT.priceForEarnings(0, optsCap);
near("price for $0 earnings (shipping & tax on) 0.52", p0, 0.52, 1e-9);
ok("$0 target: earnings at 0.52 >= 0", MT.earningsAtPrice(0.52, optsCap) >= -1e-9);
ok("$0 target: earnings at 0.51 < 0", MT.earningsAtPrice(0.51, optsCap) < 0);
var optsBare = { group: "tcg", tierIndex: 0, buyerShipping: 0, taxRatePct: 0, sellerShipping: 0, highValueCap: false };
near("price for $0 earnings with no shipping/tax 0.34", MT.priceForEarnings(0, optsBare), 0.34, 1e-9);
ok("earnings at 0.34 >= 0", MT.earningsAtPrice(0.34, optsBare) >= -1e-9);
ok("earnings at 0.33 < 0", MT.earningsAtPrice(0.33, optsBare) < 0);
ok("unreachable target returns null", MT.priceForEarnings(1e9, optsCap) === null);
near("earningsAtPrice $50 default tier 1: 44.1024", MT.earningsAtPrice(50, optsCap), 50 - 3.875 - 2.0226, 1e-9);
near("price monotonic: $45.53 default cap target $40", MT.priceForEarnings(40, { group: "tcg", tierIndex: 0, buyerShipping: 5, taxRatePct: 8, sellerShipping: 0, highValueCap: true }), 45.53, 1e-9);
ok("$45.52 gives less than $40 at Standard", MT.earningsAtPrice(45.52, { group: "tcg", tierIndex: 0, buyerShipping: 5, taxRatePct: 8, sellerShipping: 0, highValueCap: true }) < 40);
ok("$45.53 gives $40 or more at Standard", MT.earningsAtPrice(45.53, { group: "tcg", tierIndex: 0, buyerShipping: 5, taxRatePct: 8, sellerShipping: 0, highValueCap: true }) >= 40);

/* --- 23. groupComparison --- */
var cmp = MT.groupComparison(withP({ fourWeekSales: 20000, highValueCap: true }));
ok("comparison has six rows", cmp.length === 6);
ok("comparison order", cmp[0].group === "sports" && cmp[1].group === "tcg" && cmp[2].group === "fashion" &&
  cmp[3].group === "otherCollectibles" && cmp[4].group === "coins" && cmp[5].group === "other");
ok("only the selected row is flagged", cmp[1].isSelected === true && cmp[0].isSelected === false && cmp[4].isSelected === false);
near("tier 1 sports rate 7.75%", cmp[0].rate, 0.0775, 1e-12);
near("tier 1 fashion rate 7%", cmp[2].rate, 0.07, 1e-12);
near("tier 1 collectibles rate 7.25%", cmp[3].rate, 0.0725, 1e-12);
near("tier 1 coins rate 3.9%", cmp[4].rate, 0.039, 1e-12);
near("tier 1 other rate 7%", cmp[5].rate, 0.07, 1e-12);
near("comparison commission sports 3.875", cmp[0].commission, 3.875, 1e-9);
near("comparison commission fashion 3.50", cmp[2].commission, 3.50, 1e-9);
near("comparison commission coins 1.95", cmp[4].commission, 1.95, 1e-9);
near("comparison earnings coins 46.0274", cmp[4].earnings, 46.0274, 1e-9);
near("comparison profit coins 25.5274", cmp[4].profit, 25.5274, 1e-9);
near("comparison processing same for each row", cmp[0].processing, cmp[4].processing, 1e-12);
var cmpCap = MT.groupComparison(withP({ fourWeekSales: 20000, price: 2000, buyerShipping: 10, highValueCap: true }));
near("comparison ignores the high-value cap: TCG 7.75% x 2000 = 155", cmpCap[1].commission, 155, 1e-9);
ok("comparison never flags cap rows", cmpCap[0].commission === 0.0775 * 2000);

/* --- 24. tierLadder --- */
var lad = MT.tierLadder(withP({ group: "fashion", highValueCap: false, price: 50, fourWeekSales: 20000 }));
ok("ladder has seven rows", lad.length === 7);
ok("ladder current is Tier 1", lad[1].isCurrent === true && lad[0].isCurrent === false);
for (var li = 0; li < 7; li++) {
  ok("ladder fashion rate row " + li, lad[li].rate === FASHION[li], "got " + lad[li].rate);
  ok("ladder name " + li, lad[li].name === MT.tiers[li].name);
  ok("ladder label " + li, lad[li].label === MT.tiers[li].label);
}
near("ladder standard commission 4.00", lad[0].commission, 4, 1e-9);
near("ladder tier 1 commission 3.50", lad[1].commission, 3.5, 1e-9);
near("ladder tier 4 commission 2.50", lad[4].commission, 2.5, 1e-9);
near("ladder tier 6 commission 2.25", lad[6].commission, 2.25, 1e-9);
near("ladder standard monthly profit 2347.74", lad[0].monthlyProfit, 2347.74, 1e-9);
near("ladder tier 1 monthly profit 2397.74", lad[1].monthlyProfit, 2397.74, 1e-9);
near("ladder tier 6 monthly profit 2522.74", lad[6].monthlyProfit, 2522.74, 1e-9);
near("ladder current tier delta 0", lad[1].deltaMonthly, 0, 1e-9);
near("ladder standard delta -50", lad[0].deltaMonthly, -50, 1e-9);
near("ladder tier 2 delta +25", lad[2].deltaMonthly, 25, 1e-9);
near("ladder tier 3 delta +75", lad[3].deltaMonthly, 75, 1e-9);
near("ladder tier 6 delta +125", lad[6].deltaMonthly, 125, 1e-9);
var ladCap = MT.tierLadder(withP({ group: "tcg", fourWeekSales: 20000, price: 2000, buyerShipping: 10, highValueCap: true }));
near("ladder with cap: tier 1 commission 116.25", ladCap[1].commission, 116.25, 1e-9);
near("ladder with cap: tier 0 commission 120", ladCap[0].commission, 120, 1e-9);
var ladTop = MT.tierLadder(withP({ fourWeekSales: 500000 }));
ok("ladder current Tier 6 at top", ladTop[6].isCurrent === true);

/* --- 25. priceTable --- */
var pt = MT.priceTable(withP({ price: 55 }));
var expPrices = [10, 25, 50, 55, 100, 250, 500, 1000, 1500,2000, 5000];
ok("price table rows count 11 with custom $55", pt.length === 11, "got " + pt.length);
for (var pi = 0; pi < expPrices.length; pi++) {
  ok("price row " + pi + " price " + expPrices[pi], pt[pi].price === expPrices[pi], "got " + pt[pi].price);
}
ok("only the custom price row is current", pt[3].isCurrent === true && pt[2].isCurrent === false && pt[10].isCurrent === false);
near("$10 commission 0.80", pt[0].commission, 0.80, 1e-9);
near("$10 processing 0.7698", pt[0].processing, 0.7698, 1e-9);
near("$10 earnings 8.4302", pt[0].earnings, 8.4302, 1e-9);
near("$25 commission 2.00", pt[1].commission, 2.00, 1e-9);
near("$25 processing 1.2396", pt[1].processing, 1.2396, 1e-9);
near("$50 commission 4.00", pt[2].commission, 4.00, 1e-9);
near("$55 commission 4.40", pt[3].commission, 4.40, 1e-9);
near("$55 processing 2.1792", pt[3].processing, 2.1792, 1e-9);
near("$55 earnings 48.4208", pt[3].earnings, 48.4208, 1e-9);
near("$100 commission 8.00", pt[4].commission, 8.00, 1e-9);
near("$100 processing 3.5886", pt[4].processing, 3.5886, 1e-9);
near("$250 commission 20.00", pt[5].commission, 20.00, 1e-9);
near("$500 commission 40.00", pt[6].commission, 40.00, 1e-9);
near("$1000 commission 80.00", pt[7].commission, 80.00, 1e-9);
near("$1500 commission 120.00", pt[8].commission, 120.00, 1e-9);
ok("$1500 is not marked cap-applied", pt[8].capApplied === false);
near("$2000 commission capped at 120.00", pt[9].commission, 120.00, 1e-9);
ok("$2000 marked cap-applied", pt[9].capApplied === true);
near("$2000 effective commission rate 6%", pt[9].effectiveCommissionRate, 0.06, 1e-12);
near("$2000 processing 63.0966", pt[9].processing, 63.0966, 1e-9);
near("$2000 earnings 1816.9034", pt[9].earnings, 1816.9034, 1e-9);
near("$5000 commission still capped at 120.00", pt[10].commission, 120.00, 1e-9);
ok("$5000 cap applied", pt[10].capApplied === true);
near("$5000 effective commission rate 2.4%", pt[10].effectiveCommissionRate, 0.024, 1e-12);
near("$5000 processing 157.0566", pt[10].processing, 157.0566, 1e-9);
near("$5000 earnings 4722.9434", pt[10].earnings, 4722.9434, 1e-9);
near("$5000 keep rate", pt[10].keepRate, 4722.9434 / 5000, 1e-12);
var ptNoCap = MT.priceTable(withP({ price: 50, highValueCap: false, buyerShipping: 10 }));
var pt2000 = null;
for (var pj = 0; pj < ptNoCap.length; pj++) { if (ptNoCap[pj].price === 2000) pt2000 = ptNoCap[pj]; }
ok("price table without cap includes $2000", pt2000 !== null);
near("without cap: $2000 commission 160", pt2000.commission, 160, 1e-9);
near("without cap: $2000 effective rate 8%", pt2000.effectiveCommissionRate, 0.08, 1e-12);
ok("without cap: no row marked cap-applied", pt2000.capApplied === false);
near("without cap: $2000 earnings 1776.7468", pt2000.earnings, 1776.7468, 1e-9);
var ptSmall = MT.priceTable(withP({ price: 7.5 }));
ok("custom small price added and highlighted", ptSmall[0].price === 7.5 && ptSmall[0].isCurrent === true);
ok("small price table sorted ascending", ptSmall[1].price === 10);
near("$7.50 commission 8% = 0.60", ptSmall[0].commission, 0.60, 1e-9);

/* --- summary --- */
JSON.stringify({ pass: pass, fails: fails });

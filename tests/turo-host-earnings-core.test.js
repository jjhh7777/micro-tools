// Unit tests for the Turo host earnings & fee calculator core (no DOM, no Node APIs).
// Built and run by tests/run_turo_tests.py with QuickJS:
//   python3 tests/run_turo_tests.py
// The calculation core is extracted from turo-host-earnings-calculator.html between
// its "pure calculation core" markers, so the tests always exercise the shipped code.

var MTU = window.MTTURO;

var pass = 0;
var fails = [];

function ok(name, cond, detail) {
  if (cond) { pass++; } else { fails.push(name + (detail ? " — " + detail : "")); }
}
function near(name, actual, expected, tol) {
  var t = tol === undefined ? 0.005 : tol;
  ok(name, isFinite(actual) && Math.abs(actual - expected) <= t, "got " + actual + ", expected " + expected);
}

var D = {
  market: "standard", plan: "balanced", lead: "14to27",
  dailyRate: 95, tripDays: 4, durPct: 0, nonRef: true, deliveryFee: 0, extras: 0,
  bookedDays: 18, cleaningFees: 0, incidentalReimb: 0, fixedMonthly: 550, costPerDay: 12,
  cleaningCost: 25, claimsPerYear: 0.5, repairCost: 2000, targetNet: 500, taxPct: 0
};
function withP(o) {
  var q = {}, k;
  for (k in D) { if (Object.prototype.hasOwnProperty.call(D, k)) q[k] = D[k]; }
  for (k in o) { if (Object.prototype.hasOwnProperty.call(o, k)) q[k] = o[k]; }
  return q;
}

/* --- 1. constants (help.turo.com, read 1 January 2027) --- */
ok("non-refundable discount 10%", MTU.constants.nonRefRate === 0.10);
ok("three plans in order", MTU.PLAN_ORDER.join(",") === "peace,balanced,earnings");
ok("peace 70%", MTU.PLANS.peace.share === 0.70);
ok("balanced 80%", MTU.PLANS.balanced.share === 0.80);
ok("earnings 90%", MTU.PLANS.earnings.share === 0.90);
ok("peace responsibility $250", MTU.PLANS.peace.damage === 250);
ok("balanced responsibility $1,500", MTU.PLANS.balanced.damage === 1500);
ok("earnings responsibility $2,750", MTU.PLANS.earnings.damage === 2750);
ok("peace label", MTU.PLANS.peace.label === "More peace of mind");
ok("balanced label", MTU.PLANS.balanced.label === "Balanced");
ok("earnings label", MTU.PLANS.earnings.label === "More earnings");

/* --- 2. the nine variable-share markets --- */
ok("nine variable markets", MTU.VARIABLE_MARKETS.length === 9);
ok("variable market list", MTU.VARIABLE_MARKETS.join(",") === "austin,dallas,detroit,lasvegas,maui,philadelphia,phoenix,sandiego,seattle");
ok("standard market not variable", MTU.isVariableMarket("standard") === false);
for (var mi = 0; mi < MTU.VARIABLE_MARKETS.length; mi++) {
  ok("variable: " + MTU.VARIABLE_MARKETS[mi], MTU.isVariableMarket(MTU.VARIABLE_MARKETS[mi]) === true);
  ok("market exists: " + MTU.VARIABLE_MARKETS[mi], MTU.MARKETS[MTU.VARIABLE_MARKETS[mi]].variable === true);
}
ok("unknown market falls back to standard", MTU.marketFor("miami").id === "standard");

/* --- 3. lead-time table --- */
ok("four lead buckets", MTU.LEAD_BUCKETS.length === 4);
ok("bucket ids", MTU.LEAD_BUCKETS.map(function (b) { return b.id; }).join(",") === "28plus,14to27,3to13,0to2");
var B = {};
for (var bi = 0; bi < MTU.LEAD_BUCKETS.length; bi++) B[MTU.LEAD_BUCKETS[bi].id] = MTU.LEAD_BUCKETS[bi].shares;
ok("28+ peace 80%", B["28plus"].peace === 0.80);
ok("28+ balanced 90%", B["28plus"].balanced === 0.90);
ok("28+ earnings 100%", B["28plus"].earnings === 1.00);
ok("14-27 peace 75%", B["14to27"].peace === 0.75);
ok("14-27 balanced 85%", B["14to27"].balanced === 0.85);
ok("14-27 earnings 95%", B["14to27"].earnings === 0.95);
ok("3-13 peace 70%", B["3to13"].peace === 0.70);
ok("3-13 balanced 80%", B["3to13"].balanced === 0.80);
ok("3-13 earnings 90%", B["3to13"].earnings === 0.90);
ok("0-2 peace 65%", B["0to2"].peace === 0.65);
ok("0-2 balanced 75%", B["0to2"].balanced === 0.75);
ok("0-2 earnings 85%", B["0to2"].earnings === 0.85);

/* --- 4. shareFor: fixed markets ignore lead time, variable markets use the table --- */
ok("fixed peace ignores lead", MTU.shareFor("peace", "standard", "28plus") === 0.70);
ok("fixed balanced ignores lead", MTU.shareFor("balanced", "standard", "0to2") === 0.80);
ok("fixed earnings ignores lead", MTU.shareFor("earnings", "standard", "3to13") === 0.90);
ok("austin 28+ earnings 100%", MTU.shareFor("earnings", "austin", "28plus") === 1.00);
ok("austin 0-2 earnings 85%", MTU.shareFor("earnings", "austin", "0to2") === 0.85);
ok("seattle 0-2 balanced 75%", MTU.shareFor("balanced", "seattle", "0to2") === 0.75);
ok("dallas 3-13 earnings 90%", MTU.shareFor("earnings", "dallas", "3to13") === 0.90);
ok("maui 0-2 peace 65%", MTU.shareFor("peace", "maui", "0to2") === 0.65);
ok("phoenix 14-27 balanced 85%", MTU.shareFor("balanced", "phoenix", "14to27") === 0.85);
ok("san diego 28+ balanced 90%", MTU.shareFor("balanced", "sandiego", "28plus") === 0.90);
ok("detroit 0-2 earnings 85%", MTU.shareFor("earnings", "detroit", "0to2") === 0.85);
ok("las vegas 28+ peace 80%", MTU.shareFor("peace", "lasvegas", "28plus") === 0.80);
ok("philadelphia 3-13 balanced 80%", MTU.shareFor("balanced", "philadelphia", "3to13") === 0.80);
ok("seattle 14-27 earnings 95%", MTU.shareFor("earnings", "seattle", "14to27") === 0.95);
ok("unknown plan falls back to balanced", MTU.planFor("gold").id === "balanced");
ok("unknown lead falls back", MTU.leadFor("forever").id === "14to27");

/* --- 5. default breakdown: $95/day, 4 days, 10% non-refundable, Balanced 80% --- */
var r = MTU.compute(withP({}));
near("calendar trip price $380", r.calendarTrip, 380);
near("no duration discount by default", r.durDiscount, 0);
near("non-refundable discount $38", r.nonRefDiscount, 38);
near("discounted trip price $342", r.discountedTrip, 342);
near("no add-ons", r.addons, 0);
near("shareable base $342", r.shareable, 342);
near("host share 80%", r.share, 0.8);
near("host share per trip $273.60", r.hostShare, 273.6);
near("Turo fee per trip $68.40", r.turoFee, 68.4);
near("effective share 72% of calendar rate", r.effectiveShare, 0.72);
near("discount factor 0.9", r.discountFactor, 0.9);
near("trips per month 4.5", r.tripsPerMonth, 4.5);
near("monthly trip price $1,539", r.monthlyShareable, 1539);
near("monthly host share $1,231.20", r.monthlyHostShare, 1231.2);
near("monthly Turo fee $307.80", r.monthlyTuroFee, 307.8);
near("monthly payout $1,231.20", r.monthlyPayout, 1231.2);
near("Turo fee rate 20%", r.turoFeeRate, 0.2);
near("payout per trip $273.60", r.payoutPerTrip, 273.6);
near("payout per booked day $68.40", r.payoutPerDay, 68.4);
near("expected damage per claim $1,500 (responsibility binds)", r.expectedPerClaim, 1500);
near("expected damage per year $750", r.expectedDamageYear, 750);
near("expected damage per month $62.50", r.expectedDamageMonthly, 62.5);
near("fixed cost $550", r.fixedCosts, 550);
near("running cost $216", r.variableCosts, 216);
near("cleaning cost $112.50", r.cleaningCosts, 112.5);
near("total costs $941", r.totalCostsMonthly, 941);
near("net profit $290.20", r.netMonthly, 290.2);
near("margin 23.57%", r.margin, 0.235705, 0.0001);
near("no tax set-aside at 0%", r.taxSetAside, 0);
near("net after tax = net", r.netAfterTax, 290.2);
near("contribution per booked day $50.15", r.contributionPerDay, 50.15);
near("break-even 12.213 booked days", r.breakEvenDays, 12.21336, 0.001);
near("break-even utilization 40.7%", r.breakEvenUtilization, 0.407112, 0.0005);
near("utilization 60%", r.utilization, 0.6);
near("no warnings on default", r.warnings.length, 0);
ok("default market label", r.marketLabel === "Most US markets");
ok("default market is fixed", r.marketVariable === false);
ok("fixed market has no lead label", r.leadLabel === null);
ok("default plan label", r.planLabel === "Balanced");

/* --- 6. discount stacking: duration first, then 10% non-refundable --- */
var r5 = MTU.compute(withP({ durPct: 5 }));
near("5% + 10% factor 0.855", r5.discountFactor, 0.855);
near("duration discount $19 on $380", r5.durDiscount, 19);
near("after duration $361", r5.afterDur, 361);
near("non-refundable $36.10", r5.nonRefDiscount, 36.1);
near("discounted trip price $324.90", r5.discountedTrip, 324.9);
near("host share $259.92", r5.hostShare, 259.92);
near("Turo fee $64.98", r5.turoFee, 64.98);

var rNoNR = MTU.compute(withP({ durPct: 5, nonRef: false }));
near("no non-refundable: $361 trip price", rNoNR.discountedTrip, 361);
near("no non-refundable: zero discount", rNoNR.nonRefDiscount, 0);
near("no non-refundable: host share $288.80", rNoNR.hostShare, 288.8);

var rNone = MTU.compute(withP({ durPct: 0, nonRef: false }));
near("no discounts: $380", rNone.discountedTrip, 380);
near("no discounts: host share $304", rNone.hostShare, 304);

var r100 = MTU.compute(withP({ durPct: 100 }));
near("100% duration discount leaves $0", r100.discountedTrip, 0);
near("100% duration discount pays $0", r100.hostShare, 0);
ok("100% duration discount warns", r100.warnings.indexOf("dur-100") >= 0);

/* --- 7. delivery and Extras at the host share (US/Canada rule) --- */
var rAdd = MTU.compute(withP({ deliveryFee: 45, extras: 25 }));
near("add-ons $70", rAdd.addons, 70);
near("shareable base $412", rAdd.shareable, 412);
near("host share on add-ons $329.60", rAdd.hostShare, 329.6);
near("Turo fee $82.40", rAdd.turoFee, 82.4);
near("effective share 77.32% of calendar + add-ons", rAdd.effectiveShare, 329.6 / 450, 0.0001);
near("monthly add-ons $315", rAdd.monthlyAddons, 315);
near("monthly host share $1,483.20", rAdd.monthlyHostShare, 1483.2);

/* --- 8. cleaning/smoking fees and reimbursements at 100% --- */
var rPt = MTU.compute(withP({ cleaningFees: 80, incidentalReimb: 40 }));
near("pass-through monthly $120", rPt.passThroughMonthly, 120);
near("pass-through per trip $26.6667", rPt.passThroughPerTrip, 120 / 4.5, 0.0005);
near("payout per trip $300.2667", rPt.payoutPerTrip, 273.6 + 120 / 4.5, 0.0005);
near("monthly payout $1,351.20", rPt.monthlyPayout, 1351.2);
near("host share unchanged by pass-through", rPt.hostShare, 273.6);
near("Turo fee unchanged by pass-through", rPt.turoFee, 68.4);
near("net profit $410.20", rPt.netMonthly, 410.2);

/* --- 9. variable-share market: Austin, More earnings, 28+ days ahead = 100% --- */
var A = {
  market: "austin", plan: "earnings", lead: "28plus", dailyRate: 120, tripDays: 3, durPct: 0, nonRef: true,
  deliveryFee: 0, extras: 0, bookedDays: 22, cleaningFees: 0, incidentalReimb: 0, fixedMonthly: 700,
  costPerDay: 14, cleaningCost: 30, claimsPerYear: 0.5, repairCost: 1500, targetNet: 1000, taxPct: 0
};
var ra = MTU.compute(A);
near("Austin 28+ earnings share 100%", ra.share, 1.0);
near("Austin calendar trip $360", ra.calendarTrip, 360);
near("Austin discounted trip $324", ra.discountedTrip, 324);
near("Austin host share $324 (Turo $0)", ra.hostShare, 324);
near("Austin Turo fee $0", ra.turoFee, 0);
near("Austin trips per month 7.3333", ra.tripsPerMonth, 22 / 3, 0.001);
near("Austin monthly payout $2,376", ra.monthlyPayout, 2376);
near("Austin payout per day $108", ra.payoutPerDay, 108);
near("Austin expected damage per month $62.50", ra.expectedDamageMonthly, 62.5);
near("Austin costs $1,290.50", ra.totalCostsMonthly, 1290.5);
near("Austin net $1,085.50", ra.netMonthly, 1085.5);
near("Austin break-even 9.077 booked days", ra.breakEvenDays, (700 + 62.5) / 84, 0.001);
ok("Austin market variable", ra.marketVariable === true);
ok("Austin lead label", ra.leadLabel === "28+ days ahead");

var raLM = MTU.compute(withP({ market: "austin", plan: "earnings", lead: "0to2", dailyRate: 120, tripDays: 3, bookedDays: 22, fixedMonthly: 700, costPerDay: 14, cleaningCost: 30, repairCost: 1500 }));
near("Austin 0-2 earnings share 85%", raLM.share, 0.85);
near("Austin 0-2 host share $275.40", raLM.hostShare, 275.4);
near("Austin 0-2 monthly payout $2,019.60", raLM.monthlyPayout, 2019.6);
near("Austin 0-2 loses $356.40 a month vs 28+", ra.monthlyPayout - raLM.monthlyPayout, 356.4, 0.001);

/* --- 10. plan comparison on the default car --- */
var cmp = MTU.planComparison(withP({}));
ok("three plan rows", cmp.rows.length === 3);
ok("plan row order", cmp.rows.map(function (x) { return x.id; }).join(",") === "peace,balanced,earnings");
near("annual shareable base $18,468", cmp.annualShareable, 18468);
near("annual car costs $10,542", cmp.annualCosts, 10542);
near("peace share 70%", cmp.rows[0].share, 0.7);
near("peace payout per trip $239.40", cmp.rows[0].payoutPerTrip, 239.4);
near("peace annual host share $12,927.60", cmp.rows[0].annualHostShare, 12927.6);
near("peace damage out-of-pocket $125/yr", cmp.rows[0].damageOOP, 125);
near("peace annual net $2,260.60", cmp.rows[0].annualNet, 2260.6);
near("peace monthly net $188.3833", cmp.rows[0].monthlyNet, 2260.6 / 12, 0.001);
near("balanced payout per trip $273.60", cmp.rows[1].payoutPerTrip, 273.6);
near("balanced damage out-of-pocket $750/yr", cmp.rows[1].damageOOP, 750);
near("balanced annual net $3,482.40", cmp.rows[1].annualNet, 3482.4);
near("earnings payout per trip $307.80", cmp.rows[2].payoutPerTrip, 307.8);
near("earnings damage out-of-pocket $1,000/yr", cmp.rows[2].damageOOP, 1000);
near("earnings annual net $5,079.20", cmp.rows[2].annualNet, 5079.2);
ok("balanced is the selected row", cmp.rows[1].isSelected === true && cmp.rows[0].isSelected === false && cmp.rows[2].isSelected === false);
ok("earnings is the most profitable at 0.5 claims", cmp.bestId === "earnings");
near("break-even peace -> balanced: extra share $1,846.80", cmp.breakEven.peaceToBalanced.extraShare, 1846.8);
near("break-even peace -> balanced: $1,250 per claim", cmp.breakEven.peaceToBalanced.diffPerClaim, 1250);
near("break-even peace -> balanced: 1.477 claims/yr", cmp.breakEven.peaceToBalanced.claims, 1846.8 / 1250, 0.001);
ok("peace -> balanced is a threshold", cmp.breakEven.peaceToBalanced.note === "threshold");
near("break-even balanced -> earnings: $500 per claim", cmp.breakEven.balancedToEarnings.diffPerClaim, 500);
near("break-even balanced -> earnings: 3.694 claims/yr", cmp.breakEven.balancedToEarnings.claims, 1846.8 / 500, 0.001);
ok("balanced -> earnings is a threshold", cmp.breakEven.balancedToEarnings.note === "threshold");

/* --- 11. plan comparison edge cases: cheap repairs make the high-share plan free --- */
var cmpLow = MTU.planComparison(withP({ repairCost: 1000 }));
ok("repair $1,000: balanced -> earnings always pays", cmpLow.breakEven.balancedToEarnings.note === "always");
ok("repair $1,000: break-even claims 0", cmpLow.breakEven.balancedToEarnings.claims === 0);
near("repair $1,000: balanced damage out-of-pocket $500/yr", cmpLow.rows[1].damageOOP, 500);
near("repair $1,000: earnings damage out-of-pocket $500/yr", cmpLow.rows[2].damageOOP, 500);
ok("repair $1,000: earnings best", cmpLow.bestId === "earnings");

var cmpTiny = MTU.planComparison(withP({ repairCost: 200 }));
ok("repair $200: peace -> balanced always pays", cmpTiny.breakEven.peaceToBalanced.note === "always");
near("repair $200: peace damage out-of-pocket $100/yr", cmpTiny.rows[0].damageOOP, 100);

var cmpH = MTU.planComparison(withP({ claimsPerYear: 5 }));
near("5 claims: peace damage out-of-pocket $1,250/yr", cmpH.rows[0].damageOOP, 1250);
near("5 claims: balanced damage out-of-pocket $7,500/yr", cmpH.rows[1].damageOOP, 7500);
near("5 claims: earnings damage out-of-pocket $10,000/yr", cmpH.rows[2].damageOOP, 10000);
near("5 claims: peace annual net $1,135.60", cmpH.rows[0].annualNet, 1135.6);
ok("5 claims: peace is the best plan", cmpH.bestId === "peace");

var cmpVar = MTU.planComparison(A);
near("Austin 28+ peace share 80%", cmpVar.rows[0].share, 0.80);
near("Austin 28+ balanced share 90%", cmpVar.rows[1].share, 0.90);
near("Austin 28+ earnings share 100%", cmpVar.rows[2].share, 1.00);
near("Austin 28+ peace payout per trip $259.20", cmpVar.rows[0].payoutPerTrip, 259.2);
near("Austin 28+ balanced payout per trip $291.60", cmpVar.rows[1].payoutPerTrip, 291.6);

/* --- 12. lead-time table --- */
var lt = MTU.leadTable(withP({}));
ok("lead table has 4 rows", lt.length === 4);
ok("lead table order", lt.map(function (x) { return x.id; }).join(",") === "28plus,14to27,3to13,0to2");
ok("fixed market: no current row", lt[0].isCurrent === false && lt[1].isCurrent === false);
near("lead 28+ balanced share 90%", lt[0].plans.balanced.share, 0.9);
near("lead 28+ balanced annual net $5,329.20", lt[0].plans.balanced.annualNet, 5329.2);
near("lead 14-27 balanced annual net $4,405.80", lt[1].plans.balanced.annualNet, 4405.8);
near("lead 3-13 balanced annual net $3,482.40", lt[2].plans.balanced.annualNet, 3482.4);
near("lead 0-2 balanced annual net $2,559", lt[3].plans.balanced.annualNet, 2559);
near("lead 28+ earnings share 100%", lt[0].plans.earnings.share, 1.0);
near("lead 28+ earnings annual net $6,926 (100% share)", lt[0].plans.earnings.annualNet, 18468 - 10542 - 1000);
near("lead 0-2 peace share 65%", lt[3].plans.peace.share, 0.65);
near("lead 0-2 peace annual net", lt[3].plans.peace.annualNet, 18468 * 0.65 - 10542 - 125);
var ltA = MTU.leadTable(withP({ market: "austin", lead: "14to27" }));
ok("Austin 14-27 row is current", ltA[1].isCurrent === true && ltA[0].isCurrent === false && ltA[2].isCurrent === false && ltA[3].isCurrent === false);

/* --- 13. trip-length ladder --- */
var lad = MTU.tripLadder(withP({}));
ok("ladder has 10 lengths", lad.length === 10);
ok("ladder lengths", lad.map(function (x) { return x.days; }).join(",") === "1,2,3,4,5,7,10,14,21,30");
ok("4-day row is current", lad[3].isCurrent === true && lad[2].isCurrent === false);
near("1-day calendar $95", lad[0].calendar, 95);
near("1-day after discounts $85.50", lad[0].afterDiscounts, 85.5);
near("1-day host share $68.40", lad[0].hostShare, 68.4);
near("1-day Turo fee $17.10", lad[0].turoFee, 17.1);
near("1-day payout per day $68.40", lad[0].payoutPerDay, 68.4);
near("4-day host share $273.60", lad[3].hostShare, 273.6);
near("4-day effective share 72%", lad[3].effectiveShare, 0.72);
near("7-day calendar $665", lad[5].calendar, 665);
near("7-day after discounts $598.50", lad[5].afterDiscounts, 598.5);
near("7-day host share $478.80", lad[5].hostShare, 478.8);
near("30-day calendar $2,850", lad[9].calendar, 2850);
near("30-day host share $2,052", lad[9].hostShare, 2052);
var ladAdd = MTU.tripLadder(withP({ deliveryFee: 45, cleaningFees: 80, incidentalReimb: 40 }));
near("ladder adds $45 delivery to every row", ladAdd[0].shareable, 85.5 + 45);
near("ladder delivery shared at 80%", ladAdd[0].hostShare, (85.5 + 45) * 0.8);
near("ladder payout uses pass-through", ladAdd[0].payout, (85.5 + 45) * 0.8 + 120 / 4.5, 0.001);
near("ladder pass-through per trip $26.6667", ladAdd[0].payout - ladAdd[0].hostShare, 120 / 4.5, 0.001);

/* --- 14. net target rate and round trip --- */
var rT = MTU.compute(withP({ targetNet: 500 }));
near("rate for $500 net: $111.188/day", rT.rateForTarget, 1441 / 12.96, 0.001);
near("trip price at that rate $400.28", rT.targetTripShareable, 1441 / 12.96 * 4 * 0.9, 0.001);
var rT2 = MTU.compute(withP({ dailyRate: rT.rateForTarget }));
near("round trip: net at the target rate = $500", rT2.netMonthly, 500, 0.01);
var rT0 = MTU.compute(withP({ targetNet: 0 }));
near("target $0 still needs the cost rate $72.607/day", rT0.rateForTarget, 941 / 12.96, 0.001);
var rT0b = MTU.compute(withP({ dailyRate: rT0.rateForTarget }));
near("round trip: net at the break-even rate = $0", rT0b.netMonthly, 0, 0.01);
var rCovered = MTU.compute(withP({ cleaningFees: 5000 }));
ok("target already covered: rate 0", rCovered.rateForTarget === 0);
var rNoDays = MTU.compute(withP({ bookedDays: 0 }));
ok("no booked days: rate is null", rNoDays.rateForTarget === null);
ok("no booked days warns", rNoDays.warnings.indexOf("no-booked-days") >= 0 && rNoDays.warnings.indexOf("target-unreachable") >= 0);
near("no booked days: payout $0", rNoDays.monthlyPayout, 0);
near("no booked days: net = minus fixed and damage", rNoDays.netMonthly, -(550 + 62.5));
var rNoTrip = MTU.compute(withP({ tripDays: 0 }));
ok("zero trip length warns", rNoTrip.warnings.indexOf("no-trip-days") >= 0);
near("zero trip length: no trips", rNoTrip.tripsPerMonth, 0);
near("zero trip length: no payout", rNoTrip.monthlyPayout, 0);

/* --- 15. tax set-aside --- */
var rTax = MTU.compute(withP({ taxPct: 25 }));
near("25% tax set-aside $72.55", rTax.taxSetAside, 72.55);
near("net after 25% tax $217.65", rTax.netAfterTax, 217.65);
var rLoss = MTU.compute(withP({ fixedMonthly: 3000 }));
near("loss: net -$2,159.80", rLoss.netMonthly, 1231.2 - (3000 + 216 + 112.5 + 62.5));
near("loss: no tax set-aside", rLoss.taxSetAside, 0);
ok("loss warns", rLoss.warnings.indexOf("loss") >= 0);
var rLossTax = MTU.compute(withP({ fixedMonthly: 3000, taxPct: 25 }));
near("loss with tax %: still no set-aside", rLossTax.taxSetAside, 0);

/* --- 16. warnings and clamps --- */
var rZero = MTU.compute(withP({ dailyRate: 0 }));
ok("zero rate warns", rZero.warnings.indexOf("zero-rate") >= 0);
near("zero rate: no host share", rZero.hostShare, 0);
var rDays = MTU.compute(withP({ bookedDays: 32 }));
ok("more than 30 booked days warns", rDays.warnings.indexOf("days-over-30") >= 0);
var rClaims = MTU.compute(withP({ claimsPerYear: 12 }));
ok("12 claims a year warns", rClaims.warnings.indexOf("claims-high") >= 0);
ok("11 claims a year does not warn", MTU.compute(withP({ claimsPerYear: 11 })).warnings.indexOf("claims-high") < 0);
var rTax100 = MTU.compute(withP({ taxPct: 100 }));
near("100% tax: nothing after tax", rTax100.netAfterTax, 0);
ok("100% tax warns", rTax100.warnings.indexOf("tax-100") >= 0);
var rClamp = MTU.compute(withP({ dailyRate: -50, durPct: 150, taxPct: -5, claimsPerYear: -1, bookedDays: -3 }));
near("negative daily rate clamps to 0", rClamp.dailyRate, 0);
near("duration discount clamps to 100%", rClamp.durPct, 100);
near("tax clamps to 0%", rClamp.taxPct, 0);
near("claims clamp to 0", rClamp.claimsPerYear, 0);
near("booked days clamp to 0", rClamp.bookedDays, 0);

/* --- 17. market fallbacks and share behaviour --- */
var rMiami = MTU.compute(withP({ market: "miami" }));
ok("unknown market uses fixed share", rMiami.share === 0.8 && rMiami.marketVariable === false);
ok("unknown market label is fixed", rMiami.marketLabel === "Most US markets");
var rPeace = MTU.compute(withP({ plan: "peace" }));
near("peace host share $239.40", rPeace.hostShare, 239.4);
near("peace Turo fee $102.60", rPeace.turoFee, 102.6);
near("peace expected damage per claim $250", rPeace.expectedPerClaim, 250);
near("peace expected damage per month $10.4167", rPeace.expectedDamageMonthly, 0.5 * 250 / 12, 0.0005);
near("peace net $188.3833", rPeace.netMonthly, 1077.3 - (550 + 216 + 112.5 + 0.5 * 250 / 12), 0.001);
var rEarn = MTU.compute(withP({ plan: "earnings" }));
near("earnings host share $307.80", rEarn.hostShare, 307.8);
near("earnings Turo fee $34.20", rEarn.turoFee, 34.2);
near("earnings expected damage per claim $2,000 (repair binds)", rEarn.expectedPerClaim, 2000);
near("earnings expected damage per month $83.3333", rEarn.expectedDamageMonthly, 0.5 * 2000 / 12, 0.0005);
near("earnings net $420.3667", rEarn.netMonthly, 1385.1 - (550 + 216 + 112.5 + 0.5 * 2000 / 12), 0.001);

var rSuv = MTU.compute(withP({ dailyRate: 150, tripDays: 7, durPct: 5, nonRef: true, bookedDays: 22, fixedMonthly: 950, costPerDay: 18, cleaningCost: 40, claimsPerYear: 1, repairCost: 2000 }));
near("SUV week: trip $1,050", rSuv.calendarTrip, 1050);
near("SUV week: after 5% + 10% = $897.75", rSuv.discountedTrip, 897.75);
near("SUV week: host share $718.20", rSuv.hostShare, 718.2);
near("SUV week: trips 3.142857", rSuv.tripsPerMonth, 22 / 7, 0.001);
near("SUV week: monthly payout $2,257.20", rSuv.monthlyPayout, 2257.2, 0.01);
near("SUV week: expected damage $125/month", rSuv.expectedDamageMonthly, 125);
near("SUV week: net $660.4857", rSuv.netMonthly, 2257.2 - (950 + 396 + 40 * 22 / 7 + 125), 0.01);

/* --- 18. summary invariants --- */
var rInv = MTU.compute(withP({ deliveryFee: 45, extras: 25, cleaningFees: 80, incidentalReimb: 40, taxPct: 20, durPct: 5 }));
near("invariant: monthly payout = host share + pass-through", rInv.monthlyPayout, rInv.monthlyHostShare + rInv.passThroughMonthly, 0.0001);
near("invariant: net = payout - costs", rInv.netMonthly, rInv.monthlyPayout - rInv.totalCostsMonthly, 0.0001);
near("invariant: costs = fixed + running + cleaning + damage", rInv.totalCostsMonthly, rInv.fixedCosts + rInv.variableCosts + rInv.cleaningCosts + rInv.expectedDamageMonthly, 0.0001);
near("invariant: net after tax = net - set-aside", rInv.netAfterTax, rInv.netMonthly - rInv.taxSetAside, 0.0001);
near("invariant: payout per trip = host share + pass-through per trip", rInv.payoutPerTrip, rInv.hostShare + rInv.passThroughPerTrip, 0.0001);
near("invariant: monthly host share = per-trip host share x trips", rInv.monthlyHostShare, rInv.hostShare * rInv.tripsPerMonth, 0.0001);
near("invariant: Turo fee + host share = shareable base", rInv.hostShare + rInv.turoFee, rInv.shareable, 0.0001);
near("invariant: shareable = discounted trip + add-ons", rInv.shareable, rInv.discountedTrip + rInv.addons, 0.0001);
near("invariant: calendar = discounted + both discounts", rInv.calendarTrip, rInv.discountedTrip + rInv.durDiscount + rInv.nonRefDiscount, 0.0001);
near("invariant: payout per day x trip days = payout per trip", rInv.payoutPerDay * rInv.tripDays, rInv.payoutPerTrip, 0.0001);
near("invariant: monthly shareable = shareable x trips", rInv.monthlyShareable, rInv.shareable * rInv.tripsPerMonth, 0.0001);

/* --- 19. presets used on the page compute cleanly --- */
var presets = {
  economy: { dailyRate: 65, tripDays: 5, durPct: 5, nonRef: true, plan: "peace", bookedDays: 20, fixedMonthly: 380, costPerDay: 8, cleaningCost: 20, claimsPerYear: 0.3, repairCost: 900, targetNet: 300 },
  austinLastMinute: { market: "austin", lead: "0to2", plan: "balanced", dailyRate: 110, tripDays: 3, bookedDays: 20, fixedMonthly: 700, costPerDay: 14, cleaningCost: 30, claimsPerYear: 0.5, repairCost: 1500, targetNet: 500 },
  delivery: { deliveryFee: 45, extras: 25, cleaningFees: 80 },
  claims: { claimsPerYear: 2, repairCost: 2000, plan: "balanced" },
  texas: { taxPct: 8 }
};
near("economy preset: trip $325", MTU.compute(withP(presets.economy)).calendarTrip, 325);
near("economy preset: host share $194.5125", MTU.compute(withP(presets.economy)).hostShare, 325 * 0.855 * 0.7, 0.001);
near("economy preset: net $151.80", MTU.compute(withP(presets.economy)).netMonthly, 325 * 0.855 * 0.7 * 4 - (380 + 160 + 80 + 0.3 * 250 / 12), 0.01);
near("austinLastMinute preset: share 75%", MTU.compute(withP(presets.austinLastMinute)).share, 0.75);
near("delivery preset: add-ons $70", MTU.compute(withP(presets.delivery)).addons, 70);
near("delivery preset: monthly payout $1,563.20", MTU.compute(withP(presets.delivery)).monthlyPayout, 1563.2, 0.01);
near("claims preset: expected damage $250/month", MTU.compute(withP(presets.claims)).expectedDamageMonthly, 250);
near("texas preset: tax set-aside $23.216", MTU.compute(withP(presets.texas)).taxSetAside, 290.2 * 0.08, 0.001);

JSON.stringify({ pass: pass, fails: fails });

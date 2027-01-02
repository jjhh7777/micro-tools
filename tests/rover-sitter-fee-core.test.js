// Unit tests for the Rover sitter fee & earnings calculator core (no DOM, no Node APIs).
// Built and run by tests/run_rover_tests.py with QuickJS:
//   python3 tests/run_rover_tests.py
// The calculation core is extracted from rover-sitter-fee-calculator.html between its
// "pure calculation core" markers, so the tests always exercise the shipped code.

var MTU = window.MTROVER;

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
  schedule: "standard", starSitter: false, rate: 75, units: 4, priorSpend: 0, tips: 0,
  bookingsPerMonth: 8, costPerBooking: 6, fixedMonthly: 120, profileFee: 49, taxPct: 25, targetNet: 2500
};
function withP(o) {
  var q = {}, k;
  for (k in D) { if (Object.prototype.hasOwnProperty.call(D, k)) q[k] = D[k]; }
  for (k in o) { if (Object.prototype.hasOwnProperty.call(o, k)) q[k] = o[k]; }
  return q;
}

/* --- 1. constants and schedules (support.rover.com, read 2 January 2027) --- */
ok("owner booking fee 11%", MTU.constants.ownerBookingFee === 0.11);
ok("standard sitter fee 20%", MTU.constants.standardSitterFee === 0.20);
ok("California marketplace fee 25%", MTU.constants.caMarketplaceFee === 0.25);
ok("four schedules", Object.keys(MTU.SCHEDULES).join(",") === "standard,california,tierA,tierB");
ok("tier A has three bands", MTU.TIER_A.star.length === 3);
ok("tier A band limits", MTU.TIER_A.star.map(function (b) { return b.limit; }).join(",") === "600,1200,Infinity");
ok("tier A band rates", MTU.TIER_A.star.map(function (b) { return b.rate; }).join(",") === "0.3,0.15,0.1");
ok("tier B Star Sitter has four bands", MTU.TIER_B.star.length === 4);
ok("tier B Star band limits", MTU.TIER_B.star.map(function (b) { return b.limit; }).join(",") === "400,800,1200,Infinity");
ok("tier B Star band rates", MTU.TIER_B.star.map(function (b) { return b.rate; }).join(",") === "0.3,0.2,0.15,0.1");
ok("tier B non-Star has three bands", MTU.TIER_B.nonStar.length === 3);
ok("tier B non-Star band limits", MTU.TIER_B.nonStar.map(function (b) { return b.limit; }).join(",") === "400,800,Infinity");
ok("tier B non-Star band rates", MTU.TIER_B.nonStar.map(function (b) { return b.rate; }).join(",") === "0.3,0.2,0.15");
ok("tier A thresholds", MTU.TIER_THRESHOLDS.tierA.join(",") === "600,1200");
ok("tier B thresholds", MTU.TIER_THRESHOLDS.tierB.join(",") === "400,800,1200");
ok("tier A cities 3", MTU.TIER_A.cities.length === 3);
ok("tier B cities 7", MTU.TIER_B.cities.length === 7);
ok("tier A city list", MTU.TIER_A.cities.join(" | ").indexOf("Seattle, Tacoma, Bellevue WA") >= 0 && MTU.TIER_A.cities.join(" | ").indexOf("Dallas, Fort Worth, Arlington TX") >= 0);
ok("tier B city list", MTU.TIER_B.cities.join(" | ").indexOf("Pittsburgh PA") >= 0 && MTU.TIER_B.cities.join(" | ").indexOf("Raleigh NC") >= 0);
ok("unknown schedule falls back to standard", MTU.scheduleFor("texas").id === "standard");
ok("standard not tier", MTU.isTierSchedule("standard") === false && MTU.isTierSchedule("california") === false);
ok("tierA is tier", MTU.isTierSchedule("tierA") === true);
ok("tierB is tier", MTU.isTierSchedule("tierB") === true);
ok("tier A bands ignore Star Sitter", MTU.bandsFor("tierA", false) === MTU.bandsFor("tierA", true));
ok("tier B bands depend on Star Sitter", MTU.bandsFor("tierB", true) !== MTU.bandsFor("tierB", false));

/* --- 2. marginal rates --- */
ok("standard marginal 20%", MTU.marginalRate("standard", false, 5000) === 0.20);
ok("california marginal 0%", MTU.marginalRate("california", false, 5000) === 0);
ok("tier A at $0: 30%", MTU.marginalRate("tierA", false, 0) === 0.30);
ok("tier A at $599.99: 30%", MTU.marginalRate("tierA", false, 599.99) === 0.30);
ok("tier A at $600: 15%", MTU.marginalRate("tierA", false, 600) === 0.15);
ok("tier A at $1199.99: 15%", MTU.marginalRate("tierA", false, 1199.99) === 0.15);
ok("tier A at $1200: 10%", MTU.marginalRate("tierA", false, 1200) === 0.10);
ok("tier B Star at $0: 30%", MTU.marginalRate("tierB", true, 0) === 0.30);
ok("tier B Star at $400: 20%", MTU.marginalRate("tierB", true, 400) === 0.20);
ok("tier B Star at $800: 15%", MTU.marginalRate("tierB", true, 800) === 0.15);
ok("tier B Star at $1200: 10%", MTU.marginalRate("tierB", true, 1200) === 0.10);
ok("tier B non-Star at $1200: 15%", MTU.marginalRate("tierB", false, 1200) === 0.15);
ok("tier B non-Star at $399: 30%", MTU.marginalRate("tierB", false, 399) === 0.30);

/* --- 3. standard and California fees --- */
near("standard $300 fee $60", MTU.feeFor("standard", false, 0, 300), 60);
near("standard $45 walk fee $9", MTU.feeFor("standard", false, 0, 45), 9);
near("standard $1000 fee $200", MTU.feeFor("standard", false, 0, 1000), 200);
near("standard $0 fee $0", MTU.feeFor("standard", false, 0, 0), 0);
near("standard negative subtotal clamps to $0", MTU.feeFor("standard", false, 0, -50), 0);
near("California sitter fee $0 on $180", MTU.feeFor("california", false, 0, 180), 0);
near("California sitter fee $0 on $1000", MTU.feeFor("california", false, 9999, 1000), 0);

/* --- 4. Tier A fees (30% below $600, 15% $600–$1,199.99, 10% $1,200+) --- */
near("tier A first $300: $90", MTU.feeFor("tierA", false, 0, 300), 90);
near("tier A first $600: $180", MTU.feeFor("tierA", false, 0, 600), 180);
near("tier A first $700: $195", MTU.feeFor("tierA", false, 0, 700), 195);
near("tier A prior $100 + $700: $180", MTU.feeFor("tierA", false, 100, 700), 180);
near("tier A prior $600 + $300: $45", MTU.feeFor("tierA", false, 600, 300), 45);
near("tier A prior $1200 + $300: $30", MTU.feeFor("tierA", false, 1200, 300), 30);
near("tier A prior $1500 + $300: $30", MTU.feeFor("tierA", false, 1500, 300), 30);
near("tier A prior $1199 + $300: $30.05", MTU.feeFor("tierA", false, 1199, 300), 30.05);
near("tier A first $1500: $300 (20% blended)", MTU.feeFor("tierA", false, 0, 1500), 300);
near("tier A first $1800: $330", MTU.feeFor("tierA", false, 0, 1800), 330);
near("tier A prior $500 + $900: $140", MTU.feeFor("tierA", false, 500, 900), 140);
near("tier A Star Sitter flag changes nothing", MTU.feeFor("tierA", true, 0, 300), MTU.feeFor("tierA", false, 0, 300));
near("tier A zero subtotal: $0", MTU.feeFor("tierA", true, 800, 0), 0);

/* --- 5. Tier B fees (30% below $400, 20% $400–$799.99, 15% $800–$1,199.99, 10% Star / 15% non-Star at $1,200+) --- */
near("tier B official example: first $600 Star $160", MTU.feeFor("tierB", true, 0, 600), 160);
near("tier B official example: first $600 non-Star $160", MTU.feeFor("tierB", false, 0, 600), 160);
near("tier B first $300: $90", MTU.feeFor("tierB", false, 0, 300), 90);
near("tier B first $400: $120", MTU.feeFor("tierB", false, 0, 400), 120);
near("tier B prior $400 + $300: $60", MTU.feeFor("tierB", false, 400, 300), 60);
near("tier B prior $800 + $300: $45", MTU.feeFor("tierB", false, 800, 300), 45);
near("tier B prior $1200 + $300 Star: $30", MTU.feeFor("tierB", true, 1200, 300), 30);
near("tier B prior $1200 + $300 non-Star: $45", MTU.feeFor("tierB", false, 1200, 300), 45);
near("tier B prior $1000 + $300 Star: $40", MTU.feeFor("tierB", true, 1000, 300), 40);
near("tier B prior $1000 + $300 non-Star: $45", MTU.feeFor("tierB", false, 1000, 300), 45);
near("tier B prior $320 + $300 non-Star: $68", MTU.feeFor("tierB", false, 320, 300), 68);
near("tier B first $1500 Star: $290", MTU.feeFor("tierB", true, 0, 1500), 290);
near("tier B first $1500 non-Star: $305", MTU.feeFor("tierB", false, 0, 1500), 305);
near("tier B prior $400 + $1000 Star: $160", MTU.feeFor("tierB", true, 400, 1000), 160);
near("tier B prior $400 + $1000 non-Star: $170", MTU.feeFor("tierB", false, 400, 1000), 170);
near("tier B prior $799.99 + $0.02 Star: $0.0035", MTU.feeFor("tierB", true, 799.99, 0.02), 0.0035, 0.0001);

/* --- 6. feeParts split across bands --- */
var pA = MTU.feeParts("tierA", false, 480, 300);
ok("tier A split has two parts", pA.length === 2);
near("tier A split part 1 amount $120", pA[0].amount, 120);
near("tier A split part 1 rate 30%", pA[0].rate, 0.30);
near("tier A split part 1 fee $36", pA[0].fee, 36);
near("tier A split part 2 amount $180", pA[1].amount, 180);
near("tier A split part 2 rate 15%", pA[1].rate, 0.15);
near("tier A split part 2 fee $27", pA[1].fee, 27);
near("tier A split sums to feeFor $63", pA[0].fee + pA[1].fee, MTU.feeFor("tierA", false, 480, 300));
var pB = MTU.feeParts("tierB", false, 320, 300);
ok("tier B split has two parts", pB.length === 2);
near("tier B split part 1 amount $80", pB[0].amount, 80);
near("tier B split part 1 fee $24", pB[0].fee, 24);
near("tier B split part 2 amount $220", pB[1].amount, 220);
near("tier B split part 2 rate 20%", pB[1].rate, 0.20);
near("tier B split part 2 fee $44", pB[1].fee, 44);
var pStd = MTU.feeParts("standard", false, 0, 300);
ok("standard parts one row", pStd.length === 1 && Math.abs(pStd[0].fee - 60) < 1e-9);
var pCa = MTU.feeParts("california", false, 0, 180);
ok("california parts one row at 0%", pCa.length === 1 && pCa[0].rate === 0 && pCa[0].fee === 0);
ok("zero subtotal parts empty", MTU.feeParts("tierA", true, 0, 0).length === 0);
var cases = [[0, 1500, true], [350, 500, false], [1190, 50, true], [799, 900, false], [1199.5, 300, true]];
for (var c = 0; c < cases.length; c++) {
  var parts = MTU.feeParts(cases[c][2] ? "tierB" : "tierB", cases[c][2], cases[c][0], cases[c][1]);
  var sum = 0;
  for (var pi = 0; pi < parts.length; pi++) sum += parts[pi].fee;
  near("feeParts sum = feeFor case " + c, sum, MTU.feeFor("tierB", cases[c][2], cases[c][0], cases[c][1]), 1e-6);
}

/* --- 7. owner side --- */
near("CA marketplace per unit $45 → $11", MTU.caMarketplacePerUnit(45), 11);
near("CA marketplace per unit $60 → $15", MTU.caMarketplacePerUnit(60), 15);
near("CA marketplace per unit $20 → $5", MTU.caMarketplacePerUnit(20), 5);
near("CA marketplace per unit $50 → $13", MTU.caMarketplacePerUnit(50), 13);
near("CA marketplace per unit $22 → $6", MTU.caMarketplacePerUnit(22), 6);
near("CA marketplace per unit $0 → $0", MTU.caMarketplacePerUnit(0), 0);
var oStd = MTU.ownerCost("standard", 75, 4, 300);
near("standard owner list $300", oStd.listPrice, 300);
near("standard owner fee $33", oStd.bookingFee, 33);
near("standard owner total $333", oStd.total, 333);
near("standard owner marketplace $0", oStd.marketplace, 0);
var oCa = MTU.ownerCost("california", 60, 3, 180);
near("CA marketplace per unit $15", oCa.marketplacePerUnit, 15);
near("CA marketplace $45", oCa.marketplace, 45);
near("CA list price $225", oCa.listPrice, 225);
near("CA booking fee $24.75", oCa.bookingFee, 24.75);
near("CA owner total $249.75", oCa.total, 249.75);
var oCa2 = MTU.ownerCost("california", 45, 2, 90);
near("CA $45 ×2 marketplace $22", oCa2.marketplace, 22);
near("CA $45 ×2 list $112", oCa2.listPrice, 112);
near("CA $45 ×2 booking fee $12.32", oCa2.bookingFee, 12.32);
near("CA $45 ×2 owner total $124.32", oCa2.total, 124.32);
var oCa3 = MTU.ownerCost("california", 20, 1, 20);
near("CA $20 list $25", oCa3.listPrice, 25);
near("CA $20 owner total $27.75", oCa3.total, 27.75);
var oTier = MTU.ownerCost("tierA", 75, 4, 300);
near("tier owner total same 11% $333", oTier.total, 333);
near("tier owner marketplace $0", oTier.marketplace, 0);

/* --- 8. default breakdown: standard, $75 × 4 nights, 8 bookings --- */
var r = MTU.compute(withP({}));
near("default subtotal $300", r.subtotal, 300);
near("default fee $60", r.fee, 60);
near("default take-home $240", r.takeHome, 240);
near("default effective fee 20%", r.effRate, 0.20);
near("default take-home per unit $60", r.takeHomePerUnit, 60);
near("default with tip $240", r.withTip, 240);
near("default owner list $300", r.ownerList, 300);
near("default owner fee $33", r.ownerBookingFee, 33);
near("default owner total $333", r.ownerTotal, 333);
near("default owner marketplace $0", r.ownerMarketplace, 0);
near("default after booking $300", r.afterSpend, 300);
near("default top marginal 20%", r.topRate, 0.20);
ok("default no next tier outside tier cities", r.nextTier === null);
near("default monthly subtotal $2,400", r.monthlySubtotal, 2400);
near("default monthly fee $480", r.monthlyFee, 480);
near("default monthly take-home $1,920", r.monthlyTakeHome, 1920);
near("default monthly tips $0", r.monthlyTips, 0);
near("default monthly keep $1,920", r.monthlyKeep, 1920);
near("default variable costs $48", r.variableCosts, 48);
near("default monthly costs $168", r.monthlyCosts, 168);
near("default net $1,752", r.netMonthly, 1752);
near("default margin 91.25%", r.margin, 1752 / 1920, 1e-6);
near("default tax set-aside $438", r.taxSetAside, 438);
near("default after tax $1,314", r.netAfterTax, 1314);
near("default annual after tax $15,768", r.annualAfterTax, 15768);
near("default contribution per booking $234", r.contributionPerBooking, 234);
near("default break-even 0.5128 bookings", r.breakEvenBookings, 120 / 234, 1e-6);
near("default profile recovery 0.2094 bookings", r.profileRecoverBookings, 49 / 234, 1e-6);
ok("default no warnings", r.warnings.length === 0);

/* --- 9. default reverse: target $2,500 --- */
near("default target need $2,668", r.needForTarget, 2668);
near("default target take-home per booking $333.50", r.targetTakeHomePerBooking, 333.5);
near("default target subtotal $416.875", r.targetSubtotal, 416.875);
near("default target rate $104.21875", r.rateForTarget, 104.21875, 0.0001);
near("default bookings for target 11.1167", r.bookingsForTarget, 2668 / 240, 1e-6);
var rTrip = MTU.compute(withP({ rate: r.rateForTarget }));
near("round trip: net at target rate = $2,500", rTrip.netMonthly, 2500, 0.01);
near("round trip: subtotal $416.875", rTrip.subtotal, 416.875, 0.001);
var rT0 = MTU.compute(withP({ targetNet: 0 }));
near("target $0 needs $6.5625 rate (break-even)", rT0.rateForTarget, 6.5625, 0.0001);
var rT0Trip = MTU.compute(withP({ rate: rT0.rateForTarget }));
near("round trip: net at break-even rate = $0", rT0Trip.netMonthly, 0, 0.01);
var rCovered = MTU.compute(withP({ tips: 500, fixedMonthly: 100 }));
ok("target already covered: rate $0", rCovered.rateForTarget === 0);
near("target covered: subtotal $0", rCovered.targetSubtotal, 0);

/* --- 10. California breakdown (preset: $60 base × 3 nights, 10 bookings, $10 tip) --- */
var caP = withP({ schedule: "california", rate: 60, units: 3, bookingsPerMonth: 10, costPerBooking: 5, fixedMonthly: 150, tips: 10 });
var rCa = MTU.compute(caP);
ok("CA flagged", rCa.isCalifornia === true);
near("CA subtotal $180", rCa.subtotal, 180);
near("CA sitter fee $0", rCa.fee, 0);
near("CA take-home $180", rCa.takeHome, 180);
near("CA take-home per unit $60", rCa.takeHomePerUnit, 60);
near("CA effective fee rate 0", rCa.effRate, 0);
near("CA with tip $190", rCa.withTip, 190);
near("CA marketplace per unit $15", rCa.ownerMarketplacePerUnit, 15);
near("CA marketplace $45", rCa.ownerMarketplace, 45);
near("CA owner list $225", rCa.ownerList, 225);
near("CA owner booking fee $24.75", rCa.ownerBookingFee, 24.75);
near("CA owner total $249.75", rCa.ownerTotal, 249.75);
near("CA top marginal 0%", rCa.topRate, 0);
near("CA monthly subtotal $1,800", rCa.monthlySubtotal, 1800);
near("CA monthly fee $0", rCa.monthlyFee, 0);
near("CA monthly take-home $1,800", rCa.monthlyTakeHome, 1800);
near("CA monthly tips $100", rCa.monthlyTips, 100);
near("CA monthly keep $1,900", rCa.monthlyKeep, 1900);
near("CA variable costs $50", rCa.variableCosts, 50);
near("CA monthly costs $200", rCa.monthlyCosts, 200);
near("CA net $1,700", rCa.netMonthly, 1700);
near("CA margin 89.47%", rCa.margin, 1700 / 1900, 1e-6);
near("CA tax $425", rCa.taxSetAside, 425);
near("CA after tax $1,275", rCa.netAfterTax, 1275);
near("CA annual after tax $15,300", rCa.annualAfterTax, 15300);
near("CA contribution per booking $185", rCa.contributionPerBooking, 185);
near("CA break-even 0.8108", rCa.breakEvenBookings, 150 / 185, 1e-6);
near("CA profile recovery 0.2649", rCa.profileRecoverBookings, 49 / 185, 1e-6);
near("CA target subtotal $260", rCa.targetSubtotal, 260, 0.001);
near("CA target rate $86.6667", rCa.rateForTarget, 260 / 3, 0.001);
near("CA bookings for target 13.6842", rCa.bookingsForTarget, 2600 / 190, 1e-6);
var rCaTrip = MTU.compute(withP({ schedule: "california", rate: rCa.rateForTarget, units: 3, bookingsPerMonth: 10, costPerBooking: 5, fixedMonthly: 150, tips: 10, targetNet: 2500 }));
near("CA round trip: net at target rate = $2,500", rCaTrip.netMonthly, 2500, 0.01);

/* --- 11. Tier A breakdown: Chicago crossing $600 from $480 --- */
var chiP = withP({ schedule: "tierA", starSitter: false, rate: 75, units: 4, priorSpend: 480 });
var rChi = MTU.compute(chiP);
ok("tier A flagged", rChi.isTier === true);
near("Chicago subtotal $300", rChi.subtotal, 300);
near("Chicago fee $63", rChi.fee, 63);
near("Chicago take-home $237", rChi.takeHome, 237);
near("Chicago eff rate 21%", rChi.effRate, 0.21);
near("Chicago after booking $780", rChi.afterSpend, 780);
near("Chicago top marginal 15%", rChi.topRate, 0.15);
ok("Chicago has next tier", rChi.nextTier !== null);
near("Chicago next tier threshold $1,200", rChi.nextTier.threshold, 1200);
near("Chicago next tier need $420", rChi.nextTier.needSpend, 420);
near("Chicago next tier rate 10%", rChi.nextTier.rateNext, 0.10);
near("Chicago monthly subtotal $2,400", rChi.monthlySubtotal, 2400);
near("Chicago monthly fee $504", rChi.monthlyFee, 504);
near("Chicago monthly keep $1,896", rChi.monthlyKeep, 1896);
near("Chicago net $1,728", rChi.netMonthly, 1728);
near("Chicago tax $432", rChi.taxSetAside, 432);
near("Chicago after tax $1,296", rChi.netAfterTax, 1296);
near("Chicago contribution $231", rChi.contributionPerBooking, 231);
near("Chicago break-even 0.5195", rChi.breakEvenBookings, 120 / 231, 1e-6);
near("Chicago profile recovery 0.2121", rChi.profileRecoverBookings, 49 / 231, 1e-6);
near("Chicago target subtotal $413.529", rChi.targetSubtotal, 351.5 / 0.85, 0.001);
near("Chicago target rate $103.382", rChi.rateForTarget, 351.5 / 0.85 / 4, 0.001);
var rChiTrip = MTU.compute(withP({ schedule: "tierA", rate: rChi.rateForTarget, units: 4, priorSpend: 480 }));
near("Chicago round trip: net at target rate = $2,500", rChiTrip.netMonthly, 2500, 0.02);

/* --- 12. Tier A new client and repeat $1,200 --- */
var rANew = MTU.compute(withP({ schedule: "tierA", rate: 75, units: 4, priorSpend: 0 }));
near("Seattle new: fee $90", rANew.fee, 90);
near("Seattle new: keep $210", rANew.takeHome, 210);
near("Seattle new: after $300", rANew.afterSpend, 300);
near("Seattle new: top rate 30%", rANew.topRate, 0.30);
near("Seattle new: next tier $600", rANew.nextTier.threshold, 600);
near("Seattle new: need $300 more", rANew.nextTier.needSpend, 300);
near("Seattle new: next rate 15%", rANew.nextTier.rateNext, 0.15);
var rARepeat = MTU.compute(withP({ schedule: "tierA", rate: 75, units: 4, priorSpend: 1200 }));
near("Seattle repeat: fee $30", rARepeat.fee, 30);
near("Seattle repeat: keep $270", rARepeat.takeHome, 270);
ok("Seattle repeat: no further tier", rARepeat.nextTier === null);
near("Seattle repeat: top rate 10%", rARepeat.topRate, 0.10);
var rA1500 = MTU.compute(withP({ schedule: "tierA", rate: 75, units: 20, priorSpend: 0 }));
near("Seattle first $1,500: fee $300", rA1500.fee, 300);
near("Seattle first $1,500: keep $1,200", rA1500.takeHome, 1200);
near("Seattle first $1,500: eff 20%", rA1500.effRate, 0.20);
near("Seattle first $1,500: no further tier at $1,500", rA1500.nextTier, null);

/* --- 13. Tier B: Star vs non-Star at $1,200, and crossing $400 --- */
var rBS = MTU.compute(withP({ schedule: "tierB", starSitter: true, rate: 75, units: 4, priorSpend: 1200 }));
near("Detroit Star: fee $30", rBS.fee, 30);
near("Detroit Star: keep $270", rBS.takeHome, 270);
near("Detroit Star: eff 10%", rBS.effRate, 0.10);
ok("Detroit Star: no next tier", rBS.nextTier === null);
var rBN = MTU.compute(withP({ schedule: "tierB", starSitter: false, rate: 75, units: 4, priorSpend: 1200 }));
near("Detroit non-Star: fee $45", rBN.fee, 45);
near("Detroit non-Star: keep $255", rBN.takeHome, 255);
near("Detroit non-Star: eff 15%", rBN.effRate, 0.15);
ok("Detroit non-Star: no next tier", rBN.nextTier === null);
var rBNTrip = MTU.compute(withP({ schedule: "tierB", starSitter: false, rate: rBN.rateForTarget, units: 4, priorSpend: 1200 }));
near("Detroit non-Star round trip: net $2,500", rBNTrip.netMonthly, 2500, 0.02);
var rBCross = MTU.compute(withP({ schedule: "tierB", starSitter: false, rate: 75, units: 4, priorSpend: 320 }));
near("Detroit cross: fee $68", rBCross.fee, 68);
near("Detroit cross: keep $232", rBCross.takeHome, 232);
near("Detroit cross: eff 22.67%", rBCross.effRate, 68 / 300, 1e-6);
near("Detroit cross: after $620", rBCross.afterSpend, 620);
near("Detroit cross: top rate 20%", rBCross.topRate, 0.20);
near("Detroit cross: next tier $800", rBCross.nextTier.threshold, 800);
near("Detroit cross: need $180", rBCross.nextTier.needSpend, 180);
near("Detroit cross: next rate 15%", rBCross.nextTier.rateNext, 0.15);
var rBCrossTrip = MTU.compute(withP({ schedule: "tierB", starSitter: false, rate: rBCross.rateForTarget, units: 4, priorSpend: 320 }));
near("Detroit cross round trip: net $2,500", rBCrossTrip.netMonthly, 2500, 0.02);
var rBOfficial = MTU.compute(withP({ schedule: "tierB", starSitter: true, rate: 75, units: 8, priorSpend: 0 }));
near("Detroit first $600 booking: fee $160 (official example)", rBOfficial.fee, 160);
near("Detroit first $600 booking: keep $440", rBOfficial.takeHome, 440);
near("Detroit first $600 booking: top rate 20%", rBOfficial.topRate, 0.20);
near("Detroit first $600 booking: next tier $800", rBOfficial.nextTier.threshold, 800);
var rBRepeat = MTU.compute(withP({ schedule: "tierB", starSitter: true, rate: 75, units: 4, priorSpend: 1000 }));
near("Detroit Star prior $1,000: fee $40", rBRepeat.fee, 40);
near("Detroit Star prior $1,000: keep $260", rBRepeat.takeHome, 260);

/* --- 14. tier selected-row keys and band floors --- */
function keyFor(o) { return MTU.selectedRowKey(MTU.breakdown(withP(o))); }
ok("band floor standard 0", MTU.bandFloor("standard", 5000) === 0);
ok("band floor tierA $0", MTU.bandFloor("tierA", 0) === 0);
ok("band floor tierA $599", MTU.bandFloor("tierA", 599) === 0);
ok("band floor tierA $600", MTU.bandFloor("tierA", 600) === 600);
ok("band floor tierA $1199", MTU.bandFloor("tierA", 1199) === 600);
ok("band floor tierA $1200", MTU.bandFloor("tierA", 1200) === 1200);
ok("band floor tierB $399", MTU.bandFloor("tierB", 399) === 0);
ok("band floor tierB $400", MTU.bandFloor("tierB", 400) === 400);
ok("band floor tierB $800", MTU.bandFloor("tierB", 800) === 800);
ok("band floor tierB $1200", MTU.bandFloor("tierB", 1200) === 1200);
ok("selected standard", keyFor({}) === "standard");
ok("selected CA", keyFor({ schedule: "california" }) === "california");
ok("selected tierA new", keyFor({ schedule: "tierA", priorSpend: 0 }) === "tierA0");
ok("selected tierA $480", keyFor({ schedule: "tierA", priorSpend: 480 }) === "tierA0");
ok("selected tierA $600", keyFor({ schedule: "tierA", priorSpend: 600 }) === "tierA600");
ok("selected tierA $1200", keyFor({ schedule: "tierA", priorSpend: 1200 }) === "tierA1200");
ok("selected tierB new", keyFor({ schedule: "tierB", starSitter: true, priorSpend: 100 }) === "tierB0");
ok("selected tierB $400", keyFor({ schedule: "tierB", starSitter: true, priorSpend: 450 }) === "tierB400");
ok("selected tierB $800", keyFor({ schedule: "tierB", starSitter: true, priorSpend: 900 }) === "tierB800");
ok("selected tierB $1200 star", keyFor({ schedule: "tierB", starSitter: true, priorSpend: 1200 }) === "tierB1200star");
ok("selected tierB $1200 non-Star", keyFor({ schedule: "tierB", starSitter: false, priorSpend: 1500 }) === "tierB1200non");

/* --- 15. comparison rows --- */
var cmp = MTU.comparisonRows(withP({}));
ok("comparison has 10 rows", cmp.rows.length === 10);
ok("comparison one selected", cmp.rows.filter(function (x) { return x.isSelected; }).length === 1);
ok("comparison selected standard", cmp.selectedKey === "standard");
var byKey = {};
for (var ci = 0; ci < cmp.rows.length; ci++) byKey[cmp.rows[ci].key] = cmp.rows[ci];
near("cmp standard fee $60", byKey.standard.fee, 60);
near("cmp standard keep $240", byKey.standard.keep, 240);
near("cmp standard owner $333", byKey.standard.ownerTotal, 333);
near("cmp CA fee $0", byKey.california.fee, 0);
near("cmp CA keep $300", byKey.california.keep, 300);
near("cmp CA owner marketplace in list (rate 75×4): $19 per unit", byKey.california.ownerTotal, (300 + 19 * 4) * 1.11, 0.001);
near("cmp tierA0 fee $90", byKey.tierA0.fee, 90);
near("cmp tierA600 fee $45", byKey.tierA600.fee, 45);
near("cmp tierA1200 fee $30", byKey.tierA1200.fee, 30);
near("cmp tierB0 fee $90", byKey.tierB0.fee, 90);
near("cmp tierB400 fee $60", byKey.tierB400.fee, 60);
near("cmp tierB800 fee $45", byKey.tierB800.fee, 45);
near("cmp tierB1200star fee $30", byKey.tierB1200star.fee, 30);
near("cmp tierB1200non fee $45", byKey.tierB1200non.fee, 45);
near("cmp tierA600 keep $255", byKey.tierA600.keep, 255);
near("cmp tierB1200star keep $270", byKey.tierB1200star.keep, 270);
near("cmp tierB1200non keep $255", byKey.tierB1200non.keep, 255);
var cmpChi = MTU.comparisonRows(withP({ schedule: "tierA", priorSpend: 480 }));
ok("comparison selected tierA0 for $480 history", cmpChi.selectedKey === "tierA0");
var cmpStar = MTU.comparisonRows(withP({ schedule: "tierB", starSitter: true, priorSpend: 1300 }));
ok("comparison selected tierB1200star", cmpStar.selectedKey === "tierB1200star");
var cmpCa = MTU.comparisonRows(withP({ schedule: "california" }));
ok("comparison selected california", cmpCa.selectedKey === "california");

/* --- 16. spend ladder --- */
var spend = MTU.spendLadder(withP({ schedule: "tierB", starSitter: true, priorSpend: 1200 }));
ok("spend ladder has 8 rows", spend.length === 8);
ok("spend ladder levels", spend.map(function (x) { return x.prior; }).join(",") === "0,200,400,600,800,1000,1200,1500");
ok("spend ladder highlights current row", spend.filter(function (x) { return x.isCurrent; }).length === 1 && spend[6].isCurrent === true);
near("spend ladder tier A at $0 fee $90", spend[0].tierA.fee, 90);
near("spend ladder tier A at $600 fee $45", spend[3].tierA.fee, 45);
near("spend ladder tier A at $1200 fee $30", spend[6].tierA.fee, 30);
near("spend ladder tier B Star at $0 fee $90", spend[0].tierBStar.fee, 90);
near("spend ladder tier B Star at $400 fee $60", spend[2].tierBStar.fee, 60);
near("spend ladder tier B Star at $800 fee $45", spend[4].tierBStar.fee, 45);
near("spend ladder tier B Star at $1200 fee $30", spend[6].tierBStar.fee, 30);
near("spend ladder tier B non-Star at $1200 fee $45", spend[6].tierBNonStar.fee, 45);
near("spend ladder tier B non-Star keep $255", spend[6].tierBNonStar.keep, 255);
near("spend ladder tier B non-Star at $1500 fee $45", spend[7].tierBNonStar.fee, 45);
var spendStd = MTU.spendLadder(withP({}));
ok("spend ladder no highlight outside tiers", spendStd.filter(function (x) { return x.isCurrent; }).length === 0);

/* --- 17. booking ladder --- */
var lad = MTU.bookingLadder(withP({}));
ok("booking ladder has 11 rows", lad.length === 11);
ok("booking ladder levels", lad.map(function (x) { return x.subtotal; }).join(",") === "50,100,150,200,250,300,400,500,600,800,1000");
ok("booking ladder highlights $300", lad[5].isCurrent === true && lad.filter(function (x) { return x.isCurrent; }).length === 1);
near("ladder standard $50 fee $10", lad[0].fee, 10);
near("ladder standard $50 keep $40", lad[0].keep, 40);
near("ladder standard $50 owner $55.50", lad[0].ownerTotal, 55.5);
near("ladder standard $1000 fee $200", lad[10].fee, 200);
near("ladder standard $1000 keep per $100 $80", lad[10].keepPer100, 80);
var ladChi = MTU.bookingLadder(withP({ schedule: "tierA", priorSpend: 480 }));
near("ladder Chicago $50: fee $15 (30% band)", ladChi[0].fee, 15);
near("ladder Chicago $50: keep $35", ladChi[0].keep, 35);
near("ladder Chicago $200: fee $48 (split 120×30% + 80×15%)", ladChi[3].fee, 48);
near("ladder Chicago $200: keep $152", ladChi[3].keep, 152);
near("ladder Chicago $300: fee $63", ladChi[5].fee, 63);
ok("ladder Chicago $300 highlighted", ladChi[5].isCurrent === true);
var ladCa = MTU.bookingLadder(withP({ schedule: "california" }));
near("ladder CA $50: fee $0", ladCa[0].fee, 0);
near("ladder CA $50: keep $50", ladCa[0].keep, 50);
near("ladder CA $50: marketplace rounded 12.5→13, owner (50+13)×1.11", ladCa[0].ownerTotal, 63 * 1.11, 0.001);
near("ladder CA $100: marketplace $25, owner $138.75", ladCa[1].ownerTotal, 138.75);

/* --- 18. tips --- */
var rTip = MTU.compute(withP({ tips: 20 }));
near("tip $20 adds to withTip $260", rTip.withTip, 260);
near("tip monthly $160", rTip.monthlyTips, 160);
near("tip monthly keep $2,080", rTip.monthlyKeep, 2080);
near("tip does not change fee $60", rTip.fee, 60);
near("tip net $1,912", rTip.netMonthly, 2080 - 168);
near("tip contribution $254", rTip.contributionPerBooking, 254);
near("tip break-even 120/254", rTip.breakEvenBookings, 120 / 254, 1e-6);

/* --- 19. profile fee --- */
near("profile fee $0 → 0 bookings", MTU.compute(withP({ profileFee: 0 })).profileRecoverBookings, 0);
ok("profile fee unreachable when contribution <= 0", MTU.compute(withP({ rate: 0 })).profileRecoverBookings === null);

/* --- 20. warnings and clamps --- */
var rZeroRate = MTU.compute(withP({ rate: 0 }));
ok("zero rate warns", rZeroRate.warnings.indexOf("zero-rate") >= 0);
near("zero rate subtotal $0", rZeroRate.subtotal, 0);
ok("zero rate still gives a target rate", rZeroRate.warnings.indexOf("target-unreachable") < 0);
near("zero rate target rate $104.22", rZeroRate.rateForTarget, 104.21875, 0.0001);
var rZeroUnits = MTU.compute(withP({ units: 0 }));
ok("zero units warns", rZeroUnits.warnings.indexOf("zero-units") >= 0);
near("zero units subs 0", rZeroUnits.subtotal, 0);
ok("zero units target null", rZeroUnits.rateForTarget === null);
ok("zero units no zero-rate warning", rZeroUnits.warnings.indexOf("zero-rate") < 0);
var rNoBook = MTU.compute(withP({ bookingsPerMonth: 0 }));
ok("no bookings warns", rNoBook.warnings.indexOf("no-bookings") >= 0);
near("no bookings net = -fixed", rNoBook.netMonthly, -120);
ok("no bookings target null", rNoBook.rateForTarget === null);
ok("no bookings no loss warning at zero keep", rNoBook.warnings.indexOf("loss") < 0);
near("no bookings bookingsForTarget 2620/240", rNoBook.bookingsForTarget, 2620 / 240, 1e-6);
var rLoss = MTU.compute(withP({ fixedMonthly: 3000 }));
near("loss net 1920-3048 = -1128", rLoss.netMonthly, -1128);
near("loss no tax set-aside", rLoss.taxSetAside, 0);
ok("loss warns", rLoss.warnings.indexOf("loss") >= 0);
var rTax100 = MTU.compute(withP({ taxPct: 100 }));
near("100% tax: after tax $0", rTax100.netAfterTax, 0);
ok("100% tax warns", rTax100.warnings.indexOf("tax-100") >= 0);
var rClamp = MTU.compute(withP({ rate: -50, units: -2, priorSpend: -100, tips: -5, bookingsPerMonth: -3, costPerBooking: -1, fixedMonthly: -100, profileFee: -10, taxPct: -5, targetNet: -100 }));
near("negative rate clamps 0", rClamp.rate, 0);
near("negative units clamps 0", rClamp.units, 0);
near("negative prior clamps 0", rClamp.priorSpend, 0);
near("negative tips clamps 0", rClamp.tips, 0);
near("negative bookings clamps 0", rClamp.bookingsPerMonth, 0);
near("negative costs clamp 0", rClamp.monthlyCosts, 0);
near("negative tax clamps 0", rClamp.taxPct, 0);
near("negative target clamps 0", rClamp.targetNet, 0);
var rTax = MTU.compute(withP({ taxPct: 150 }));
near("tax over 100 clamps to 100", rTax.taxPct, 100);

/* --- 21. star flag only matters in Tier B at $1,200+ --- */
near("Star flag no effect in standard", MTU.compute(withP({ starSitter: true })).fee, MTU.compute(withP({})).fee);
near("Star flag no effect in tier A", MTU.compute(withP({ schedule: "tierA", starSitter: true })).fee, MTU.compute(withP({ schedule: "tierA", starSitter: false })).fee);
near("Star flag no effect in tier B below $1,200", MTU.compute(withP({ schedule: "tierB", starSitter: true, priorSpend: 800 })).fee, MTU.compute(withP({ schedule: "tierB", starSitter: false, priorSpend: 800 })).fee);
near("Star flag differs in tier B at $1,200", MTU.compute(withP({ schedule: "tierB", starSitter: true, priorSpend: 1200 })).fee, 30);

/* --- 22. unknown schedule fallback --- */
var rUnknown = MTU.compute(withP({ schedule: "texas" }));
ok("unknown schedule uses standard", rUnknown.schedule === "standard");
near("unknown schedule fee $60", rUnknown.fee, 60);

/* --- 23. subtotalForTakeHome solves directly --- */
near("solve standard $240 → $300", MTU.subtotalForTakeHome("standard", false, 0, 240), 300, 0.0001);
near("solve tier A prior $600 $255 → $300", MTU.subtotalForTakeHome("tierA", false, 600, 255), 300, 0.0001);
near("solve tier B non-Star prior $1200 $255 → $300", MTU.subtotalForTakeHome("tierB", false, 1200, 255), 300, 0.0001);
near("solve California $180 → $180", MTU.subtotalForTakeHome("california", false, 0, 180), 180, 0.0001);
near("solve $0 → $0", MTU.subtotalForTakeHome("standard", false, 0, 0), 0);
near("solve tier A first booking $333.50 (30% band)", MTU.subtotalForTakeHome("tierA", true, 0, 333.5), 333.5 / 0.7, 0.001);

/* --- 24. presets used on the page compute cleanly --- */
near("dropin preset: subtotal $50", MTU.compute(withP({ rate: 25, units: 2, bookingsPerMonth: 20, costPerBooking: 3, tips: 5, targetNet: 1500 })).subtotal, 50);
near("dropin preset: fee $10", MTU.compute(withP({ rate: 25, units: 2, bookingsPerMonth: 20, costPerBooking: 3, tips: 5 })).fee, 10);
near("dropin preset: keep $40", MTU.compute(withP({ rate: 25, units: 2, bookingsPerMonth: 20, costPerBooking: 3, tips: 5 })).takeHome, 40);
near("dropin preset: net $720", MTU.compute(withP({ rate: 25, units: 2, bookingsPerMonth: 20, costPerBooking: 3, fixedMonthly: 120, tips: 5 })).netMonthly, 720);
near("walk preset: subtotal $22", MTU.compute(withP({ rate: 22, units: 1, bookingsPerMonth: 40, costPerBooking: 2, fixedMonthly: 130, tips: 3 })).subtotal, 22);
near("walk preset: fee $4.40", MTU.compute(withP({ rate: 22, units: 1, bookingsPerMonth: 40, costPerBooking: 2, fixedMonthly: 130, tips: 3 })).fee, 4.4);
near("walk preset: net $614", MTU.compute(withP({ rate: 22, units: 1, bookingsPerMonth: 40, costPerBooking: 2, fixedMonthly: 130, tips: 3 })).netMonthly, 614);
near("boardWeek preset: subtotal $595", MTU.compute(withP({ rate: 85, units: 7, bookingsPerMonth: 4, costPerBooking: 12, fixedMonthly: 120, tips: 30 })).subtotal, 595);
near("boardWeek preset: fee $119", MTU.compute(withP({ rate: 85, units: 7, bookingsPerMonth: 4, costPerBooking: 12, fixedMonthly: 120, tips: 30 })).fee, 119);
near("boardWeek preset: net $1,856", MTU.compute(withP({ rate: 85, units: 7, bookingsPerMonth: 4, costPerBooking: 12, fixedMonthly: 120, tips: 30 })).netMonthly, 1856);
var presets = {
  seattleNew: { schedule: "tierA", starSitter: false, rate: 75, units: 4, priorSpend: 0 },
  chicagoCross: { schedule: "tierA", starSitter: false, rate: 75, units: 4, priorSpend: 480 },
  seattleRepeat: { schedule: "tierA", starSitter: false, rate: 75, units: 4, priorSpend: 1200 },
  detroitStar: { schedule: "tierB", starSitter: true, rate: 75, units: 4, priorSpend: 1200 },
  detroitNonStar: { schedule: "tierB", starSitter: false, rate: 75, units: 4, priorSpend: 1200 },
  detroitCross: { schedule: "tierB", starSitter: false, rate: 75, units: 4, priorSpend: 320 }
};
near("preset seattleNew keep $210", MTU.compute(withP(presets.seattleNew)).takeHome, 210);
near("preset chicagoCross keep $237", MTU.compute(withP(presets.chicagoCross)).takeHome, 237);
near("preset seattleRepeat keep $270", MTU.compute(withP(presets.seattleRepeat)).takeHome, 270);
near("preset detroitStar keep $270", MTU.compute(withP(presets.detroitStar)).takeHome, 270);
near("preset detroitNonStar keep $255", MTU.compute(withP(presets.detroitNonStar)).takeHome, 255);
near("preset detroitCross keep $232", MTU.compute(withP(presets.detroitCross)).takeHome, 232);
for (var pname in presets) {
  if (Object.prototype.hasOwnProperty.call(presets, pname)) {
    var pr = MTU.compute(withP(presets[pname]));
    ok("preset " + pname + " has no warnings", pr.warnings.length === 0, pr.warnings.join(","));
    ok("preset " + pname + " net is finite", isFinite(pr.netMonthly) && isFinite(pr.rateForTarget === null ? 0 : pr.rateForTarget));
  }
}

/* --- 25. invariants --- */
var rInv = MTU.compute(withP({ schedule: "tierB", starSitter: true, priorSpend: 450, tips: 15, taxPct: 20 }));
near("invariant: fee + take-home = subtotal", rInv.fee + rInv.takeHome, rInv.subtotal, 1e-9);
near("invariant: withTip = take-home + tips", rInv.withTip, rInv.takeHome + rInv.tips, 1e-9);
near("invariant: net = keep - costs", rInv.netMonthly, rInv.monthlyKeep - rInv.monthlyCosts, 1e-6);
near("invariant: costs = variable + fixed", rInv.monthlyCosts, rInv.variableCosts + rInv.fixedMonthly, 1e-9);
near("invariant: net after tax = net - set-aside", rInv.netAfterTax, rInv.netMonthly - rInv.taxSetAside, 1e-9);
near("invariant: monthly keep = take-home x bookings + tips x bookings", rInv.monthlyKeep, rInv.monthlyTakeHome + rInv.monthlyTips, 1e-9);
near("invariant: monthly fee = fee x bookings", rInv.monthlyFee, rInv.fee * rInv.bookingsPerMonth, 1e-9);
near("invariant: monthly subtotal = fee + take-home monthly", rInv.monthlySubtotal, rInv.monthlyFee + rInv.monthlyTakeHome, 1e-9);
near("invariant: owner total = list + booking fee", rInv.ownerTotal, rInv.ownerList + rInv.ownerBookingFee, 1e-9);
near("invariant: owner booking fee = 11% of list", rInv.ownerBookingFee, rInv.ownerList * 0.11, 1e-9);
near("invariant: contribution = take-home + tips - cost", rInv.contributionPerBooking, rInv.takeHome + rInv.tips - rInv.costPerBooking, 1e-9);
near("invariant: annual after tax = 12 x monthly", rInv.annualAfterTax, rInv.netAfterTax * 12, 1e-6);
near("invariant: take-home per unit x units = take-home", rInv.takeHomePerUnit * rInv.units, rInv.takeHome, 1e-9);
near("invariant: tier fee equals feeParts sum", MTU.feeFor("tierB", true, 450, 300), (function () {
  var ps = MTU.feeParts("tierB", true, 450, 300), s = 0;
  for (var i = 0; i < ps.length; i++) s += ps[i].fee;
  return s;
})(), 1e-9);
var rInv2 = MTU.compute(withP({ schedule: "california", rate: 50, units: 2 }));
near("invariant CA: marketplace = per-unit rounded x units", rInv2.ownerMarketplace, Math.round(0.25 * 50) * 2);
near("invariant CA: list = subtotal + marketplace", rInv2.ownerList, rInv2.subtotal + rInv2.ownerMarketplace, 1e-9);
near("invariant CA: fee + take-home = subtotal", rInv2.fee + rInv2.takeHome, rInv2.subtotal, 1e-9);

JSON.stringify({ pass: pass, fails: fails });

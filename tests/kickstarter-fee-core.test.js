// Unit tests for the Kickstarter fee & net funding calculator core (no DOM, no Node APIs).
// Built and run by tests/run_kickstarter_tests.py with QuickJS:
//   python3 tests/run_kickstarter_tests.py
// The calculation core is extracted from kickstarter-fee-calculator.html between
// its "pure calculation core" markers, so the tests always exercise the
// shipped code.

var MT = window.MTKICK;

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
  country: "us", avgPledge: 35, shipping: 5, backers: 250, microBackers: 10, microPledge: 5,
  rewardCost: 15, goal: 10000, taxPct: 0, netTarget: 10000
};
function withP(o) {
  var q = {}, k;
  for (k in D) { if (Object.prototype.hasOwnProperty.call(D, k)) q[k] = D[k]; }
  for (k in o) { if (Object.prototype.hasOwnProperty.call(o, k)) q[k] = o[k]; }
  return q;
}

/* --- 1. schedule constants (kickstarter.com/help/fees, read 31 Dec 2026) --- */
ok("platform fee 5%", MT.constants.platformRate === 0.05);
ok("13 countries", MT.countryOrder.length === 13);
ok("country order", MT.countryOrder.join(",") === "us,uk,ca,au,eu,ch,jp,sg,hk,nz,mx,se,pl");
ok("us 3%", MT.countries.us.rate === 0.03);
ok("us fixed $0.30", MT.countries.us.fixed === 0.30);
ok("us micro 5%", MT.countries.us.microRate === 0.05);
ok("us micro fixed $0.08", MT.countries.us.microFixed === 0.08);
ok("us micro threshold $10", MT.countries.us.microThreshold === 10);
ok("uk fixed £0.30", MT.countries.uk.fixed === 0.30);
ok("uk micro fixed £0.08", MT.countries.uk.microFixed === 0.08);
ok("ca fixed CA$0.40", MT.countries.ca.fixed === 0.40);
ok("ca micro fixed CA$0.10", MT.countries.ca.microFixed === 0.10);
ok("au fixed AU$0.45", MT.countries.au.fixed === 0.45);
ok("au micro fixed AU$0.12", MT.countries.au.microFixed === 0.12);
ok("eu fixed €0.30", MT.countries.eu.fixed === 0.30);
ok("eu micro fixed €0.08", MT.countries.eu.microFixed === 0.08);
ok("ch fixed CHF 0.30", MT.countries.ch.fixed === 0.30);
ok("jp rate 4.5%", MT.countries.jp.rate === 0.045);
ok("jp no fixed fee", MT.countries.jp.fixed === 0);
ok("jp no micro rate", MT.countries.jp.microRate === null);
ok("jp no micro threshold", MT.countries.jp.microThreshold === null);
ok("jp zero decimals", MT.countries.jp.decimals === 0);
ok("sg rate 4%", MT.countries.sg.rate === 0.04);
ok("sg fixed S$0.40", MT.countries.sg.fixed === 0.40);
ok("sg micro fixed S$0.10", MT.countries.sg.microFixed === 0.10);
ok("hk rate 4%", MT.countries.hk.rate === 0.04);
ok("hk fixed HK$2.50", MT.countries.hk.fixed === 2.50);
ok("hk micro fixed HK$1.25", MT.countries.hk.microFixed === 1.25);
ok("hk micro threshold HK$100", MT.countries.hk.microThreshold === 100);
ok("nz fixed NZ$0.50", MT.countries.nz.fixed === 0.50);
ok("nz micro fixed NZ$0.12", MT.countries.nz.microFixed === 0.12);
ok("mx rate 4%", MT.countries.mx.rate === 0.04);
ok("mx fixed MX$6.50", MT.countries.mx.fixed === 6.50);
ok("mx micro fixed MX$3.50", MT.countries.mx.microFixed === 3.50);
ok("mx micro threshold MX$100", MT.countries.mx.microThreshold === 100);
ok("se fixed SEK 3.50", MT.countries.se.fixed === 3.50);
ok("se micro fixed SEK 1.50", MT.countries.se.microFixed === 1.50);
ok("se micro threshold SEK 100", MT.countries.se.microThreshold === 100);
ok("pl fixed PLN 1.20", MT.countries.pl.fixed === 1.20);
ok("pl micro fixed PLN 0.40", MT.countries.pl.microFixed === 0.40);
ok("pl micro threshold PLN 30", MT.countries.pl.microThreshold === 30);
ok("unknown country falls back to us", MT.countryFor("zz").id === "us");
ok("missing country falls back to us", MT.countryFor(undefined).id === "us");

/* --- 2. processingFor: standard and micropledge rates --- */
var US = MT.countries.us, JP = MT.countries.jp, HK = MT.countries.hk, PL = MT.countries.pl, MX = MT.countries.mx, SE = MT.countries.se;
near("us $40 processing", MT.processingFor(40, US), 1.50, 1e-9);
near("us $10 processing (standard rate at the line)", MT.processingFor(10, US), 0.60, 1e-9);
near("us $9.99 processing (micro)", MT.processingFor(9.99, US), 0.5795, 1e-9);
near("us $5 processing (micro)", MT.processingFor(5, US), 0.33, 1e-9);
near("us $3 processing (micro)", MT.processingFor(3, US), 0.23, 1e-9);
near("us $0 processing (micro fixed only)", MT.processingFor(0, US), 0.08, 1e-9);
near("us $500 processing", MT.processingFor(500, US), 15.30, 1e-9);
near("uk $40 processing", MT.processingFor(40, MT.countries.uk), 1.50, 1e-9);
near("ca $40 processing", MT.processingFor(40, MT.countries.ca), 1.60, 1e-9);
near("au $40 processing", MT.processingFor(40, MT.countries.au), 1.65, 1e-9);
near("eu $40 processing", MT.processingFor(40, MT.countries.eu), 1.50, 1e-9);
near("ch $40 processing", MT.processingFor(40, MT.countries.ch), 1.50, 1e-9);
near("jp ¥40 processing (flat 4.5%, no fixed)", MT.processingFor(40, JP), 1.80, 1e-9);
near("jp ¥3,500 processing", MT.processingFor(3500, JP), 157.50, 1e-9);
near("jp ¥500 processing", MT.processingFor(500, JP), 22.50, 1e-9);
near("sg $40 processing", MT.processingFor(40, MT.countries.sg), 2.00, 1e-9);
near("sg $5 processing (micro)", MT.processingFor(5, MT.countries.sg), 0.35, 1e-9);
near("hk HK$40 processing (under HK$100: micro)", MT.processingFor(40, HK), 3.25, 1e-9);
near("hk HK$90 processing (micro)", MT.processingFor(90, HK), 5.75, 1e-9);
near("hk HK$100 processing (standard at the line)", MT.processingFor(100, HK), 6.50, 1e-9);
near("nz $40 processing", MT.processingFor(40, MT.countries.nz), 1.70, 1e-9);
near("mx MX$40 processing (under MX$100: micro)", MT.processingFor(40, MX), 5.50, 1e-9);
near("mx MX$100 processing (standard at the line)", MT.processingFor(100, MX), 10.50, 1e-9);
near("se SEK 40 processing (micro)", MT.processingFor(40, SE), 3.50, 1e-9);
near("se SEK 100 processing (standard at the line)", MT.processingFor(100, SE), 6.50, 1e-9);
near("pl PLN 29 processing (micro)", MT.processingFor(29, PL), 1.85, 1e-9);
near("pl PLN 30 processing (standard at the line)", MT.processingFor(30, PL), 2.10, 1e-9);
ok("us $9.99 is micro", MT.isMicroPledge(9.99, US) === true);
ok("us $10 is not micro", MT.isMicroPledge(10, US) === false);
ok("jp never micro", MT.isMicroPledge(5, JP) === false);
ok("hk $99 is micro", MT.isMicroPledge(99, HK) === true);
ok("hk $100 is not micro", MT.isMicroPledge(100, HK) === false);
ok("negative amount clamps to fixed fee", MT.processingFor(-5, US) === 0.08);

/* --- 3. default campaign breakdown ($35 + $5, 250 backers, 10 micro at $5) --- */
var b = MT.breakdown(D);
ok("default funded", b.funded === true);
near("default per-backer pledge 40", b.perBacker, 40, 1e-9);
near("default regular raised 10000", b.regularRaised, 10000, 1e-9);
near("default micro raised 50", b.microRaised, 50, 1e-9);
near("default total raised 10050", b.totalRaised, 10050, 1e-9);
near("default platform fee 502.50", b.platformFee, 502.50, 1e-9);
near("default regular processing 375.00", b.procRegular, 375.00, 1e-9);
near("default micro processing 3.30", b.procMicro, 3.30, 1e-9);
near("default processing total 378.30", b.processingFee, 378.30, 1e-9);
near("default total fees 880.80", b.totalFees, 880.80, 1e-9);
near("default net funding 9169.20", b.netFunding, 9169.20, 1e-9);
near("default net = raised - fees", b.netFunding, b.totalRaised - b.totalFees, 1e-9);
near("default fee rate 8.764%", b.feeRate * 100, 8.7641791044, 1e-6);
near("default keep rate 91.236%", b.keepRate * 100, 91.2358208955, 1e-6);
near("default reward costs 3750", b.rewardCosts, 3750, 1e-9);
near("default profit 5419.20", b.profit, 5419.20, 1e-9);
near("default margin 53.922%", b.margin * 100, 53.9223880597, 1e-6);
near("default total backers 260", b.totalBackers, 260, 1e-9);
near("default avg raised per backer", b.avgPerBacker, 10050 / 260, 1e-9);
near("default avg net per backer", b.netPerBacker, 9169.20 / 260, 1e-9);
near("default break-even total pledge 16.6304", b.breakEvenPerBacker, 15.30 / 0.92, 1e-9);
near("default break-even reward pledge 11.6304", b.breakEvenReward, 15.30 / 0.92 - 5, 1e-9);
ok("default regular not flagged micro", b.regularIsMicro === false);
ok("default micro is micro", b.microIsStandard === false);
near("default shortfall 0", b.shortfall, 0, 1e-9);

/* --- 4. default compute: targets, goal and warnings --- */
var c = MT.compute(D);
ok("default no warnings", c.warnings.length === 0, c.warnings.join(","));
near("default raise for 10000 net", c.raiseForTarget, 10000 / (9169.20 / 10050), 1e-6);
near("default raise for target 10960.61", c.raiseForTarget, 10960.607, 0.01);
ok("default goal for target 10961", c.goalForTarget === 10961, String(c.goalForTarget));
ok("default backers for target 284", c.backersForTarget === 284, String(c.backersForTarget));
ok("default backers for goal 259", c.backersForGoal === 259, String(c.backersForGoal));
near("raise for target keeps the target", c.raiseForTarget * c.keepRate, 10000, 1e-6);
ok("zero net target gives zero raise", MT.compute(withP({ netTarget: 0 })).raiseForTarget === 0);
ok("zero net target gives zero goal", MT.compute(withP({ netTarget: 0 })).goalForTarget === 0);
ok("zero net target gives zero backers", MT.compute(withP({ netTarget: 0 })).backersForTarget === 0);

/* --- 5. all-or-nothing --- */
var miss = MT.compute(withP({ goal: 12000 }));
ok("miss: not funded", miss.funded === false);
near("miss: shortfall 1950", miss.shortfall, 1950, 1e-9);
near("miss: fees still shown as if funded", miss.totalFees, 880.80, 1e-9);
ok("miss: warning not-funded", has(miss.warnings, "not-funded"), miss.warnings.join(","));
var exact = MT.compute(withP({ goal: 10050 }));
ok("goal exactly met counts as funded", exact.funded === true);
ok("one cent over goal still funded", MT.compute(withP({ goal: 10050.01 })).funded === false);
var zeroGoal = MT.compute(withP({ goal: 0 }));
ok("goal 0 is funded", zeroGoal.funded === true);
ok("goal 0 needs 0 backers", zeroGoal.backersForGoal === 0);
ok("goal 0 backers for goal is 0", zeroGoal.backersForGoal === 0);
ok("default goal met over 50", c.totalRaised - c.goal === 50);
var empty = MT.compute(withP({ backers: 0, microBackers: 0 }));
ok("no backers: no fees", empty.totalFees === 0);
ok("no backers: no net", empty.netFunding === 0);
ok("no backers: not funded", empty.funded === false);
ok("no backers: warnings include no-backers", has(empty.warnings, "no-backers"), empty.warnings.join(","));
ok("no backers: goal unreachable", empty.backersForGoal === null);
ok("no backers: target unreachable", empty.raiseForTarget === null);

/* --- 6. micropledge rules and warnings --- */
var smallRegular = MT.compute(withP({ avgPledge: 2, shipping: 1 }));
ok("small regular flagged as micro", smallRegular.regularIsMicro === true);
ok("small regular warning present", has(smallRegular.warnings, "regular-below-threshold"), smallRegular.warnings.join(","));
near("small regular processing uses micro rate", smallRegular.procRegular, 250 * (0.05 * 3 + 0.08), 1e-9);
near("small regular raised 750", smallRegular.totalRaised, 250 * 3 + 50, 1e-9);
var bigMicro = MT.compute(withP({ microPledge: 12 }));
ok("micro pledge at/above line is standard", bigMicro.microIsStandard === true);
ok("micro above threshold warning", has(bigMicro.warnings, "micro-above-threshold"), bigMicro.warnings.join(","));
near("micro above threshold charged standard", bigMicro.procMicro, 10 * (0.03 * 12 + 0.30), 1e-9);
var zeroMicro = MT.compute(withP({ microPledge: 0 }));
ok("zero micro pledge warning", has(zeroMicro.warnings, "micro-zero"), zeroMicro.warnings.join(","));
near("zero micro pledge still pays micro fixed", zeroMicro.procMicro, 10 * 0.08, 1e-9);
near("zero micro pledge raises 40 less", zeroMicro.totalRaised, 10000, 1e-9);
var atThresholdMicro = MT.compute(withP({ microPledge: 10 }));
ok("micro pledge exactly at $10 is standard", atThresholdMicro.microIsStandard === true);
near("micro pledge exactly $10 processing", atThresholdMicro.procMicro, 10 * 0.60, 1e-9);

/* --- 7. tax set-aside --- */
var taxed = MT.compute(withP({ taxPct: 25 }));
near("tax 25% set aside 1354.80", taxed.taxSetAside, 5419.20 * 0.25, 1e-6);
near("tax 25% after tax 4064.40", taxed.profitAfterTax, 5419.20 * 0.75, 1e-6);
near("tax does not change net funding", taxed.netFunding, 9169.20, 1e-9);
var loss = MT.compute(withP({ rewardCost: 40 }));
ok("loss flagged", has(loss.warnings, "loss"), loss.warnings.join(","));
near("loss not taxed", loss.taxSetAside, 0, 1e-9);
near("loss profit negative", loss.profit, 9169.20 - 10000, 1e-9);
var tax100 = MT.compute(withP({ taxPct: 150 }));
ok("tax clamped to 100%", tax100.taxPct === 100);
ok("tax 100 warning", has(tax100.warnings, "tax-100"), tax100.warnings.join(","));
near("tax 100 leaves zero", tax100.profitAfterTax, 0, 1e-9);

/* --- 8. reward cost zero and break-even --- */
var freeReward = MT.breakdown(withP({ rewardCost: 0 }));
near("zero reward cost break-even pledge", freeReward.breakEvenPerBacker, 0.30 / 0.92, 1e-9);
near("zero reward cost break-even reward clamps at 0", freeReward.breakEvenReward, 0, 1e-9);
var expensiveShip = MT.breakdown(withP({ shipping: 20 }));
near("break-even total pledge ignores shipping", expensiveShip.breakEvenPerBacker, 15.30 / 0.92, 1e-9);
near("break-even reward falls to 0 when shipping covers it", expensiveShip.breakEvenReward, 0, 1e-9);

/* --- 9. pledge ladder (US) --- */
var lad = MT.pledgeLadder(D);
ok("us ladder has 13 rows", lad.length === 13, String(lad.length));
ok("us ladder includes the $40 current pledge", lad.some(function (x) { return x.amount === 40 && x.isCurrent; }));
ok("us ladder current row unique", (function () { var n = 0; for (var i = 0; i < lad.length; i++) if (lad[i].isCurrent) n++; return n === 1; })());
ok("us ladder sorted", (function () { for (var i = 1; i < lad.length; i++) if (lad[i].amount < lad[i - 1].amount) return false; return true; })());
var l9 = null, l10 = null, l5 = null, l40 = null;
for (var i = 0; i < lad.length; i++) {
  if (lad[i].amount === 9) l9 = lad[i];
  if (lad[i].amount === 10) l10 = lad[i];
  if (lad[i].amount === 5) l5 = lad[i];
  if (lad[i].amount === 40) l40 = lad[i];
}
ok("$9 is micro", l9.isMicro === true);
ok("$10 is standard", l10.isMicro === false);
ok("$5 is micro", l5.isMicro === true);
ok("$40 is standard", l40.isMicro === false);
near("$9 processing 0.53", l9.processingFee, 0.53, 1e-9);
near("$10 processing 0.60", l10.processingFee, 0.60, 1e-9);
near("$10 fee rate 11%", l10.feeRate * 100, 11, 1e-9);
near("$9 fee rate 10.888%", l9.feeRate * 100, 10.8888888889, 1e-6);
near("$5 net 4.42", l5.net, 4.42, 1e-9);
near("$5 platform fee 0.25", l5.platformFee, 0.25, 1e-9);
near("$5 keep rate 88.4%", l5.keepRate * 100, 88.4, 1e-6);
near("$40 processing 1.50", l40.processingFee, 1.50, 1e-9);
near("$40 platform fee 2.00", l40.platformFee, 2.00, 1e-9);
near("$40 net 36.50", l40.net, 36.50, 1e-9);
near("$40 keep rate 91.25%", l40.keepRate * 100, 91.25, 1e-6);
for (var j = 0; j < lad.length; j++) {
  ok("ladder row " + lad[j].amount + " net = amount - fees", Math.abs(lad[j].net - (lad[j].amount - lad[j].totalFees)) < 1e-9);
}
var ladCustom = MT.pledgeLadder(withP({ avgPledge: 31.50, shipping: 2 }));
ok("custom pledge 33.50 added to ladder", ladCustom.some(function (x) { return x.amount === 33.5 && x.isCurrent; }));
var ladZero = MT.pledgeLadder(withP({ avgPledge: 0, shipping: 0 }));
ok("zero pledge ladder has no current row", ladZero.every(function (x) { return !x.isCurrent; }));

/* --- 10. pledge ladder in other schedules --- */
var ladJp = MT.pledgeLadder(withP({ country: "jp", avgPledge: 3000, shipping: 500 }));
ok("jp ladder has no micro rows", ladJp.every(function (x) { return x.isMicro === false; }));
ok("jp ladder includes ¥3,500 current pledge", ladJp.some(function (x) { return x.amount === 3500 && x.isCurrent; }));
var ljp = null;
for (var k = 0; k < ladJp.length; k++) if (ladJp[k].amount === 3500) ljp = ladJp[k];
near("jp ¥3,500 processing 157.50", ljp.processingFee, 157.50, 1e-9);
near("jp ¥3,500 platform 175", ljp.platformFee, 175, 1e-9);
near("jp ¥3,500 net 3167.50", ljp.net, 3167.50, 1e-9);
var ladHk = MT.pledgeLadder(withP({ country: "hk", avgPledge: 280, shipping: 40 }));
ok("hk ladder includes HK$100 threshold row", ladHk.some(function (x) { return x.amount === 100; }));
var lh100 = null, lh99 = null;
for (var h = 0; h < ladHk.length; h++) { if (ladHk[h].amount === 100) lh100 = ladHk[h]; if (ladHk[h].amount === 75) lh99 = ladHk[h]; }
ok("hk HK$100 standard", lh100.isMicro === false);
ok("hk HK$75 micro", lh99.isMicro === true);
near("hk HK$100 processing 6.50", lh100.processingFee, 6.50, 1e-9);
near("hk HK$75 processing 5.00", lh99.processingFee, 5.00, 1e-9);
var ladPl = MT.pledgeLadder(withP({ country: "pl" }));
ok("pl ladder includes PLN 30 threshold row", ladPl.some(function (x) { return x.amount === 30; }));

/* --- 11. country comparison --- */
var cmp = MT.countryComparison(D);
ok("comparison has 13 rows", cmp.length === 13);
ok("comparison marks selected country", cmp[0].isSelected === true && cmp[1].isSelected === false);
near("us comparison processing regular 1.50", cmp[0].processingRegular, 1.50, 1e-9);
near("us comparison processing micro 0.33", cmp[0].processingMicro, 0.33, 1e-9);
near("us comparison net 9169.20", cmp[0].netFunding, 9169.20, 1e-9);
near("ca comparison processing regular 1.60", cmp[2].processingRegular, 1.60, 1e-9);
near("au comparison processing regular 1.65", cmp[3].processingRegular, 1.65, 1e-9);
near("jp comparison processing regular 1.80", cmp[6].processingRegular, 1.80, 1e-9);
near("jp comparison processing micro 0.225", cmp[6].processingMicro, 0.225, 1e-9);
near("sg comparison processing regular 2.00", cmp[7].processingRegular, 2.00, 1e-9);
near("hk comparison processing regular 3.25 (under HK$100)", cmp[8].processingRegular, 3.25, 1e-9);
near("mx comparison processing regular 5.50 (under MX$100)", cmp[10].processingRegular, 5.50, 1e-9);
near("se comparison processing regular 3.50 (under SEK 100)", cmp[11].processingRegular, 3.50, 1e-9);
near("pl comparison processing regular 2.40 (40 ≥ PLN 30)", cmp[12].processingRegular, 2.40, 1e-9);
ok("comparison platform fee is the same everywhere", (function () {
  for (var i = 1; i < cmp.length; i++) if (Math.abs(cmp[i].platformFee - cmp[0].platformFee) > 1e-9) return false;
  return true;
})());
ok("comparison fees = platform + processing", (function () {
  for (var i = 0; i < cmp.length; i++) if (Math.abs(cmp[i].totalFees - (cmp[i].platformFee + cmp[i].processingFee)) > 1e-9) return false;
  return true;
})());
var cmpUk = MT.countryComparison(withP({ country: "uk" }));
ok("comparison marks uk when uk selected", cmpUk[1].isSelected === true && cmpUk[0].isSelected === false);
near("uk selected campaign net same as us at $40", cmpUk[1].netFunding, 9169.20, 1e-9);

/* --- 12. country presets --- */
var jp = MT.compute(withP({ country: "jp", avgPledge: 3000, shipping: 500, backers: 290, microBackers: 10, microPledge: 500, rewardCost: 1500, goal: 1000000, netTarget: 1000000 }));
ok("jp preset funded", jp.funded === true);
ok("jp preset no warnings", jp.warnings.length === 0, jp.warnings.join(","));
near("jp raised 1020000", jp.totalRaised, 1020000, 1e-6);
near("jp platform 51000", jp.platformFee, 51000, 1e-6);
near("jp proc regular 45675", jp.procRegular, 45675, 1e-6);
near("jp proc micro 225", jp.procMicro, 225, 1e-6);
near("jp total fees 96900", jp.totalFees, 96900, 1e-6);
near("jp net 923100", jp.netFunding, 923100, 1e-6);
near("jp profit 488100", jp.profit, 488100, 1e-6);
ok("jp break-even pledge rounds to whole yen", Math.abs(jp.breakEvenPerBacker - 1657.46) < 0.01, String(jp.breakEvenPerBacker));
var hk = MT.compute(withP({ country: "hk", avgPledge: 280, shipping: 40, backers: 250, microBackers: 10, microPledge: 50, rewardCost: 120, goal: 80000, netTarget: 60000 }));
ok("hk preset funded", hk.funded === true);
near("hk raised 80500", hk.totalRaised, 80500, 1e-6);
near("hk platform 4025", hk.platformFee, 4025, 1e-6);
near("hk proc regular 3825", hk.procRegular, 3825, 1e-6);
near("hk proc micro 37.50", hk.procMicro, 37.5, 1e-6);
near("hk net 72612.50", hk.netFunding, 72612.5, 1e-6);
ok("hk backers for target 215", hk.backersForTarget === 215, String(hk.backersForTarget));
var uk = MT.compute(withP({ country: "uk" }));
near("uk default net equals us default net", uk.netFunding, 9169.20, 1e-9);
var ca = MT.compute(withP({ country: "ca" }));
near("ca default processing 400", ca.processingFee, 250 * 1.60 + 10 * 0.35, 1e-9);
near("ca default net 9144.00", ca.netFunding, 10050 - 502.50 - (250 * 1.60 + 10 * 0.35), 1e-9);
var au = MT.compute(withP({ country: "au" }));
near("au default processing", au.processingFee, 250 * 1.65 + 10 * 0.37, 1e-9);

/* --- 13. presets from the page --- */
var zine = MT.compute(withP({ avgPledge: 15, shipping: 3, backers: 120, microBackers: 40, microPledge: 5, rewardCost: 6, goal: 1500, netTarget: 1500 }));
near("zine raised 2360", zine.totalRaised, 2360, 1e-9);
near("zine fees 232", zine.totalFees, 232, 1e-9);
near("zine net 2128", zine.netFunding, 2128, 1e-9);
near("zine profit 1408", zine.profit, 1408, 1e-9);
var board = MT.compute(withP({ avgPledge: 65, shipping: 12, backers: 800, microBackers: 20, microPledge: 5, rewardCost: 22, goal: 40000, netTarget: 40000 }));
near("board raised 61700", board.totalRaised, 61700, 1e-9);
near("board fees 5179.60", board.totalFees, 5179.60, 1e-9);
near("board net 56520.40", board.netFunding, 56520.40, 1e-9);
near("board profit 38920.40", board.profit, 38920.40, 1e-9);
ok("board funded", board.funded === true);
var digital = MT.compute(withP({ avgPledge: 25, shipping: 0, backers: 500, microBackers: 0, microPledge: 0, rewardCost: 2, goal: 10000, netTarget: 10000 }));
near("digital raised 12500", digital.totalRaised, 12500, 1e-9);
near("digital fees 1150", digital.totalFees, 1150, 1e-9);
near("digital net 11350", digital.netFunding, 11350, 1e-9);
near("digital profit 10350", digital.profit, 10350, 1e-9);
var microHeavy = MT.compute(withP({ avgPledge: 25, shipping: 0, backers: 300, microBackers: 200, microPledge: 5, rewardCost: 5, goal: 8000, netTarget: 8000 }));
near("micro-heavy raised 8500", microHeavy.totalRaised, 8500, 1e-9);
near("micro-heavy fees 806", microHeavy.totalFees, 806, 1e-9);
near("micro-heavy net 7694", microHeavy.netFunding, 7694, 1e-9);
near("micro-heavy profit 6194", microHeavy.profit, 6194, 1e-9);

/* --- 14. scaling and identities --- */
var dbl = MT.compute(withP({ backers: 500, microBackers: 20 }));
near("doubling backers doubles funds raised", dbl.totalRaised, 20100, 1e-9);
near("doubling backers doubles platform fee", dbl.platformFee, 1005, 1e-9);
near("doubling backers doubles processing", dbl.processingFee, 756.60, 1e-9);
near("doubling backers doubles profit", dbl.profit, 10838.40, 1e-9);
near("doubling backers keeps keep rate", dbl.keepRate, c.keepRate, 1e-12);
near("net funding = raised - platform - processing", c.netFunding, c.totalRaised - c.platformFee - c.processingFee, 1e-9);
near("profit = net - reward costs", c.profit, c.netFunding - c.rewardCosts, 1e-9);
near("fee rate + keep rate = 1", c.feeRate + c.keepRate, 1, 1e-12);
near("platform fee always 5% of funds raised", c.platformFee, c.totalRaised * 0.05, 1e-9);

/* --- 15. clamps and degenerate inputs --- */
var neg = MT.breakdown(withP({ avgPledge: -10, shipping: -2, backers: -5, microBackers: -1, microPledge: -3, rewardCost: -4, goal: -100, taxPct: -20, netTarget: -50 }));
near("negative inputs clamp to zero", neg.totalRaised, 0, 1e-9);
near("negative goal clamps to 0", neg.goal, 0, 1e-9);
near("negative tax clamps to 0", neg.taxPct, 0, 1e-9);
var nan = MT.breakdown(withP({ avgPledge: NaN, shipping: undefined, backers: NaN, microBackers: NaN, microPledge: undefined }));
near("NaN inputs become zero", nan.totalRaised, 0, 1e-9);
near("NaN inputs give zero fees", nan.totalFees, 0, 1e-9);

/* --- summary --- */
JSON.stringify({ pass: pass, fails: fails });

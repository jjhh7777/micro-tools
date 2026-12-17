// Unit tests for the SCHD dividend calculator core (no DOM, no Node APIs).
// Built and run by tests/run_schd_tests.py with QuickJS:
//   python3 tests/run_schd_tests.py
// The calculation core is extracted from schd-dividend-calculator.html between
// its "pure calculation core" markers, so the tests always exercise the
// shipped code.

var MT = window.MTSchd;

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
  price: 33.19, shares: 100, dps: 1.06, divGrowth: 5, priceGrowth: 3,
  monthly: 500, years: 20, drip: true, targetMonthly: 1000
};

/* --- 1. default scenario, checked against a standalone QuickJS run --- */
var d = MT.compute(D);
near("current yield 3.194%", d.currentYield * 100, 3.1937, 0.001);
near("initial annual income 106", d.initialIncome, 106);
near("initial quarterly 26.50", d.initialQuarterly, 26.50);
near("total contributed 123,319", d.totalContributed, 123319);
near("shares end 4,661.91", d.sharesEnd, 4661.9104, 0.01);
near("shares from contributions 2,770.20", d.sharesFromContrib, 2770.1957, 0.01);
near("shares from DRIP 1,791.71", d.sharesFromDrip, 1791.7147, 0.01);
near("final price 59.94", d.finalPrice, 59.9448, 0.01);
near("portfolio value 279,457", d.portfolioValue, 279457.44, 0.5);
near("cumulative dividends 88,938", d.totalDividends, 88938.40, 0.5);
near("year-20 dividends 12,035", d.finalYearDividends, 12034.54, 0.5);
near("forward annual income 13,112", d.forwardAnnualIncome, 13111.60, 0.5);
near("forward monthly income 1,093", d.forwardMonthlyIncome, 1092.63, 0.1);
near("yield on cost 10.63%", d.yieldOnCost * 100, 10.632, 0.01);
near("total return 156,138", d.totalReturn, 156138.44, 0.5);
near("return percent 126.6%", d.returnPct * 100, 126.613, 0.02);
near("portfolio needed 375,736 at today's yield", d.portfolioNeeded, 375735.85, 0.5);
ok("years to $1,000/mo target is 20", d.yearsToTarget === 20, String(d.yearsToTarget));
near("year-1 dividends 228.00", d.rows[0].annualDividend, 228.00, 0.05);
near("year-10 dividends 3,249", d.rows[9].annualDividend, 3249.07, 0.1);
near("year-10 shares 2,075.31", d.rows[9].shares, 2075.31, 0.01);
near("year-10 yield on cost 5.66%", d.rows[9].yieldOnCost * 100, 5.66, 0.01);
ok("20 yearly rows", d.rows.length === 20, String(d.rows.length));
ok("cash dividends are zero when DRIP is on", d.cashDividends === 0);

/* --- 2. zero growth, DRIP on: closed-form (1 + 0.025)^4 per year --- */
var z1 = MT.compute({ price: 10, shares: 100, dps: 1, divGrowth: 0, priceGrowth: 0,
                      monthly: 0, years: 1, drip: true, targetMonthly: 0 });
near("1 yr DRIP shares = 100 * 1.025^4 = 110.3813", z1.sharesEnd, 110.3812890625, 0.00001);
near("1 yr dividends = 103.8129", z1.totalDividends, 103.812890625, 0.00001);
near("portfolio = shares * $10", z1.portfolioValue, 1103.812890625, 0.0001);
near("total return = dividends reinvested", z1.totalReturn, 103.812890625, 0.0001);
var z2 = MT.compute({ price: 10, shares: 100, dps: 1, divGrowth: 0, priceGrowth: 0,
                      monthly: 0, years: 2, drip: true, targetMonthly: 0 });
near("2 yr DRIP shares = 100 * 1.025^8 = 121.8403", z2.sharesEnd, 121.8403, 0.0002);

/* --- 3. zero growth, DRIP off: shares stay 100, dividends are cash --- */
var zc = MT.compute({ price: 10, shares: 100, dps: 1, divGrowth: 0, priceGrowth: 0,
                      monthly: 0, years: 1, drip: false, targetMonthly: 0 });
ok("DRIP off: shares stay 100", zc.sharesEnd === 100, String(zc.sharesEnd));
near("DRIP off: cash dividends 100", zc.cashDividends, 100);
near("DRIP off: total dividends 100", zc.totalDividends, 100);
near("DRIP off: portfolio 1,000", zc.portfolioValue, 1000);
near("DRIP off: total return 100", zc.totalReturn, 100);
ok("DRIP off adds nothing to share count", zc.sharesFromDrip === 0);

/* --- 4. monthly contributions: $100/mo buys 30 shares a quarter at $10 --- */
var c = MT.compute({ price: 10, shares: 100, dps: 1, divGrowth: 0, priceGrowth: 0,
                     monthly: 100, years: 1, drip: false, targetMonthly: 0 });
near("contributions add 120 shares", c.sharesEnd, 220);
near("total contributed = 1,000 + 1,200", c.totalContributed, 2200);
near("dividends on growing share count: 175", c.cashDividends, 175);
near("portfolio = 220 * $10", c.portfolioValue, 2200);
near("total return = 175 cash dividends", c.totalReturn, 175);
near("return % = 175 / 2200", c.returnPct * 100, 175 / 2200 * 100, 0.0001);

/* --- 5. share price growth applies to end value, not to purchase price --- */
var pg = MT.compute({ price: 10, shares: 100, dps: 0, divGrowth: 0, priceGrowth: 10,
                      monthly: 0, years: 1, drip: true, targetMonthly: 0 });
near("price end $11", pg.finalPrice, 11);
near("portfolio 1,100", pg.portfolioValue, 1100);
near("total return 100", pg.totalReturn, 100);
near("return 10%", pg.returnPct * 100, 10, 0.0001);

/* --- 6. dividend growth steps once a year --- */
var dg = MT.compute({ price: 10, shares: 100, dps: 1, divGrowth: 10, priceGrowth: 0,
                      monthly: 0, years: 2, drip: false, targetMonthly: 0 });
near("year 1 dividends 100", dg.rows[0].annualDividend, 100);
near("year 2 dividends 110", dg.rows[1].annualDividend, 110);
near("2-year cumulative 210", dg.totalDividends, 210);
near("forward income = year 3 rate 121", dg.forwardAnnualIncome, 121);

/* --- 7. target income: today, reached, and never reached --- */
var already = MT.compute(withP({ shares: 1000, targetMonthly: 80 }));  // 1,060/yr > 960/yr
ok("target already met -> 0 years", already.yearsToTarget === 0, String(already.yearsToTarget));
var never = MT.compute(withP({ targetMonthly: 100000 }));
ok("absurd target is null", never.yearsToTarget === null, String(never.yearsToTarget));
near("portfolio needed scales with target", MT.compute(withP({ targetMonthly: 2000 })).portfolioNeeded,
     d.portfolioNeeded * 2, 0.5);
ok("zero target -> no years-to-target", MT.compute(withP({ targetMonthly: 0 })).yearsToTarget === null);
near("zero target -> portfolio needed is 0", MT.compute(withP({ targetMonthly: 0 })).portfolioNeeded, 0);

/* --- 8. DRIP on beats DRIP off on shares and forward income --- */
var off = MT.compute(withP({ drip: false }));
ok("DRIP on holds more shares", d.sharesEnd > off.sharesEnd, d.sharesEnd + " vs " + off.sharesEnd);
ok("DRIP on ends with more forward income", d.forwardAnnualIncome > off.forwardAnnualIncome);
near("DRIP off default: cash dividends 65,011", off.cashDividends, 65011.42, 0.5);
near("DRIP off default: portfolio 172,053", off.portfolioValue, 172053.40, 0.5);
near("DRIP off default: forward income 8,072", off.forwardAnnualIncome, 8072.41, 0.5);
near("DRIP off default: total return 113,746", off.totalReturn, 113745.81, 0.5);
ok("DRIP off does not reach $1,000/mo in 20 yrs", off.yearsToTarget === null, String(off.yearsToTarget));
near("DRIP off yield on cost 6.55%", off.yieldOnCost * 100, 6.546, 0.01);
near("DRIP on total return exceeds DRIP off", d.totalReturn - off.totalReturn, 42392.62, 0.5);

/* --- 9. hostile input: negatives, NaN, Infinity --- */
var hostile = MT.compute({ price: -50, shares: NaN, dps: -1, divGrowth: -5, priceGrowth: NaN,
                           monthly: -100, years: Infinity, drip: true, targetMonthly: -10 });
ok("negative price clamps to zero", hostile.price === 0 && hostile.portfolioValue === 0);
ok("NaN/negative shares clamp", hostile.sharesEnd === 0 && hostile.totalContributed === 0);
ok("Infinity years rejected to zero", hostile.years === 0 && hostile.rows.length === 0);
ok("null year target with no shares", hostile.yearsToTarget === null);
ok("null portfolio needed with zero yield", hostile.portfolioNeeded === null);
var allFinite = true;
for (var key in hostile) {
  if (typeof hostile[key] === "boolean") continue;
  if (key === "rows" || key === "portfolioNeeded" || key === "yearsToTarget") continue;
  if (!isFinite(hostile[key])) allFinite = false;
}
ok("no NaN in hostile outputs", allFinite, JSON.stringify(hostile));

var neg = MT.compute(withP({ price: -1, shares: 10, dps: 1 }));
ok("zero price never NaNs", isFinite(neg.totalReturn) && neg.portfolioValue === 0 && neg.currentYield === 0,
   JSON.stringify(neg));

/* --- 10. years = 0 and fractional years --- */
var zero = MT.compute(withP({ years: 0 }));
ok("0 years: no rows", zero.rows.length === 0);
near("0 years: shares unchanged", zero.sharesEnd, 100);
near("0 years: portfolio = shares * price", zero.portfolioValue, 3319);
near("0 years: forward income = shares * dps", zero.forwardAnnualIncome, 106);
near("0 years: contributed = initial cost", zero.totalContributed, 3319);
var frac = MT.compute(withP({ years: 20.9 }));
ok("fractional years floor to 20", frac.years === 20 && frac.rows.length === 20, String(frac.years));
var capped = MT.compute(withP({ years: 100 }));
ok("years capped at 60", capped.years === 60 && capped.rows.length === 60, String(capped.years));

/* --- 11. monotonic in years and in dividend growth --- */
var prevShares = -1, prevIncome = -1, mono = true;
for (var y = 1; y <= 40; y++) {
  var rr = MT.compute(withP({ years: y }));
  if (!(rr.sharesEnd > prevShares) || !(rr.forwardAnnualIncome > prevIncome)) mono = false;
  prevShares = rr.sharesEnd; prevIncome = rr.forwardAnnualIncome;
}
ok("shares and forward income rise every year", mono);

var g0 = MT.compute(withP({ divGrowth: 0 }));
var g8 = MT.compute(withP({ divGrowth: 8 }));
ok("higher dividend growth gives higher forward income", g8.forwardAnnualIncome > g0.forwardAnnualIncome);

/* --- 12. yield on cost definition --- */
near("yield on cost = forward income / contributed", d.yieldOnCost, d.forwardAnnualIncome / d.totalContributed, 0.000001);
near("portfolio multiple = value / contributed", d.portfolioMultiple, d.portfolioValue / d.totalContributed, 0.000001);

/* --- 13. every default output is finite --- */
var finiteAll = true;
for (var k2 in d) {
  if (typeof d[k2] === "boolean" || k2 === "rows") continue;
  if (d[k2] !== null && !isFinite(d[k2])) finiteAll = false;
}
ok("all default outputs finite", finiteAll);
var rowFinite = true;
d.rows.forEach(function (r) {
  for (var k3 in r) { if (!isFinite(r[k3])) rowFinite = false; }
});
ok("all schedule rows finite", rowFinite);

JSON.stringify({ pass: pass, fails: fails });

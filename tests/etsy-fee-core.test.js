// Unit tests for the Etsy fee calculator core (no DOM, no Node APIs).
// Built and run by tests/run_etsy_tests.py with QuickJS:
//   python3 tests/run_etsy_tests.py
// The calculation core is extracted from etsy-fee-calculator.html between its
// "pure calculation core" markers, so the tests always exercise the shipped code.

var MT = window.MTEtsy;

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
  price: 38, ship: 4.9, tax: 0, materials: 8, packaging: 0.6, postage: 4.5,
  listing: 0.2, txPct: 6.5, ppPct: 3, ppFixed: 0.25, oaPct: 0, etsyAds: 0, conv: false
};

/* --- 1. default US order, hand-checked --- */
var d = MT.compute(D);
near("order total 42.90", d.orderTotal, 42.90);
near("transaction 6.5% = 2.7885", d.txFee, 2.7885);
near("processing 3% + .25 = 1.537", d.ppFee, 1.537);
near("listing 0.20", d.listing, 0.20);
near("offsite 0", d.oaFee, 0);
near("total fees 4.5255", d.totalFees, 4.5255);
near("payout 38.3745", d.payout, 38.3745);
near("costs 13.10", d.costs, 13.10);
near("profit 25.2745", d.profit, 25.2745);
near("margin 58.9%", d.margin * 100, 58.91, 0.02);
near("fee rate 10.55%", d.feeRate * 100, 10.55, 0.02);
ok("not capped", d.adsCapped === false);

/* --- 2. reverse solve: break-even, target profit, target margin --- */
near("break-even price 10.07", MT.solvePrice(D, "profit", 0), 10.07, 0.02);
near("price for $10 profit 21.12", MT.solvePrice(D, "profit", 10), 21.12, 0.02);
near("price for 30% margin 17.50", MT.solvePrice(D, "margin", 0.30), 17.50, 0.02);
ok("margin 0 equals break-even",
   Math.abs(MT.solvePrice(D, "margin", 0) - MT.solvePrice(D, "profit", 0)) < 0.02,
   MT.solvePrice(D, "margin", 0) + " vs " + MT.solvePrice(D, "profit", 0));
var solved = MT.compute(withP({ price: MT.solvePrice(D, "profit", 10) }));
near("solved price delivers $10", solved.profit, 10, 0.02);

/* --- 3. Offsite Ads 15% --- */
var oa = MT.compute(withP({ oaPct: 15 }));
near("offsite fee 15% = 6.435", oa.oaFee, 6.435);
near("profit 18.8445", oa.profit, 18.8445);
near("break-even with offsite 13.05", MT.solvePrice(withP({ oaPct: 15 }), "profit", 0), 13.05, 0.02);

/* --- 4. Offsite Ads $100 cap --- */
var big = MT.compute(withP({ price: 900, ship: 0, materials: 300, postage: 20, oaPct: 15 }));
near("cap applies: 135 -> 100", big.oaFee, 100);
ok("cap flagged", big.adsCapped === true);
var justUnder = MT.compute(withP({ price: 660, ship: 0, oaPct: 15 }));
ok("just under cap stays uncapped", justUnder.adsCapped === false && justUnder.oaFee < 100.01,
   String(justUnder.oaFee));
var noAds = MT.compute(withP({ price: 900, ship: 0, oaPct: 0 }));
ok("no ads, no fee", noAds.oaFee === 0 && noAds.adsCapped === false);
var cappedSolved = MT.solvePrice(withP({ price: 900, ship: 0, materials: 300, postage: 20, oaPct: 15 }), "profit", 200);
near("capped reverse solve lands on target",
     MT.compute(withP({ price: cappedSolved, ship: 0, materials: 300, postage: 20, oaPct: 15 })).profit, 200, 0.05);

/* --- 5. tax passes through processing but not the transaction fee --- */
var t0 = MT.compute(withP({ tax: 0 }));
var t5 = MT.compute(withP({ tax: 5 }));
near("tax adds only the processing percentage", t5.totalFees - t0.totalFees, 5 * 0.03);
near("tax is not revenue", t5.orderTotal, t0.orderTotal);

/* --- 6. currency conversion 2.5% --- */
var cv = MT.compute(withP({ conv: true }));
near("conversion 2.5% of order", cv.convFee, 42.90 * 0.025);
near("conversion raises fees", cv.totalFees - d.totalFees, 42.90 * 0.025);
near("conversion lowers break-even gap", cv.profit, d.profit - 42.90 * 0.025);

/* --- 7. hostile input: negatives, NaN, Infinity --- */
var hostile = MT.compute({ price: -50, ship: NaN, tax: -3, materials: -8, packaging: NaN,
                           postage: Infinity, listing: -1, txPct: -5, ppPct: NaN,
                           ppFixed: -0.25, oaPct: -15, etsyAds: -2, conv: false });
ok("negatives clamp to zero", hostile.price === 0 && hostile.ship === 0 && hostile.tax === 0 &&
   hostile.costs === 0 && hostile.listing === 0 && hostile.oaFee === 0 && hostile.ads === 0);
ok("rates clamp", hostile.txFee === 0 && hostile.ppFee === 0, hostile.txFee + "/" + hostile.ppFee);
var allFinite = true;
for (var key in hostile) {
  if (typeof hostile[key] !== "boolean" && !isFinite(hostile[key])) allFinite = false;
}
ok("no NaN in outputs", allFinite, JSON.stringify(hostile));
ok("zero-order guards margins", hostile.margin === 0 && hostile.feeRate === 0);
ok("profit is only the fixed fees", Math.abs(hostile.profit) < 0.0001, String(hostile.profit));

/* --- 8. rates over 100% leave no reachable price --- */
ok("100% transaction fee is unsolvable", MT.solvePrice(withP({ txPct: 100 }), "profit", 0) === null);
ok("99% target margin unreachable", MT.solvePrice(D, "margin", 0.99) === null);
ok("NaN target is unsolvable", MT.solvePrice(D, "profit", NaN) === null);

/* --- 9. nothing to cover: price 0 is enough --- */
ok("zero-cost, zero-fee order needs no price",
   MT.solvePrice({ price: 0, ship: 0, tax: 0, materials: 0, packaging: 0, postage: 0,
                   listing: 0, txPct: 0, ppPct: 0, ppFixed: 0, oaPct: 0, etsyAds: 0, conv: false },
                 "profit", 0) === 0);

/* --- 10. monotonic in price, and margin rises with price --- */
var prev = -Infinity, prevM = -Infinity, mono = true, marginUp = true;
for (var p = 0; p <= 500; p += 5) {
  var r = MT.compute(withP({ price: p }));
  if (r.profit <= prev) mono = false;
  if (r.margin <= prevM) marginUp = false;
  prev = r.profit; prevM = r.margin;
}
ok("profit rises with price", mono);
ok("margin rises with price", marginUp);

/* --- 11. percent-fee sanity against the closed form (no cap, no tax) --- */
var s = withP({ price: 100, ship: 10, materials: 20, packaging: 1, postage: 6, oaPct: 12 });
var rr = MT.compute(s);
var k = (6.5 + 3 + 12) / 100;
var closed = (100 + 10) * (1 - k) - 0.25 - 0.2 - 27;
near("matches closed-form arithmetic", rr.profit, closed, 0.001);

/* --- 12. UK / euro-area rates behave like the US ones, different amounts --- */
var uk = MT.compute({ price: 30, ship: 3, tax: 0, materials: 9, packaging: 0.5, postage: 3.2,
                      listing: 0.2, txPct: 6.5, ppPct: 4, ppFixed: 0.20, oaPct: 0, etsyAds: 0, conv: false });
near("UK processing 4% + £0.20", uk.ppFee, 33 * 0.04 + 0.20);
near("UK profit", uk.profit, 33 * (1 - 0.105) - 0.40 - 12.70, 0.02);

JSON.stringify({ pass: pass, fails: fails });

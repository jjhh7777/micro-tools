// Unit tests for the Airbnb host fee & net payout calculator core (no DOM, no Node APIs).
// Built and run by tests/run_airbnb_tests.py with QuickJS:
//   python3 tests/run_airbnb_tests.py
// The calculation core is extracted from airbnb-host-fee-calculator.html between
// its "pure calculation core" markers, so the tests always exercise the
// shipped code.

var MT = window.MTAirbnb;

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
  nights: 3, nightlyRate: 150, cleaningFee: 50, otherHostFees: 0, mode: "single", feeRate: 15.5,
  guestFee: 14.2, vatOnFeePct: 0, addVatToGuest: true, taxPct: 0, turnoverCost: 45, suppliesCost: 10,
  bookings: 4, monthlyFixed: 0, incomeTaxPct: 0, targetPayout: 300, monthlyGoal: 1500,
  oldNightly: 100, oldSplitPct: 3
};

/* --- 1. default scenario: 3 nights at $150 + $50 cleaning, single 15.5%, 4 bookings --- */
var d = MT.compute(D);
near("default stay subtotal 450", d.staySubtotal, 450);
near("default subtotal 500", d.subtotal, 500);
near("default service fee 77.50", d.serviceFee, 77.50);
near("default effective fee rate 15.5%", d.effectiveFeeRate * 100, 15.5, 1e-9);
near("default payout 422.50", d.payout, 422.50);
near("default no guest service fee (single)", d.guestServiceFee, 0);
near("default guest pays 500", d.guestTotal, 500);
near("default guest markup 0%", d.guestMarkup, 0, 1e-9);
near("default per-booking costs 55", d.perBookingCosts, 55);
near("default profit per booking 367.50", d.profitPerBooking, 367.50);
near("default margin 73.5%", d.margin * 100, 73.5, 1e-9);
near("default ROI 668.18%", d.roi * 100, 367.5 / 55 * 100, 1e-6);
near("default old split payout 485", d.oldSplitPayout, 485);
near("default old split guest pays 571", d.oldSplitGuestPays, 571);
near("default split payout delta -62.50", d.splitPayoutDelta, -62.50);
near("default split guest delta -71", d.splitGuestDelta, -71);
near("default price adjustment multiplier 1.14792899", d.priceAdjMultiplier, 0.97 / 0.845, 1e-9);
near("default adjusted old $100 night 114.7929", d.adjustedOldNightly, 114.7928994083, 1e-6);
near("default adjusted current $150 night 172.1893", d.adjustedCurrentNightly, 172.1893491124, 1e-6);
near("default target 300 nightly 101.6765", d.requiredNightly, 101.6765285996, 1e-6);
near("default target fee 55.0296", d.requiredServiceFee, 55.0295857988, 1e-6);
near("default target host fees 55.0296", d.requiredHostFees, 55.0295857988, 1e-6);
near("default target guest pays 355.0296", d.requiredGuestTotal, 355.0295857988, 1e-6);
near("default break-even nightly 5.0296", d.breakEvenNightly, 5.0295857988, 1e-6);
near("default monthly subtotal 2000", d.monthlySubtotal, 2000);
near("default monthly host fees 310", d.monthlyHostFees, 310);
near("default monthly service fee 310", d.monthlyServiceFee, 310);
near("default monthly payouts 1690", d.monthlyPayouts, 1690);
near("default monthly variable costs 220", d.monthlyVariableCosts, 220);
near("default monthly fixed 0", d.monthlyFixed, 0);
near("default profit before tax 1470", d.profitBeforeTax, 1470);
near("default tax set-aside 0", d.taxSetAside, 0);
near("default take-home 1470", d.takeHome, 1470);
near("default take-home per booking 367.50", d.takeHomePerBooking, 367.50);
near("default take-home margin 73.5%", d.takeHomeMargin * 100, 73.5, 1e-9);
ok("default 1500 goal needs 5 bookings", d.requiredBookings === 5, String(d.requiredBookings));
ok("default mode single", d.mode === "single");
ok("default VAT added to guest flag true", d.addVatToGuest === true);

/* --- 2. Airbnb's own published $100 / $115 example --- */
var a115 = MT.compute(withP({ nights: 1, nightlyRate: 115, cleaningFee: 0, turnoverCost: 0, suppliesCost: 0, bookings: 1 }));
near("airbnb $115 subtotal 115", a115.subtotal, 115);
near("airbnb $115 service fee 17.825", a115.serviceFee, 17.825, 1e-9);
near("airbnb $115 payout 97.175", a115.payout, 97.175, 1e-9);
near("airbnb $115 guest pays 115", a115.guestTotal, 115);

var a100 = MT.compute(withP({ nights: 1, nightlyRate: 100, cleaningFee: 0, turnoverCost: 0, suppliesCost: 0, bookings: 1 }));
near("airbnb $100 service fee 15.50", a100.serviceFee, 15.50);
near("airbnb $100 payout 84.50", a100.payout, 84.50);
near("airbnb $100 guest pays 100", a100.guestTotal, 100);

var aAdj = MT.compute(withP({ nights: 1, nightlyRate: 114.7928994083, cleaningFee: 0, turnoverCost: 0, suppliesCost: 0, bookings: 1 }));
near("airbnb adjusted night restores 97 payout", aAdj.payout, 97, 1e-6);

var aOld = MT.compute(withP({ nights: 1, nightlyRate: 100, cleaningFee: 0, mode: "split", feeRate: 3, guestFee: 15, turnoverCost: 0, suppliesCost: 0, bookings: 1 }));
near("old split $100 host keeps 97", aOld.payout, 97);
near("old split $100 guest pays 115", aOld.guestTotal, 115);

/* --- 3. Legacy split fee with 8% occupancy tax --- */
var sp = MT.compute(withP({ mode: "split", feeRate: 3, guestFee: 14.2, taxPct: 8 }));
near("split subtotal 500", sp.subtotal, 500);
near("split host fee 15", sp.serviceFee, 15);
near("split host fee rate 3%", sp.effectiveFeeRate * 100, 3, 1e-9);
near("split payout 485", sp.payout, 485);
near("split guest fee 71", sp.guestServiceFee, 71);
near("split occupancy tax 40", sp.occupancyTax, 40);
near("split guest total 611", sp.guestTotal, 611);
near("split guest markup 22.2%", sp.guestMarkup * 100, 22.2, 1e-9);
near("split guest total as split-mode check (no double count)", sp.subtotal + sp.guestServiceFee + sp.occupancyTax, 611);
near("split monthly payouts 1940", sp.monthlyPayouts, 1940);
near("split monthly host fees 60", sp.monthlyHostFees, 60);
near("split profit per booking 430", sp.profitPerBooking, 430);

var spBrmx = MT.compute(withP({ mode: "split", feeRate: 4, guestFee: 14.2, oldSplitPct: 4 }));
near("split BR/MX host fee 20", spBrmx.serviceFee, 20);
near("split BR/MX payout 480", spBrmx.payout, 480);
near("split BR/MX guest fee 71", spBrmx.guestServiceFee, 71);
near("split BR/MX guest total 571", spBrmx.guestTotal, 571);
near("split BR/MX old split payout 480", spBrmx.oldSplitPayout, 480);
near("split BR/MX old split delta 0", spBrmx.splitPayoutDelta, 0);

/* --- 4. VAT/GST on the service fee: added to guest vs absorbed --- */
var vat = MT.compute(withP({ nights: 4, nightlyRate: 140, cleaningFee: 60, vatOnFeePct: 20, addVatToGuest: true, turnoverCost: 50, suppliesCost: 10, bookings: 3 }));
near("vat subtotal 620", vat.subtotal, 620);
near("vat service fee 96.10", vat.serviceFee, 96.10);
near("vat fee vat 19.22", vat.feeVat, 19.22);
near("vat charged to guest 19.22", vat.vatChargedToGuest, 19.22);
near("vat from payout 0", vat.vatFromPayout, 0);
near("vat host fees 96.10", vat.totalHostFees, 96.10);
near("vat payout 523.90", vat.payout, 523.90);
near("vat guest total 639.22", vat.guestTotal, 639.22);
near("vat guest markup 3.100%", vat.guestMarkup * 100, 3.1, 1e-9);

var vatAbs = MT.compute(withP({ nights: 4, nightlyRate: 140, cleaningFee: 60, vatOnFeePct: 20, addVatToGuest: false, turnoverCost: 50, suppliesCost: 10, bookings: 3 }));
near("absorbed vat charged to guest 0", vatAbs.vatChargedToGuest, 0);
near("absorbed vat from payout 19.22", vatAbs.vatFromPayout, 19.22);
near("absorbed vat host fees 115.32", vatAbs.totalHostFees, 115.32);
near("absorbed vat payout 504.68", vatAbs.payout, 504.68);
near("absorbed vat guest total 620", vatAbs.guestTotal, 620);
near("absorbed vat effective fee 18.6%", vatAbs.effectiveFeeRate * 100, 18.6, 1e-9);

var vatSplit = MT.compute(withP({ mode: "split", feeRate: 3, vatOnFeePct: 20, addVatToGuest: true }));
near("split + vat fee 15", vatSplit.serviceFee, 15);
near("split + vat fee vat 3", vatSplit.feeVat, 3);
near("split + vat payout 485", vatSplit.payout, 485);
near("split + vat guest total 574", vatSplit.guestTotal, 574);

/* --- 5. Cleaning and other host fees are inside the fee base --- */
var room = MT.compute(withP({ nights: 1, nightlyRate: 55, cleaningFee: 15, otherHostFees: 0, turnoverCost: 20, suppliesCost: 5, bookings: 10 }));
near("room subtotal 70", room.subtotal, 70);
near("room fee 10.85", room.serviceFee, 10.85);
near("room payout 59.15", room.payout, 59.15);
near("room fee on cleaning 2.325", 15 * 0.155, 2.325, 1e-9);
near("room profit 34.15", room.profitPerBooking, 34.15);
near("room monthly payouts 591.50", room.monthlyPayouts, 591.50);

var cabin = MT.compute(withP({ nights: 5, nightlyRate: 220, cleaningFee: 90, otherHostFees: 15, turnoverCost: 80, suppliesCost: 15, bookings: 3 }));
near("cabin subtotal 1205", cabin.subtotal, 1205);
near("cabin fee 186.775", cabin.serviceFee, 186.775, 1e-9);
near("cabin payout 1018.225", cabin.payout, 1018.225, 1e-9);
near("cabin profit 923.225", cabin.profitPerBooking, 923.225, 1e-9);
near("cabin guest pays 1205", cabin.guestTotal, 1205);
near("cabin monthly payouts 3054.675", cabin.monthlyPayouts, 3054.675, 1e-9);

var extraFee = MT.compute(withP({ otherHostFees: 100 }));
near("other fees in base: subtotal 600", extraFee.subtotal, 600);
near("other fees in base: fee 93", extraFee.serviceFee, 93);
near("other fees in base: payout 507", extraFee.payout, 507);

/* --- 6. Brazil / Mexico 16% single fee and custom host rates --- */
var brmx = MT.compute(withP({ nights: 4, nightlyRate: 120, cleaningFee: 60, feeRate: 16, oldSplitPct: 4 }));
near("brmx subtotal 540", brmx.subtotal, 540);
near("brmx fee 86.40", brmx.serviceFee, 86.40);
near("brmx payout 453.60", brmx.payout, 453.60);
near("brmx old split payout 518.40", brmx.oldSplitPayout, 518.40);
near("brmx multiplier 1.142857", brmx.priceAdjMultiplier, 0.96 / 0.84, 1e-9);
near("brmx adjusted old $100 night 114.2857", brmx.adjustedOldNightly, 114.2857142857, 1e-6);

var custom14 = MT.compute(withP({ feeRate: 14 }));
near("14% host fee 70", custom14.serviceFee, 70);
near("14% payout 430", custom14.payout, 430);
near("14% multiplier 0.97/0.86", custom14.priceAdjMultiplier, 0.97 / 0.86, 1e-9);

/* --- 7. Price adjustment --- */
var adj = MT.compute(withP({ oldNightly: 150, oldSplitPct: 3 }));
near("adjust $150 old night 172.1893", adj.adjustedOldNightly, 150 * 0.97 / 0.845, 1e-9);
near("adjust current $150 night 172.1893", adj.adjustedCurrentNightly, 150 * 0.97 / 0.845, 1e-9);

var adj4 = MT.compute(withP({ oldNightly: 100, oldSplitPct: 4 }));
near("old 4% split multiplier 1.1360947", adj4.priceAdjMultiplier, 0.96 / 0.845, 1e-9);
near("old 4% split $100 night 113.6095", adj4.adjustedOldNightly, 96 / 0.845, 1e-6);

var adjSame = MT.compute(withP({ mode: "split", feeRate: 3, oldSplitPct: 3 }));
near("split to split multiplier 1", adjSame.priceAdjMultiplier, 1, 1e-9);
near("split to split $100 night stays 100", adjSame.adjustedOldNightly, 100, 1e-9);

var adjVatAbs = MT.compute(withP({ vatOnFeePct: 20, addVatToGuest: false }));
near("absorbed VAT multiplier 0.97/0.814", adjVatAbs.priceAdjMultiplier, 0.97 / 0.814, 1e-9);

/* --- 8. Target payout, break-even and fee edge cases --- */
var tgt = MT.compute(withP({ targetPayout: 300 }));
near("target 300 nightly 101.6765", tgt.requiredNightly, 101.6765285996, 1e-6);
near("target 300 check: payout at that nightly is 300", 0.845 * (3 * tgt.requiredNightly + 50), 300, 1e-6);

var tgtSplit = MT.compute(withP({ mode: "split", feeRate: 3, guestFee: 14.2, nights: 2, cleaningFee: 40, otherHostFees: 0, targetPayout: 300 }));
near("split target 300 nightly 134.6392", tgtSplit.requiredNightly, (300 / 0.97 - 40) / 2, 1e-6);
near("split target guest total", tgtSplit.requiredGuestTotal, (300 / 0.97) * 1.142, 1e-6);
near("split target fee", tgtSplit.requiredServiceFee, (300 / 0.97) * 0.03, 1e-6);

var tgtZero = MT.compute(withP({ targetPayout: 0 }));
near("target 0 nightly clamped 0", tgtZero.requiredNightly, 0);
near("target 0 subtotal is cleaning 50", tgtZero.requiredGuestTotal, 50);

var tgtVat = MT.compute(withP({ vatOnFeePct: 20, addVatToGuest: true, targetPayout: 300 }));
near("target with VAT added to guest unchanged 101.6765", tgtVat.requiredNightly, 101.6765285996, 1e-6);

var tgtVatAbs = MT.compute(withP({ vatOnFeePct: 20, addVatToGuest: false, targetPayout: 300 }));
near("target with absorbed VAT nightly 108.0513", tgtVatAbs.requiredNightly, (300 / 0.814 - 50) / 3, 1e-6);

var be = MT.compute(withP({ nights: 2, nightlyRate: 90, cleaningFee: 200, otherHostFees: 0, turnoverCost: 45, suppliesCost: 10 }));
near("break-even clamped to 0 when cleaning covers costs", be.breakEvenNightly, 0);

var fee100 = MT.compute(withP({ feeRate: 100 }));
near("100% fee payout 0", fee100.payout, 0);
near("100% fee profit -55", fee100.profitPerBooking, -55);
ok("100% fee has no target nightly", fee100.requiredNightly === null);
ok("100% fee has no break-even", fee100.breakEvenNightly === null);
ok("100% fee has no multiplier", fee100.priceAdjMultiplier === null);
ok("100% fee target not reachable", fee100.requiredBookings === null);

var zeroNights = MT.compute(withP({ nights: 0, cleaningFee: 50 }));
near("zero nights subtotal 50", zeroNights.subtotal, 50);
near("zero nights fee 7.75", zeroNights.serviceFee, 7.75);
near("zero nights payout 42.25", zeroNights.payout, 42.25);
ok("zero nights has no target nightly", zeroNights.requiredNightly === null);
ok("zero nights has no break-even", zeroNights.breakEvenNightly === null);

var neg = MT.compute(withP({ nights: -2, nightlyRate: -50, cleaningFee: -10, turnoverCost: -5, bookings: -1, feeRate: 150, taxPct: 150 }));
near("negative inputs clamp to 0 subtotal", neg.subtotal, 0);
near("negative inputs clamp fee rate to 100", neg.feeRate, 100);
near("negative inputs clamp tax to 100", neg.taxPct, 100);
near("negative inputs bookings 0", neg.bookings, 0);
near("negative inputs monthly payouts 0", neg.monthlyPayouts, 0);
near("negative inputs monthly take-home 0", neg.takeHome, 0);
ok("zero bookings, zero goal needs 0 bookings", neg.requiredBookings === null);

var zeroGoal = MT.compute(withP({ monthlyGoal: 0 }));
ok("zero monthly goal needs 0 bookings", zeroGoal.requiredBookings === 0);

/* --- 9. Monthly projection with fixed costs and tax set-aside --- */
var m = MT.compute(withP({ bookings: 6, monthlyFixed: 1200, incomeTaxPct: 20, monthlyGoal: 1500 }));
near("monthly 6 bookings subtotals 3000", m.monthlySubtotal, 3000);
near("monthly 6 bookings Airbnb fees 465", m.monthlyHostFees, 465);
near("monthly 6 bookings payouts 2535", m.monthlyPayouts, 2535);
near("monthly 6 bookings variable 330", m.monthlyVariableCosts, 330);
near("monthly 6 bookings profit before tax 1005", m.profitBeforeTax, 1005);
near("monthly 6 bookings tax 201", m.taxSetAside, 201);
near("monthly 6 bookings take-home 804", m.takeHome, 804);
near("monthly 6 bookings take-home per booking 134", m.takeHomePerBooking, 134);
near("monthly take-home margin 26.8%", m.takeHomeMargin * 100, 26.8, 1e-9);
ok("1500 goal with fixed 1200 and 20% tax needs 9 bookings", m.requiredBookings === 9, String(m.requiredBookings));
near("profit per booking after fixed 167.50", m.profitPerBookingAfterFixed, 167.50);

var loss = MT.compute(withP({ bookings: 0, monthlyFixed: 500, incomeTaxPct: 25 }));
near("loss-making month profit -500", loss.profitBeforeTax, -500);
near("loss-making month tax 0", loss.taxSetAside, 0);
near("loss-making month take-home -500", loss.takeHome, -500);
ok("loss-making month still needs 7 bookings for the 1500 goal", loss.requiredBookings === 7, String(loss.requiredBookings));

var taxOnly = MT.compute(withP({ bookings: 1, monthlyFixed: 0, incomeTaxPct: 20, monthlyGoal: 100 }));
ok("single booking with tax: goal unreachable at 1 booking profit 367.5*0.8=294>=100 -> 1", taxOnly.requiredBookings === 1, String(taxOnly.requiredBookings));

var tax100 = MT.compute(withP({ incomeTaxPct: 100, monthlyGoal: 500 }));
ok("100% tax set-aside makes goal unreachable", tax100.requiredBookings === null);
near("100% tax leaves zero take-home", tax100.takeHome, 0);

var fixedLoss = MT.compute(withP({ bookings: 1, monthlyFixed: 500 }));
ok("fixed costs add to bookings needed: 6 for the 1500 goal", fixedLoss.requiredBookings === 6, String(fixedLoss.requiredBookings));

/* --- 10. Table across nightly rates --- */
var rows = MT.table({ nights: 3, nightlyRate: 150, cleaningFee: 50, otherHostFees: 0, mode: "single", feeRate: 15.5, guestFee: 14.2, vatOnFeePct: 0, addVatToGuest: true, taxPct: 0, turnoverCost: 45, suppliesCost: 10 });
ok("table has 11 standard rows", rows.length === 11, String(rows.length));
near("table first row 50", rows[0].nightly, 50);
near("table last row 500", rows[rows.length - 1].nightly, 500);
near("table row $50 subtotal 200", rows[0].subtotal, 200);
near("table row $50 fee 31", rows[0].hostFees, 31);
near("table row $50 payout 169", rows[0].payout, 169);
near("table row $50 guest pays 200", rows[0].guestTotal, 200);
near("table row $50 profit 114", rows[0].profit, 114);
near("table row $150 subtotal 500", rows[4].subtotal, 500);
near("table row $150 fee 77.50", rows[4].hostFees, 77.50);
near("table row $150 payout 422.50", rows[4].payout, 422.50);
near("table row $150 profit 367.50", rows[4].profit, 367.50);
near("table row $150 effective 15.5%", rows[4].effectiveFeeRate * 100, 15.5, 1e-9);
ok("table row $150 marked current", rows[4].isCurrent === true);
var currentCount = 0;
for (var i = 0; i < rows.length; i++) if (rows[i].isCurrent) currentCount++;
ok("table has exactly one current row", currentCount === 1, String(currentCount));
ok("table rows sorted ascending", rows[0].nightly < rows[1].nightly && rows[9].nightly < rows[10].nightly);

var customRows = MT.table({ nights: 3, nightlyRate: 137, cleaningFee: 50, otherHostFees: 0, mode: "single", feeRate: 15.5, guestFee: 14.2, vatOnFeePct: 0, addVatToGuest: true, taxPct: 0, turnoverCost: 45, suppliesCost: 10 });
ok("table adds a custom current rate", customRows.length === 12, String(customRows.length));
near("custom row at 137 subtotal 461", customRows[4].subtotal, 461);
ok("custom row 137 marked current", customRows[4].isCurrent === true);
ok("table sorted with custom row", customRows[3].nightly === 125 && customRows[4].nightly === 137 && customRows[5].nightly === 150);

var splitRows = MT.table({ nights: 2, nightlyRate: 120, cleaningFee: 40, otherHostFees: 0, mode: "split", feeRate: 3, guestFee: 14.2, vatOnFeePct: 0, addVatToGuest: true, taxPct: 8, turnoverCost: 30, suppliesCost: 8 });
var r120 = null;
for (i = 0; i < splitRows.length; i++) if (Math.abs(splitRows[i].nightly - 120) < 1e-9) r120 = splitRows[i];
ok("split table contains current $120 row", r120 !== null);
near("split table $120 subtotal 280", r120.subtotal, 280);
near("split table $120 host fee 8.40", r120.hostFees, 8.40);
near("split table $120 payout 271.60", r120.payout, 271.60);
near("split table $120 guest fee 39.76", r120.guestServiceFee, 39.76);
near("split table $120 occupancy tax 22.40", r120.occupancyTax, 22.40);
near("split table $120 guest total 342.16", r120.guestTotal, 342.16);
near("split table $120 profit 233.60", r120.profit, 233.60);

var emptyTable = MT.table({ nights: 0, nightlyRate: 0, cleaningFee: 0, otherHostFees: 0, mode: "single", feeRate: 15.5, guestFee: 14.2, vatOnFeePct: 0, addVatToGuest: true, taxPct: 0, turnoverCost: 0, suppliesCost: 0 });
ok("zero-rate table still returns standard rows", emptyTable.length === 11, String(emptyTable.length));

/* --- 11. feeParts and hostFeeFraction helpers --- */
var fp = MT.feeParts(100, { mode: "single", feeRate: 15.5, guestFee: 14.2, vatOnFeePct: 0, addVatToGuest: true, taxPct: 0 });
near("feeParts single service fee 15.5", fp.serviceFee, 15.5);
near("feeParts single payout 84.5", fp.payout, 84.5);
near("feeParts single guest fee 0", fp.guestServiceFee, 0);
near("feeParts single guest total 100", fp.guestTotal, 100);

var fps = MT.feeParts(100, { mode: "split", feeRate: 3, guestFee: 14.2, vatOnFeePct: 0, addVatToGuest: true, taxPct: 0 });
near("feeParts split service fee 3", fps.serviceFee, 3);
near("feeParts split payout 97", fps.payout, 97);
near("feeParts split guest fee 14.2", fps.guestServiceFee, 14.2);
near("feeParts split guest total 114.2", fps.guestTotal, 114.2);
near("feeParts split effective rate 3%", fps.effectiveFeeRate * 100, 3, 1e-9);

var fpv = MT.feeParts(100, { mode: "single", feeRate: 15.5, guestFee: 14.2, vatOnFeePct: 20, addVatToGuest: false, taxPct: 10 });
near("feeParts absorbed vat + tax host fees 18.6", fpv.totalHostFees, 18.6);
near("feeParts absorbed vat + tax payout 81.4", fpv.payout, 81.4);
near("feeParts absorbed vat guest total 110", fpv.guestTotal, 110);

near("hostFeeFraction 15.5%", MT.hostFeeFraction({ feeRate: 15.5, vatOnFeePct: 0, addVatToGuest: true }), 0.155, 1e-12);
near("hostFeeFraction 15.5% + absorbed 20% VAT", MT.hostFeeFraction({ feeRate: 15.5, vatOnFeePct: 20, addVatToGuest: false }), 0.186, 1e-12);
near("hostFeeFraction 15.5% + guest-paid VAT", MT.hostFeeFraction({ feeRate: 15.5, vatOnFeePct: 20, addVatToGuest: true }), 0.155, 1e-12);

/* --- 12. exported structures --- */
ok("structures exported", !!MT.structures.singleStd && !!MT.structures.singleBrmx && !!MT.structures.splitStd && !!MT.structures.splitBrmx);
ok("singleStd is 15.5 single", MT.structures.singleStd.mode === "single" && MT.structures.singleStd.feeRate === 15.5);
ok("singleBrmx is 16 single", MT.structures.singleBrmx.mode === "single" && MT.structures.singleBrmx.feeRate === 16);
ok("splitStd is 3 split", MT.structures.splitStd.mode === "split" && MT.structures.splitStd.feeRate === 3);
ok("splitBrmx is 4 split", MT.structures.splitBrmx.mode === "split" && MT.structures.splitBrmx.feeRate === 4);
near("splitStd guest fee 14.2", MT.structures.splitStd.guestFee, 14.2);

/* --- done --- */
JSON.stringify({ pass: pass, fails: fails });

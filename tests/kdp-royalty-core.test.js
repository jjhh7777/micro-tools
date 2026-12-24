// Unit tests for the Amazon KDP royalty & printing cost calculator core (no DOM, no Node APIs).
// Built and run by tests/run_kdp_tests.py with QuickJS:
//   python3 tests/run_kdp_tests.py
// The calculation core is extracted from kdp-royalty-calculator.html between
// its "pure calculation core" markers, so the tests always exercise the
// shipped code.

var MT = window.MTKdp;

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
  format: "paperback", listPrice: 14.99, monthlySales: 100, pageCount: 300,
  ink: "black", trim: "regular", fileSizeMB: 1.5, expandedSharePct: 0,
  incomeTaxPct: 0, targetRoyalty: 3, monthlyGoal: 1000
};
function withP(o) {
  var q = {}, k;
  for (k in D) { if (Object.prototype.hasOwnProperty.call(D, k)) q[k] = D[k]; }
  for (k in o) { if (Object.prototype.hasOwnProperty.call(o, k)) q[k] = o[k]; }
  return q;
}

/* --- 1. constants --- */
ok("band min 2.99", MT.constants.ebookBandMin === 2.99);
ok("band max 12.99", MT.constants.ebookBandMax === 12.99);
ok("ebook max 200", MT.constants.ebookMaxPrice === 200);
ok("delivery per MB 0.15", MT.constants.ebookDeliveryPerMB === 0.15);
ok("delivery min 0.01", MT.constants.ebookDeliveryMin === 0.01);
ok("print max 250", MT.constants.printMaxPrice === 250);
ok("print low max 9.98", MT.constants.printLowMax === 9.98);
ok("print high min 9.99", MT.constants.printHighMin === 9.99);
ok("rate low 0.50", MT.constants.rateLow === 0.50);
ok("rate high 0.60", MT.constants.rateHigh === 0.60);
ok("ED rate 0.40", MT.constants.edRate === 0.40);

/* --- 2. default scenario: paperback $14.99, 300 pages, black ink, regular trim, 100 copies --- */
var d = MT.compute(D);
ok("default is paperback", d.format === "paperback");
ok("default uses black ink", d.ink === "black");
ok("default trim regular", d.trim === "regular");
near("default printing cost 4.60", d.print.cost, 4.60, 1e-9);
near("default royalty per copy 4.394", d.royaltyPerCopy, 4.394, 1e-9);
ok("default rate label 60%", d.rateLabel === "60%");
near("default effective rate 0.29313", d.effectiveRate, 4.394 / 14.99, 1e-12);
near("default blended per copy 4.394", d.blendedPerCopy, 4.394, 1e-9);
near("default monthly royalties 439.40", d.monthlyRoyalty, 439.40, 1e-9);
near("default annual royalties 5,272.80", d.annualRoyalty, 5272.80, 1e-9);
near("default tax 0", d.taxSetAside, 0, 1e-12);
near("default take-home 439.40", d.takeHome, 439.40, 1e-9);
near("default min list price 9.20", d.minListPrice, 9.20, 1e-9);
near("default max list price 250", d.maxListPrice, 250, 1e-9);
near("default ED royalty 1.396", d.edRoyalty, 1.396, 1e-9);
near("default ED min list price 11.50", d.edMinListPrice, 11.50, 1e-9);
ok("default required price 12.67", Math.abs(d.requiredPrice - 12.67) < 1e-9, String(d.requiredPrice));
near("default required royalty 3.002", d.requiredRoyalty, 3.002, 1e-9);
ok("default required option 60%", d.requiredOption === "60%");
ok("default copies for $1,000 goal 228", d.copiesForGoal === 228, String(d.copiesForGoal));
ok("default has no warnings", d.warnings.length === 0, d.warnings.join(","));
ok("default has no ebook block", d.ebook === undefined);
near("default threshold low 9.98 royalty 0.39", d.printThreshold.lowRoyalty, 0.39, 1e-9);
near("default threshold high 9.99 royalty 1.394", d.printThreshold.highRoyalty, 1.394, 1e-9);

/* --- 3. printing cost table (Amazon.com) --- */
near("black paperback 24 pages 2.30 flat", MT.printingCost("paperback", "black", "regular", 24), 2.30, 1e-9);
near("black paperback 110 pages 2.30 flat", MT.printingCost("paperback", "black", "regular", 110), 2.30, 1e-9);
near("black paperback 111 pages 2.332", MT.printingCost("paperback", "black", "regular", 111), 1.00 + 111 * 0.012, 1e-9);
near("black paperback 300 pages 4.60", MT.printingCost("paperback", "black", "regular", 300), 4.60, 1e-9);
near("black paperback 333 pages 4.996", MT.printingCost("paperback", "black", "regular", 333), 4.996, 1e-9);
near("black paperback 828 pages 10.936", MT.printingCost("paperback", "black", "regular", 828), 1.00 + 828 * 0.012, 1e-9);
near("black paperback large 110 pages 2.84 flat", MT.printingCost("paperback", "black", "large", 110), 2.84, 1e-9);
near("black paperback large 111 pages 2.887", MT.printingCost("paperback", "black", "large", 111), 1.00 + 111 * 0.017, 1e-9);
near("black paperback large 300 pages 6.10", MT.printingCost("paperback", "black", "large", 300), 6.10, 1e-9);
near("standard color 72 pages 2.836", MT.printingCost("paperback", "standard", "regular", 72), 1.00 + 72 * 0.0255, 1e-9);
near("standard color 120 pages 4.06", MT.printingCost("paperback", "standard", "regular", 120), 4.06, 1e-9);
near("standard color 600 pages 16.30", MT.printingCost("paperback", "standard", "regular", 600), 1.00 + 600 * 0.0255, 1e-9);
near("standard color large 120 pages 5.824", MT.printingCost("paperback", "standard", "large", 120), 5.824, 1e-9);
near("standard color large 600 pages 25.12", MT.printingCost("paperback", "standard", "large", 600), 1.00 + 600 * 0.0402, 1e-6);
near("premium color 24 pages 3.60 flat", MT.printingCost("paperback", "premium", "regular", 24), 3.60, 1e-9);
near("premium color 40 pages 3.60 flat", MT.printingCost("paperback", "premium", "regular", 40), 3.60, 1e-9);
near("premium color 41 pages 3.665", MT.printingCost("paperback", "premium", "regular", 41), 1.00 + 41 * 0.065, 1e-9);
near("premium color 300 pages 20.50", MT.printingCost("paperback", "premium", "regular", 300), 20.50, 1e-9);
near("premium color large 24 pages 4.20 flat", MT.printingCost("paperback", "premium", "large", 24), 4.20, 1e-9);
near("premium color large 40 pages 4.20 flat", MT.printingCost("paperback", "premium", "large", 40), 4.20, 1e-9);
near("premium color large 41 pages 4.28", MT.printingCost("paperback", "premium", "large", 41), 1.00 + 41 * 0.08, 1e-9);
near("premium color large 300 pages 25.00", MT.printingCost("paperback", "premium", "large", 300), 25.00, 1e-9);
near("hardcover black 75 pages 6.80 flat", MT.printingCost("hardcover", "black", "regular", 75), 6.80, 1e-9);
near("hardcover black 108 pages 6.80 flat", MT.printingCost("hardcover", "black", "regular", 108), 6.80, 1e-9);
near("hardcover black 109 pages 6.958", MT.printingCost("hardcover", "black", "regular", 109), 5.65 + 109 * 0.012, 1e-9);
near("hardcover black 300 pages 9.25", MT.printingCost("hardcover", "black", "regular", 300), 9.25, 1e-9);
near("hardcover black large 108 pages 7.49 flat", MT.printingCost("hardcover", "black", "large", 108), 7.49, 1e-9);
near("hardcover black large 300 pages 10.75", MT.printingCost("hardcover", "black", "large", 300), 5.65 + 300 * 0.017, 1e-9);
near("hardcover premium 300 pages 25.15", MT.printingCost("hardcover", "premium", "regular", 300), 5.65 + 300 * 0.065, 1e-9);
near("hardcover premium large 300 pages 29.65", MT.printingCost("hardcover", "premium", "large", 300), 5.65 + 300 * 0.080, 1e-9);
ok("standard color has no hardcover table", MT.printingCost("hardcover", "standard", "regular", 300) === null);
ok("ebook has no printing table", MT.printingCost("ebook", "black", "regular", 300) === null);

/* --- 4. eBook delivery and 35% minimums --- */
near("delivery 0 MB clamps to 0.01 minimum", MT.ebookDelivery(0), 0.01, 1e-12);
near("delivery 0.05 MB clamps to 0.01 minimum", MT.ebookDelivery(0.05), 0.01, 1e-12);
near("delivery 1.5 MB 0.225", MT.ebookDelivery(1.5), 0.225, 1e-9);
near("delivery 10 MB 1.50", MT.ebookDelivery(10), 1.50, 1e-9);
near("delivery 100 MB 15.00", MT.ebookDelivery(100), 15.00, 1e-9);
near("min35 0.5 MB 0.99", MT.ebookMin35(0.5), 0.99, 1e-12);
near("min35 2.99 MB 0.99", MT.ebookMin35(2.99), 0.99, 1e-12);
near("min35 3 MB 1.99", MT.ebookMin35(3), 1.99, 1e-12);
near("min35 9.99 MB 1.99", MT.ebookMin35(9.99), 1.99, 1e-12);
near("min35 10 MB 2.99", MT.ebookMin35(10), 2.99, 1e-12);

/* --- 5. print minimum list price --- */
near("min price cost 2.30 -> 4.60 (50% band)", MT.printMinPrice(2.30), 4.60, 1e-9);
near("min price cost 4.60 -> 9.20 (50% band)", MT.printMinPrice(4.60), 9.20, 1e-9);
near("min price cost 4.996 -> 9.99 (60% band)", MT.printMinPrice(4.996), 9.99, 1e-9);
near("min price cost 5.00 -> 9.99 (60% band)", MT.printMinPrice(5.00), 9.99, 1e-9);
near("min price cost 3.60 -> 7.20", MT.printMinPrice(3.60), 7.20, 1e-9);
near("min price cost 5.824 -> 9.99", MT.printMinPrice(5.824), 9.99, 1e-9);
near("min price cost 6.10 -> 10.17", MT.printMinPrice(6.10), 10.17, 1e-9);
near("min price cost 9.25 -> 15.42", MT.printMinPrice(9.25), 15.42, 1e-9);
near("min price cost 20.50 -> 34.17", MT.printMinPrice(20.50), 34.17, 1e-9);
near("min price cost 2.50 -> 5.00", MT.printMinPrice(2.50), 5.00, 1e-9);

/* --- 6. print rate boundary $9.98 vs $9.99 --- */
var p998 = MT.compute(withP({ listPrice: 9.98 }));
near("$9.98 uses 50% rate", p998.print.rate, 0.50, 1e-12);
ok("$9.98 rate label 50%", p998.rateLabel === "50%");
near("$9.98 royalty 0.39", p998.royaltyPerCopy, 0.39, 1e-9);
var p999 = MT.compute(withP({ listPrice: 9.99 }));
near("$9.99 uses 60% rate", p999.print.rate, 0.60, 1e-12);
near("$9.99 royalty 1.394", p999.royaltyPerCopy, 1.394, 1e-9);
near("one cent at the boundary is worth 1.004", p999.royaltyPerCopy - p998.royaltyPerCopy, 1.004, 1e-9);
var pMin = MT.compute(withP({ listPrice: 9.20 }));
near("$9.20 is accepted at the 50% minimum (royalty 0)", pMin.royaltyPerCopy, 0, 1e-9);
ok("$9.20 has no warnings", pMin.warnings.length === 0, pMin.warnings.join(","));
var pBelow = MT.compute(withP({ listPrice: 9.19 }));
ok("$9.19 is flagged below the minimum", has(pBelow.warnings, "print-below-min"));
var pAbove = MT.compute(withP({ listPrice: 250.01 }));
ok("$250.01 is flagged above the maximum", has(pAbove.warnings, "print-above-max"));
var pMax = MT.compute(withP({ listPrice: 250 }));
ok("$250 has no price warning", !has(pMax.warnings, "print-above-max") && !has(pMax.warnings, "print-below-min"));
near("$250 royalty 0.60 × 250 − 4.60", pMax.royaltyPerCopy, 145.40, 1e-9);

/* --- 7. KDP's own worked examples --- */
var p333 = MT.compute(withP({ pageCount: 333, listPrice: 15 }));
near("333-page printing cost 4.996", p333.print.cost, 4.996, 1e-9);
near("333-page at $15 royalty 4.004", p333.royaltyPerCopy, 4.004, 1e-9);
var pStd120 = MT.compute(withP({ ink: "standard", pageCount: 120, listPrice: 24.99 }));
near("standard color 120 pages cost 4.06", pStd120.print.cost, 4.06, 1e-9);
near("standard color 120 pages at $24.99 royalty 10.934", pStd120.royaltyPerCopy, 10.934, 1e-9);
near("standard color 120 pages min price 8.12", pStd120.minListPrice, 8.12, 1e-9);
near("standard color 120 pages ED min 10.15", pStd120.edMinListPrice, 10.15, 1e-9);
near("standard color 120 pages ED royalty 5.936", pStd120.edRoyalty, 5.936, 1e-9);
near("standard color 333 pages cost 9.4915", MT.printingCost("paperback", "standard", "regular", 333), 1.00 + 333 * 0.0255, 1e-9);

/* --- 8. color, large trim, long and short books --- */
var pStdLarge = MT.compute(withP({ ink: "standard", pageCount: 120, trim: "large", listPrice: 24.99 }));
near("large standard color 120 cost 5.824", pStdLarge.print.cost, 5.824, 1e-9);
near("large standard color 120 royalty 9.17", pStdLarge.royaltyPerCopy, 9.17, 1e-9);
near("large standard color 120 min 9.99", pStdLarge.minListPrice, 9.99, 1e-9);
near("large standard color 120 ED min 14.56", pStdLarge.edMinListPrice, 14.56, 1e-9);
var pPrem40 = MT.compute(withP({ ink: "premium", pageCount: 40, listPrice: 12.99 }));
near("premium color 40 regular cost 3.60", pPrem40.print.cost, 3.60, 1e-9);
near("premium color 40 regular royalty 4.194", pPrem40.royaltyPerCopy, 4.194, 1e-9);
near("premium color 40 regular min 7.20", pPrem40.minListPrice, 7.20, 1e-9);
var pPrem40L = MT.compute(withP({ ink: "premium", pageCount: 40, trim: "large", listPrice: 12.99 }));
near("premium color 40 large cost 4.20", pPrem40L.print.cost, 4.20, 1e-9);
near("premium color 40 large royalty 3.594", pPrem40L.royaltyPerCopy, 3.594, 1e-9);
near("premium color 40 large min 8.40", pPrem40L.minListPrice, 8.40, 1e-9);
var pPrem300 = MT.compute(withP({ ink: "premium", pageCount: 300, listPrice: 29.99 }));
near("premium color 300 cost 20.50", pPrem300.print.cost, 20.50, 1e-9);
near("premium color 300 at $29.99 loses 2.506", pPrem300.royaltyPerCopy, -2.506, 1e-9);
ok("premium color 300 at $29.99 flagged below min", has(pPrem300.warnings, "print-below-min"));
near("premium color 300 min 34.17", pPrem300.minListPrice, 34.17, 1e-9);
ok("premium color 300 $3 target needs $39.17", Math.abs(pPrem300.requiredPrice - 39.17) < 1e-9, String(pPrem300.requiredPrice));
near("premium color 300 $3 target royalty 3.002", pPrem300.requiredRoyalty, 3.002, 1e-9);
var pLong = MT.compute(withP({ pageCount: 500, listPrice: 19.99 }));
near("500-page cost 7.00", pLong.print.cost, 7.00, 1e-9);
near("500-page at $19.99 royalty 4.994", pLong.royaltyPerCopy, 4.994, 1e-9);
near("500-page min 11.67", pLong.minListPrice, 11.67, 1e-9);
near("500-page ED min 17.50", pLong.edMinListPrice, 17.50, 1e-9);
ok("500-page $3 target 16.67", Math.abs(pLong.requiredPrice - 16.67) < 1e-9, String(pLong.requiredPrice));
var pLarge300 = MT.compute(withP({ pageCount: 300, trim: "large", listPrice: 14.99 }));
near("large 300-page cost 6.10", pLarge300.print.cost, 6.10, 1e-9);
near("large 300-page at $14.99 royalty 2.894", pLarge300.royaltyPerCopy, 2.894, 1e-9);
near("large 300-page min 10.17 (50% band out of reach)", pLarge300.minListPrice, 10.17, 1e-9);
ok("large 300-page $3 target 15.17", Math.abs(pLarge300.requiredPrice - 15.17) < 1e-9, String(pLarge300.requiredPrice));

/* --- 9. hardcovers --- */
var h300 = MT.compute(withP({ format: "hardcover", pageCount: 300, listPrice: 24.99 }));
ok("hardcover format", h300.format === "hardcover");
near("hardcover 300 cost 9.25", h300.print.cost, 9.25, 1e-9);
near("hardcover 300 at $24.99 royalty 5.744", h300.royaltyPerCopy, 5.744, 1e-9);
near("hardcover 300 min 15.42", h300.minListPrice, 15.42, 1e-9);
ok("hardcover 300 $3 target 20.42", Math.abs(h300.requiredPrice - 20.42) < 1e-9, String(h300.requiredPrice));
ok("hardcover 300 $1,000 goal 175 copies", h300.copiesForGoal === 175, String(h300.copiesForGoal));
ok("hardcover has no ED block", h300.edRoyalty === null && h300.edMinListPrice === null);
var h100 = MT.compute(withP({ format: "hardcover", pageCount: 100, listPrice: 24.99 }));
near("hardcover 100 cost 6.80 flat", h100.print.cost, 6.80, 1e-9);
near("hardcover 100 at $24.99 royalty 8.194", h100.royaltyPerCopy, 8.194, 1e-9);
near("hardcover 100 min 11.34", h100.minListPrice, 11.34, 1e-9);
var h300c = MT.compute(withP({ format: "hardcover", pageCount: 300, ink: "premium", listPrice: 49.99 }));
near("hardcover premium 300 cost 25.15", h300c.print.cost, 25.15, 1e-9);
near("hardcover premium 300 at $49.99 royalty 4.844", h300c.royaltyPerCopy, 4.844, 1e-9);
near("hardcover premium 300 min 41.92", h300c.minListPrice, 41.92, 1e-9);
var hStd = MT.compute(withP({ format: "hardcover", pageCount: 300, ink: "standard", listPrice: 49.99 }));
ok("hardcover + standard color switches to premium ink", hStd.ink === "premium");
ok("hardcover + standard color warns", has(hStd.warnings, "hardcover-standard-to-premium"));
near("hardcover + standard color costs like premium 25.15", hStd.print.cost, 25.15, 1e-9);
var hEd = MT.compute(withP({ format: "hardcover", expandedSharePct: 30 }));
ok("hardcover ignores ED share", hEd.expandedSharePct === 0);
ok("hardcover with ED share warns", has(hEd.warnings, "ed-hardcover-ignored"));
var hSmall = MT.compute(withP({ format: "hardcover", pageCount: 60 }));
ok("hardcover 60 pages flagged out of range", has(hSmall.warnings, "pages-out-of-range"));
var hBig = MT.compute(withP({ format: "hardcover", pageCount: 600 }));
ok("hardcover 600 pages flagged out of range", has(hBig.warnings, "pages-out-of-range"));
var hLow = MT.compute(withP({ format: "hardcover", listPrice: 9.98, pageCount: 100 }));
near("hardcover $9.98 uses 50% rate", hLow.print.rate, 0.50, 1e-12);
ok("hardcover $9.98 at 100 pages is below min and flagged", has(hLow.warnings, "print-below-min"));

/* --- 10. page-count range warnings --- */
ok("black paperback 20 pages flagged", has(MT.compute(withP({ pageCount: 20 })).warnings, "pages-out-of-range"));
ok("black paperback 24 pages not flagged", MT.compute(withP({ pageCount: 24 })).warnings.length === 0);
ok("black paperback 828 pages not flagged for page count", !has(MT.compute(withP({ pageCount: 828 })).warnings, "pages-out-of-range"));
ok("black paperback 829 pages flagged", has(MT.compute(withP({ pageCount: 829 })).warnings, "pages-out-of-range"));
ok("standard color 60 pages flagged", has(MT.compute(withP({ ink: "standard", pageCount: 60 })).warnings, "pages-out-of-range"));
ok("standard color 72 pages not flagged", MT.compute(withP({ ink: "standard", pageCount: 72 })).warnings.length === 0);
ok("standard color 600 pages not flagged for page count", !has(MT.compute(withP({ ink: "standard", pageCount: 600 })).warnings, "pages-out-of-range"));
ok("standard color 601 pages flagged", has(MT.compute(withP({ ink: "standard", pageCount: 601 })).warnings, "pages-out-of-range"));

/* --- 11. Expanded Distribution --- */
var ed20 = MT.compute(withP({ expandedSharePct: 20 }));
near("ED 20% blended per copy 3.7944", ed20.blendedPerCopy, 3.7944, 1e-9);
near("ED 20% monthly 379.44", ed20.monthlyRoyalty, 379.44, 1e-9);
near("ED 20% annual 4,553.28", ed20.annualRoyalty, 4553.28, 1e-9);
ok("ED 20% $1,000 goal 264 copies", ed20.copiesForGoal === 264, String(ed20.copiesForGoal));
ok("ED 20% has no warnings", ed20.warnings.length === 0, ed20.warnings.join(","));
var ed100 = MT.compute(withP({ expandedSharePct: 100 }));
near("ED 100% blended 1.396", ed100.blendedPerCopy, 1.396, 1e-9);
near("ED 100% monthly 139.60", ed100.monthlyRoyalty, 139.60, 1e-9);
var edLow = MT.compute(withP({ listPrice: 9.99, expandedSharePct: 20 }));
near("ED at $9.99 royalty −0.604", edLow.edRoyalty, -0.604, 1e-9);
ok("ED at $9.99 flagged below ED minimum", has(edLow.warnings, "ed-below-min"));
var edAtMin = MT.compute(withP({ listPrice: 11.50, expandedSharePct: 20 }));
near("ED at $11.50 wholesale royalty 0", edAtMin.edRoyalty, 0, 1e-9);
ok("ED at $11.50 not flagged", !has(edAtMin.warnings, "ed-below-min"));
var edAbsent = MT.compute(withP({ expandedSharePct: 0 }));
near("ED 0% blended equals Amazon royalty", edAbsent.blendedPerCopy, 4.394, 1e-9);
var edEbook = MT.compute(withP({ format: "ebook", listPrice: 4.99, expandedSharePct: 50 }));
ok("ebook ignores ED share", edEbook.expandedSharePct === 0);
ok("ebook with ED share warns", has(edEbook.warnings, "ed-ebook-ignored"));
near("ebook ED-ignored monthly 333.55", edEbook.monthlyRoyalty, 333.55, 1e-9);

/* --- 12. Kindle eBooks: 70% / 35% --- */
var e499 = MT.compute(withP({ format: "ebook", listPrice: 4.99, fileSizeMB: 1.5 }));
ok("ebook format", e499.format === "ebook");
near("ebook $4.99 1.5MB delivery 0.225", e499.ebook.delivery, 0.225, 1e-9);
near("ebook $4.99 1.5MB 70% royalty 3.3355", e499.ebook.royalty70, 3.3355, 1e-9);
near("ebook $4.99 1.5MB 35% royalty 1.7465", e499.ebook.royalty35, 1.7465, 1e-9);
ok("ebook $4.99 uses the 70% option", e499.ebook.option === "70");
near("ebook $4.99 royalty per copy 3.3355", e499.royaltyPerCopy, 3.3355, 1e-9);
near("ebook $4.99 unit cost = delivery 0.225", e499.unitCost, 0.225, 1e-9);
near("ebook $4.99 effective rate 0.66844", e499.effectiveRate, 3.3355 / 4.99, 1e-12);
near("ebook $4.99 monthly 333.55", e499.monthlyRoyalty, 333.55, 1e-9);
near("ebook $4.99 annual 4,002.60", e499.annualRoyalty, 4002.60, 1e-9);
near("ebook $4.99 min list price 0.99", e499.minListPrice, 0.99, 1e-9);
ok("ebook $4.99 max list price 200", e499.maxListPrice === 200);
ok("ebook $4.99 no ED fields", e499.edRoyalty === null && e499.edMinListPrice === null);
near("ebook $4.99 band top $12.99 royalty 8.9355", e499.bandTop.royalty, 8.9355, 1e-9);
ok("ebook $4.99 band top uses 70%", e499.bandTop.option === "70");
near("ebook $4.99 at $13.00 royalty 4.55", e499.aboveBand.royalty, 4.55, 1e-9);
ok("ebook $4.99 at $13.00 uses 35%", e499.aboveBand.option === "35");
ok("ebook $4.99 $3 target needs $4.52", Math.abs(e499.requiredPrice - 4.52) < 1e-9, String(e499.requiredPrice));
near("ebook $4.99 $3 target royalty 3.0065", e499.requiredRoyalty, 3.0065, 1e-9);
ok("ebook $4.99 $3 target uses 70%", e499.requiredOption === "70");
ok("ebook $4.99 $1,000 goal 300 sales", e499.copiesForGoal === 300, String(e499.copiesForGoal));
ok("ebook $4.99 has no warnings", e499.warnings.length === 0, e499.warnings.join(","));
near("ebook $4.99 band min $2.99 royalty 1.9355", e499.bandMin.royalty, 1.9355, 1e-9);
near("ebook $4.99 under band $2.98 royalty 1.043", e499.underBand.royalty, 1.043, 1e-9);
ok("ebook $4.99 under band $2.98 valid via 35%", e499.underBand.valid === true && e499.underBand.option === "35");

/* --- 13. eBook band boundaries and the $12.99 cliff --- */
var e298 = MT.compute(withP({ format: "ebook", listPrice: 2.98, fileSizeMB: 1.5 }));
ok("ebook $2.98 uses 35%", e298.ebook.option === "35");
near("ebook $2.98 royalty 1.043", e298.royaltyPerCopy, 1.043, 1e-9);
var e299 = MT.compute(withP({ format: "ebook", listPrice: 2.99, fileSizeMB: 1.5 }));
ok("ebook $2.99 uses 70%", e299.ebook.option === "70");
near("ebook $2.99 royalty 1.9355", e299.royaltyPerCopy, 1.9355, 1e-9);
var e1299 = MT.compute(withP({ format: "ebook", listPrice: 12.99, fileSizeMB: 1.5 }));
ok("ebook $12.99 uses 70%", e1299.ebook.option === "70");
near("ebook $12.99 royalty 8.9355", e1299.royaltyPerCopy, 8.9355, 1e-9);
near("ebook $12.99 35% comparison 4.5465", e1299.ebook.royalty35, 4.5465, 1e-9);
ok("ebook $12.99 has no warnings", e1299.warnings.length === 0, e1299.warnings.join(","));
var e1300 = MT.compute(withP({ format: "ebook", listPrice: 13.00, fileSizeMB: 1.5 }));
ok("ebook $13.00 uses 35%", e1300.ebook.option === "35");
ok("ebook $13.00 70% option not available", e1300.ebook.royalty70 === null);
near("ebook $13.00 royalty 4.55", e1300.royaltyPerCopy, 4.55, 1e-9);
near("ebook cliff from $12.99 to $13.00 is 4.3855", e1299.royaltyPerCopy - e1300.royaltyPerCopy, 4.3855, 1e-9);
var eCover = MT.compute(withP({ format: "ebook", listPrice: 12.99, fileSizeMB: 1.5 }));
ok("ebook $12.99 aligns with 35%×$13 = 4.55", eCover.aboveBand.royalty === 4.55);
var e35 = MT.compute(withP({ format: "ebook", listPrice: 14.99, fileSizeMB: 1.5 }));
ok("ebook $14.99 uses 35%", e35.ebook.option === "35");
near("ebook $14.99 royalty 5.2465", e35.royaltyPerCopy, 5.2465, 1e-9);
ok("ebook $14.99 no warnings", e35.warnings.length === 0, e35.warnings.join(","));

/* --- 14. eBook 35% minimum by file size and 200 maximum --- */
var e099 = MT.compute(withP({ format: "ebook", listPrice: 0.99, fileSizeMB: 0.8 }));
ok("ebook $0.99 uses 35%", e099.ebook.option === "35");
near("ebook $0.99 royalty 0.3465", e099.royaltyPerCopy, 0.3465, 1e-9);
near("ebook $0.99 delivery shown but not deducted (unit cost 0)", e099.unitCost, 0, 1e-9);
ok("ebook $0.99 no warnings", e099.warnings.length === 0, e099.warnings.join(","));
var e098 = MT.compute(withP({ format: "ebook", listPrice: 0.98, fileSizeMB: 0.8 }));
ok("ebook $0.98 flagged below min", has(e098.warnings, "ebook-below-min"));
ok("ebook $0.98 has no valid option", e098.ebook.option === "none");
near("ebook $0.98 royalty 0", e098.royaltyPerCopy, 0, 1e-9);
var e199small = MT.compute(withP({ format: "ebook", listPrice: 1.99, fileSizeMB: 2.9 }));
near("ebook $1.99 under 3 MB valid (35%)", e199small.royaltyPerCopy, 0.6965, 1e-9);
ok("ebook $1.99 under 3 MB no warnings", e199small.warnings.length === 0, e199small.warnings.join(","));
var e199mid = MT.compute(withP({ format: "ebook", listPrice: 1.99, fileSizeMB: 3 }));
near("ebook $1.99 at 3 MB min 1.99", e199mid.minListPrice, 1.99, 1e-9);
ok("ebook $1.99 at 3 MB valid", e199mid.ebook.valid === true);
near("ebook $1.99 at 3 MB royalty 0.6965", e199mid.royaltyPerCopy, 0.6965, 1e-9);
var e149mid = MT.compute(withP({ format: "ebook", listPrice: 1.49, fileSizeMB: 5 }));
ok("ebook $1.49 at 5 MB flagged below the $1.99 minimum", has(e149mid.warnings, "ebook-below-min"));
var e299big = MT.compute(withP({ format: "ebook", listPrice: 2.50, fileSizeMB: 12 }));
ok("ebook $2.50 at 12 MB flagged below the $2.99 minimum", has(e299big.warnings, "ebook-below-min"));
var e199big = MT.compute(withP({ format: "ebook", listPrice: 1.99, fileSizeMB: 15 }));
ok("ebook $1.99 at 15 MB flagged below the $2.99 minimum", has(e199big.warnings, "ebook-below-min"));
ok("ebook $1.99 at 15 MB invalid", e199big.ebook.valid === false);
var e200 = MT.compute(withP({ format: "ebook", listPrice: 200, fileSizeMB: 1.5 }));
ok("ebook $200 valid", e200.ebook.valid === true);
near("ebook $200 royalty 70", e200.royaltyPerCopy, 70, 1e-9);
ok("ebook $200 no warnings", e200.warnings.length === 0, e200.warnings.join(","));
var e201 = MT.compute(withP({ format: "ebook", listPrice: 200.01, fileSizeMB: 1.5 }));
ok("ebook $200.01 flagged above max", has(e201.warnings, "ebook-above-max"));
near("ebook $200.01 royalty 0", e201.royaltyPerCopy, 0, 1e-9);

/* --- 15. eBook delivery minimum and large files: 35% beating 70% in the band --- */
var eTiny = MT.compute(withP({ format: "ebook", listPrice: 4.99, fileSizeMB: 0.01 }));
near("ebook tiny file delivery clamps to 0.01", eTiny.ebook.delivery, 0.01, 1e-12);
near("ebook tiny file 70% royalty 3.486", eTiny.royaltyPerCopy, 0.70 * (4.99 - 0.01), 1e-9);
var e25 = MT.compute(withP({ format: "ebook", listPrice: 9.99, fileSizeMB: 25 }));
near("ebook $9.99 25 MB delivery 3.75", e25.ebook.delivery, 3.75, 1e-9);
near("ebook $9.99 25 MB 70% royalty 4.368", e25.ebook.royalty70, 4.368, 1e-9);
near("ebook $9.99 25 MB 35% royalty 3.4965", e25.ebook.royalty35, 3.4965, 1e-9);
ok("ebook $9.99 25 MB keeps 70%", e25.ebook.option === "70");
ok("ebook $9.99 25 MB no warnings", e25.warnings.length === 0, e25.warnings.join(","));
ok("ebook $9.99 25 MB min list price 2.99", Math.abs(e25.minListPrice - 2.99) < 1e-9);
var e50 = MT.compute(withP({ format: "ebook", listPrice: 9.99, fileSizeMB: 50 }));
near("ebook $9.99 50 MB delivery 7.50", e50.ebook.delivery, 7.50, 1e-9);
near("ebook $9.99 50 MB 70% royalty 1.743", e50.ebook.royalty70, 1.743, 1e-9);
near("ebook $9.99 50 MB 35% royalty 3.4965", e50.ebook.royalty35, 3.4965, 1e-9);
ok("ebook $9.99 50 MB chooses 35%", e50.ebook.option === "35");
near("ebook $9.99 50 MB royalty 3.4965", e50.royaltyPerCopy, 3.4965, 1e-9);
near("ebook $9.99 50 MB unit cost 0 (35% has no delivery)", e50.unitCost, 0, 1e-9);
ok("ebook $9.99 50 MB warns 35% chosen in band", has(e50.warnings, "ebook-35-chosen-in-band"));
near("ebook $9.99 50 MB monthly 349.65", e50.monthlyRoyalty, 349.65, 1e-9);
var e15_299 = MT.compute(withP({ format: "ebook", listPrice: 2.99, fileSizeMB: 15 }));
near("ebook $2.99 15 MB delivery 2.25", e15_299.ebook.delivery, 2.25, 1e-9);
near("ebook $2.99 15 MB 70% royalty 0.518", e15_299.ebook.royalty70, 0.518, 1e-9);
near("ebook $2.99 15 MB 35% royalty 1.0465", e15_299.ebook.royalty35, 1.0465, 1e-9);
ok("ebook $2.99 15 MB chooses 35%", e15_299.ebook.option === "35");
ok("ebook $2.99 15 MB warns 35% chosen in band", has(e15_299.warnings, "ebook-35-chosen-in-band"));
var eCrossover = MT.ebookAt(9.99, 33.3);
near("ebook $9.99 33.3 MB: delivery 4.995 makes both options equal 3.4965", eCrossover.delivery, 4.995, 1e-9);
near("ebook $9.99 33.3 MB 70% royalty equals 35%", eCrossover.royalty70, 3.4965, 1e-9);
ok("ebook $9.99 33.3 MB still picks 70% on a tie", eCrossover.option === "70");

/* --- 16. eBook royalty targets --- */
ok("ebook $0 target returns the minimum price 0.99", e499.requiredPrice === 0.99 || Math.abs(MT.compute(withP({ format: "ebook", listPrice: 4.99, targetRoyalty: 0 })).requiredPrice - 0.99) < 1e-9);
var eT0 = MT.compute(withP({ format: "ebook", listPrice: 4.99, targetRoyalty: 0 }));
near("ebook $0 target royalty 0.3465 at $0.99", eT0.requiredRoyalty, 0.3465, 1e-9);
var eT5 = MT.compute(withP({ format: "ebook", listPrice: 4.99, targetRoyalty: 5 }));
ok("ebook $5 target 7.37 (70% branch)", Math.abs(eT5.requiredPrice - 7.37) < 1e-9, String(eT5.requiredPrice));
near("ebook $5 target royalty 5.0015", eT5.requiredRoyalty, 5.0015, 1e-9);
var eT9 = MT.compute(withP({ format: "ebook", listPrice: 4.99, targetRoyalty: 9 }));
ok("ebook $9 target 25.72 (35% branch, 70% branch exceeds $12.99)", Math.abs(eT9.requiredPrice - 25.72) < 1e-9, String(eT9.requiredPrice));
ok("ebook $9 target option 35%", eT9.requiredOption === "35");
near("ebook $9 target royalty 9.002", eT9.requiredRoyalty, 9.002, 1e-9);
var eT50 = MT.compute(withP({ format: "ebook", listPrice: 4.99, targetRoyalty: 50 }));
ok("ebook $50 target 142.86", Math.abs(eT50.requiredPrice - 142.86) < 1e-9, String(eT50.requiredPrice));
var eT70 = MT.compute(withP({ format: "ebook", listPrice: 4.99, targetRoyalty: 70 }));
ok("ebook $70 target 200.00 (the 35% maximum)", Math.abs(eT70.requiredPrice - 200) < 1e-9, String(eT70.requiredPrice));
near("ebook $70 target royalty 70", eT70.requiredRoyalty, 70, 1e-9);
var eT7001 = MT.compute(withP({ format: "ebook", listPrice: 4.99, targetRoyalty: 70.01 }));
ok("ebook $70.01 target is not reachable", eT7001.requiredPrice === null);
var eT01 = MT.compute(withP({ format: "ebook", listPrice: 4.99, targetRoyalty: 0.1 }));
ok("ebook $0.10 target uses the $0.99 minimum", Math.abs(eT01.requiredPrice - 0.99) < 1e-9, String(eT01.requiredPrice));
near("ebook $0.10 target royalty 0.3465", eT01.requiredRoyalty, 0.3465, 1e-9);
var eTBigFile = MT.compute(withP({ format: "ebook", listPrice: 9.99, fileSizeMB: 50, targetRoyalty: 3 }));
ok("ebook 50 MB $3 target 8.58 via 35%", Math.abs(eTBigFile.requiredPrice - 8.58) < 1e-9, String(eTBigFile.requiredPrice));
var eTBigZero = MT.compute(withP({ format: "ebook", listPrice: 9.99, fileSizeMB: 15, targetRoyalty: 0 }));
ok("ebook 15 MB $0 target returns the $2.99 minimum", Math.abs(eTBigZero.requiredPrice - 2.99) < 1e-9, String(eTBigZero.requiredPrice));
near("ebook 15 MB $0 target royalty 1.0465 at $2.99", eTBigZero.requiredRoyalty, 1.0465, 1e-9);

/* --- 17. print royalty targets --- */
var tZero = MT.compute(withP({ targetRoyalty: 0 }));
ok("print $0 target returns the minimum 9.20", Math.abs(tZero.requiredPrice - 9.20) < 1e-9, String(tZero.requiredPrice));
near("print $0 target royalty 0", tZero.requiredRoyalty, 0, 1e-9);
ok("print $0 target option 50%", tZero.requiredOption === "50%");
var t010 = MT.compute(withP({ targetRoyalty: 0.10 }));
ok("print $0.10 target 9.40 (50% branch)", Math.abs(t010.requiredPrice - 9.40) < 1e-9, String(t010.requiredPrice));
near("print $0.10 target royalty 0.10", t010.requiredRoyalty, 0.10, 1e-9);
ok("print $0.10 target option 50%", t010.requiredOption === "50%");
var t100 = MT.compute(withP({ targetRoyalty: 1 }));
ok("print $1.00 target 9.99 (60% branch beats the 50% ceiling)", Math.abs(t100.requiredPrice - 9.99) < 1e-9, String(t100.requiredPrice));
near("print $1.00 target royalty 1.394", t100.requiredRoyalty, 1.394, 1e-9);
var t145 = MT.compute(withP({ targetRoyalty: 145 }));
ok("print $145 target 249.34", Math.abs(t145.requiredPrice - 249.34) < 1e-9, String(t145.requiredPrice));
var t1455 = MT.compute(withP({ targetRoyalty: 145.5 }));
ok("print $145.50 target exceeds $250 and is null", t1455.requiredPrice === null);
var tHard = MT.compute(withP({ format: "hardcover", pageCount: 300, listPrice: 24.99, targetRoyalty: 3 }));
ok("hardcover $3 target 20.42", Math.abs(tHard.requiredPrice - 20.42) < 1e-9, String(tHard.requiredPrice));
near("hardcover $3 target royalty 3.002", tHard.requiredRoyalty, 3.002, 1e-9);
ok("hardcover $3 target option 60%", tHard.requiredOption === "60%");

/* --- 18. monthly goal, tax and copies --- */
ok("default $0 goal needs 0 copies", MT.compute(withP({ monthlyGoal: 0 })).copiesForGoal === 0);
ok("default $439.40 goal needs 100 copies", MT.compute(withP({ monthlyGoal: 439.40 })).copiesForGoal === 100);
ok("default $439.41 goal needs 101 copies", MT.compute(withP({ monthlyGoal: 439.41 })).copiesForGoal === 101);
var tax = MT.compute(withP({ incomeTaxPct: 25 }));
near("25% tax on 439.40 is 109.85", tax.taxSetAside, 109.85, 1e-9);
near("25% tax take-home 329.55", tax.takeHome, 329.55, 1e-9);
near("25% tax annual royalty unchanged 5,272.80", tax.annualRoyalty, 5272.80, 1e-9);
ok("25% tax $1,000 after-tax goal needs 304 copies", tax.copiesForGoal === 304, String(tax.copiesForGoal));
var taxGoal = MT.compute(withP({ monthlySales: 1000, incomeTaxPct: 20, monthlyGoal: 2000 }));
near("1,000 copies monthly royalties 4,394", taxGoal.monthlyRoyalty, 4394, 1e-9);
near("1,000 copies 20% tax 878.80", taxGoal.taxSetAside, 878.80, 1e-9);
near("1,000 copies take-home 3,515.20", taxGoal.takeHome, 3515.20, 1e-9);
ok("$2,000 after-tax goal needs 569 copies", taxGoal.copiesForGoal === 569, String(taxGoal.copiesForGoal));
near("569 copies royalty 2,500.19", taxGoal.blendedPerCopy * 569, 2500.186, 1e-6);
var neg = MT.compute(withP({ ink: "premium", pageCount: 300, listPrice: 29.99, monthlySales: 100 }));
near("loss-making book tax set-aside 0", neg.taxSetAside, 0, 1e-12);
ok("loss-making book goal not reachable", neg.copiesForGoal === null);
var zeroUnits = MT.compute(withP({ monthlySales: 0 }));
near("zero sales monthly royalties 0", zeroUnits.monthlyRoyalty, 0, 1e-12);
ok("zero sales does not change the copies needed for the goal (228)", zeroUnits.copiesForGoal === 228, String(zeroUnits.copiesForGoal));

/* --- 19. table --- */
var tbl = MT.table(D);
ok("print table has 10 standard rows", tbl.length === 10, String(tbl.length));
ok("print table first price 4.99", tbl[0].price === 4.99);
ok("print table $4.99 below min flagged", tbl[0].belowMin === true);
near("print table $4.99 royalty −2.105", tbl[0].royaltyPerCopy, -2.105, 1e-9);
ok("print table $9.98 row present and not below min", tbl[2].price === 9.98 && tbl[2].belowMin === false);
ok("print table $9.98 rate 50%", tbl[2].rateLabel === "50%");
near("print table $9.98 royalty 0.39", tbl[2].royaltyPerCopy, 0.39, 1e-9);
ok("print table $9.99 rate 60%", tbl[3].rateLabel === "60%");
near("print table $9.99 royalty 1.394", tbl[3].royaltyPerCopy, 1.394, 1e-9);
ok("print table current row is $14.99", tbl[5].price === 14.99 && tbl[5].isCurrent === true);
near("print table $14.99 take-home 439.40", tbl[5].takeHome, 439.40, 1e-9);
near("print table $29.99 royalty 13.394", tbl[9].royaltyPerCopy, 13.394, 1e-9);
var tblCustom = MT.table(withP({ listPrice: 12.50 }));
ok("print table adds custom $12.50 row (11 rows)", tblCustom.length === 11, String(tblCustom.length));
ok("print table custom row is current", tblCustom[4].price === 12.5 && tblCustom[4].isCurrent === true);
near("print table custom $12.50 royalty 2.90", tblCustom[4].royaltyPerCopy, 0.60 * 12.50 - 4.60, 1e-9);
var tblEbook = MT.table(withP({ format: "ebook", listPrice: 4.99, fileSizeMB: 1.5 }));
ok("ebook table has 9 standard rows", tblEbook.length === 9, String(tblEbook.length));
ok("ebook table $0.99 row rate 35%", tblEbook[0].price === 0.99 && tblEbook[0].rateLabel === "35%");
ok("ebook table $0.99 not below min for 1.5 MB", tblEbook[0].belowMin === false);
near("ebook table $0.99 royalty 0.3465", tblEbook[0].royaltyPerCopy, 0.3465, 1e-9);
ok("ebook table $12.99 row present", tblEbook[5].price === 12.99);
near("ebook table $12.99 royalty 8.9355", tblEbook[5].royaltyPerCopy, 8.9355, 1e-9);
ok("ebook table $13.00 row rate 35%", tblEbook[6].price === 13.00 && tblEbook[6].rateLabel === "35%");
near("ebook table $13.00 royalty 4.55", tblEbook[6].royaltyPerCopy, 4.55, 1e-9);
ok("ebook table current row $4.99", tblEbook[3].price === 4.99 && tblEbook[3].isCurrent === true);
near("ebook table $4.99 take-home 333.55", tblEbook[3].takeHome, 333.55, 1e-9);
var tblEbookBig = MT.table(withP({ format: "ebook", listPrice: 9.99, fileSizeMB: 15 }));
ok("ebook 15 MB table $0.99 below min", tblEbookBig[0].belowMin === true);
ok("ebook 15 MB table $1.99 below min", tblEbookBig[1].belowMin === true);
ok("ebook 15 MB table $2.99 valid", tblEbookBig[2].belowMin === false);
near("ebook 15 MB table $2.99 royalty 1.0465", tblEbookBig[2].royaltyPerCopy, 1.0465, 1e-9);
var tblHard = MT.table(withP({ format: "hardcover", pageCount: 300, listPrice: 24.99 }));
ok("hardcover table $9.99 and below flagged (min 15.42)", tblHard[3].belowMin === true && tblHard[4].belowMin === true);
ok("hardcover table $17.99 valid", tblHard[6].price === 17.99 && tblHard[6].belowMin === false);
near("hardcover table $24.99 royalty 5.744", tblHard[8].royaltyPerCopy, 5.744, 1e-9);
var tblZero = MT.table(withP({ listPrice: 0 }));
ok("table with $0 price returns the 10 standard rows", tblZero.length === 10, String(tblZero.length));
ok("table with $0 price marks no row current", tblZero.filter(function (r) { return r.isCurrent; }).length === 0);
var tblEd = MT.table(withP({ expandedSharePct: 20 }));
near("table blends ED share: $14.99 take-home 379.44", tblEd[5].takeHome, 379.44, 1e-9);
var tblTax = MT.table(withP({ incomeTaxPct: 25 }));
near("table applies tax: $14.99 take-home 329.55", tblTax[5].takeHome, 329.55, 1e-9);

/* --- 20. inputs are clamped / normalised --- */
var negPrice = MT.compute(withP({ listPrice: -5 }));
near("negative list price clamps to 0", negPrice.price, 0, 1e-12);
ok("negative list price is below min", has(negPrice.warnings, "print-below-min"));
var badFormat = MT.compute(withP({ format: "paper" }));
ok("unknown format falls back to paperback", badFormat.format === "paperback");
var bigTrim = MT.compute(withP({ trim: "huge" }));
ok("unknown trim falls back to regular", bigTrim.trim === "regular");
var pctClamp = MT.compute(withP({ expandedSharePct: 150 }));
near("ED share above 100% clamps to 100", pctClamp.expandedSharePct, 100, 1e-12);
var taxClamp = MT.compute(withP({ incomeTaxPct: 150 }));
near("tax above 100% clamps to 100", taxClamp.incomeTaxPct, 100, 1e-12);
near("100% tax leaves 0 take-home", taxClamp.takeHome, 0, 1e-9);
ok("100% tax goal not reachable", taxClamp.copiesForGoal === null);
var ebookNoFile = MT.compute(withP({ format: "ebook", listPrice: 4.99, fileSizeMB: 0 }));
near("ebook 0 MB file uses the $0.01 delivery minimum", ebookNoFile.ebook.delivery, 0.01, 1e-12);
near("ebook 0 MB file 70% royalty 3.486", ebookNoFile.royaltyPerCopy, 0.70 * (4.99 - 0.01), 1e-9);
var pagesZero = MT.compute(withP({ pageCount: 0 }));
ok("0 pages flagged out of range", has(pagesZero.warnings, "pages-out-of-range"));
near("0 pages uses the flat black-ink cost 2.30", pagesZero.print.cost, 2.30, 1e-9);

/* --- 21. exports --- */
ok("compute exported", typeof MT.compute === "function");
ok("table exported", typeof MT.table === "function");
ok("ebookAt exported", typeof MT.ebookAt === "function");
ok("printingCost exported", typeof MT.printingCost === "function");
ok("ebookMin35 exported", typeof MT.ebookMin35 === "function");
ok("ebookDelivery exported", typeof MT.ebookDelivery === "function");
ok("printMinPrice exported", typeof MT.printMinPrice === "function");
ok("printAt exported", typeof MT.printAt === "function");
ok("constants exported", typeof MT.constants === "object");

/* --- done --- */
JSON.stringify({ pass: pass, fails: fails });

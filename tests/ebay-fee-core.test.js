// Unit tests for the eBay fee & profit calculator core (no DOM, no Node APIs).
// Built and run by tests/run_ebay_tests.py with QuickJS:
//   python3 tests/run_ebay_tests.py
// The calculation core is extracted from ebay-fee-calculator.html between
// its "pure calculation core" markers, so the tests always exercise the
// shipped code.

var MT = window.MTEbay;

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
  price: 50, buyerShipping: 0, salesTaxPct: 0, itemCost: 10, shippingCost: 5, supplies: 1,
  listingFees: 0, orders: 10, promoPct: 0, intlPct: 0, surchargePct: 0, monthlySpend: 0,
  taxPct: 0, targetProfit: 20, monthlyGoal: 200,
  mode: "progressive", rate1: 13.6, limit1: 7500, rate2: 2.35, limit2: 7500, rate3: 2.35
};

/* --- 1. default scenario: $50 item, $10 cost, $5 label, $1 supplies, 10 a month --- */
var d = MT.compute(D);
near("default total sale 50", d.totalSale, 50);
near("default fvf 6.80", d.fvf, 6.80);
near("default fvf rate 13.6%", d.fvfRate * 100, 13.6, 1e-9);
near("default order fee 0.40", d.orderFee, 0.40);
near("default total fees 7.20", d.ebayFees, 7.20);
near("default effective rate 14.4%", d.effectiveFeeRate * 100, 14.4, 1e-9);
near("default payout 42.80", d.payout, 42.80);
near("default per-sale costs 16", d.perSaleCosts, 16);
near("default profit 26.80", d.profitPerSale, 26.80);
near("default margin 53.6%", d.margin * 100, 53.6, 1e-9);
near("default ROI 167.5%", d.roi * 100, 167.5, 1e-9);
near("default buyer shipping 0", d.buyerShipping, 0);
near("default sales tax 0", d.salesTax, 0);
near("default monthly sales volume 500", d.volume, 500);
near("default monthly fees 72", d.monthlyFees, 72);
near("default monthly fvf 68", d.monthlyFvf, 68);
near("default monthly order fees 4", d.monthlyOrderFees, 4);
near("default monthly costs 160", d.monthlyCosts, 160);
near("default net before tax 268", d.netBeforeTax, 268);
near("default tax 0", d.tax, 0);
near("default take-home 268", d.takeHome, 268);
near("default take-home per sale 26.80", d.netPerSale, 26.80);
near("default take-home margin 53.6%", d.takeHomeMargin * 100, 53.6, 1e-9);
near("default target 20 needs 42.1296", d.requiredPrice, 42.1296296296, 1e-6);
near("default fees at target 6.1296", d.requiredEbayFees, 6.1296296296, 1e-6);
near("default buyer pays at target 42.1296", d.requiredBuyerPays, 42.1296296296, 1e-6);
near("default break-even 18.9815", d.breakEvenPrice, 18.9814814815, 1e-6);
ok("default 200 goal needs 8 sales", d.requiredOrders === 8, String(d.requiredOrders));
ok("default is not sneaker zone", d.sneakerZone === false);
ok("default has no step zone", d.stepZone === "");

/* --- 2. eBay's own published examples --- */
// Golf clubs: $150 + $50 shipping + $10.50 tax = $210.50; 13.6% = 28.628; + 0.40 = 29.028
var golf = MT.compute(withP({
  price: 150, buyerShipping: 50, salesTaxPct: 5.25, itemCost: 0, shippingCost: 50, supplies: 0, orders: 1
}));
near("golf total sale 210.50", golf.totalSale, 210.50, 1e-9);
near("golf sales tax 10.50", golf.salesTax, 10.50, 1e-9);
near("golf fvf 28.628", golf.fvf, 28.628, 1e-9);
near("golf order fee 0.40", golf.orderFee, 0.40);
near("golf fees 29.028", golf.ebayFees, 29.028, 1e-9);
near("golf payout 170.972", golf.payout, 170.972, 1e-9);
near("golf profit 120.972", golf.profitPerSale, 120.972, 1e-9);

// Phone: $500 + $5 shipping + 7% tax = $540.35; 13.6% = 73.4876; + 0.40 = 73.8876
var phone = MT.compute(withP({
  price: 500, buyerShipping: 5, salesTaxPct: 7, itemCost: 0, shippingCost: 5, supplies: 0, orders: 4
}));
near("phone total 540.35", phone.totalSale, 540.35, 1e-9);
near("phone fvf 73.4876", phone.fvf, 73.4876, 1e-9);
near("phone fees 73.8876", phone.ebayFees, 73.8876, 1e-9);
near("phone payout 431.1124", phone.payout, 431.1124, 1e-9);
near("phone profit after label 426.1124", phone.profitPerSale, 426.1124, 1e-9);
near("phone monthly profit 1704.4496", phone.netBeforeTax, 1704.4496, 1e-9);

// Basic Store rate: 9.35% up to $2,500 then 2.35%, plus $21.95 monthly
var phoneStore = MT.compute(withP({
  price: 500, buyerShipping: 5, salesTaxPct: 7, itemCost: 0, shippingCost: 5, supplies: 0, orders: 4,
  monthlySpend: 21.95, mode: "progressive", rate1: 9.35, limit1: 2500, rate2: 2.35, limit2: 2500, rate3: 2.35
}));
near("store phone fvf 50.522725", phoneStore.fvf, 50.522725, 1e-6);
near("store phone fees 50.922725", phoneStore.ebayFees, 50.922725, 1e-6);
near("store phone profit 449.077275", phoneStore.profitPerSale, 449.077275, 1e-6);
near("store phone take-home 1774.3591", phoneStore.takeHome, 1774.3591, 1e-9);
ok("store beats no store monthly", phoneStore.takeHome > phone.netBeforeTax + 69 && phoneStore.takeHome < phone.netBeforeTax + 71);

/* --- 3. sales tax inside the fee base --- */
var tax8 = MT.compute(withP({ salesTaxPct: 8 }));
near("tax 8%: tax 4", tax8.salesTax, 4);
near("tax 8%: total 54", tax8.totalSale, 54);
near("tax 8%: fvf 7.344", tax8.fvf, 7.344, 1e-9);
near("tax 8%: order fee 0.40", tax8.orderFee, 0.40);
near("tax 8%: fees 7.744", tax8.ebayFees, 7.744, 1e-9);
near("tax 8%: payout 42.256", tax8.payout, 42.256, 1e-9);
near("tax 8%: profit 26.256", tax8.profitPerSale, 26.256, 1e-9);
near("tax 8%: effective rate 14.3407%", tax8.effectiveFeeRate * 100, 14.3407, 1e-3);
near("tax 8%: target 20 needs 42.6669", tax8.requiredPrice, 42.6669167, 1e-5);
near("tax 8%: buyer pays at target 46.0803", tax8.requiredBuyerPays, 46.0803, 1e-4);
near("tax 8%: break-even 19.2236", tax8.breakEvenPrice, 19.2236, 1e-4);

/* --- 4. Promoted Listings, international fee and seller surcharge --- */
var prom5 = MT.compute(withP({ promoPct: 5 }));
near("promo 5%: promo fee 2.50", prom5.promoFee, 2.50);
near("promo 5%: total fees 9.70", prom5.ebayFees, 9.70);
near("promo 5%: payout 40.30", prom5.payout, 40.30);
near("promo 5%: profit 24.30", prom5.profitPerSale, 24.30);
near("promo 5%: effective rate 19.4%", prom5.effectiveFeeRate * 100, 19.4, 1e-9);
near("promo 5%: target 20 needs 44.7174", prom5.requiredPrice, 44.7174447, 1e-6);
near("promo 5%: monthly fees 97", prom5.monthlyFees, 97);

var prom2 = MT.compute(withP({
  price: 50, buyerShipping: 8, salesTaxPct: 7, itemCost: 15, shippingCost: 7.80, supplies: 0, promoPct: 2, orders: 10
}));
near("promoted sale: total 62.06", prom2.totalSale, 62.06, 1e-9);
near("promoted sale: tax 4.06", prom2.salesTax, 4.06, 1e-9);
near("promoted sale: fvf 8.44016", prom2.fvf, 8.44016, 1e-9);
near("promoted sale: ad fee 1.2412", prom2.promoFee, 1.2412, 1e-9);
near("promoted sale: fees 10.08136", prom2.ebayFees, 10.08136, 1e-9);
near("promoted sale: profit 25.11864", prom2.profitPerSale, 25.11864, 1e-9);

var organic = MT.compute(withP({
  price: 50, buyerShipping: 8, salesTaxPct: 7, itemCost: 15, shippingCost: 7.80, supplies: 0, promoPct: 0, orders: 10
}));
near("organic sale: fees 8.84016", organic.ebayFees, 8.84016, 1e-9);
near("organic sale: profit 26.35984", organic.profitPerSale, 26.35984, 1e-9);

var intl = MT.compute(withP({
  price: 100, buyerShipping: 25, itemCost: 0, shippingCost: 0, supplies: 0, intlPct: 1.65, orders: 1
}));
near("intl: total 125", intl.totalSale, 125);
near("intl: fvf 17", intl.fvf, 17);
near("intl: order fee 0.40", intl.orderFee, 0.40);
near("intl: intl fee 2.0625", intl.intlFee, 2.0625, 1e-9);
near("intl: fees 19.4625", intl.ebayFees, 19.4625, 1e-9);
near("intl: payout 105.5375", intl.payout, 105.5375, 1e-9);
near("intl: effective rate 15.57%", intl.effectiveFeeRate * 100, 15.57, 1e-9);

var intlDom = MT.compute(withP({
  price: 100, buyerShipping: 25, itemCost: 0, shippingCost: 0, supplies: 0, intlPct: 0, orders: 1
}));
near("intl domestic: fees 17.40", intlDom.ebayFees, 17.40, 1e-9);
near("intl domestic: payout 107.60", intlDom.payout, 107.60, 1e-9);

var sur6 = MT.compute(withP({ surchargePct: 6 }));
near("surcharge 6%: surcharge 3.00", sur6.surchargeFee, 3.00, 1e-9);
near("surcharge 6%: fees 10.20", sur6.ebayFees, 10.20, 1e-9);
near("surcharge 6%: profit 23.80", sur6.profitPerSale, 23.80, 1e-9);
near("surcharge 6%: target 20 needs 45.2736", sur6.requiredPrice, 45.2736, 1e-4);

/* --- 5. category schedules --- */
// most categories above $7,500: 7500 * 13.6% = 1020, 2500 * 2.35% = 58.75
var most10k = MT.compute(withP({ price: 10000, itemCost: 0, shippingCost: 0, supplies: 0, orders: 1 }));
near("most 10k: fvf 1078.75", most10k.fvf, 1078.75, 1e-9);
near("most 10k: fees 1079.15", most10k.ebayFees, 1079.15, 1e-9);
near("most 10k: payout 8920.85", most10k.payout, 8920.85, 1e-9);

var b20 = MT.compute(withP({ price: 20, itemCost: 0, shippingCost: 0, supplies: 0, mode: "progressive", rate1: 15.3, limit1: 7500, rate2: 2.35, limit2: 7500, rate3: 2.35 }));
near("books 20: fvf 3.06", b20.fvf, 3.06, 1e-9);
near("books 20: fees 3.46", b20.ebayFees, 3.46, 1e-9);
near("books 20: payout 16.54", b20.payout, 16.54, 1e-9);

var m20 = MT.compute(withP({ price: 20, itemCost: 0, shippingCost: 0, supplies: 0 }));
near("most 20: fvf 2.72", m20.fvf, 2.72, 1e-9);
near("most 20: fees 3.12", m20.ebayFees, 3.12, 1e-9);
near("most 20: payout 16.88", m20.payout, 16.88, 1e-9);
ok("books fee exceeds most fee on $20", b20.ebayFees > m20.ebayFees);

var b10k = MT.compute(withP({ price: 10000, itemCost: 0, shippingCost: 0, supplies: 0, mode: "progressive", rate1: 15.3, limit1: 7500, rate2: 2.35, limit2: 7500, rate3: 2.35 }));
near("books 10k: fvf 1206.25", b10k.fvf, 1206.25, 1e-9);

var card100 = MT.compute(withP({ price: 100, itemCost: 0, shippingCost: 0, supplies: 0, mode: "progressive", rate1: 13.25, limit1: 7500, rate2: 2.35, limit2: 7500, rate3: 2.35 }));
near("cards 100: fvf 13.25", card100.fvf, 13.25, 1e-9);
near("cards 100: fees 13.65", card100.ebayFees, 13.65, 1e-9);
near("cards 100: payout 86.35", card100.payout, 86.35, 1e-9);

var guit100 = MT.compute(withP({ price: 100, itemCost: 0, shippingCost: 0, supplies: 0, mode: "progressive", rate1: 6.7, limit1: 7500, rate2: 2.35, limit2: 7500, rate3: 2.35 }));
near("guitars 100: fvf 6.70", guit100.fvf, 6.70, 1e-9);
near("guitars 100: fees 7.10", guit100.ebayFees, 7.10, 1e-9);
near("guitars 100: payout 92.90", guit100.payout, 92.90, 1e-9);

var nft1000 = MT.compute(withP({ price: 1000, itemCost: 0, shippingCost: 0, supplies: 0, mode: "progressive", rate1: 5, limit1: 1e9, rate2: 5, limit2: 1e9, rate3: 5 }));
near("nft 1000: fvf 50", nft1000.fvf, 50, 1e-9);
near("nft 1000: fees 50.40", nft1000.ebayFees, 50.40, 1e-9);

var heavy10k = MT.compute(withP({ price: 10000, itemCost: 0, shippingCost: 0, supplies: 0, mode: "progressive", rate1: 3, limit1: 15000, rate2: 0.5, limit2: 15000, rate3: 0.5 }));
near("heavy 10k: fvf 300", heavy10k.fvf, 300, 1e-9);
near("heavy 10k: fees 300.40", heavy10k.ebayFees, 300.40, 1e-9);
var heavy20k = MT.compute(withP({ price: 20000, itemCost: 0, shippingCost: 0, supplies: 0, mode: "progressive", rate1: 3, limit1: 15000, rate2: 0.5, limit2: 15000, rate3: 0.5 }));
near("heavy 20k: fvf 475", heavy20k.fvf, 475, 1e-9);
near("heavy 20k: fees 475.40", heavy20k.ebayFees, 475.40, 1e-9);

/* --- 6. sneakers: $150 cliff and waived per-order fee --- */
var sn149 = MT.compute(withP({ price: 149.99, itemCost: 0, shippingCost: 0, supplies: 0, mode: "sneakers" }));
near("sneakers 149.99: fvf 20.3986", sn149.fvf, 20.39864, 1e-6);
near("sneakers 149.99: order fee 0.40", sn149.orderFee, 0.40);
near("sneakers 149.99: fees 20.7986", sn149.ebayFees, 20.79864, 1e-6);
near("sneakers 149.99: payout 129.1914", sn149.payout, 129.19136, 1e-6);
ok("sneakers 149.99 not in sneaker zone", sn149.sneakerZone === false);

var sn150 = MT.compute(withP({ price: 150, itemCost: 0, shippingCost: 0, supplies: 0, mode: "sneakers" }));
near("sneakers 150: fvf 12", sn150.fvf, 12);
near("sneakers 150: order fee 0", sn150.orderFee, 0);
near("sneakers 150: fees 12", sn150.ebayFees, 12);
near("sneakers 150: payout 138", sn150.payout, 138);
near("sneakers 150: effective rate 8%", sn150.effectiveFeeRate * 100, 8, 1e-9);
ok("sneakers 150 in sneaker zone", sn150.sneakerZone === true);
ok("150 keeps $8.81 more than 149.99", Math.abs((sn150.payout - sn149.payout) - 8.80864) < 1e-6);

var sn100 = MT.compute(withP({ price: 100, itemCost: 0, shippingCost: 0, supplies: 0, mode: "sneakers" }));
near("sneakers 100: fvf 13.60", sn100.fvf, 13.60, 1e-9);
near("sneakers 100: fees 14.00", sn100.ebayFees, 14.00, 1e-9);

// The $150 line uses the total amount of the sale (item + shipping + tax)
var snTotal = MT.compute(withP({ price: 140, buyerShipping: 5, salesTaxPct: 7, itemCost: 0, shippingCost: 0, supplies: 0, mode: "sneakers" }));
near("sneakers total 155.15", snTotal.totalSale, 155.15, 1e-9);
near("sneakers total 155.15: fvf 12.412", snTotal.fvf, 12.412, 1e-9);
near("sneakers total 155.15: no order fee", snTotal.orderFee, 0);
ok("sneakers total crosses zone with shipping+tax", snTotal.sneakerZone === true);

var snUnder = MT.compute(withP({ price: 139.99, buyerShipping: 5, salesTaxPct: 7, itemCost: 0, shippingCost: 0, supplies: 0, mode: "sneakers" }));
near("sneakers total 155.14 is old zone", snUnder.totalSale, 155.1393, 1e-4);
// 155.1393 is still >=150 -> 8%, so test a lower price
var snBelow = MT.compute(withP({ price: 130, buyerShipping: 5, salesTaxPct: 7, itemCost: 0, shippingCost: 0, supplies: 0, mode: "sneakers" }));
near("sneakers total 144.45: 13.6% = 19.6452", snBelow.fvf, 19.6452, 1e-6);
near("sneakers total 144.45: order fee 0.40", snBelow.orderFee, 0.40);
ok("sneakers total 144.45 outside zone", snBelow.sneakerZone === false);

/* --- 7. jewelry: 15% whole-sale step, 9% over $5,000 --- */
var jw4000 = MT.compute(withP({ price: 4000, itemCost: 0, shippingCost: 0, supplies: 0, mode: "step", rate1: 15, limit1: 5000, rate2: 9, limit2: 5000, rate3: 9 }));
near("jewelry 4000: fvf 600", jw4000.fvf, 600, 1e-9);
near("jewelry 4000: fees 600.40", jw4000.ebayFees, 600.40, 1e-9);
ok("jewelry 4000 step zone low", jw4000.stepZone === "low");

var jw5000 = MT.compute(withP({ price: 5000, itemCost: 0, shippingCost: 0, supplies: 0, mode: "step", rate1: 15, limit1: 5000, rate2: 9, limit2: 5000, rate3: 9 }));
near("jewelry 5000: fvf 750", jw5000.fvf, 750, 1e-9);
near("jewelry 5000: fees 750.40", jw5000.ebayFees, 750.40, 1e-9);
near("jewelry 5000: payout 4249.60", jw5000.payout, 4249.60, 1e-9);
ok("jewelry 5000 is in low step zone", jw5000.stepZone === "low");

var jw500001 = MT.compute(withP({ price: 5000.01, itemCost: 0, shippingCost: 0, supplies: 0, mode: "step", rate1: 15, limit1: 5000, rate2: 9, limit2: 5000, rate3: 9 }));
near("jewelry 5000.01: fvf 450.0009", jw500001.fvf, 450.0009, 1e-6);
near("jewelry 5000.01: fees 450.4009", jw500001.ebayFees, 450.4009, 1e-6);
near("jewelry 5000.01: payout 4549.6091", jw500001.payout, 4549.6091, 1e-6);
ok("jewelry 5000.01 crossed the step", jw500001.stepZone === "high");
ok("jewelry cliff: one cent keeps $300.01 more", Math.abs((jw500001.payout - jw5000.payout) - 300.0091) < 1e-6);

// shipping and tax push a $4,700 item over the $5,000 line: 4700 + 100 + 7% = 5136
var jwCross = MT.compute(withP({ price: 4700, buyerShipping: 100, salesTaxPct: 7, itemCost: 0, shippingCost: 0, supplies: 0, mode: "step", rate1: 15, limit1: 5000, rate2: 9, limit2: 5000, rate3: 9 }));
near("jewelry 4700+100+7% total 5136", jwCross.totalSale, 5136, 1e-9);
near("jewelry crossed: fvf 462.24", jwCross.fvf, 462.24, 1e-9);
ok("jewelry crossed zone high", jwCross.stepZone === "high");

/* --- 8. bags and bullion steps --- */
var bags2000 = MT.compute(withP({ price: 2000, itemCost: 0, shippingCost: 0, supplies: 0, mode: "step", rate1: 15, limit1: 2000, rate2: 9, limit2: 2000, rate3: 9 }));
near("bags 2000: fvf 300", bags2000.fvf, 300, 1e-9);
near("bags 2000: fees 300.40", bags2000.ebayFees, 300.40, 1e-9);
near("bags 2000: payout 1699.60", bags2000.payout, 1699.60, 1e-9);
var bags200001 = MT.compute(withP({ price: 2000.01, itemCost: 0, shippingCost: 0, supplies: 0, mode: "step", rate1: 15, limit1: 2000, rate2: 9, limit2: 2000, rate3: 9 }));
near("bags 2000.01: fvf 180.0009", bags200001.fvf, 180.0009, 1e-6);
near("bags 2000.01: payout 1819.6091", bags200001.payout, 1819.6091, 1e-6);
ok("bags cliff: one cent keeps $120.01 more", Math.abs((bags200001.payout - bags2000.payout) - 120.0091) < 1e-6);

var bull5000 = MT.compute(withP({ price: 5000, itemCost: 0, shippingCost: 0, supplies: 0, mode: "step", rate1: 13.6, limit1: 7500, rate2: 7, limit2: 7500, rate3: 7 }));
near("bullion 5000: fvf 680", bull5000.fvf, 680, 1e-9);
near("bullion 5000: fees 680.40", bull5000.ebayFees, 680.40, 1e-9);
var bull10000 = MT.compute(withP({ price: 10000, itemCost: 0, shippingCost: 0, supplies: 0, mode: "step", rate1: 13.6, limit1: 7500, rate2: 7, limit2: 7500, rate3: 7 }));
near("bullion 10k: fvf 700", bull10000.fvf, 700, 1e-9);
near("bullion 10k: fees 700.40", bull10000.ebayFees, 700.40, 1e-9);
var bull7500 = MT.compute(withP({ price: 7500, itemCost: 0, shippingCost: 0, supplies: 0, mode: "step", rate1: 13.6, limit1: 7500, rate2: 7, limit2: 7500, rate3: 7 }));
near("bullion 7500: fvf 1020", bull7500.fvf, 1020, 1e-9);

/* --- 9. watches: three progressive bands (15% / 6.5% / 3%) --- */
var WATCH = { itemCost: 0, shippingCost: 0, supplies: 0, mode: "progressive", rate1: 15, limit1: 1000, rate2: 6.5, limit2: 7500, rate3: 3 };
var w1000 = MT.compute(withP(Object.assign({ price: 1000 }, WATCH)));
near("watch 1000: fvf 150", w1000.fvf, 150, 1e-9);
near("watch 1000: fees 150.40", w1000.ebayFees, 150.40, 1e-9);
var w1500 = MT.compute(withP(Object.assign({ price: 1500 }, WATCH)));
near("watch 1500: fvf 182.50", w1500.fvf, 182.50, 1e-9);
near("watch 1500: fees 182.90", w1500.ebayFees, 182.90, 1e-9);
near("watch 1500: payout 1317.10", w1500.payout, 1317.10, 1e-9);
var w7500 = MT.compute(withP(Object.assign({ price: 7500 }, WATCH)));
near("watch 7500: fvf 572.50", w7500.fvf, 572.50, 1e-9);
near("watch 7500: fees 572.90", w7500.ebayFees, 572.90, 1e-9);
var w10000 = MT.compute(withP(Object.assign({ price: 10000 }, WATCH)));
near("watch 10000: fvf 647.50", w10000.fvf, 647.50, 1e-9);
near("watch 10000: fees 647.90", w10000.ebayFees, 647.90, 1e-9);
near("watch 10000: payout 9352.10", w10000.payout, 9352.10, 1e-9);

/* --- 10. per-order fee cutoff and missing costs --- */
var p10 = MT.compute(withP({ price: 10, itemCost: 0, shippingCost: 0, supplies: 0 }));
near("price 10: fvf 1.36", p10.fvf, 1.36, 1e-9);
near("price 10: order fee 0.30", p10.orderFee, 0.30);
near("price 10: fees 1.66", p10.ebayFees, 1.66, 1e-9);

var p1001 = MT.compute(withP({ price: 10.01, itemCost: 0, shippingCost: 0, supplies: 0 }));
near("price 10.01: fvf 1.36136", p1001.fvf, 1.36136, 1e-9);
near("price 10.01: order fee 0.40", p1001.orderFee, 0.40);
near("price 10.01: fees 1.76136", p1001.ebayFees, 1.76136, 1e-9);

var zero = MT.compute(withP({ price: 0, orders: 0 }));
near("price 0: fvf 0", zero.fvf, 0);
near("price 0: order fee 0", zero.orderFee, 0);
near("price 0: total fees 0", zero.ebayFees, 0);
near("price 0: payout 0", zero.payout, 0);
near("price 0: profit -16", zero.profitPerSale, -16);
near("price 0: margin 0", zero.margin, 0);
near("price 0: volume 0", zero.volume, 0);
near("price 0: net 0", zero.netBeforeTax, 0);
near("price 0: take-home margin 0", zero.takeHomeMargin, 0);
ok("price 0: goal unreachable", zero.requiredOrders === null);
near("price 0: target 20 still needs 42.1296", zero.requiredPrice, 42.1296296296, 1e-6);
near("price 0: break-even 18.9815", zero.breakEvenPrice, 18.9814814815, 1e-6);

// buyer shipping alone can cover costs: price 0, buyer pays $20 shipping
var shipOnly = MT.compute(withP({ price: 0, buyerShipping: 20, itemCost: 0, shippingCost: 0, supplies: 0 }));
near("shipping only: total 20", shipOnly.totalSale, 20);
near("shipping only: fvf 2.72", shipOnly.fvf, 2.72, 1e-9);
near("shipping only: order fee 0.40", shipOnly.orderFee, 0.40);
near("shipping only: payout 16.88", shipOnly.payout, 16.88, 1e-9);

// no per-sale costs: ROI is null
var noCost = MT.compute(withP({ itemCost: 0, shippingCost: 0, supplies: 0, listingFees: 0 }));
ok("no costs: ROI is null", noCost.roi === null);
near("no costs: profit 42.80", noCost.profitPerSale, 42.80, 1e-9);
near("no costs: break-even 0", noCost.breakEvenPrice, 0);

/* --- 11. reverse solving: default and tax --- */
var dTarget = MT.compute(withP({ targetProfit: 20 }));
var at20 = MT.compute(withP({ price: dTarget.requiredPrice }));
near("solver default: profit at solved price is 20", at20.profitPerSale, 20, 1e-5);
var below20 = MT.compute(withP({ price: dTarget.requiredPrice - 0.01 }));
ok("solver default: one cent below target misses", below20.profitPerSale < 20 - 1e-6);

var beAt = MT.compute(withP({ price: d.breakEvenPrice }));
near("solver default: profit at break-even is 0", beAt.profitPerSale, 0, 1e-6);
var beBelow = MT.compute(withP({ price: d.breakEvenPrice - 0.01 }));
ok("solver default: one cent below break-even loses", beBelow.profitPerSale < 0);

var taxTarget = MT.compute(withP({ salesTaxPct: 8, targetProfit: 20 }));
var taxAt = MT.compute(withP({ salesTaxPct: 8, price: taxTarget.requiredPrice }));
near("solver tax 8%: profit at solved price is 20", taxAt.profitPerSale, 20, 1e-5);
ok("solver tax 8%: price above no-tax price", taxTarget.requiredPrice > dTarget.requiredPrice);

var promTarget = MT.compute(withP({ promoPct: 5, targetProfit: 20 }));
var promAt = MT.compute(withP({ promoPct: 5, price: promTarget.requiredPrice }));
near("solver promo 5%: profit at solved price is 20", promAt.profitPerSale, 20, 1e-5);

var shipTarget = MT.compute(withP({ buyerShipping: 5, targetProfit: 20 }));
near("solver buyer shipping 5: price 37.1296", shipTarget.requiredPrice, 37.1296296296, 1e-6);
var shipAt = MT.compute(withP({ buyerShipping: 5, price: shipTarget.requiredPrice }));
near("solver buyer shipping 5: profit at solved price is 20", shipAt.profitPerSale, 20, 1e-5);

/* --- 12. reverse solving: category cliffs and the order-fee step --- */
var jwBase = { itemCost: 0, shippingCost: 0, supplies: 0, mode: "step", rate1: 15, limit1: 5000, rate2: 9, limit2: 5000, rate3: 9 };

var jwT4000 = MT.compute(withP(Object.assign({ targetProfit: 4000 }, jwBase)));
near("jewelry target 4000: price 4706.3529", jwT4000.requiredPrice, 4706.3529411765, 1e-6);
var jwAt4000 = MT.compute(withP(Object.assign({ price: jwT4000.requiredPrice }, jwBase)));
near("jewelry target 4000: profit matches", jwAt4000.profitPerSale, 4000, 1e-5);

var jwT4400 = MT.compute(withP(Object.assign({ targetProfit: 4400 }, jwBase)));
near("jewelry target 4400: jumps to 5000.01", jwT4400.requiredPrice, 5000.01, 1e-6);
var jwAt4400 = MT.compute(withP(Object.assign({ price: 5000.01 }, jwBase)));
ok("jewelry at 5000.01 profit 4549.61 exceeds 4400", jwAt4400.profitPerSale >= 4400);

var jwT454960 = MT.compute(withP(Object.assign({ targetProfit: 4549.60 }, jwBase)));
near("jewelry target 4549.60: also 5000.01", jwT454960.requiredPrice, 5000.01, 1e-6);

var jwT4600 = MT.compute(withP(Object.assign({ targetProfit: 4600 }, jwBase)));
near("jewelry target 4600: 9% branch 5055.3846", jwT4600.requiredPrice, 5055.3846153846, 1e-6);
var jwAt4600 = MT.compute(withP(Object.assign({ price: jwT4600.requiredPrice }, jwBase)));
near("jewelry target 4600: profit matches", jwAt4600.profitPerSale, 4600, 1e-5);

var jwTBe = MT.compute(withP(Object.assign({}, jwBase, { itemCost: 100, targetProfit: 0 })));
near("jewelry break-even with $100 cost: 118.1176", jwTBe.requiredPrice, 118.1176470588, 1e-6);
var jwBeAt = MT.compute(withP(Object.assign({}, jwBase, { price: jwTBe.requiredPrice, itemCost: 100 })));
near("jewelry break-even: profit is 0", jwBeAt.profitPerSale, 0, 1e-6);

var bagsBase = { itemCost: 0, shippingCost: 0, supplies: 0, mode: "step", rate1: 15, limit1: 2000, rate2: 9, limit2: 2000, rate3: 9 };
var bagsT1700 = MT.compute(withP(Object.assign({ targetProfit: 1700 }, bagsBase)));
near("bags target 1700: 2000.01", bagsT1700.requiredPrice, 2000.01, 1e-6);
var bagsT1500 = MT.compute(withP(Object.assign({ targetProfit: 1500 }, bagsBase)));
near("bags target 1500: 1765.1765", bagsT1500.requiredPrice, 1765.1764705882, 1e-6);

var snBase = { itemCost: 0, shippingCost: 0, supplies: 0, mode: "sneakers" };
var snT100 = MT.compute(withP(Object.assign({ targetProfit: 100 }, snBase)));
near("sneakers target 100: 116.2037", snT100.requiredPrice, 116.2037037037, 1e-6);
var snAt100 = MT.compute(withP(Object.assign({ price: snT100.requiredPrice }, snBase)));
near("sneakers target 100: profit matches", snAt100.profitPerSale, 100, 1e-5);

var snT130 = MT.compute(withP(Object.assign({ targetProfit: 130 }, snBase)));
near("sneakers target 130: jumps to 150", snT130.requiredPrice, 150, 1e-9);
var snT138 = MT.compute(withP(Object.assign({ targetProfit: 138 }, snBase)));
near("sneakers target 138: 150", snT138.requiredPrice, 150, 1e-9);
var snT139 = MT.compute(withP(Object.assign({ targetProfit: 139 }, snBase)));
near("sneakers target 139: 151.087", snT139.requiredPrice, 151.0869565217, 1e-6);
var snAt139 = MT.compute(withP(Object.assign({ price: snT139.requiredPrice }, snBase)));
near("sneakers target 139: profit matches", snAt139.profitPerSale, 139, 1e-5);

var snT129 = MT.compute(withP(Object.assign({ targetProfit: 129.19 }, snBase)));
near("sneakers target 129.19: stays below 150", snT129.requiredPrice, 149.9884259259, 1e-6);

var watchBase = WATCH;
var wT1000 = MT.compute(withP(Object.assign({ targetProfit: 1000 }, watchBase)));
near("watch target 1000: 1160.8556", wT1000.requiredPrice, 1160.8556149733, 1e-6);
var wAt1000 = MT.compute(withP(Object.assign({ price: wT1000.requiredPrice }, watchBase)));
near("watch target 1000: profit matches", wAt1000.profitPerSale, 1000, 1e-5);

var stepBase = { itemCost: 0, shippingCost: 0, supplies: 0 };
var stepT834 = MT.compute(withP(Object.assign({ targetProfit: 8.34 }, stepBase)));
near("order fee step target 8.34: price 10", stepT834.requiredPrice, 10, 1e-9);
var stepT830 = MT.compute(withP(Object.assign({ targetProfit: 8.30 }, stepBase)));
near("order fee step target 8.30: 9.9537 below the cutoff", stepT830.requiredPrice, 9.9537037037, 1e-6);
var stepT910 = MT.compute(withP(Object.assign({ targetProfit: 9.10 }, stepBase)));
near("order fee step target 9.10: 10.9954 above the cutoff", stepT910.requiredPrice, 10.9953703703, 1e-6);
var stepAt910 = MT.compute(withP(Object.assign({ price: stepT910.requiredPrice }, stepBase)));
near("order fee step target 9.10: profit matches", stepAt910.profitPerSale, 9.10, 1e-5);

var unreachable = MT.compute(withP({ promoPct: 100, targetProfit: 5 }));
ok("100% ad rate: no price works", unreachable.requiredPrice === null);
ok("100% ad rate: fees at target null", unreachable.requiredEbayFees === null);
ok("100% ad rate: goal unreachable with negative profit", MT.compute(withP({ promoPct: 100 })).requiredOrders === null);

var hundred = MT.compute(withP({ mode: "progressive", rate1: 100, limit1: 7500, rate2: 2.35, limit2: 7500, rate3: 2.35 }));
near("100% fvf: fee 50", hundred.fvf, 50);
near("100% fvf: payout -0.40 (per-order fee)", hundred.payout, -0.40, 1e-9);
near("100% fvf: profit -16.40", hundred.profitPerSale, -16.40, 1e-9);
// at 100% up to $7,500 a target is only reached by pricing above $7,500, where the rate drops to 2.35%
near("100% fvf: target 20 solved above the band 7537.276", hundred.requiredPrice, 7537.2759856631, 1e-5);
var hundredFlat = MT.compute(withP({ mode: "progressive", rate1: 100, limit1: 1e9, rate2: 100, limit2: 1e9, rate3: 100 }));
ok("100% fvf flat: target unreachable", hundredFlat.requiredPrice === null);

/* --- 13. monthly profit, tax set-aside, monthly spend and goal --- */
var taxed = MT.compute(withP({ taxPct: 20 }));
near("tax 20%: net still 268", taxed.netBeforeTax, 268);
near("tax 20%: tax 53.60", taxed.tax, 53.60);
near("tax 20%: take-home 214.40", taxed.takeHome, 214.40);
near("tax 20%: take-home margin 42.88%", taxed.takeHomeMargin * 100, 42.88, 1e-9);
ok("tax 20%: 200 goal needs 10 sales", taxed.requiredOrders === 10, String(taxed.requiredOrders));

var spend = MT.compute(withP({ monthlySpend: 25 }));
near("spend 25: net 243", spend.netBeforeTax, 243);
near("spend 25: net per sale 24.30", spend.netPerSale, 24.30);
ok("spend 25: 200 goal needs 9 sales", spend.requiredOrders === 9, String(spend.requiredOrders));

var goal0 = MT.compute(withP({ monthlyGoal: 0 }));
ok("goal 0 needs 0 sales", goal0.requiredOrders === 0);

var loss = MT.compute(withP({ price: 12, itemCost: 10, shippingCost: 5, supplies: 1 }));
// fees: 12 * 13.6% = 1.632 + 0.40 = 2.032; payout 9.968; costs 16 -> -6.032
near("loss: payout 9.968", loss.payout, 9.968, 1e-9);
near("loss: profit -6.032", loss.profitPerSale, -6.032, 1e-9);
near("loss: monthly net -60.32", loss.netBeforeTax, -60.32, 1e-9);
near("loss: no tax on negative profit", loss.tax, 0);
near("loss: take-home equals net", loss.takeHome, -60.32, 1e-9);
ok("loss: goal unreachable", loss.requiredOrders === null);
// break-even: (16 + 0.40) / 0.864 = 18.9815
near("loss: break-even 18.9815", loss.breakEvenPrice, 18.9814814815, 1e-6);

/* --- 14. clamping and edge cases --- */
var clamp = MT.compute(withP({
  price: -50, buyerShipping: -3, salesTaxPct: 200, itemCost: -2, shippingCost: -1, supplies: -3, listingFees: -1,
  orders: -2, promoPct: -1, intlPct: 150, surchargePct: -5, monthlySpend: -10, taxPct: 130, targetProfit: -5,
  monthlyGoal: -100, rate1: 150, limit1: -1, rate2: -4, limit2: -5, rate3: -6
}));
near("clamp: price 0", clamp.price, 0);
near("clamp: buyer shipping 0", clamp.buyerShipping, 0);
near("clamp: sales tax 100", clamp.salesTaxPct, 100);
near("clamp: item cost 0", clamp.itemCost, 0);
near("clamp: shipping cost 0", clamp.shippingCost, 0);
near("clamp: supplies 0", clamp.supplies, 0);
near("clamp: listing fees 0", clamp.listingFees, 0);
near("clamp: orders 0", clamp.orders, 0);
near("clamp: promo 0", clamp.promoPct, 0);
near("clamp: intl 100", clamp.intlPct, 100);
near("clamp: surcharge 0", clamp.surchargePct, 0);
near("clamp: monthly spend 0", clamp.monthlySpend, 0);
near("clamp: tax 100", clamp.taxPct, 100);
near("clamp: target profit 0", clamp.targetProfit, 0);
near("clamp: monthly goal 0", clamp.monthlyGoal, 0);
near("clamp: rate1 100", clamp.rate1, 100);
near("clamp: limit1 0", clamp.limit1, 0);
near("clamp: rate2 0", clamp.rate2, 0);
near("clamp: limit2 0", clamp.limit2, 0);
near("clamp: rate3 0", clamp.rate3, 0);
near("clamp: limit2 raised to limit1", clamp.limit2, clamp.limit1);
near("clamp: no fees at price 0", clamp.ebayFees, 0);

// limit2 below limit1 is lifted to limit1
var lift = MT.compute(withP({ price: 1500, mode: "progressive", rate1: 10, limit1: 1000, rate2: 5, limit2: 500, rate3: 2 }));
near("limit2 lifted to limit1: 1500 pays 1000*10% + 500*2% = 110", lift.fvf, 110, 1e-9);

// invalid/missing numbers fall back to zero rather than NaN
var nan = MT.compute(withP({ price: NaN, rate1: NaN, limit1: undefined, orders: Infinity }));
near("NaN price -> 0", nan.price, 0);
near("NaN rate -> 0", nan.rate1, 0);
near("Infinity orders -> 0", nan.orders, 0);

var unknownMode = MT.compute(withP({ price: 100, mode: "bogus", rate1: 13.6, limit1: 7500, rate2: 2.35, limit2: 7500, rate3: 2.35, itemCost: 0, shippingCost: 0, supplies: 0 }));
ok("unknown mode behaves as progressive", unknownMode.mode === "progressive");
near("unknown mode: 100 pays 13.6 + 0.40", unknownMode.ebayFees, 14.00, 1e-9);

/* --- 15. table rows --- */
var rows = MT.table(D);
ok("default table has 10 rows", rows.length === 10, String(rows.length));
ok("table prices ascend", rows[0].price === 10 && rows[9].price === 7500, String(rows[0].price) + ".." + String(rows[9].price));
var r10 = rows[0], r25 = rows[1], r50 = rows[2], r100 = rows[3], r500 = rows[5], r7500 = rows[9];
near("table 10: fvf 1.36", r10.fvf, 1.36, 1e-9);
near("table 10: order fee 0.30", r10.orderFee, 0.30);
near("table 10: fees 1.66", r10.fees, 1.66, 1e-9);
near("table 10: profit -7.66", r10.profit, -7.66, 1e-9);
near("table 25: fees 3.80", r25.fees, 3.80, 1e-9);
near("table 25: profit 5.20", r25.profit, 5.20, 1e-9);
near("table 50: fees 7.20", r50.fees, 7.20, 1e-9);
near("table 50: profit 26.80", r50.profit, 26.80, 1e-9);
near("table 100: fvf 13.60", r100.fvf, 13.60, 1e-9);
near("table 100: profit 70", r100.profit, 70, 1e-9);
near("table 500: profit 415.60", r500.profit, 415.60, 1e-9);
near("table 7500: fees 1020.40", r7500.fees, 1020.40, 1e-9);
near("table 7500: profit 6463.60", r7500.profit, 6463.60, 1e-9);

var jwTable = MT.table(withP(Object.assign({}, jwBase)));
var jwPrices = jwTable.map(function (r) { return r.price; });
ok("jewelry table includes 4999.99, 5000, 5000.01", jwPrices.indexOf(4999.99) >= 0 && jwPrices.indexOf(5000) >= 0 && jwPrices.indexOf(5000.01) >= 0);
var jwRow5000 = jwTable.filter(function (r) { return r.price === 5000; })[0];
var jwRow500001 = jwTable.filter(function (r) { return r.price === 5000.01; })[0];
near("jewelry table 5000 fees 750.40", jwRow5000.fees, 750.40, 1e-9);
near("jewelry table 5000.01 fees 450.4009", jwRow500001.fees, 450.4009, 1e-6);

var snTable = MT.table(withP(Object.assign({}, snBase)));
var snRow149 = snTable.filter(function (r) { return r.price === 149.99; })[0];
var snRow150 = snTable.filter(function (r) { return r.price === 150; })[0];
ok("sneakers table includes 149.99 and 150", !!snRow149 && !!snRow150);
near("sneakers table 149.99 fees 20.7986", snRow149.fees, 20.79864, 1e-6);
near("sneakers table 150 fees 12", snRow150.fees, 12, 1e-9);

var watchTable = MT.table(withP(Object.assign({}, WATCH)));
var watchPrices = watchTable.map(function (r) { return r.price; });
ok("watch table includes 1000 and 7500", watchPrices.indexOf(1000) >= 0 && watchPrices.indexOf(7500) >= 0);

var tableTax = MT.table(withP({ salesTaxPct: 8 }));
near("table with 8% tax: 50 total 54", tableTax[2].totalSale, 54, 1e-9);
near("table with 8% tax: 50 fees 7.744", tableTax[2].fees, 7.744, 1e-9);
near("table with 8% tax: 50 payout 42.256", tableTax[2].payout, 42.256, 1e-9);

/* --- 16. exported helpers --- */
ok("categories exported", !!MT.categories.most && !!MT.categories.jewelry && !!MT.categories.sneakers);
near("categories most rate 13.6", MT.categories.most.rate1, 13.6);
near("categories books rate 15.3", MT.categories.books.rate1, 15.3);
near("categories cards rate 13.25", MT.categories.cards.rate1, 13.25);
near("categories jewelry mode step", MT.categories.jewelry.mode === "step" ? 1 : 0, 1);
near("categories watches 3 bands", MT.categories.watches.limit2, 7500);
near("categories sneakers mode", MT.categories.sneakers.mode === "sneakers" ? 1 : 0, 1);
near("order constants", MT.order.low, 0.30);
near("order high", MT.order.high, 0.40);
near("order cutoff", MT.order.cutoff, 10);
near("sneaker threshold", MT.order.sneakerAt, 150);
near("fvf helper progressive", MT.fvfForTotal(50, { mode: "progressive", rate1: 13.6, limit1: 7500, rate2: 2.35, limit2: 7500, rate3: 2.35 }), 6.80, 1e-9);
near("order fee helper 10", MT.orderFeeForTotal(10, { mode: "progressive", orderFeeLow: 0.30, orderFeeHigh: 0.40, orderFeeCutoff: 10 }), 0.30);
near("order fee helper 10.01", MT.orderFeeForTotal(10.01, { mode: "progressive", orderFeeLow: 0.30, orderFeeHigh: 0.40, orderFeeCutoff: 10 }), 0.40);

/* --- done --- */
JSON.stringify({ pass: pass, fails: fails });

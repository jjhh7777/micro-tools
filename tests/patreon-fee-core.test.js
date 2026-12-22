// Unit tests for the Patreon fee & net payout calculator core (no DOM, no Node APIs).
// Built and run by tests/run_patreon_tests.py with QuickJS:
//   python3 tests/run_patreon_tests.py
// The calculation core is extracted from patreon-fee-calculator.html between
// its "pure calculation core" markers, so the tests always exercise the
// shipped code.

var MT = window.MTPatreon;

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
  tierPrice: 10, members: 100, platformFeePct: 10, procPct: 2.9, procFixed: 0.30,
  annualSharePct: 0, annualDiscountPct: 16, foreignSharePct: 0, iosSharePct: 0, appleFeePct: 30,
  offsetIos: true, salesTaxPct: 0, feeVatPct: 0, payoutsPerMonth: 1, monthlyCosts: 0,
  incomeTaxPct: 0, targetNetPerMember: 4, monthlyGoal: 3000, payout: "usDirect"
};

/* --- 1. default scenario: $10 tier, 100 members, standard 10%, 2.9% + $0.30, US direct deposit --- */
var d = MT.compute(D);
near("default monthly net per member 8.41", d.netPerMember, 8.41, 1e-9);
near("default fees per member 1.59", d.feesPerMember, 1.59, 1e-9);
near("default gross per member 10", d.grossPerMember, 10, 1e-9);
near("default gross 1000", d.gross, 1000);
near("default list value 1000", d.listValue, 1000);
near("default iOS gross-up 0", d.iosGrossUp, 0);
near("default platform fee 100", d.platformFee, 100);
near("default platform rate 10%", d.platformRate, 0.10, 1e-12);
near("default VAT on fee 0", d.feeVat, 0);
near("default processing 59", d.processing, 59);
near("default Apple fee 0", d.appleFee, 0);
near("default conversion 0", d.conversion, 0);
near("default total fees 159", d.totalFees, 159);
near("default effective fee rate 15.9%", d.effectiveFeeRate, 0.159, 1e-12);
near("default balance 841", d.balance, 841);
near("default payout fee 0.25", d.payoutFee, 0.25);
near("default payout amount 840.75", d.payoutAmount, 840.75);
near("default profit before tax 840.75", d.profitBeforeTax, 840.75);
near("default tax 0", d.taxSetAside, 0);
near("default take-home 840.75", d.takeHome, 840.75);
near("default take-home per member 8.4075", d.takeHomePerMember, 8.4075, 1e-9);
near("default keep rate 84.075%", d.keepRate, 0.84075, 1e-12);
ok("default payout key usDirect", d.payoutKey === "usDirect");
ok("default monthly web net 8.41", Math.abs(d.parts.monthlyNet - 8.41) < 1e-9);
near("default monthly processing 0.59", d.parts.monthlyProc, 0.59, 1e-9);
near("default monthly platform 1.00", d.parts.monthlyPlatform, 1.00, 1e-9);
near("default annual payment 100.80", d.parts.annualGrossYear, 100.80, 1e-9);
near("default annual net per month 7.2914", d.parts.annualNet, 7.2914, 1e-9);
near("default annual net per year 87.4968", d.parts.annualNetYear, 87.4968, 1e-9);
near("default annual processing per year 3.2232", d.parts.annualProcYear, 3.2232, 1e-9);
near("default iOS price 14.285714 (prices raised)", d.parts.iosPrice, 10 / 0.70, 1e-9);
near("default iOS net 8.571428", d.parts.iosNet, 10 - 10 / 0.70 * 0.10, 1e-9);

/* --- 2. pricing targets & solvers (default) --- */
near("default required tier price for $4 net 4.94", d.requiredTierPrice, 4.94, 1e-9);
near("default required tier fees 0.93726", d.requiredTierFees, 0.93726, 1e-9);
near("default required tier member pays 4.94", d.requiredTierMemberPays, 4.94, 1e-9);
near("default required tier net 4.00274", d.requiredTierNet, 4.00274, 1e-9);
ok("default required members for $3,000 357", d.requiredMembers === 357, String(d.requiredMembers));
ok("default break-even members 0", d.breakEvenMembers === 0, String(d.breakEvenMembers));
ok("default target net 4", d.targetNetPerMember === 4);
ok("default monthly goal 3000", d.monthlyGoal === 3000);
var d8 = MT.compute(withP({ targetNetPerMember: 8 }));
near("$8 net per member needs 9.53 tier", d8.requiredTierPrice, 9.53, 1e-9);
var d3 = MT.compute(withP({ targetNetPerMember: 3 }));
near("$3 net per member needs 3.79 tier", d3.requiredTierPrice, 3.79, 1e-9);
var d15 = MT.compute(withP({ targetNetPerMember: 15 }));
near("$15 net per member needs 17.57 tier", d15.requiredTierPrice, 17.57, 1e-9);
var d1 = MT.compute(withP({ targetNetPerMember: 1 }));
near("$1 net per member needs 1.50 tier", d1.requiredTierPrice, 1.50, 1e-9);
var d0t = MT.compute(withP({ targetNetPerMember: 0 }));
near("$0 net target needs 0 tier", d0t.requiredTierPrice, 0, 1e-9);
near("$0 net target fees 0", d0t.requiredTierFees, 0, 1e-9);
var d0g = MT.compute(withP({ monthlyGoal: 0 }));
ok("$0 goal needs 0 members", d0g.requiredMembers === 0, String(d0g.requiredMembers));

/* --- 3. plan comparison (platform fee only, default) --- */
near("compare Pro 8% take-home 860.75", d.compare.pro.takeHome, 860.75);
near("compare Pro 8% delta +20", d.compare.pro.delta, 20);
near("compare Founders 5% take-home 890.75", d.compare.founders.takeHome, 890.75);
near("compare Founders 5% delta +50", d.compare.founders.delta, 50);
near("compare Pro + Merch 11% take-home 830.75", d.compare.proMerch.takeHome, 830.75);
near("compare Pro + Merch 11% delta -10", d.compare.proMerch.delta, -10);
near("compare Standard 10% take-home 840.75", d.compare.standard.takeHome, 840.75);
near("compare Standard 10% delta 0", d.compare.standard.delta, 0, 1e-12);
ok("compare Pro platform pct 8", d.compare.pro.platformFeePct === 8);
ok("compare Founders platform pct 5", d.compare.founders.platformFeePct === 5);
ok("compare Pro + Merch platform pct 11", d.compare.proMerch.platformFeePct === 11);

/* --- 4. tier price ladder on the standard 10% plan --- */
var t5 = MT.compute(withP({ tierPrice: 5 }));
near("$5 net per member 4.055", t5.netPerMember, 4.055, 1e-9);
near("$5 fees per member 0.945", t5.feesPerMember, 0.945, 1e-9);
near("$5 effective rate 18.9%", t5.effectiveFeeRate, 0.189, 1e-12);
near("$5 take-home 405.25", t5.takeHome, 405.25);
near("$5 keep rate 81.05%", t5.keepRate, 0.8105, 1e-12);
var t3 = MT.compute(withP({ tierPrice: 3 }));
near("$3 net per member 2.313", t3.netPerMember, 2.313, 1e-9);
near("$3 fees per member 0.687", t3.feesPerMember, 0.687, 1e-9);
near("$3 effective rate 22.9%", t3.effectiveFeeRate, 0.229, 1e-12);
near("$3 take-home 231.05", t3.takeHome, 231.05);
var t1 = MT.compute(withP({ tierPrice: 1 }));
near("$1 net per member 0.571", t1.netPerMember, 0.571, 1e-9);
near("$1 fees per member 0.429", t1.feesPerMember, 0.429, 1e-9);
near("$1 effective rate 42.9%", t1.effectiveFeeRate, 0.429, 1e-12);
near("$1 take-home 56.85", t1.takeHome, 56.85);
var t25 = MT.compute(withP({ tierPrice: 25 }));
near("$25 net per member 21.475", t25.netPerMember, 21.475, 1e-9);
near("$25 fees per member 3.525", t25.feesPerMember, 3.525, 1e-9);
near("$25 effective rate 14.1%", t25.effectiveFeeRate, 0.141, 1e-12);
near("$25 take-home 2147.25", t25.takeHome, 2147.25);
var t100 = MT.compute(withP({ tierPrice: 100 }));
near("$100 net per member 86.8", t100.netPerMember, 86.8, 1e-9);
near("$100 fees per member 13.2", t100.feesPerMember, 13.2, 1e-9);
near("$100 processing 320", t100.processing, 320);
near("$100 take-home 8679.75", t100.takeHome, 8679.75);
near("$100 effective rate 13.2%", t100.effectiveFeeRate, 0.132, 1e-12);

/* --- 5. legacy plans and processing presets --- */
var pro3 = MT.compute(withP({ tierPrice: 3, platformFeePct: 8, procPct: 5, procFixed: 0.10, members: 200 }));
near("legacy Pro micro $3 net 2.51", pro3.netPerMember, 2.51, 1e-9);
near("legacy Pro micro $3 fees 0.49", pro3.feesPerMember, 0.49, 1e-9);
near("legacy Pro micro $3 effective 16.333%", pro3.effectiveFeeRate, 0.163333333333, 1e-9);
near("legacy Pro micro $3 gross 600", pro3.gross, 600);
near("legacy Pro micro $3 platform 48", pro3.platformFee, 48);
near("legacy Pro micro $3 processing 50", pro3.processing, 50);
near("legacy Pro micro $3 take-home 501.75", pro3.takeHome, 501.75);
near("legacy Pro micro $3 keep 83.625%", pro3.keepRate, 0.83625, 1e-12);
var pro3std = MT.compute(withP({ tierPrice: 3, platformFeePct: 8 }));
near("legacy Pro $3 at standard processing net 2.373", pro3std.netPerMember, 2.373, 1e-9);
near("legacy Pro $3 at standard processing fees 0.627", pro3std.feesPerMember, 0.627, 1e-9);
near("legacy Pro micro saves 0.137 on $3", pro3.netPerMember - pro3std.netPerMember, 0.137, 1e-9);
var pro1 = MT.compute(withP({ tierPrice: 1, platformFeePct: 8, procPct: 5, procFixed: 0.10 }));
near("legacy Pro micro $1 net 0.77", pro1.netPerMember, 0.77, 1e-9);
near("legacy Pro micro $1 fees 0.23", pro1.feesPerMember, 0.23, 1e-9);
near("legacy Pro micro $1 keep 77%", pro1.keepRate, 0.7675, 1e-12);
var pro1std = MT.compute(withP({ tierPrice: 1, platformFeePct: 8 }));
near("legacy Pro $1 standard net 0.591", pro1std.netPerMember, 0.591, 1e-9);
var proIntl3 = MT.compute(withP({ tierPrice: 3, platformFeePct: 8, procPct: 6, procFixed: 0.10 }));
near("legacy micro non-US PayPal $3 net 2.48", proIntl3.netPerMember, 2.48, 1e-9);
near("legacy micro non-US PayPal $3 fees 0.52", proIntl3.feesPerMember, 0.52, 1e-9);
var founders = MT.compute(withP({ platformFeePct: 5, procPct: 1.6, procFixed: 0.30, members: 150 }));
near("Founders card $10 net 9.04", founders.netPerMember, 9.04, 1e-9);
near("Founders card $10 fees 0.96", founders.feesPerMember, 0.96, 1e-9);
near("Founders card $10 gross 1500", founders.gross, 1500);
near("Founders card $10 platform 75", founders.platformFee, 75);
near("Founders card $10 processing 69", founders.processing, 69);
near("Founders card $10 take-home 1355.75", founders.takeHome, 1355.75);
near("Founders card $10 effective 9.6%", founders.effectiveFeeRate, 0.096, 1e-12);
var foundersPaypal = MT.compute(withP({ platformFeePct: 5, procPct: 2.65, procFixed: 0.28 }));
near("Founders PayPal $10 processing per member 0.545", foundersPaypal.parts.monthlyProc, 0.545, 1e-9);
near("Founders PayPal $10 net 8.955", foundersPaypal.netPerMember, 8.955, 1e-9);
var proPlan = MT.compute(withP({ platformFeePct: 8, members: 150, monthlyGoal: 1000 }));
near("Legacy Pro 150 members take-home 1291.25", proPlan.takeHome, 1291.25);
near("Legacy Pro compare standard delta -30", proPlan.compare.standard.delta, -30);
near("Legacy Pro compare Pro delta 0", proPlan.compare.pro.delta, 0, 1e-12);
near("Legacy Pro compare Founders +45", proPlan.compare.founders.delta, 45);
near("Legacy Pro compare Pro + Merch -45", proPlan.compare.proMerch.delta, -45);
var intl = MT.compute(withP({ procPct: 3.9, procFixed: 0.30 }));
near("non-US PayPal $10 processing per member 0.69", intl.parts.monthlyProc, 0.69, 1e-9);
near("non-US PayPal $10 net 8.31", intl.netPerMember, 8.31, 1e-9);
near("non-US PayPal $10 take-home 830.75", intl.takeHome, 830.75);

/* --- 6. annual billing --- */
var ann = MT.compute(withP({ members: 200, annualSharePct: 40 }));
near("annual 40% blended net per member 7.96256", ann.netPerMember, 7.96256, 1e-9);
near("annual 40% gross 1872", ann.gross, 1872);
near("annual 40% platform 187.2", ann.platformFee, 187.2);
near("annual 40% processing 92.288", ann.processing, 92.288, 1e-9);
near("annual 40% total fees 279.488", ann.totalFees, 279.488, 1e-9);
near("annual 40% balance 1592.512", ann.balance, 1592.512, 1e-9);
near("annual 40% take-home 1592.262", ann.takeHome, 1592.262, 1e-9);
near("annual 40% effective rate 14.9299%", ann.effectiveFeeRate, 0.149299145299, 1e-9);
near("annual member monthly net 7.2914", ann.parts.annualNet, 7.2914, 1e-9);
near("annual member yearly payment 100.80", ann.parts.annualGrossYear, 100.80, 1e-9);
near("annual member yearly platform 10.08", ann.parts.annualPlatformYear, 10.08, 1e-9);
near("annual member yearly processing 3.2232", ann.parts.annualProcYear, 3.2232, 1e-9);
near("annual member yearly net 87.4968", ann.parts.annualNetYear, 87.4968, 1e-9);
var allMonthly200 = MT.compute(withP({ members: 200 }));
near("all-monthly 200 take-home 1681.75", allMonthly200.takeHome, 1681.75);
near("annual mix loses 89.488 vs all monthly", allMonthly200.takeHome - ann.takeHome, 89.488, 1e-9);
var annNoDisc = MT.compute(withP({ annualSharePct: 100, annualDiscountPct: 0 }));
near("annual with 0% discount nets 8.685/mo", annNoDisc.parts.annualNet, 8.685, 1e-9);
near("annual 0% discount saves 11 fixed fees (8.685 vs 8.41)", annNoDisc.parts.annualNet - 8.41, 0.275, 1e-9);
near("annual processing at 0% discount 0.315", annNoDisc.parts.annualProc, 0.29 + 0.30 / 12, 1e-9);
var annOnly = MT.compute(withP({ tierPrice: 10, members: 100, annualSharePct: 100, annualDiscountPct: 16 }));
near("all-annual $10 net per member 7.2914", annOnly.netPerMember, 7.2914, 1e-9);
near("all-annual gross 840", annOnly.gross, 840);
near("all-annual platform 84", annOnly.platformFee, 84, 1e-9);
near("all-annual processing 26.86", annOnly.processing, 26.86, 1e-9);

/* --- 7. iOS in-app purchases --- */
var ios50 = MT.compute(withP({ members: 200, iosSharePct: 50 }));
near("iOS 50% raised gross 2428.5714", ios50.gross, 200 * (5 + 10 / 0.70 * 0.5), 1e-6);
near("iOS 50% list value 2000", ios50.listValue, 2000);
near("iOS 50% gross-up 428.5714", ios50.iosGrossUp, 200 * (10 / 0.70 - 10) * 0.5, 1e-6);
near("iOS 50% platform 242.8571", ios50.platformFee, 200 * (0.5 + 0.10 * 10 / 0.70 * 0.5), 1e-6);
near("iOS 50% processing 59", ios50.processing, 59, 1e-9);
near("iOS 50% Apple fee 428.5714", ios50.appleFee, 200 * 0.5 * 10 / 0.70 * 0.30, 1e-6);
near("iOS 50% total fees 730.4286", ios50.totalFees, 730.4285714286, 1e-6);
near("iOS 50% balance 1698.1429", ios50.balance, 1698.1428571429, 1e-6);
near("iOS 50% take-home 1697.8929", ios50.takeHome, 1697.8928571429, 1e-6);
near("iOS 50% net per member 8.490714", ios50.netPerMember, 8.4907142857, 1e-6);
near("iOS member price 14.285714", ios50.parts.iosPrice, 14.2857142857, 1e-6);
near("iOS member Apple fee 4.285714", ios50.parts.iosApple, 4.2857142857, 1e-6);
near("iOS member platform fee 1.428571", ios50.parts.iosPlatform, 1.4285714286, 1e-6);
near("iOS member net 8.571429", ios50.parts.iosNet, 8.5714285714, 1e-6);
near("iOS 50% effective fee rate 30.0765%", ios50.effectiveFeeRate, 730.4285714286 / 2428.5714285714, 1e-9);

var iosAbs = MT.compute(withP({ members: 200, iosSharePct: 50, offsetIos: false }));
near("iOS absorbed gross 2000", iosAbs.gross, 2000);
near("iOS absorbed gross-up 0", iosAbs.iosGrossUp, 0);
near("iOS absorbed platform 200", iosAbs.platformFee, 200, 1e-9);
near("iOS absorbed processing 59", iosAbs.processing, 59, 1e-9);
near("iOS absorbed Apple fee 300", iosAbs.appleFee, 300, 1e-9);
near("iOS absorbed total fees 559", iosAbs.totalFees, 559, 1e-9);
near("iOS absorbed balance 1441", iosAbs.balance, 1441, 1e-9);
near("iOS absorbed take-home 1440.75", iosAbs.takeHome, 1440.75, 1e-9);
near("iOS absorbed net per member 7.205", iosAbs.netPerMember, 7.205, 1e-9);
near("iOS absorbed member price 10", iosAbs.parts.iosPrice, 10, 1e-9);
near("iOS absorbed member Apple fee 3", iosAbs.parts.iosApple, 3, 1e-9);
near("iOS absorbed member platform 1", iosAbs.parts.iosPlatform, 1, 1e-9);
near("iOS absorbed member net 6", iosAbs.parts.iosNet, 6, 1e-9);
near("iOS offset beats absorbed by 257.14", ios50.takeHome - iosAbs.takeHome, 257.1428571429, 1e-6);

var ios15 = MT.compute(withP({ iosSharePct: 50, appleFeePct: 15 }));
near("iOS 15% renewal price 11.764706", ios15.parts.iosPrice, 10 / 0.85, 1e-6);
near("iOS 15% Apple fee 1.764706", ios15.parts.iosApple, 10 / 0.85 * 0.15, 1e-6);
near("iOS 15% platform 1.176471", ios15.parts.iosPlatform, 10 / 0.85 * 0.10, 1e-6);
near("iOS 15% net 8.823529", ios15.parts.iosNet, 10 / 0.85 * (1 - 0.15 - 0.10), 1e-6);
var ios100 = MT.compute(withP({ iosSharePct: 100, offsetIos: true }));
near("iOS 100% offset: price 14.285714", ios100.parts.iosPrice, 10 / 0.70, 1e-6);
near("iOS 100% offset: processing 0", ios100.processing, 0, 1e-12);
near("iOS 100% offset: net per member 8.571429", ios100.netPerMember, 10 - 10 / 0.70 * 0.10, 1e-6);
var ios0 = MT.compute(withP({ iosSharePct: 0 }));
near("iOS 0%: no Apple fee", ios0.appleFee, 0);
near("iOS 0%: no gross-up", ios0.iosGrossUp, 0);

/* --- 8. foreign currency conversion --- */
var fx = MT.compute(withP({ foreignSharePct: 30 }));
near("foreign 30% conversion per member 0.075", fx.parts.conversion, 0.075, 1e-9);
near("foreign 30% conversion total 7.50", fx.conversion, 7.50, 1e-9);
near("foreign 30% fees per member 1.665", fx.feesPerMember, 1.665, 1e-9);
near("foreign 30% net per member 8.335", fx.netPerMember, 8.335, 1e-9);
near("foreign 30% take-home 833.25", fx.takeHome, 833.25);
near("foreign 30% effective 16.65%", fx.effectiveFeeRate, 0.1665, 1e-12);
var fx100 = MT.compute(withP({ foreignSharePct: 100, conversionPct: 2.5 }));
near("foreign 100% conversion 25", fx100.conversion, 25, 1e-9);
var convOverride = MT.compute(withP({ foreignSharePct: 100, conversionPct: 4 }));
near("conversionPct override 4% -> 40", convOverride.conversion, 40, 1e-9);
ok("conversionPct default 2.5 exported", MT.conversionPct === 2.5);

/* --- 9. sales tax inside the price, VAT on Patreon's fee --- */
var st20 = MT.compute(withP({ salesTaxPct: 20 }));
near("sales tax 20% platform fee base 8.3333", st20.parts.monthlyBase, 10 / 1.2, 1e-9);
near("sales tax 20% platform fee 0.83333/member", st20.parts.monthlyPlatform, 10 / 1.2 * 0.10, 1e-9);
near("sales tax 20% processing unchanged 0.59", st20.parts.monthlyProc, 0.59, 1e-9);
near("sales tax 20% net per member 8.576667", st20.netPerMember, 8.576667, 1e-6);
near("sales tax 20% take-home 857.4167", st20.takeHome, 857.4166666667, 1e-6);
near("sales tax 20% platform total 83.3333", st20.platformFee, 83.3333333333, 1e-6);
near("sales tax 20% effective 14.2333%", st20.effectiveFeeRate, 142.3333333333 / 1000, 1e-9);

var vat20 = MT.compute(withP({ feeVatPct: 20 }));
near("VAT on fee 20% adds 20", vat20.feeVat, 20);
near("VAT on fee 20% total fees 179", vat20.totalFees, 179);
near("VAT on fee 20% balance 821", vat20.balance, 821);
near("VAT on fee 20% take-home 820.75", vat20.takeHome, 820.75);
near("VAT on fee 20% net per member 8.21", vat20.netPerMember, 8.21, 1e-9);

var eu = MT.compute(withP({ salesTaxPct: 20, feeVatPct: 20 }));
near("20% VAT in price + 20% VAT on fee: platform 83.3333", eu.platformFee, 83.3333333333, 1e-6);
near("20% VAT in price + 20% VAT on fee: VAT 16.6667", eu.feeVat, 16.6666666667, 1e-6);
near("20% VAT in price + 20% VAT on fee: total 159", eu.totalFees, 159, 1e-6);
near("20% VAT in price + 20% VAT on fee: net per member 8.41", eu.netPerMember, 8.41, 1e-6);
near("20% VAT in price + 20% VAT on fee: take-home 840.75", eu.takeHome, 840.75, 1e-6);

/* --- 10. payout fees --- */
var paypal = MT.compute(withP({ payout: "paypal" }));
near("PayPal payout fee 8.41 (1% of 841)", paypal.payoutFee, 8.41, 1e-9);
near("PayPal payout take-home 832.59", paypal.takeHome, 832.59, 1e-9);
ok("PayPal payout key exported", paypal.payoutKey === "paypal");
var payoneer = MT.compute(withP({ payout: "payoneer" }));
near("Payoneer payout fee 1.00", payoneer.payoutFee, 1.00, 1e-9);
near("Payoneer take-home 840.00", payoneer.takeHome, 840.00, 1e-9);
var bankLocal = MT.compute(withP({ payout: "bankLocal" }));
near("bank local payout fee 0.50", bankLocal.payoutFee, 0.50, 1e-9);
var bankUsdLocal = MT.compute(withP({ payout: "bankUsdLocal" }));
near("USD to local bank payout fee 13.2855", bankUsdLocal.payoutFee, 13.2855, 1e-9);
near("USD to local bank take-home 827.7145", bankUsdLocal.takeHome, 827.7145, 1e-9);
var bankUsdUsd = MT.compute(withP({ payout: "bankUsdUsd" }));
near("USD to USD bank payout fee 0.50", bankUsdUsd.payoutFee, 0.50, 1e-9);

var twoPayouts = MT.compute(withP({ payoutsPerMonth: 2 }));
near("2 direct deposits cost 0.50", twoPayouts.payoutFee, 0.50, 1e-9);
near("2 direct deposits take-home 840.50", twoPayouts.takeHome, 840.50, 1e-9);
var twoIntl = MT.compute(withP({ payout: "bankUsdLocal", payoutsPerMonth: 2 }));
near("2 USD-to-local payouts cost 13.5355", twoIntl.payoutFee, 13.5355, 1e-9);
near("2 USD-to-local take-home 827.4645", twoIntl.takeHome, 827.4645, 1e-9);
var zeroPayouts = MT.compute(withP({ payoutsPerMonth: 0 }));
near("payoutsPerMonth 0 clamps to 1 (0.25 fee)", zeroPayouts.payoutFee, 0.25, 1e-9);
ok("payoutsPerMonth 0 reported as 1", zeroPayouts.payoutsPerMonth === 1);

var high = MT.compute(withP({ tierPrice: 50, members: 400, payout: "paypal" }));
near("high earner gross 20000", high.gross, 20000);
near("high earner platform 2000", high.platformFee, 2000);
near("high earner processing 700", high.processing, 700);
near("high earner balance 17300", high.balance, 17300);
near("PayPal 1% would be 173 but cap is 20", high.payoutFee, 20, 1e-9);
near("high earner take-home 17280", high.takeHome, 17280);
near("high earner net per member 43.25", high.netPerMember, 43.25, 1e-9);
near("high earner effective 13.5%", high.effectiveFeeRate, 0.135, 1e-12);

var tinyPaypal = MT.compute(withP({ tierPrice: 1, members: 1, payout: "paypal" }));
near("tiny balance 0.571 -> PayPal fee min 0.25", tinyPaypal.payoutFee, 0.25, 1e-9);
near("tiny PayPal take-home 0.321", tinyPaypal.takeHome, 0.321, 1e-9);

/* payoutFeeFor helper */
var pf1 = MT.payoutFee(841, 1, MT.payouts.paypal);
near("payoutFeeFor PayPal $841 fee 8.41", pf1.feePerPayout, 8.41, 1e-9);
ok("payoutFeeFor PayPal $841 total 8.41", Math.abs(pf1.total - 8.41) < 1e-9);
var pf2 = MT.payoutFee(17300, 1, MT.payouts.paypal);
near("payoutFeeFor PayPal cap 20", pf2.feePerPayout, 20, 1e-9);
var pf3 = MT.payoutFee(10, 1, MT.payouts.paypal);
near("payoutFeeFor PayPal min 0.25", pf3.feePerPayout, 0.25, 1e-9);
var pf4 = MT.payoutFee(0, 1, MT.payouts.usDirect);
near("payoutFeeFor zero balance fee 0", pf4.total, 0, 1e-12);
var pf5 = MT.payoutFee(0.10, 1, MT.payouts.paypal);
near("payoutFeeFor fee never exceeds the payout (0.10)", pf5.feePerPayout, 0.10, 1e-9);
var pf6 = MT.payoutFee(1000, 1, MT.payouts.bankUsdLocal);
near("payoutFeeFor USD-to-local 15.75", pf6.feePerPayout, 15.75, 1e-9);
var pf7 = MT.payoutFee(1000, 0, MT.payouts.usDirect);
ok("payoutFeeFor 0 payouts treated as 1", Math.abs(pf7.total - 0.25) < 1e-9);

/* --- 11. monthly costs, income tax, break-even, negative profit --- */
var ct = MT.compute(withP({ monthlyCosts: 300, incomeTaxPct: 25 }));
near("costs 300 + 25% tax: profit before tax 540.75", ct.profitBeforeTax, 540.75);
near("costs 300 + 25% tax: tax set-aside 135.1875", ct.taxSetAside, 135.1875, 1e-9);
near("costs 300 + 25% tax: take-home 405.5625", ct.takeHome, 405.5625, 1e-9);
near("costs 300 + 25% tax: take-home per member 4.055625", ct.takeHomePerMember, 4.055625, 1e-9);
near("costs 300 + 25% tax: keep rate 40.556%", ct.keepRate, 0.4055625, 1e-9);
ok("costs 300: break-even members 36", ct.breakEvenMembers === 36, String(ct.breakEvenMembers));
ok("costs 300 + 25% tax, $3,000 goal needs 512", ct.requiredMembers === 512, String(ct.requiredMembers));
near("costs 300: effective fee rate still 15.9%", ct.effectiveFeeRate, 0.159, 1e-12);

var neg = MT.compute(withP({ tierPrice: 1, members: 10, monthlyCosts: 100 }));
near("negative profit: balance 5.71", neg.balance, 5.71, 1e-9);
near("negative profit: profit before tax -94.54", neg.profitBeforeTax, -94.54);
near("negative profit: tax 0", neg.taxSetAside, 0);
near("negative profit: take-home -94.54", neg.takeHome, -94.54);
ok("negative profit: $3,000 goal needs 5430 members", neg.requiredMembers === 5430, String(neg.requiredMembers));
ok("negative profit: break-even for $100 costs 176 members", neg.breakEvenMembers === 176, String(neg.breakEvenMembers));
near("negative profit: keep rate -945.4%", neg.keepRate, -9.454, 1e-9);

var zeroMembers = MT.compute(withP({ members: 0 }));
near("0 members: gross 0", zeroMembers.gross, 0);
near("0 members: total fees 0", zeroMembers.totalFees, 0);
near("0 members: payout fee 0", zeroMembers.payoutFee, 0);
near("0 members: take-home 0", zeroMembers.takeHome, 0);
near("0 members: net per member still 8.41", zeroMembers.netPerMember, 8.41, 1e-9);
ok("0 members: $3,000 goal still 357", zeroMembers.requiredMembers === 357, String(zeroMembers.requiredMembers));
near("0 members: effective fee rate 0", zeroMembers.effectiveFeeRate, 0, 1e-12);
var zeroMembersCosts = MT.compute(withP({ members: 0, monthlyCosts: 50 }));
near("0 members with costs: take-home -50", zeroMembersCosts.takeHome, -50);
ok("0 members with costs: break-even 6 (50 / 8.41)", zeroMembersCosts.breakEvenMembers === 6, String(zeroMembersCosts.breakEvenMembers));

/* --- 12. iOS, annual and plan solvers from other inputs --- */
var iosSolve = MT.compute(withP({ iosSharePct: 50, members: 200, targetNetPerMember: 8 }));
near("iOS 50% raised: $8 net per member needs 9.44 tier", iosSolve.requiredTierPrice, 9.44, 1e-9);
var iosAbsSolve = MT.compute(withP({ iosSharePct: 50, offsetIos: false, targetNetPerMember: 8 }));
near("iOS 50% absorbed: $8 net per member needs 11.09 tier", iosAbsSolve.requiredTierPrice, 11.09, 1e-9);
var annSolve = MT.compute(withP({ annualSharePct: 40, targetNetPerMember: 4 }));
near("annual 40%: $4 net per member needs 5.14 tier", annSolve.requiredTierPrice, 5.14, 1e-9);
var vatSolve = MT.compute(withP({ feeVatPct: 20, targetNetPerMember: 4 }));
near("20% VAT on fee: $4 net per member needs 5.06 tier", vatSolve.requiredTierPrice, 5.06, 1e-9);
near("20% VAT on fee: $9 net per member needs 10.93 tier", MT.compute(withP({ feeVatPct: 20, targetNetPerMember: 9 })).requiredTierPrice, 10.93, 1e-9);
var unreachable = MT.compute(withP({ platformFeePct: 100 }));
ok("100% platform fee: no tier reaches $4 net", unreachable.requiredTierPrice === null, String(unreachable.requiredTierPrice));
ok("100% platform fee: no member count reaches $3,000", unreachable.requiredMembers === null, String(unreachable.requiredMembers));
near("100% platform fee: net per member -0.59", unreachable.netPerMember, -0.59, 1e-9);
near("100% platform fee: effective fee rate 105.9%", unreachable.effectiveFeeRate, 1.059, 1e-12);

/* --- 13. table --- */
var table = MT.table(D);
ok("table returns 9 standard rows for $10 tier", table.length === 9, String(table.length));
ok("table first row $1", table[0].tier === 1);
ok("table last row $100", table[8].tier === 100);
ok("table marks $10 as current", table[4].isCurrent === true && table[4].tier === 10);
ok("table marks only one row as current", table.filter(function (r) { return r.isCurrent; }).length === 1);
near("table $1 fees 0.429", table[0].feesPerMember, 0.429, 1e-9);
near("table $1 net 0.571", table[0].netPerMember, 0.571, 1e-9);
near("table $3 fees 0.687", table[1].feesPerMember, 0.687, 1e-9);
near("table $3 effective 22.9%", table[1].effectiveFeeRate, 0.229, 1e-12);
near("table $12.5 missing: $10 row take-home 840.75", table[4].takeHome, 840.75);
near("table $8 fees 1.332", table[3].feesPerMember, 8 * 0.10 + 8 * 0.029 + 0.30, 1e-9);
near("table $100 take-home 8679.75", table[8].takeHome, 8679.75);
var tableCustom = MT.table(withP({ tierPrice: 12.5, members: 50 }));
ok("table adds custom $12.50 row (10 rows)", tableCustom.length === 10, String(tableCustom.length));
ok("table custom row is marked current", tableCustom[5].tier === 12.5 && tableCustom[5].isCurrent === true);
near("table custom $12.5 net 12.5 - 1.25 - (0.3625+0.30) = 10.5875", tableCustom[5].netPerMember, 10.5875, 1e-9);
var tableZero = MT.table(withP({ tierPrice: 0, members: 0 }));
ok("table with $0 tier returns the 9 standard rows", tableZero.length === 9, String(tableZero.length));
ok("table with $0 tier marks no row current", tableZero.filter(function (r) { return r.isCurrent; }).length === 0);

/* --- 14. clamps and edge cases --- */
var clamped = MT.compute(withP({ tierPrice: -5, members: -10, platformFeePct: 150, procPct: -2, procFixed: -1, salesTaxPct: -1, feeVatPct: 200, appleFeePct: 200, iosSharePct: -5, annualSharePct: 150, annualDiscountPct: -5, foreignSharePct: 150, incomeTaxPct: -10, monthlyCosts: -100, targetNetPerMember: -4, monthlyGoal: -100 }));
near("clamps: negative tier -> 0 net", clamped.netPerMember, 0, 1e-12);
near("clamps: negative members -> 0 gross", clamped.gross, 0);
near("clamps: platform pct capped at 100", clamped.parts.platformPct, 100);
near("clamps: proc pct -2 -> 0", clamped.parts.procPct, 0);
near("clamps: proc fixed -1 -> 0", clamped.parts.procFixed, 0);
near("clamps: sales tax -1 -> 0", clamped.parts.salesTax, 0);
near("clamps: fee VAT 200 -> 100%", clamped.parts.feeVatPct, 1, 1e-12);
near("clamps: Apple fee 200 -> 100%", clamped.parts.appleFeePct, 100);
near("clamps: ios share -5 -> 0", clamped.parts.iosShare, 0);
near("clamps: annual share 150 -> 100%", clamped.parts.annualShare, 1, 1e-12);
near("clamps: annual discount -5 -> 0", clamped.parts.annualDiscount, 0);
near("clamps: foreign share 150 -> 100%", clamped.parts.foreignShare, 1, 1e-12);
near("clamps: income tax -10 -> 0", clamped.incomeTaxPct, 0);
near("clamps: monthly costs -100 -> 0", clamped.monthlyCosts, 0);
ok("clamps: target -4 -> 0", clamped.targetNetPerMember === 0);
ok("clamps: goal -100 -> 0", clamped.monthlyGoal === 0);
ok("clamps: goal 0 -> 0 members", clamped.requiredMembers === 0);
near("clamps: target 0 -> 0 tier", clamped.requiredTierPrice, 0, 1e-12);

var apple100 = MT.compute(withP({ iosSharePct: 100, appleFeePct: 100, offsetIos: true }));
near("Apple fee 100% with prices raised: iOS price stays tier (no divide by zero)", apple100.parts.iosPrice, 10, 1e-9);
near("Apple fee 100%: Apple takes whole price", apple100.parts.iosApple, 10, 1e-9);
ok("Apple fee 100%: net per member negative or zero", apple100.netPerMember <= 0);

var unknownPayout = MT.compute(withP({ payout: "bogus" }));
ok("unknown payout falls back to usDirect", unknownPayout.payoutKey === "usDirect");
near("unknown payout fee 0.25", unknownPayout.payoutFee, 0.25, 1e-9);
var missingPayout = MT.compute(withP({ payout: undefined }));
ok("missing payout falls back to usDirect", missingPayout.payoutKey === "usDirect");

var noDiscount = MT.compute(withP({ annualSharePct: 100, annualDiscountPct: 100 }));
near("100% annual discount: yearly payment 0", noDiscount.parts.annualGrossYear, 0, 1e-12);
near("100% annual discount: processing is one fixed fee /12", noDiscount.parts.annualProc, 0.30 / 12, 1e-9);
near("100% annual discount: net per month -0.025", noDiscount.parts.annualNet, -0.025, 1e-9);

/* --- 15. exported tables --- */
ok("plans exported", !!MT.plans.standard && !!MT.plans.pro && !!MT.plans.proMerch && !!MT.plans.founders);
ok("standard plan is 10%", MT.plans.standard.platformFeePct === 10);
ok("pro plan is 8%", MT.plans.pro.platformFeePct === 8);
ok("proMerch plan is 11%", MT.plans.proMerch.platformFeePct === 11);
ok("founders plan is 5%", MT.plans.founders.platformFeePct === 5);
ok("founders plan loads Founders card processing", MT.plans.founders.procPreset === "foundersCard");
ok("processing presets exported", !!MT.processing.standard && !!MT.processing.legacyMicro && !!MT.processing.legacyMicroIntl && !!MT.processing.paypalIntl && !!MT.processing.foundersCard && !!MT.processing.foundersPaypal);
near("standard processing 2.9% + 0.30", MT.processing.standard.pct, 2.9, 1e-12);
near("standard processing fixed 0.30", MT.processing.standard.fixed, 0.30, 1e-12);
near("legacy micro 5% + 0.10", MT.processing.legacyMicro.pct, 5, 1e-12);
near("legacy micro fixed 0.10", MT.processing.legacyMicro.fixed, 0.10, 1e-12);
near("legacy micro non-US 6% + 0.10", MT.processing.legacyMicroIntl.pct, 6, 1e-12);
near("paypal non-US 3.9% + 0.30", MT.processing.paypalIntl.pct, 3.9, 1e-12);
near("founders card 1.6% + 0.30", MT.processing.foundersCard.pct, 1.6, 1e-12);
near("founders paypal 2.65% + 0.28", MT.processing.foundersPaypal.pct, 2.65, 1e-12);
near("founders paypal fixed 0.28", MT.processing.foundersPaypal.fixed, 0.28, 1e-12);
ok("payout presets exported", !!MT.payouts.usDirect && !!MT.payouts.paypal && !!MT.payouts.payoneer && !!MT.payouts.bankLocal && !!MT.payouts.bankUsdLocal && !!MT.payouts.bankUsdUsd);
near("paypal payout pct 1%", MT.payouts.paypal.pct, 1, 1e-12);
near("paypal payout min 0.25", MT.payouts.paypal.min, 0.25, 1e-12);
near("paypal payout cap 20", MT.payouts.paypal.cap, 20, 1e-12);
near("us direct payout flat 0.25", MT.payouts.usDirect.flat, 0.25, 1e-12);
near("payoneer payout flat 1.00", MT.payouts.payoneer.flat, 1.00, 1e-12);
near("bank USD to local pct 1.55%", MT.payouts.bankUsdLocal.pct, 1.55, 1e-12);
near("bank USD to local flat 0.25", MT.payouts.bankUsdLocal.flat, 0.25, 1e-12);

/* --- 16. perMember helper returns the same numbers as compute --- */
var pm = MT.perMember(withP({ tierPrice: 15 }));
near("perMember $15 monthly net 15 - 1.5 - (0.435+0.30) = 12.765", pm.monthlyNet, 12.765, 1e-9);
near("perMember $15 net 12.765", pm.net, 12.765, 1e-9);
near("perMember $15 fees 2.235", pm.totalFees, 2.235, 1e-9);
near("compute $15 net per member matches perMember", MT.core(withP({ tierPrice: 15 })).netPerMember, pm.net, 1e-12);

/* --- done --- */
JSON.stringify({ pass: pass, fails: fails });

const assert = require('assert');
const DraftCalc = require('./calc.js');

function approx(actual, expected, tol = 1e-2, msg = '') {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${msg} expected ${expected}, got ${actual} (diff ${Math.abs(actual - expected)})`
  );
}

// 1. Test exact match against user's Excel default dataset
const survey = DraftCalc.createDefaultSurvey();
const res = DraftCalc.calculateSurvey(survey);

// Initial Drafts & Trim
approx(res.initial.lbm, 87.78, 1e-4, 'Init LBM');
approx(res.initial.fwdObs, 0.775, 1e-4, 'Init Fwd Obs');
approx(res.initial.midObs, 0.735, 1e-4, 'Init Mid Obs');
approx(res.initial.aftObs, 0.695, 1e-4, 'Init Aft Obs');
approx(res.initial.appTrim, -0.080, 1e-4, 'Init App Trim');
approx(res.initial.trueTrim, -0.080, 1e-4, 'Init True Trim');
approx(res.initial.quarterMean, 0.735, 1e-4, 'Init QM');
assert.strictEqual(res.initial.pointMode, '4-TITIK', 'Init 4-TITIK');
assert.strictEqual(res.initial.trimCondition, 'BY HEAD', 'Init BY HEAD');
assert.strictEqual(res.initial.deflectionStatus, '4-POINT (NO MID)', 'Init deflection status');
approx(res.initial.hydro.disp.value, 1324.50, 1e-2, 'Init Disp 1.025');
assert.strictEqual(res.initial.hydro.disp.status, 'OK', 'Init Disp bracket OK');
approx(res.initial.densityCorr, -6.46, 0.01, 'Init Density Corr');
approx(res.initial.correctedDisp, 1318.04, 0.01, 'Init Corrected Disp');

// Final Drafts & Trim
approx(res.final.fwdObs, 4.475, 1e-4, 'Final Fwd Obs');
approx(res.final.midObs, 4.910, 1e-4, 'Final Mid Obs');
approx(res.final.aftObs, 5.345, 1e-4, 'Final Aft Obs');
approx(res.final.trueTrim, 0.870, 1e-4, 'Final True Trim');
approx(res.final.quarterMean, 4.910, 1e-4, 'Final QM');
assert.strictEqual(res.final.trimCondition, 'BY STERN', 'Final BY STERN');
approx(res.final.hydro.disp.value, 10370.40, 1e-2, 'Final Disp 1.025');
approx(res.final.densityCorr, -50.59, 0.01, 'Final Density Corr');
approx(res.final.correctedDisp, 10319.81, 0.01, 'Final Corrected Disp');

// Summary
approx(res.summary.cargoQty, 9001.77, 0.01, 'Cargo Loaded');
approx(res.summary.bargeConstant, 1318.04, 0.01, 'Barge Constant');
approx(res.summary.discrepancyMt, 1451.77, 0.01, 'Discrepancy MT');
approx(res.summary.discrepancyPct * 100, 19.23, 0.01, 'Discrepancy %');

// Check Fixed MTC1/MTC2 brackets (QM = 4.910 -> MTC1 target 5.410 in [5.400, 5.450], MTC2 target 4.410 in [4.400, 4.450])
assert.strictEqual(res.final.hydro.mtc1.status, 'OK', 'Fixed MTC1 bracket OK');
assert.strictEqual(res.final.hydro.mtc2.status, 'OK', 'Fixed MTC2 bracket OK');
approx(res.final.hydro.mtc1.d1, 5.400, 1e-4, 'MTC1 D1');
approx(res.final.hydro.mtc1.d2, 5.450, 1e-4, 'MTC1 D2');
approx(res.final.hydro.mtc2.d1, 4.400, 1e-4, 'MTC2 D1');
approx(res.final.hydro.mtc2.d2, 4.450, 1e-4, 'MTC2 D2');

// 2. Test 6-point Sagging, Mark Corrections, Trim Corrections (FTC + STC), Deductibles, DISCHARGING
const s2 = DraftCalc.createDefaultSurvey();
s2.particulars.operation = 'DISCHARGING';
s2.particulars.lightship = 1200;
s2.particulars.dF = 2.0;
s2.particulars.dA = 1.5;
s2.particulars.dM = 0.5;
s2.final.drafts = { fwdP: 4.4, fwdS: 4.4, midP: 5.0, midS: 5.0, aftP: 5.2, aftS: 5.2 };
s2.final.hydro.tpc = { d1: '', y1: 23.0, d2: '', y2: 24.0, manualOverride: false, manualValue: '' };
s2.final.hydro.lcf = { d1: '', y1: 1.2, d2: '', y2: 1.4, manualOverride: false, manualValue: '' };
s2.final.hydro.mtc1 = { d1: '', y1: 180, d2: '', y2: 185, manualOverride: false, manualValue: '' };
s2.final.hydro.mtc2 = { d1: '', y1: 165, d2: '', y2: 170, manualOverride: false, manualValue: '' };
s2.deductibles.voidBallast[0].initVol = 100;
s2.deductibles.voidBallast[0].initDens = 1.025;
s2.deductibles.direct.fuelOil.finalMt = 50;

const r2 = DraftCalc.calculateSurvey(s2);
assert.strictEqual(r2.final.pointMode, '6-TITIK', '6-TITIK detection');
assert.strictEqual(r2.final.deflectionStatus, 'SAGGING', 'Sagging detection');
assert.ok(r2.final.ftc !== 0, 'FTC computed');
assert.ok(r2.final.stc !== 0, 'STC computed');
approx(r2.deductibles.totalInit, 102.5, 0.01, 'Init Deductible Ballast');
approx(r2.deductibles.totalFinal, 50.0, 0.01, 'Final Deductible Fuel');
assert.strictEqual(r2.summary.isLoading, false, 'DISCHARGING mode');
approx(r2.summary.bargeConstant, r2.final.netDisp - 1200, 0.01, 'Discharging Barge Constant');

// 3. Test Manual Override
const s3 = DraftCalc.createDefaultSurvey();
s3.final.hydro.disp.manualOverride = true;
s3.final.hydro.disp.manualValue = 10500;
const r3 = DraftCalc.calculateSurvey(s3);
approx(r3.final.hydro.disp.value, 10500, 0.001, 'Manual override Disp');
assert.strictEqual(r3.final.hydro.disp.status, 'MANUAL', 'Manual status badge');

// 4. Test Hull geometry generation matches Data_Grafik
const geom = DraftCalc.buildHullGeometry(res.final, survey.visual);
assert.strictEqual(geom.hullPoints.length, 24, 'Hull polygon points');
assert.strictEqual(geom.sideboardPoints.length, 14, 'Sideboard points');
assert.strictEqual(geom.markers.length, 3, 'Aft/Mid/Fwd markers');
approx(geom.markers[0].yBottom, -5.6408, 0.01, 'Data_Grafik Aft Keel Y');
approx(geom.markers[1].yBottom, -4.9100, 0.01, 'Data_Grafik Mid Keel Y');
approx(geom.markers[2].yBottom, -4.1792, 0.01, 'Data_Grafik Fwd Keel Y');

console.log('ALL TESTS PASSED ✅');

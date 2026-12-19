/**
 * BargeDraft Survey — Exact Calculation Engine
 * Matched 1:1 to user's Excel reference (Kalkulasi, Laporan Initial, Laporan Final, Initial & Final, Data_Grafik)
 * Zero dependencies — works in both Browser and Node.js for unit testing.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.DraftCalc = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const STD_SW_DENSITY = 1.025;

  function toNum(v, fallback = 0) {
    if (v === null || v === undefined || v === '') return fallback;
    const n = typeof v === 'number' ? v : parseFloat(String(v).replace(/,/g, ''));
    return Number.isFinite(n) ? n : fallback;
  }

  function hasPositive(v) {
    if (v === null || v === undefined || v === '') return false;
    const n = toNum(v, NaN);
    return Number.isFinite(n) && n > 0;
  }

  function hasValue(v) {
    if (v === null || v === undefined || v === '') return false;
    const n = toNum(v, NaN);
    return Number.isFinite(n);
  }

  /**
   * Average of Port & Starboard drafts.
   * When distinguishZero is false (Excel AVERAGEIF(">0") compatibility): 0/blank ignored.
   * When distinguishZero is true: blank ignored, explicit 0.000 included.
   */
  function meanDraftPair(port, stbd, distinguishZero = true) {
    const vals = [];
    if (distinguishZero) {
      if (hasValue(port)) vals.push(toNum(port));
      if (hasValue(stbd)) vals.push(toNum(stbd));
    } else {
      if (hasPositive(port)) vals.push(toNum(port));
      if (hasPositive(stbd)) vals.push(toNum(stbd));
    }
    if (vals.length === 0) return null;
    return vals.reduce((a, b) => a + b, 0) / vals.length;
  }

  /**
   * Default Excel-identical survey sample (BG. NUSANTARA 3001 / TB. NUSANTARA 01)
   */
  function createDefaultSurvey() {
    return {
      id: 'default-nusantara-3001',
      updatedAt: new Date().toISOString(),
      particulars: {
        bargeName: 'BG. NUSANTARA 3001 / TB. NUSANTARA 01',
        port: 'Salira Anchorage / Merak, Banten',
        cargoDesc: 'Indonesian Steam Coal in Bulk',
        flagSize: 'Indonesia / 300 Feet',
        operation: 'LOADING', // 'LOADING' | 'DISCHARGING'
        lbp: 87.78,
        lightship: 0.0,
        blWeight: 7550.0,
        dF: 0.0,
        dA: 0.0,
        dM: 0.0,
        initDate: '14-Dec-2026',
        initComm: '08:00 LT',
        initComp: '08:45 LT',
        finalDate: '15-Dec-2026',
        finalComm: '14:30 LT',
        finalComp: '15:15 LT',
      },
      visual: {
        depthH: 6.5,
        sideboardH: 3.0,
        trimScale: 2.0,
        hogSagScale: 25.0,
      },
      signatories: {
        masterName: '',
        surveyorName: '',
        shipperName: '',
      },
      options: {
        fixMtcBracket: true,
        autoSyncTpcLcfBracket: true,
        distinguishZeroMid: false, // false matches Excel AVERAGEIF(">0") where Mid=0 means 4-point
        lcfFromApMode: false,
      },
      initial: createSurveySide({
        fwdP: 0.76, fwdS: 0.79,
        midP: '', midS: '',
        aftP: 0.69, aftS: 0.70,
        density: 1.0200,
        disp: { d1: 0.700, y1: 1258.0, d2: 0.750, y2: 1353.0, manualOverride: false, manualValue: '' },
        tpc: { d1: '', y1: '', d2: '', y2: '', manualOverride: false, manualValue: '' },
        lcf: { d1: '', y1: '', d2: '', y2: '', manualOverride: false, manualValue: '' },
        mtc1: { d1: '', y1: '', d2: '', y2: '', manualOverride: false, manualValue: '' },
        mtc2: { d1: '', y1: '', d2: '', y2: '', manualOverride: false, manualValue: '' },
      }),
      final: createSurveySide({
        fwdP: 4.40, fwdS: 4.55,
        midP: '', midS: '',
        aftP: 5.23, aftS: 5.46,
        density: 1.0200,
        disp: { d1: 4.900, y1: 10347.0, d2: 4.950, y2: 10464.0, manualOverride: false, manualValue: '' },
        tpc: { d1: '', y1: '', d2: '', y2: '', manualOverride: false, manualValue: '' },
        lcf: { d1: '', y1: '', d2: '', y2: '', manualOverride: false, manualValue: '' },
        mtc1: { d1: '', y1: '', d2: '', y2: '', manualOverride: false, manualValue: '' },
        mtc2: { d1: '', y1: '', d2: '', y2: '', manualOverride: false, manualValue: '' },
      }),
      deductibles: {
        voidBallast: [
          { name: 'Fore Peak / Void Tank (FPT)', initVol: '', initDens: '', finalVol: '', finalDens: '' },
          { name: 'Void / WB Tank No. 1 (P & S)', initVol: '', initDens: '', finalVol: '', finalDens: '' },
          { name: 'Void / WB Tank No. 2 (P & S)', initVol: '', initDens: '', finalVol: '', finalDens: '' },
          { name: 'Void / WB Tank No. 3 (P & S)', initVol: '', initDens: '', finalVol: '', finalDens: '' },
          { name: 'Void / WB Tank No. 4 (P & S)', initVol: '', initDens: '', finalVol: '', finalDens: '' },
          { name: 'Void / WB Tank No. 5 (P & S)', initVol: '', initDens: '', finalVol: '', finalDens: '' },
          { name: 'Aft Peak / Void Tank (APT)', initVol: '', initDens: '', finalVol: '', finalDens: '' },
          { name: 'Void Center / Lainnya', initVol: '', initDens: '', finalVol: '', finalDens: '' },
        ],
        freshWater: [
          { name: 'Fresh Water Tank / Drum', initVol: '', initDens: '', finalVol: '', finalDens: '' },
          { name: 'Rain Water / Deck Water', initVol: '', initDens: '', finalVol: '', finalDens: '' },
          { name: 'Water Tank Lainnya', initVol: '', initDens: '', finalVol: '', finalDens: '' },
        ],
        direct: {
          fuelOil: { name: 'Fuel Oil / Genset MGO', initMt: '', finalMt: '' },
          bilge: { name: 'Bilge / Slops / Mud', initMt: '', finalMt: '' },
          heavyEquip: { name: 'Heavy Equip. / Excavator (Deck)', initMt: '', finalMt: '' },
          others: { name: 'Others / Misc. Weights', initMt: '', finalMt: '' },
        },
      },
      signatures: {
        master: null,
        surveyor: null,
        shipper: null,
      },
    };
  }

  function createSurveySide(init) {
    const defHydro = () => ({ d1: '', y1: '', d2: '', y2: '', manualOverride: false, manualValue: '' });
    return {
      drafts: {
        fwdP: init.fwdP ?? '',
        fwdS: init.fwdS ?? '',
        midP: init.midP ?? '',
        midS: init.midS ?? '',
        aftP: init.aftP ?? '',
        aftS: init.aftS ?? '',
      },
      density: init.density ?? 1.025,
      hydro: {
        disp: Object.assign(defHydro(), init.disp || {}),
        tpc: Object.assign(defHydro(), init.tpc || {}),
        lcf: Object.assign(defHydro(), init.lcf || {}),
        mtc1: Object.assign(defHydro(), init.mtc1 || {}),
        mtc2: Object.assign(defHydro(), init.mtc2 || {}),
      },
    };
  }

  function createBlankSurvey() {
    const s = createDefaultSurvey();
    s.id = 'survey-' + Date.now();
    s.particulars.bargeName = '';
    s.particulars.port = '';
    s.particulars.cargoDesc = '';
    s.particulars.flagSize = '';
    s.particulars.lbp = '';
    s.particulars.lightship = 0;
    s.particulars.blWeight = 0;
    s.particulars.dF = 0;
    s.particulars.dA = 0;
    s.particulars.dM = 0;
    const today = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, '-');
    s.particulars.initDate = today;
    s.particulars.finalDate = today;
    s.particulars.initComm = '';
    s.particulars.initComp = '';
    s.particulars.finalComm = '';
    s.particulars.finalComp = '';
    s.initial = createSurveySide({ density: 1.025 });
    s.final = createSurveySide({ density: 1.025 });
    return s;
  }

  function interpolateRow(row, target, defaultD1, defaultD2, hasManualOverride) {
    if (hasManualOverride && row.manualOverride) {
      return {
        d1: hasValue(row.d1) ? toNum(row.d1) : defaultD1,
        d2: hasValue(row.d2) ? toNum(row.d2) : defaultD2,
        y1: hasValue(row.y1) ? toNum(row.y1) : null,
        y2: hasValue(row.y2) ? toNum(row.y2) : null,
        target,
        value: toNum(row.manualValue, 0),
        status: 'MANUAL',
        isOk: true,
        isManual: true,
      };
    }

    const d1 = hasValue(row.d1) ? toNum(row.d1) : defaultD1;
    const d2 = hasValue(row.d2) ? toNum(row.d2) : defaultD2;
    const y1Present = hasValue(row.y1);
    const y2Present = hasValue(row.y2);
    const y1 = toNum(row.y1, 0);
    const y2 = toNum(row.y2, 0);

    let value = 0;
    if (d1 !== null && d2 !== null && d2 !== d1) {
      value = y1 + ((target - d1) / (d2 - d1)) * (y2 - y1);
      if (!Number.isFinite(value)) value = y1;
    } else if (y1Present) {
      value = y1;
    } else if (y2Present) {
      value = y2;
    }

    let isOk = false;
    let status = 'CEK D1/D2!';
    if (d1 !== null && d2 !== null) {
      const minD = Math.min(d1, d2);
      const maxD = Math.max(d1, d2);
      if (target >= minD - 1e-9 && target <= maxD + 1e-9) {
        isOk = true;
        status = 'OK';
      }
    }

    // If no Y values entered at all, still match Excel's bracket OK/CEK check
    return {
      d1,
      d2,
      y1: y1Present ? y1 : null,
      y2: y2Present ? y2 : null,
      target,
      value,
      status,
      isOk,
      isManual: false,
    };
  }

  function calculateSide(side, particulars, options) {
    const lbp = toNum(particulars.lbp, 0);
    const dF = toNum(particulars.dF, 0);
    const dA = toNum(particulars.dA, 0);
    const dM = toNum(particulars.dM, 0);
    const lbm = lbp - dF + dA;

    const d = side.drafts;
    const is6Point = options.distinguishZeroMid
      ? hasValue(d.midP) || hasValue(d.midS)
      : hasPositive(d.midP) || hasPositive(d.midS);

    const fwdObsRaw = meanDraftPair(d.fwdP, d.fwdS, options.distinguishZeroMid);
    const aftObsRaw = meanDraftPair(d.aftP, d.aftS, options.distinguishZeroMid);
    const fwdObs = fwdObsRaw !== null ? fwdObsRaw : 0;
    const aftObs = aftObsRaw !== null ? aftObsRaw : 0;

    // Apparent Trim (Aft - Fwd)
    const appTrim = aftObs - fwdObs;

    // Stem / Mark corrections
    const safeDiv = (num, den) => (den !== 0 && Number.isFinite(num / den) ? num / den : 0);
    const fwdMarkCorr = safeDiv(-(appTrim * dF), lbm);
    const aftMarkCorr = safeDiv(-(appTrim * dA), lbm);
    const fwdCorr = fwdObs + fwdMarkCorr;
    const aftCorr = aftObs + aftMarkCorr;

    // Midship
    const midObsRaw = is6Point ? meanDraftPair(d.midP, d.midS, options.distinguishZeroMid) : null;
    const midMarkCorr = is6Point ? safeDiv(-(appTrim * dM), lbm) : 0;
    const midObs = is6Point ? (midObsRaw !== null ? midObsRaw : 0) : (fwdCorr + aftCorr) / 2;
    const midCorr = is6Point ? midObs + midMarkCorr : (fwdCorr + aftCorr) / 2;

    const trueTrim = aftCorr - fwdCorr;
    const faMean = (fwdCorr + aftCorr) / 2;
    const mom = (faMean + midCorr) / 2;
    const deflection = midCorr - faMean;
    const quarterMean = (fwdCorr + aftCorr + 6 * midCorr) / 8;

    let deflectionStatus = '4-POINT (NO MID)';
    let pointMode = '4-TITIK';
    if (is6Point) {
      pointMode = '6-TITIK';
      if (deflection > 0.001) deflectionStatus = 'SAGGING';
      else if (deflection < -0.001) deflectionStatus = 'HOGGING';
      else deflectionStatus = 'EVEN KEEL';
    }

    let trimCondition = 'EVEN KEEL';
    if (trueTrim > 0.001) trimCondition = 'BY STERN';
    else if (trueTrim < -0.001) trimCondition = 'BY HEAD';

    // Hydrostatic interpolation
    const h = side.hydro;
    const dispD1 = hasValue(h.disp.d1) ? toNum(h.disp.d1) : null;
    const dispD2 = hasValue(h.disp.d2) ? toNum(h.disp.d2) : null;

    const dispRes = interpolateRow(h.disp, quarterMean, dispD1, dispD2, true);

    const tpcDefD1 = options.autoSyncTpcLcfBracket ? dispD1 : null;
    const tpcDefD2 = options.autoSyncTpcLcfBracket ? dispD2 : null;
    const tpcRes = interpolateRow(h.tpc, quarterMean, tpcDefD1, tpcDefD2, true);
    const lcfRes = interpolateRow(h.lcf, quarterMean, tpcDefD1, tpcDefD2, true);

    // Optional Excel bug fix vs exact legacy Excel formula for MTC1/MTC2 brackets
    const mtc1DefD1 = dispD1 !== null ? dispD1 + 0.5 : null;
    const mtc1DefD2 = dispD2 !== null ? (options.fixMtcBracket ? dispD2 + 0.5 : dispD2 - 0.5) : null;
    const mtc2DefD1 = dispD1 !== null ? (options.fixMtcBracket ? dispD1 - 0.5 : dispD1 + 0.5) : null;
    const mtc2DefD2 = dispD2 !== null ? dispD2 - 0.5 : null;

    const mtc1Res = interpolateRow(h.mtc1, quarterMean + 0.5, mtc1DefD1, mtc1DefD2, true);
    const mtc2Res = interpolateRow(h.mtc2, quarterMean - 0.5, mtc2DefD1, mtc2DefD2, true);

    // If LCF entered from AP mode and not manual override, convert to Midship
    const effectiveLcf = options.lcfFromApMode && !lcfRes.isManual
      ? (lbp / 2) - lcfRes.value
      : lcfRes.value;

    // Trim & Density Corrections
    const ftc = safeDiv(trueTrim * 100 * tpcRes.value * effectiveLcf, lbp);
    const stc = safeDiv(50 * Math.pow(trueTrim, 2) * (mtc1Res.value - mtc2Res.value), lbp);
    const totalTrimCorr = ftc + stc;
    const trimCorrectedDisp = dispRes.value + totalTrimCorr;
    const obsDensity = toNum(side.density, STD_SW_DENSITY);
    const densityCorr = trimCorrectedDisp * ((obsDensity - STD_SW_DENSITY) / STD_SW_DENSITY);
    const correctedDisp = trimCorrectedDisp + densityCorr;

    return {
      lbm,
      is6Point,
      pointMode,
      fwdPort: d.fwdP,
      fwdStbd: d.fwdS,
      midPort: d.midP,
      midStbd: d.midS,
      aftPort: d.aftP,
      aftStbd: d.aftS,
      fwdObs,
      midObs,
      aftObs,
      fwdMarkCorr,
      midMarkCorr,
      aftMarkCorr,
      fwdCorr,
      midCorr,
      aftCorr,
      appTrim,
      trueTrim,
      faMean,
      mom,
      deflection,
      deflectionStatus,
      quarterMean,
      trimCondition,
      obsDensity,
      hydro: {
        disp: dispRes,
        tpc: tpcRes,
        lcf: Object.assign({}, lcfRes, { effectiveValue: effectiveLcf }),
        mtc1: mtc1Res,
        mtc2: mtc2Res,
      },
      ftc,
      stc,
      totalTrimCorr,
      trimCorrectedDisp,
      densityCorr,
      correctedDisp,
    };
  }

  function calculateDeductibles(ded) {
    const voidRows = ded.voidBallast.map((r) => {
      const iVol = toNum(r.initVol, 0);
      const iDens = toNum(r.initDens, 0);
      const fVol = toNum(r.finalVol, 0);
      const fDens = toNum(r.finalDens, 0);
      const iWt = iVol * iDens;
      const fWt = fVol * fDens;
      return { name: r.name, iVol, iDens, iWt, fVol, fDens, fWt, diff: fWt - iWt };
    });
    const voidInitVol = voidRows.reduce((s, r) => s + r.iVol, 0);
    const voidFinalVol = voidRows.reduce((s, r) => s + r.fVol, 0);
    const voidInitWt = voidRows.reduce((s, r) => s + r.iWt, 0);
    const voidFinalWt = voidRows.reduce((s, r) => s + r.fWt, 0);

    const fwRows = ded.freshWater.map((r) => {
      const iVol = toNum(r.initVol, 0);
      const iDens = toNum(r.initDens, 0);
      const fVol = toNum(r.finalVol, 0);
      const fDens = toNum(r.finalDens, 0);
      const iWt = iVol * iDens;
      const fWt = fVol * fDens;
      return { name: r.name, iVol, iDens, iWt, fVol, fDens, fWt, diff: fWt - iWt };
    });
    const fwInitVol = fwRows.reduce((s, r) => s + r.iVol, 0);
    const fwFinalVol = fwRows.reduce((s, r) => s + r.fVol, 0);
    const fwInitWt = fwRows.reduce((s, r) => s + r.iWt, 0);
    const fwFinalWt = fwRows.reduce((s, r) => s + r.fWt, 0);

    const directCalc = (item) => {
      const iWt = toNum(item.initMt, 0);
      const fWt = toNum(item.finalMt, 0);
      return { name: item.name, iWt, fWt, diff: fWt - iWt };
    };
    const fuel = directCalc(ded.direct.fuelOil);
    const bilge = directCalc(ded.direct.bilge);
    const heavyEquip = directCalc(ded.direct.heavyEquip);
    const others = directCalc(ded.direct.others);

    const totalInit = voidInitWt + fwInitWt + fuel.iWt + bilge.iWt + heavyEquip.iWt + others.iWt;
    const totalFinal = voidFinalWt + fwFinalWt + fuel.fWt + bilge.fWt + heavyEquip.fWt + others.fWt;

    return {
      voidRows,
      voidTotal: { iVol: voidInitVol, fVol: voidFinalVol, iWt: voidInitWt, fWt: voidFinalWt, diff: voidFinalWt - voidInitWt },
      fwRows,
      fwTotal: { iVol: fwInitVol, fVol: fwFinalVol, iWt: fwInitWt, fWt: fwFinalWt, diff: fwFinalWt - fwInitWt },
      fuel,
      bilge,
      heavyEquip,
      others,
      totalInit,
      totalFinal,
      totalDiff: totalFinal - totalInit,
    };
  }

  function calculateSurvey(survey) {
    const p = survey.particulars;
    const lightship = toNum(p.lightship, 0);
    const blWeight = toNum(p.blWeight, 0);
    const isLoading = p.operation === 'LOADING';

    const initial = calculateSide(survey.initial, p, survey.options);
    const final = calculateSide(survey.final, p, survey.options);
    const deductibles = calculateDeductibles(survey.deductibles);

    const initNetDisp = initial.correctedDisp - deductibles.totalInit;
    const finalNetDisp = final.correctedDisp - deductibles.totalFinal;
    const initNetLessLS = initNetDisp - lightship;
    const finalNetLessLS = finalNetDisp - lightship;

    const cargoLabel = isLoading
      ? 'TOTAL CARGO LOADED (BY DRAFT SURVEY)'
      : 'TOTAL CARGO DISCHARGED (BY DRAFT SURVEY)';
    const cargoQty = isLoading ? finalNetDisp - initNetDisp : initNetDisp - finalNetDisp;
    const bargeConstant = isLoading ? initNetLessLS : finalNetLessLS;
    const discrepancyMt = blWeight === 0 ? 0 : cargoQty - blWeight;
    const discrepancyPct = blWeight !== 0 ? (cargoQty - blWeight) / blWeight : 0;

    return {
      initial: Object.assign({}, initial, {
        totalDeductibles: deductibles.totalInit,
        netDisp: initNetDisp,
        netLessLightship: initNetLessLS,
      }),
      final: Object.assign({}, final, {
        totalDeductibles: deductibles.totalFinal,
        netDisp: finalNetDisp,
        netLessLightship: finalNetLessLS,
      }),
      deductibles,
      summary: {
        isLoading,
        cargoLabel,
        cargoQty,
        bargeConstant,
        blWeight,
        discrepancyMt,
        discrepancyPct,
      },
    };
  }

  /**
   * Hull geometry coordinates matching sheet `Data_Grafik`
   */
  function buildHullGeometry(sideResult, visual) {
    const H = toNum(visual.depthH, 6.5);
    const SB = toNum(visual.sideboardH, 3.0);
    const sTrim = toNum(visual.trimScale, 2.0);
    const sDefl = toNum(visual.hogSagScale, 25.0);

    const dMean = (sideResult.fwdCorr + sideResult.aftCorr) / 2;
    const trim = sideResult.aftCorr - sideResult.fwdCorr;
    const defl = sideResult.midCorr - dMean;

    const yAt = (x) => -dMean - sTrim * trim * (0.5 - x / 100) - sDefl * defl * 4 * (x / 100) * (1 - x / 100);

    const keelXs = [8, 16, 25, 33, 42, 50, 58, 67, 75, 84, 92];
    const deckXs = [100, 92, 84, 75, 67, 58, 50, 42, 33, 25, 16, 8, 0];
    const hullPoints = [
      ...keelXs.map((x) => ({ x, y: yAt(x) })),
      ...deckXs.map((x) => ({ x, y: yAt(x) + H })),
    ];

    const sbXs = [14, 26, 38, 50, 62, 74, 86];
    const sideboardPoints = [
      ...sbXs.map((x) => ({ x, y: yAt(x) + H })),
      ...[...sbXs].reverse().map((x) => ({ x, y: yAt(x) + H + SB })),
    ];

    const markers = [
      {
        x: 8,
        yBottom: yAt(8),
        yTop: yAt(8) + H,
        label: `Aft: ${sideResult.aftCorr.toFixed(3)} m`,
      },
      {
        x: 50,
        yBottom: yAt(50),
        yTop: yAt(50) + H,
        label: sideResult.is6Point
          ? `Mid: ${sideResult.midCorr.toFixed(3)} m`
          : `Mid (Est): ${sideResult.midCorr.toFixed(3)} m`,
      },
      {
        x: 92,
        yBottom: yAt(92),
        yTop: yAt(92) + H,
        label: `Fwd: ${sideResult.fwdCorr.toFixed(3)} m`,
      },
    ];

    return { hullPoints, sideboardPoints, markers, depthH: H, sideboardH: SB };
  }

  return {
    STD_SW_DENSITY,
    toNum,
    hasValue,
    hasPositive,
    createDefaultSurvey,
    createBlankSurvey,
    calculateSurvey,
    buildHullGeometry,
  };
});

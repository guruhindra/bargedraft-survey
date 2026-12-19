/**
 * BargeDraft Survey — Interactive Mobile-First PWA Controller
 */
(function () {
  'use strict';

  const STORAGE_CURRENT_KEY = 'bargedraft_current_v1';
  const STORAGE_HISTORY_KEY = 'bargedraft_history_v1';
  const STORAGE_THEME_KEY = 'bargedraft_theme_v1';

  let state = {
    survey: loadCurrentSurvey(),
    history: loadHistory(),
    activeTab: 'input',
    hydroSide: 'initial', // 'initial' | 'final'
    reportSubTab: 'summary', // 'initial' | 'final' | 'summary'
  };

  // ---------- Persistence ----------
  function loadCurrentSurvey() {
    try {
      const raw = localStorage.getItem(STORAGE_CURRENT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return mergeWithDefaults(parsed);
      }
    } catch (_) {}
    return DraftCalc.createDefaultSurvey();
  }

  function mergeWithDefaults(parsed) {
    const def = DraftCalc.createDefaultSurvey();
    return Object.assign({}, def, parsed, {
      particulars: Object.assign({}, def.particulars, parsed.particulars || {}),
      visual: Object.assign({}, def.visual, parsed.visual || {}),
      signatories: Object.assign({}, def.signatories, parsed.signatories || {}),
      options: Object.assign({}, def.options, parsed.options || {}),
      signatures: Object.assign({}, def.signatures, parsed.signatures || {}),
      deductibles: Object.assign({}, def.deductibles, parsed.deductibles || {}, {
        direct: Object.assign({}, def.deductibles.direct, (parsed.deductibles && parsed.deductibles.direct) || {}),
      }),
    });
  }

  function persistCurrent() {
    state.survey.updatedAt = new Date().toISOString();
    try {
      localStorage.setItem(STORAGE_CURRENT_KEY, JSON.stringify(state.survey));
    } catch (_) {}
  }

  function loadHistory() {
    try {
      const raw = localStorage.getItem(STORAGE_HISTORY_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return [];
  }

  function persistHistory() {
    try {
      localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(state.history));
    } catch (_) {}
  }

  // ---------- Formatting ----------
  const fmt = {
    n(v, dec = 3) {
      const num = Number(v) || 0;
      return num.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
    },
    m(v) { return fmt.n(v, 3); },
    mt(v) { return fmt.n(v, 3); },
    dens(v) { return fmt.n(v, 4); },
    signedM(v) {
      const num = Number(v) || 0;
      const sign = num > 0.00001 ? '+' : num < -0.00001 ? '-' : '';
      return sign + Math.abs(num).toFixed(3);
    },
    pct(v) {
      const num = (Number(v) || 0) * 100;
      return num.toFixed(3) + '%';
    },
    esc(str) {
      return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    },
    inputVal(v) {
      if (v === null || v === undefined) return '';
      return String(v);
    },
  };

  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.remove('show'), 2200);
  }

  // ---------- Safe nested path setter ----------
  function setByPath(obj, path, value) {
    const parts = path.split('.');
    let cur = obj;
    for (let i = 0; i < parts.length - 1; i++) {
      cur = cur[parts[i]];
    }
    cur[parts[parts.length - 1]] = value;
  }

  function getByPath(obj, path) {
    return path.split('.').reduce((acc, k) => (acc == null ? undefined : acc[k]), obj);
  }

  // ---------- Computed Results ----------
  function compute() {
    return DraftCalc.calculateSurvey(state.survey);
  }

  // ---------- Update Topbar & KPI ----------
  function updateHeaderAndKpi(res) {
    const name = state.survey.particulars.bargeName || 'Survey Baru (Belum dinamai)';
    document.getElementById('topSubtitle').textContent = name;
    document.getElementById('kpiInitQm').textContent = fmt.m(res.initial.quarterMean) + ' m';
    document.getElementById('kpiFinalQm').textContent = fmt.m(res.final.quarterMean) + ' m';
    document.getElementById('kpiCargoLabel').textContent = res.summary.isLoading ? 'Cargo Loaded' : 'Cargo Discharged';
    document.getElementById('kpiCargoVal').textContent = fmt.mt(res.summary.cargoQty) + ' MT';
  }

  // ---------- TAB 1: INPUT ----------
  function renderInputTab(res) {
    const p = state.survey.particulars;
    const v = state.survey.visual;
    const el = document.getElementById('tab-input');

    el.innerHTML = `
      <div class="hint-legend">
        <span><i class="swatch input"></i>Input Manual</span>
        <span><i class="swatch auto"></i>Auto Rumus</span>
        <span><i class="swatch result"></i>Hasil Utama</span>
      </div>

      <!-- 1. Particulars -->
      <div class="card">
        <div class="card-header">
          <span>1. Data Tongkang & Operasional</span>
          <span class="badge accent">${fmt.esc(p.operation)}</span>
        </div>
        <div class="card-body">
          <div class="segmented" role="group" aria-label="Tipe operasi">
            <button type="button" class="${p.operation === 'LOADING' ? 'active' : ''}" data-action="setOp" data-op="LOADING">⬆️ LOADING (Muat)</button>
            <button type="button" class="${p.operation === 'DISCHARGING' ? 'active' : ''}" data-action="setOp" data-op="DISCHARGING">⬇️ DISCHARGING (Bongkar)</button>
          </div>
          <div class="grid-2">
            <div class="field full">
              <label>Barge / Tugboat Name</label>
              <input type="text" data-bind="particulars.bargeName" value="${fmt.esc(p.bargeName)}" placeholder="Contoh: BG. NUSANTARA 3001 / TB. ..." />
            </div>
            <div class="field full">
              <label>Port / Anchorage</label>
              <input type="text" data-bind="particulars.port" value="${fmt.esc(p.port)}" placeholder="Lokasi pelabuhan / anchorage" />
            </div>
            <div class="field">
              <label>Cargo Description</label>
              <input type="text" data-bind="particulars.cargoDesc" value="${fmt.esc(p.cargoDesc)}" />
            </div>
            <div class="field">
              <label>Flag / Size (ft)</label>
              <input type="text" data-bind="particulars.flagSize" value="${fmt.esc(p.flagSize)}" />
            </div>
            <div class="field">
              <label>LBP (m)</label>
              <input type="number" step="0.001" inputmode="decimal" data-bind="particulars.lbp" value="${fmt.inputVal(p.lbp)}" />
            </div>
            <div class="field">
              <label>LBM (Auto) [m]</label>
              <div class="auto-box" data-out="initLbm">${fmt.n(res.initial.lbm, 3)} m</div>
            </div>
            <div class="field">
              <label>Lightship (MT)</label>
              <input type="number" step="0.001" inputmode="decimal" data-bind="particulars.lightship" value="${fmt.inputVal(p.lightship)}" />
            </div>
            <div class="field">
              <label>Bill of Lading / B/L (MT)</label>
              <input type="number" step="0.001" inputmode="decimal" data-bind="particulars.blWeight" value="${fmt.inputVal(p.blWeight)}" />
            </div>
          </div>
          <div class="grid-3" style="margin-top:8px">
            <div class="field">
              <label>Fwd Mark dF (m)</label>
              <input type="number" step="0.001" inputmode="decimal" data-bind="particulars.dF" value="${fmt.inputVal(p.dF)}" />
            </div>
            <div class="field">
              <label>Aft Mark dA (m)</label>
              <input type="number" step="0.001" inputmode="decimal" data-bind="particulars.dA" value="${fmt.inputVal(p.dA)}" />
            </div>
            <div class="field">
              <label>Mid Mark dM (m)</label>
              <input type="number" step="0.001" inputmode="decimal" data-bind="particulars.dM" value="${fmt.inputVal(p.dM)}" />
            </div>
          </div>
          <div class="grid-3" style="margin-top:8px">
            <div class="field">
              <label>Init Date</label>
              <input type="text" data-bind="particulars.initDate" value="${fmt.esc(p.initDate)}" />
            </div>
            <div class="field">
              <label>Init Comm.</label>
              <input type="text" data-bind="particulars.initComm" value="${fmt.esc(p.initComm)}" />
            </div>
            <div class="field">
              <label>Init Comp.</label>
              <input type="text" data-bind="particulars.initComp" value="${fmt.esc(p.initComp)}" />
            </div>
            <div class="field">
              <label>Final Date</label>
              <input type="text" data-bind="particulars.finalDate" value="${fmt.esc(p.finalDate)}" />
            </div>
            <div class="field">
              <label>Final Comm.</label>
              <input type="text" data-bind="particulars.finalComm" value="${fmt.esc(p.finalComm)}" />
            </div>
            <div class="field">
              <label>Final Comp.</label>
              <input type="text" data-bind="particulars.finalComp" value="${fmt.esc(p.finalComp)}" />
            </div>
          </div>
        </div>
      </div>

      <!-- 2A. Initial Drafts -->
      ${renderDraftInputCard('initial', '2A. Pembacaan Draft — INITIAL SURVEY', res.initial)}

      <!-- 2B. Final Drafts -->
      ${renderDraftInputCard('final', '2B. Pembacaan Draft — FINAL SURVEY', res.final)}

      <!-- Visual Parameters (Data_Grafik) -->
      <div class="card">
        <div class="card-header"><span>Parameter Visualisasi Lambung (Data_Grafik)</span></div>
        <div class="card-body">
          <div class="grid-4">
            <div class="field">
              <label>Tinggi Lambung H (m)</label>
              <input type="number" step="0.1" inputmode="decimal" data-bind="visual.depthH" value="${fmt.inputVal(v.depthH)}" />
            </div>
            <div class="field">
              <label>Sideboard (m)</label>
              <input type="number" step="0.1" inputmode="decimal" data-bind="visual.sideboardH" value="${fmt.inputVal(v.sideboardH)}" />
            </div>
            <div class="field">
              <label>Skala Trim</label>
              <input type="number" step="0.1" inputmode="decimal" data-bind="visual.trimScale" value="${fmt.inputVal(v.trimScale)}" />
            </div>
            <div class="field">
              <label>Skala Hog/Sag</label>
              <input type="number" step="1" inputmode="decimal" data-bind="visual.hogSagScale" value="${fmt.inputVal(v.hogSagScale)}" />
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderDraftInputCard(sideKey, title, r) {
    const s = state.survey[sideKey];
    const modeCls = r.is6Point ? 'manual' : 'accent';
    return `
      <div class="card">
        <div class="card-header">
          <span>${title}</span>
          <span class="badge ${modeCls}" data-out="${sideKey}.modeBadge">${r.pointMode}</span>
        </div>
        <div class="card-body">
          <div class="tbl-wrap">
            <table class="data-tbl">
              <thead>
                <tr>
                  <th>Posisi</th>
                  <th>Port (m)</th>
                  <th>Stbd (m)</th>
                  <th>Mark Corr</th>
                  <th>Corrected (m)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td class="label-col">Forward (F)</td>
                  <td><input type="number" step="0.001" inputmode="decimal" data-bind="${sideKey}.drafts.fwdP" value="${fmt.inputVal(s.drafts.fwdP)}" placeholder="0.000" /></td>
                  <td><input type="number" step="0.001" inputmode="decimal" data-bind="${sideKey}.drafts.fwdS" value="${fmt.inputVal(s.drafts.fwdS)}" placeholder="0.000" /></td>
                  <td class="num" data-out="${sideKey}.fwdMarkCorr">${fmt.m(r.fwdMarkCorr)}</td>
                  <td class="num" data-out="${sideKey}.fwdCorr">${fmt.m(r.fwdCorr)}</td>
                </tr>
                <tr>
                  <td class="label-col">Midship (M)</td>
                  <td><input type="number" step="0.001" inputmode="decimal" data-bind="${sideKey}.drafts.midP" value="${fmt.inputVal(s.drafts.midP)}" placeholder="kosong = 4-titik" /></td>
                  <td><input type="number" step="0.001" inputmode="decimal" data-bind="${sideKey}.drafts.midS" value="${fmt.inputVal(s.drafts.midS)}" placeholder="kosong = 4-titik" /></td>
                  <td class="num" data-out="${sideKey}.midMarkCorr">${fmt.m(r.midMarkCorr)}</td>
                  <td class="num" data-out="${sideKey}.midCorr">${fmt.m(r.midCorr)}</td>
                </tr>
                <tr>
                  <td class="label-col">Aft (A)</td>
                  <td><input type="number" step="0.001" inputmode="decimal" data-bind="${sideKey}.drafts.aftP" value="${fmt.inputVal(s.drafts.aftP)}" placeholder="0.000" /></td>
                  <td><input type="number" step="0.001" inputmode="decimal" data-bind="${sideKey}.drafts.aftS" value="${fmt.inputVal(s.drafts.aftS)}" placeholder="0.000" /></td>
                  <td class="num" data-out="${sideKey}.aftMarkCorr">${fmt.m(r.aftMarkCorr)}</td>
                  <td class="num" data-out="${sideKey}.aftCorr">${fmt.m(r.aftCorr)}</td>
                </tr>
                <tr class="total-row">
                  <td colspan="2">App. Trim: <span data-out="${sideKey}.appTrim">${fmt.signedM(r.appTrim)}</span> m</td>
                  <td colspan="2">True Trim: <span data-out="${sideKey}.trueTrim">${fmt.signedM(r.trueTrim)}</span> m</td>
                  <td class="center"><span class="badge navy" data-out="${sideKey}.trimCond">${r.trimCondition}</span></td>
                </tr>
                <tr class="grand-row">
                  <td colspan="2">QUARTER MEAN (QM)</td>
                  <td class="num" data-out="${sideKey}.qm">${fmt.m(r.quarterMean)} m</td>
                  <td colspan="2" class="center">Defleksi: <span data-out="${sideKey}.deflText">${fmt.signedM(r.deflection)} m (${r.deflectionStatus})</span></td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="grid-2" style="margin-top:10px; align-items:end">
            <div class="field">
              <label>Observed Sea Water Density (MT/m³)</label>
              <input type="number" step="0.0001" inputmode="decimal" data-bind="${sideKey}.density" value="${fmt.inputVal(s.density)}" />
            </div>
            <div class="field">
              <label>Corrected Displacement (Auto)</label>
              <div class="auto-box mint" data-out="${sideKey}.corrDispBox">${fmt.mt(r.correctedDisp)} MT</div>
            </div>
          </div>

          <div class="hull-wrap" id="hullPreview_${sideKey}">
            ${HullChart.renderHullSVG(r, state.survey.visual, { title: `Preview Live — ${sideKey.toUpperCase()}`, compact: true })}
          </div>
        </div>
        <div class="card-note">
          Kosongkan Midship (atau isi 0) untuk mode <strong>4-Titik</strong> — draft tengah otomatis mengikuti garis trim Fwd &amp; Aft.
        </div>
      </div>
    `;
  }

  // ---------- TAB 2: HIDROSTATIK ----------
  function renderHydroTab(res) {
    const sideKey = state.hydroSide;
    const s = state.survey[sideKey];
    const r = res[sideKey];
    const opts = state.survey.options;
    const el = document.getElementById('tab-hidro');

    const rowsMeta = [
      { key: 'disp', label: 'Displacement (SW 1.025)', unit: 'MT', dec: 3, target: r.quarterMean },
      { key: 'tpc', label: 'TPC (Tonnes / cm)', unit: 'MT/cm', dec: 3, target: r.quarterMean },
      {
        key: 'lcf',
        label: opts.lcfFromApMode ? 'LCF (Input dari AP → konversi Midship)' : 'LCF (+ Aft / - Fwd dari Midship)',
        unit: 'm',
        dec: 3,
        target: r.quarterMean,
      },
      { key: 'mtc1', label: 'MTC 1 (at QM + 0.50m)', unit: 'MT-m/cm', dec: 3, target: r.quarterMean + 0.5 },
      { key: 'mtc2', label: 'MTC 2 (at QM - 0.50m)', unit: 'MT-m/cm', dec: 3, target: r.quarterMean - 0.5 },
    ];

    const itemsHtml = rowsMeta
      .map((meta) => {
        const inp = s.hydro[meta.key];
        const calc = r.hydro[meta.key];
        const badgeCls = calc.isManual ? 'manual' : calc.isOk ? 'ok' : 'warn';
        const dispResult =
          meta.key === 'lcf' && opts.lcfFromApMode && !calc.isManual
            ? `${fmt.n(calc.value, meta.dec)} (AP) → Midship: ${fmt.n(calc.effectiveValue, meta.dec)}`
            : fmt.n(calc.value, meta.dec);

        return `
          <div class="hydro-item">
            <div class="hydro-head">
              <div>
                <div class="hydro-title">${meta.label}</div>
                <div style="font-size:11px; color:var(--text-muted)">Target Draft: <strong data-out="hydro.${sideKey}.${meta.key}.target">${fmt.m(meta.target)} m</strong></div>
              </div>
              <div class="hydro-controls">
                <label class="mini-toggle" title="Ketik langsung nilai jadi tanpa interpolasi">
                  <input type="checkbox" data-bind-bool="${sideKey}.hydro.${meta.key}.manualOverride" ${inp.manualOverride ? 'checked' : ''} />
                  Manual Jadi
                </label>
                <span class="badge ${badgeCls}" data-out="hydro.${sideKey}.${meta.key}.badge">${calc.status}</span>
              </div>
            </div>

            ${
              inp.manualOverride
                ? `
                  <div class="field">
                    <label>Input Nilai Langsung (${meta.unit}) — Override Manual</label>
                    <input type="number" step="0.001" inputmode="decimal" data-bind="${sideKey}.hydro.${meta.key}.manualValue" value="${fmt.inputVal(inp.manualValue)}" placeholder="Masukkan nilai ${meta.unit}" />
                  </div>
                `
                : `
                  <div class="grid-4">
                    <div class="field">
                      <label>D1 (Bawah)</label>
                      <input type="number" step="0.001" inputmode="decimal" data-bind="${sideKey}.hydro.${meta.key}.d1" value="${fmt.inputVal(inp.d1)}" placeholder="${calc.d1 !== null ? fmt.m(calc.d1) : 'Auto'}" />
                    </div>
                    <div class="field">
                      <label>Y1 (Bawah)</label>
                      <input type="number" step="0.001" inputmode="decimal" data-bind="${sideKey}.hydro.${meta.key}.y1" value="${fmt.inputVal(inp.y1)}" placeholder="Nilai Y1" />
                    </div>
                    <div class="field">
                      <label>D2 (Atas)</label>
                      <input type="number" step="0.001" inputmode="decimal" data-bind="${sideKey}.hydro.${meta.key}.d2" value="${fmt.inputVal(inp.d2)}" placeholder="${calc.d2 !== null ? fmt.m(calc.d2) : 'Auto'}" />
                    </div>
                    <div class="field">
                      <label>Y2 (Atas)</label>
                      <input type="number" step="0.001" inputmode="decimal" data-bind="${sideKey}.hydro.${meta.key}.y2" value="${fmt.inputVal(inp.y2)}" placeholder="Nilai Y2" />
                    </div>
                  </div>
                `
            }

            <div class="hydro-result-bar">
              <span>Hasil ${inp.manualOverride ? '(Manual)' : 'Interpolasi'}</span>
              <span data-out="hydro.${sideKey}.${meta.key}.val">${dispResult} ${meta.unit}</span>
            </div>
          </div>
        `;
      })
      .join('');

    el.innerHTML = `
      <div class="segmented" role="tablist">
        <button type="button" class="${sideKey === 'initial' ? 'active' : ''}" data-action="setHydroSide" data-side="initial">INITIAL SURVEY (QM ${fmt.m(res.initial.quarterMean)}m)</button>
        <button type="button" class="${sideKey === 'final' ? 'active' : ''}" data-action="setHydroSide" data-side="final">FINAL SURVEY (QM ${fmt.m(res.final.quarterMean)}m)</button>
      </div>

      <details class="helper-box">
        <summary>💡 Helper Konversi LCF dari AP → Midship</summary>
        <div style="margin-top:8px; font-size:11.5px; color:var(--text-muted)">
          Rumus: <code>LCF_Midship = (LBP / 2) - LCF_dari_AP</code> (positif = Aft Midship, negatif = Fwd Midship).
        </div>
        <div style="margin-top:6px">
          <label class="mini-toggle">
            <input type="checkbox" data-bind-bool="options.lcfFromApMode" ${opts.lcfFromApMode ? 'checked' : ''} />
            Aktifkan konversi otomatis (nilai Y1/Y2 LCF dianggap diukur dari AP)
          </label>
        </div>
        <div class="grid-2" style="margin-top:8px">
          <div class="field">
            <label>Hitung cepat: LCF dari AP (m)</label>
            <input type="number" step="0.001" id="lcfApCalcInput" placeholder="misal 42.50" />
          </div>
          <div class="field">
            <label>LCF dari Midship (m)</label>
            <div class="auto-box" id="lcfApCalcOut">-</div>
          </div>
        </div>
      </details>

      <div class="card">
        <div class="card-header">
          <span>3. Interpolasi Hidrostatik — ${sideKey.toUpperCase()}</span>
          <span class="badge accent">QM: <span data-out="hydro.${sideKey}.qm">${fmt.m(r.quarterMean)}</span> m</span>
        </div>
        <div class="card-body">
          ${itemsHtml}
        </div>
        <div class="card-note">
          Kosongkan D1/D2 pada TPC/LCF/MTC agar otomatis mengikuti bracket Displacement (${opts.fixMtcBracket ? 'MTC1 = D+0.50, MTC2 = D-0.50 — sudah diperbaiki' : 'Mode legacy Excel'}).
        </div>
      </div>

      <div class="card">
        <div class="card-header"><span>Hasil Koreksi Trim & Densitas (${sideKey.toUpperCase()})</span></div>
        <div class="card-body">
          <table class="data-tbl">
            <tbody>
              <tr><td class="label-col">Displacement (SW 1.025)</td><td class="num" data-out="hc.${sideKey}.disp">${fmt.mt(r.hydro.disp.value)} MT</td></tr>
              <tr><td class="label-col">1st Trim Correction (FTC)</td><td class="num" data-out="hc.${sideKey}.ftc">${fmt.mt(r.ftc)} MT</td></tr>
              <tr><td class="label-col">2nd Trim Correction (STC)</td><td class="num" data-out="hc.${sideKey}.stc">${fmt.mt(r.stc)} MT</td></tr>
              <tr class="total-row"><td>Total Trim Correction</td><td class="num" data-out="hc.${sideKey}.totalTrim">${fmt.mt(r.totalTrimCorr)} MT</td></tr>
              <tr><td class="label-col">Trim-Corrected Disp.</td><td class="num" data-out="hc.${sideKey}.trimDisp">${fmt.mt(r.trimCorrectedDisp)} MT</td></tr>
              <tr><td class="label-col">Density Corr. (Obs <span data-out="hc.${sideKey}.obsD">${fmt.dens(r.obsDensity)}</span>)</td><td class="num" data-out="hc.${sideKey}.densCorr">${fmt.mt(r.densityCorr)} MT</td></tr>
              <tr class="grand-row"><td>CORRECTED DISPLACEMENT</td><td class="num" data-out="hc.${sideKey}.corrDisp">${fmt.mt(r.correctedDisp)} MT</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    `;

    const apIn = document.getElementById('lcfApCalcInput');
    const apOut = document.getElementById('lcfApCalcOut');
    if (apIn && apOut) {
      apIn.addEventListener('input', () => {
        const lbp = DraftCalc.toNum(state.survey.particulars.lbp, 0);
        const val = apIn.value === '' ? null : DraftCalc.toNum(apIn.value, 0);
        apOut.textContent = val === null ? '-' : fmt.n(lbp / 2 - val, 3) + ' m';
      });
    }
  }

  // ---------- TAB 3: DEDUCTIBLES ----------
  function renderDeductTab(res) {
    const d = state.survey.deductibles;
    const dr = res.deductibles;
    const el = document.getElementById('tab-deduct');

    const renderTankRows = (groupKey, rows, calcRows) =>
      rows
        .map(
          (row, idx) => `
          <tr>
            <td><input class="txt-left" type="text" data-bind="deductibles.${groupKey}.${idx}.name" value="${fmt.esc(row.name)}" /></td>
            <td><input type="number" step="0.001" inputmode="decimal" data-bind="deductibles.${groupKey}.${idx}.initVol" value="${fmt.inputVal(row.initVol)}" placeholder="0" /></td>
            <td><input type="number" step="0.001" inputmode="decimal" data-bind="deductibles.${groupKey}.${idx}.initDens" value="${fmt.inputVal(row.initDens)}" placeholder="1.025" /></td>
            <td class="num" data-out="ded.${groupKey}.${idx}.iWt">${fmt.mt(calcRows[idx].iWt)}</td>
            <td><input type="number" step="0.001" inputmode="decimal" data-bind="deductibles.${groupKey}.${idx}.finalVol" value="${fmt.inputVal(row.finalVol)}" placeholder="0" /></td>
            <td><input type="number" step="0.001" inputmode="decimal" data-bind="deductibles.${groupKey}.${idx}.finalDens" value="${fmt.inputVal(row.finalDens)}" placeholder="1.025" /></td>
            <td class="num" data-out="ded.${groupKey}.${idx}.fWt">${fmt.mt(calcRows[idx].fWt)}</td>
            <td class="num" data-out="ded.${groupKey}.${idx}.diff">${fmt.mt(calcRows[idx].diff)}</td>
          </tr>
        `
        )
        .join('');

    const directKeys = [
      { key: 'fuelOil', label: 'Fuel Oil / Genset MGO (MT)', calc: dr.fuel },
      { key: 'bilge', label: 'Bilge / Slops / Mud (MT)', calc: dr.bilge },
      { key: 'heavyEquip', label: 'Heavy Equip. / Excavator (MT)', calc: dr.heavyEquip },
      { key: 'others', label: 'Others / Misc. Weights (MT)', calc: dr.others },
    ];

    el.innerHTML = `
      <div class="card">
        <div class="card-header">
          <span>4A. Void / Ballast Water Tanks</span>
          <button class="btn btn-sm btn-accent" type="button" data-action="addTank" data-group="voidBallast">+ Tambah</button>
        </div>
        <div class="card-body">
          <div class="tbl-wrap">
            <table class="data-tbl">
              <thead>
                <tr>
                  <th>Nama Tangki</th>
                  <th>Init m³</th>
                  <th>Init Dens</th>
                  <th>Init MT</th>
                  <th>Fin m³</th>
                  <th>Fin Dens</th>
                  <th>Fin MT</th>
                  <th>Selisih</th>
                </tr>
              </thead>
              <tbody>
                ${renderTankRows('voidBallast', d.voidBallast, dr.voidRows)}
                <tr class="total-row">
                  <td>TOTAL VOID / BALLAST</td>
                  <td class="num" data-out="ded.void.iVol">${fmt.mt(dr.voidTotal.iVol)}</td>
                  <td class="center">-</td>
                  <td class="num" data-out="ded.void.iWt">${fmt.mt(dr.voidTotal.iWt)}</td>
                  <td class="num" data-out="ded.void.fVol">${fmt.mt(dr.voidTotal.fVol)}</td>
                  <td class="center">-</td>
                  <td class="num" data-out="ded.void.fWt">${fmt.mt(dr.voidTotal.fWt)}</td>
                  <td class="num" data-out="ded.void.diff">${fmt.mt(dr.voidTotal.diff)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <span>4B. Fresh / Deck Water</span>
          <button class="btn btn-sm btn-accent" type="button" data-action="addTank" data-group="freshWater">+ Tambah</button>
        </div>
        <div class="card-body">
          <div class="tbl-wrap">
            <table class="data-tbl">
              <thead>
                <tr>
                  <th>Nama Tangki</th>
                  <th>Init m³</th>
                  <th>Init Dens</th>
                  <th>Init MT</th>
                  <th>Fin m³</th>
                  <th>Fin Dens</th>
                  <th>Fin MT</th>
                  <th>Selisih</th>
                </tr>
              </thead>
              <tbody>
                ${renderTankRows('freshWater', d.freshWater, dr.fwRows)}
                <tr class="total-row">
                  <td>TOTAL FRESH / DECK WATER</td>
                  <td class="num" data-out="ded.fw.iVol">${fmt.mt(dr.fwTotal.iVol)}</td>
                  <td class="center">-</td>
                  <td class="num" data-out="ded.fw.iWt">${fmt.mt(dr.fwTotal.iWt)}</td>
                  <td class="num" data-out="ded.fw.fVol">${fmt.mt(dr.fwTotal.fVol)}</td>
                  <td class="center">-</td>
                  <td class="num" data-out="ded.fw.fWt">${fmt.mt(dr.fwTotal.fWt)}</td>
                  <td class="num" data-out="ded.fw.diff">${fmt.mt(dr.fwTotal.diff)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header"><span>4C. Input Langsung Lainnya (MT)</span></div>
        <div class="card-body">
          <div class="tbl-wrap">
            <table class="data-tbl">
              <thead>
                <tr>
                  <th>Kategori</th>
                  <th>Initial (MT)</th>
                  <th>Final (MT)</th>
                  <th>Selisih (MT)</th>
                </tr>
              </thead>
              <tbody>
                ${directKeys
                  .map(
                    (item) => `
                  <tr>
                    <td class="label-col">${item.label}</td>
                    <td><input type="number" step="0.001" inputmode="decimal" data-bind="deductibles.direct.${item.key}.initMt" value="${fmt.inputVal(d.direct[item.key].initMt)}" placeholder="0.000" /></td>
                    <td><input type="number" step="0.001" inputmode="decimal" data-bind="deductibles.direct.${item.key}.finalMt" value="${fmt.inputVal(d.direct[item.key].finalMt)}" placeholder="0.000" /></td>
                    <td class="num" data-out="ded.dir.${item.key}.diff">${fmt.mt(item.calc.diff)}</td>
                  </tr>
                `
                  )
                  .join('')}
                <tr class="grand-row">
                  <td>GRAND TOTAL DEDUCTIBLES</td>
                  <td class="num" data-out="ded.grand.init">${fmt.mt(dr.totalInit)} MT</td>
                  <td class="num" data-out="ded.grand.final">${fmt.mt(dr.totalFinal)} MT</td>
                  <td class="num" data-out="ded.grand.diff">${fmt.mt(dr.totalDiff)} MT</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  // ---------- TAB 4: LAPORAN ----------
  function renderReportTab(res) {
    const el = document.getElementById('tab-laporan');
    const sub = state.reportSubTab;

    let bodyHtml = '';
    if (sub === 'initial') bodyHtml = renderSingleSurveyReport('initial', res.initial, res);
    else if (sub === 'final') bodyHtml = renderSingleSurveyReport('final', res.final, res);
    else bodyHtml = renderSummaryReport(res);

    el.innerHTML = `
      <div class="no-print" style="margin-bottom:10px">
        <div class="segmented">
          <button type="button" class="${sub === 'initial' ? 'active' : ''}" data-action="setReportSub" data-sub="initial">Laporan Initial</button>
          <button type="button" class="${sub === 'final' ? 'active' : ''}" data-action="setReportSub" data-sub="final">Laporan Final</button>
          <button type="button" class="${sub === 'summary' ? 'active' : ''}" data-action="setReportSub" data-sub="summary">Initial &amp; Final</button>
        </div>
        <div class="btn-row">
          <button class="btn btn-primary" type="button" data-action="printReport">🖨️ Cetak / Export PDF</button>
          <button class="btn btn-accent" type="button" data-action="shareSummaryText">📤 Bagikan (WA)</button>
          <button class="btn btn-outline" type="button" data-action="copySummaryText">📋 Copy Teks</button>
        </div>
      </div>
      ${bodyHtml}
    `;

    if (sub === 'summary') {
      initSignaturePads();
    }
  }

  function renderSingleSurveyReport(sideKey, r, fullRes) {
    const p = state.survey.particulars;
    const isInit = sideKey === 'initial';
    const dDate = isInit ? p.initDate : p.finalDate;
    const dComm = isInit ? p.initComm : p.finalComm;
    const dComp = isInit ? p.initComp : p.finalComp;
    const dr = fullRes.deductibles;
    const pickDed = (iVal, fVal) => (isInit ? iVal : fVal);

    return `
      <div class="report-paper">
        <div class="report-banner">
          <h2>BARGE DRAFT SURVEY REPORT — ${isInit ? 'INITIAL' : 'FINAL'} SURVEY</h2>
          <p>Professional Marine and Cargo Surveyor</p>
        </div>

        <div class="report-sec">
          <div class="report-sec-title">1. BARGE &amp; SURVEY PARTICULARS</div>
          <table class="data-tbl">
            <tbody>
              <tr>
                <td class="label-col">Barge / Tugboat Name</td><td><strong>${fmt.esc(p.bargeName)}</strong></td>
                <td class="label-col">Operation</td><td><strong>${fmt.esc(p.operation)}</strong></td>
              </tr>
              <tr>
                <td class="label-col">Port / Anchorage</td><td>${fmt.esc(p.port)}</td>
                <td class="label-col">Survey Date</td><td>${fmt.esc(dDate)}</td>
              </tr>
              <tr>
                <td class="label-col">Cargo Description</td><td>${fmt.esc(p.cargoDesc)}</td>
                <td class="label-col">Comm. / Comp.</td><td>${fmt.esc(dComm)} – ${fmt.esc(dComp)}</td>
              </tr>
              <tr>
                <td class="label-col">Flag / Size (ft)</td><td>${fmt.esc(p.flagSize)}</td>
                <td class="label-col">LBP / LBM</td><td>${fmt.n(p.lbp, 3)} m / ${fmt.n(r.lbm, 3)} m</td>
              </tr>
              <tr>
                <td class="label-col">Lightship</td><td>${fmt.mt(p.lightship)} MT</td>
                <td class="label-col">dF / dA / dM</td><td>${fmt.n(p.dF, 3)} / ${fmt.n(p.dA, 3)} / ${fmt.n(p.dM, 3)} m</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="report-sec">
          <div class="report-sec-title">2. VISUALISASI KONDISI TONGKANG &amp; KOREKSI DRAFT (Meters)</div>
          <div class="status-banner">
            STATUS: ${r.trimCondition} (Trim: ${fmt.signedM(r.trueTrim)} m) &nbsp;|&nbsp;
            ${r.deflectionStatus} (Defleksi: ${fmt.signedM(r.deflection)} m) &nbsp;|&nbsp;
            Aft: ${fmt.m(r.aftCorr)}m · Mid: ${fmt.m(r.midCorr)}m · Fwd: ${fmt.m(r.fwdCorr)}m
          </div>
          <div class="hull-wrap">
            ${HullChart.renderHullSVG(r, state.survey.visual, { title: `Profil Lambung Tongkang — ${isInit ? 'INITIAL' : 'FINAL'}`, compact: false })}
          </div>
          <table class="data-tbl" style="margin-top:8px">
            <thead>
              <tr>
                <th>Position</th>
                <th>Port (m)</th>
                <th>Stbd (m)</th>
                <th>Mean Obs. (m)</th>
                <th>Mark Corr.</th>
                <th>Corrected (m)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td class="label-col">Forward Draft (F)</td>
                <td class="num">${fmt.m(r.fwdPort)}</td>
                <td class="num">${fmt.m(r.fwdStbd)}</td>
                <td class="num">${fmt.m(r.fwdObs)}</td>
                <td class="num">${fmt.m(r.fwdMarkCorr)}</td>
                <td class="num"><strong>${fmt.m(r.fwdCorr)}</strong></td>
              </tr>
              <tr>
                <td class="label-col">Midship Draft (M)</td>
                <td class="num">${fmt.m(r.midPort)}</td>
                <td class="num">${fmt.m(r.midStbd)}</td>
                <td class="num">${fmt.m(r.midObs)}</td>
                <td class="num">${fmt.m(r.midMarkCorr)}</td>
                <td class="num"><strong>${fmt.m(r.midCorr)}</strong></td>
              </tr>
              <tr>
                <td class="label-col">Aft Draft (A)</td>
                <td class="num">${fmt.m(r.aftPort)}</td>
                <td class="num">${fmt.m(r.aftStbd)}</td>
                <td class="num">${fmt.m(r.aftObs)}</td>
                <td class="num">${fmt.m(r.aftMarkCorr)}</td>
                <td class="num"><strong>${fmt.m(r.aftCorr)}</strong></td>
              </tr>
              <tr>
                <td class="label-col" colspan="2">Apparent Trim (A - F)</td><td class="num">${fmt.m(r.appTrim)} m</td>
                <td class="label-col" colspan="2">True Trim (Corr. A - F)</td><td class="num">${fmt.m(r.trueTrim)} m</td>
              </tr>
              <tr>
                <td class="label-col" colspan="2">Fore &amp; Aft Mean</td><td class="num">${fmt.m(r.faMean)} m</td>
                <td class="label-col" colspan="2">Mean of Mean (MoM)</td><td class="num">${fmt.m(r.mom)} m</td>
              </tr>
              <tr class="grand-row">
                <td colspan="2">QUARTER MEAN / MMMM</td><td class="num">${fmt.m(r.quarterMean)} m</td>
                <td colspan="2">Trim / Deflection</td><td class="center">${r.trimCondition} / ${r.deflectionStatus}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="report-sec">
          <div class="report-sec-title">3. HYDROSTATIC DATA &amp; DISPLACEMENT CORRECTIONS</div>
          <div class="grid-2">
            <table class="data-tbl">
              <thead><tr><th colspan="2">Interpolated Data (at QM)</th></tr></thead>
              <tbody>
                <tr><td class="label-col">Displacement (1.025)</td><td class="num">${fmt.mt(r.hydro.disp.value)} MT</td></tr>
                <tr><td class="label-col">TPC</td><td class="num">${fmt.n(r.hydro.tpc.value, 3)} MT/cm</td></tr>
                <tr><td class="label-col">LCF (Midship)</td><td class="num">${fmt.n(r.hydro.lcf.effectiveValue, 3)} m</td></tr>
                <tr><td class="label-col">MTC 1 (QM+0.50m)</td><td class="num">${fmt.n(r.hydro.mtc1.value, 3)}</td></tr>
                <tr><td class="label-col">MTC 2 (QM-0.50m)</td><td class="num">${fmt.n(r.hydro.mtc2.value, 3)}</td></tr>
                <tr><td class="label-col">Obs. Sea Density</td><td class="num">${fmt.dens(r.obsDensity)}</td></tr>
              </tbody>
            </table>
            <table class="data-tbl">
              <thead><tr><th colspan="2">Trim &amp; Density Corrections</th></tr></thead>
              <tbody>
                <tr><td class="label-col">1st Trim Corr. (FTC)</td><td class="num">${fmt.mt(r.ftc)} MT</td></tr>
                <tr><td class="label-col">2nd Trim Corr. (STC)</td><td class="num">${fmt.mt(r.stc)} MT</td></tr>
                <tr><td class="label-col">Total Trim Corr.</td><td class="num">${fmt.mt(r.totalTrimCorr)} MT</td></tr>
                <tr><td class="label-col">Trim-Corrected Disp.</td><td class="num">${fmt.mt(r.trimCorrectedDisp)} MT</td></tr>
                <tr><td class="label-col">Density Correction</td><td class="num">${fmt.mt(r.densityCorr)} MT</td></tr>
                <tr class="grand-row"><td>CORRECTED DISP.</td><td class="num">${fmt.mt(r.correctedDisp)} MT</td></tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="report-sec">
          <div class="report-sec-title">4. DEDUCTIBLES &amp; NET DISPLACEMENT</div>
          <div class="grid-2">
            <table class="data-tbl">
              <tbody>
                <tr><td class="label-col">Void / Ballast Water</td><td class="num">${fmt.mt(pickDed(dr.voidTotal.iWt, dr.voidTotal.fWt))} MT</td></tr>
                <tr><td class="label-col">Fresh / Deck Water</td><td class="num">${fmt.mt(pickDed(dr.fwTotal.iWt, dr.fwTotal.fWt))} MT</td></tr>
                <tr><td class="label-col">Fuel Oil / Genset MGO</td><td class="num">${fmt.mt(pickDed(dr.fuel.iWt, dr.fuel.fWt))} MT</td></tr>
                <tr><td class="label-col">Bilge / Slops / Mud</td><td class="num">${fmt.mt(pickDed(dr.bilge.iWt, dr.bilge.fWt))} MT</td></tr>
                <tr><td class="label-col">Heavy Equip. / Excavator</td><td class="num">${fmt.mt(pickDed(dr.heavyEquip.iWt, dr.heavyEquip.fWt))} MT</td></tr>
                <tr><td class="label-col">Others / Misc. Weights</td><td class="num">${fmt.mt(pickDed(dr.others.iWt, dr.others.fWt))} MT</td></tr>
                <tr class="total-row"><td>TOTAL DEDUCTIBLES</td><td class="num">${fmt.mt(pickDed(dr.totalInit, dr.totalFinal))} MT</td></tr>
              </tbody>
            </table>
            <table class="data-tbl">
              <tbody>
                <tr><td class="label-col">Corrected Displacement</td><td class="num">${fmt.mt(r.correctedDisp)} MT</td></tr>
                <tr><td class="label-col">Less: Total Deductibles</td><td class="num">${fmt.mt(r.totalDeductibles)} MT</td></tr>
                <tr class="grand-row"><td>NET DISPLACEMENT</td><td class="num">${fmt.mt(r.netDisp)} MT</td></tr>
                <tr><td class="label-col">Less: Lightship</td><td class="num">${fmt.mt(p.lightship)} MT</td></tr>
                <tr class="total-row"><td>Net Disp. Less Lightship</td><td class="num">${fmt.mt(r.netLessLightship)} MT</td></tr>
              </tbody>
            </table>
          </div>
          <p style="font-size:11px; color:var(--text-muted); margin:8px 0 0">
            Catatan: Pada operasi <strong>${isInit ? 'LOADING' : 'DISCHARGING'}</strong>, <em>Net Disp. Less Lightship</em> pada ${isInit ? 'Initial' : 'Final'} Survey merupakan <strong>Barge Constant</strong>.
          </p>
        </div>
      </div>
    `;
  }

  function renderSummaryReport(res) {
    const p = state.survey.particulars;
    const ini = res.initial;
    const fin = res.final;
    const dr = res.deductibles;
    const sum = res.summary;
    const sig = state.survey.signatories;

    const cmpRow = (label, unit, a, b, dec = 3) => `
      <tr>
        <td class="label-col">${label}</td>
        <td class="center">${unit}</td>
        <td class="num">${fmt.n(a, dec)}</td>
        <td class="num">${fmt.n(b, dec)}</td>
        <td class="num">${fmt.n(b - a, dec)}</td>
      </tr>
    `;

    return `
      <div class="report-paper">
        <div class="report-banner">
          <h2>BARGE DRAFT SURVEY REPORT — INITIAL &amp; FINAL SUMMARY</h2>
          <p>Professional Marine and Cargo Surveyor</p>
        </div>

        <div class="report-sec">
          <div class="report-sec-title">1. BARGE &amp; OPERATION PARTICULARS</div>
          <table class="data-tbl">
            <tbody>
              <tr>
                <td class="label-col">Barge / Tugboat Name</td><td><strong>${fmt.esc(p.bargeName)}</strong></td>
                <td class="label-col">Operation</td><td><strong>${fmt.esc(p.operation)}</strong></td>
              </tr>
              <tr>
                <td class="label-col">Port / Anchorage</td><td>${fmt.esc(p.port)}</td>
                <td class="label-col">LBP / Lightship</td><td>${fmt.n(p.lbp, 3)} m / ${fmt.mt(p.lightship)} MT</td>
              </tr>
              <tr>
                <td class="label-col">Cargo Description</td><td>${fmt.esc(p.cargoDesc)}</td>
                <td class="label-col">Initial Survey</td><td>${fmt.esc(p.initDate)} (${fmt.esc(p.initComm)} - ${fmt.esc(p.initComp)})</td>
              </tr>
              <tr>
                <td class="label-col">Flag / Size (ft)</td><td>${fmt.esc(p.flagSize)}</td>
                <td class="label-col">Final Survey</td><td>${fmt.esc(p.finalDate)} (${fmt.esc(p.finalComm)} - ${fmt.esc(p.finalComp)})</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="report-sec">
          <div class="report-sec-title">2. INITIAL VS FINAL CALCULATION COMPARISON</div>
          <div class="tbl-wrap">
            <table class="data-tbl">
              <thead>
                <tr>
                  <th>Description / Parameter</th>
                  <th>Unit</th>
                  <th>Initial</th>
                  <th>Final</th>
                  <th>Diff (F - I)</th>
                </tr>
              </thead>
              <tbody>
                <tr class="section-sub"><td colspan="5">A. Draft &amp; Trim</td></tr>
                ${cmpRow('Corrected Forward Draft (F)', 'm', ini.fwdCorr, fin.fwdCorr, 3)}
                ${cmpRow('Corrected Midship Draft (M)', 'm', ini.midCorr, fin.midCorr, 3)}
                ${cmpRow('Corrected Aft Draft (A)', 'm', ini.aftCorr, fin.aftCorr, 3)}
                ${cmpRow('True Trim (Aft - Fwd)', 'm', ini.trueTrim, fin.trueTrim, 3)}
                ${cmpRow('Quarter Mean / MMMM', 'm', ini.quarterMean, fin.quarterMean, 3)}

                <tr class="section-sub"><td colspan="5">B. Displacement &amp; Corrections</td></tr>
                ${cmpRow('Displacement (SW 1.025)', 'MT', ini.hydro.disp.value, fin.hydro.disp.value, 3)}
                ${cmpRow('1st Trim Correction', 'MT', ini.ftc, fin.ftc, 3)}
                ${cmpRow('2nd Trim Correction', 'MT', ini.stc, fin.stc, 3)}
                ${cmpRow('Displacement Corrected for Trim', 'MT', ini.trimCorrectedDisp, fin.trimCorrectedDisp, 3)}
                ${cmpRow('Observed Sea Water Density', 'MT/m³', ini.obsDensity, fin.obsDensity, 4)}
                ${cmpRow('Density Correction', 'MT', ini.densityCorr, fin.densityCorr, 3)}
                <tr class="total-row">
                  <td>CORRECTED DISPLACEMENT</td><td class="center">MT</td>
                  <td class="num">${fmt.mt(ini.correctedDisp)}</td>
                  <td class="num">${fmt.mt(fin.correctedDisp)}</td>
                  <td class="num">${fmt.mt(fin.correctedDisp - ini.correctedDisp)}</td>
                </tr>

                <tr class="section-sub"><td colspan="5">C. Deductibles (Void / Ballast &amp; Others)</td></tr>
                ${cmpRow('Void / Ballast Water', 'MT', dr.voidTotal.iWt, dr.voidTotal.fWt, 3)}
                ${cmpRow('Fresh / Deck Water', 'MT', dr.fwTotal.iWt, dr.fwTotal.fWt, 3)}
                ${cmpRow('Fuel Oil / Genset MGO', 'MT', dr.fuel.iWt, dr.fuel.fWt, 3)}
                ${cmpRow('Bilge / Slops / Mud', 'MT', dr.bilge.iWt, dr.bilge.fWt, 3)}
                ${cmpRow('Heavy Equip. / Excavator', 'MT', dr.heavyEquip.iWt, dr.heavyEquip.fWt, 3)}
                ${cmpRow('Others / Misc. Weights', 'MT', dr.others.iWt, dr.others.fWt, 3)}
                <tr class="total-row">
                  <td>TOTAL DEDUCTIBLES</td><td class="center">MT</td>
                  <td class="num">${fmt.mt(dr.totalInit)}</td>
                  <td class="num">${fmt.mt(dr.totalFinal)}</td>
                  <td class="num">${fmt.mt(dr.totalDiff)}</td>
                </tr>
                <tr class="grand-row">
                  <td>NET DISPLACEMENT</td><td class="center">MT</td>
                  <td class="num">${fmt.mt(ini.netDisp)}</td>
                  <td class="num">${fmt.mt(fin.netDisp)}</td>
                  <td class="num">${fmt.mt(fin.netDisp - ini.netDisp)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="report-sec">
          <div class="report-sec-title">3. FINAL CARGO QUANTITY &amp; BARGE CONSTANT</div>
          <table class="data-tbl">
            <tbody>
              <tr class="navy-row">
                <td>${sum.cargoLabel}</td>
                <td class="num">${fmt.mt(sum.cargoQty)}</td>
                <td class="center">MT</td>
              </tr>
              <tr><td class="label-col">Barge Constant (Net Empty Disp. - Lightship)</td><td class="num">${fmt.mt(sum.bargeConstant)}</td><td class="center">MT</td></tr>
              <tr><td class="label-col">Bill of Lading (B/L) / Shipper Figure</td><td class="num">${fmt.mt(sum.blWeight)}</td><td class="center">MT</td></tr>
              <tr><td class="label-col">Discrepancy (Draft Survey vs B/L)</td><td class="num">${fmt.mt(sum.discrepancyMt)}</td><td class="center">MT</td></tr>
              <tr><td class="label-col">Discrepancy Percentage (%)</td><td class="num">${fmt.pct(sum.discrepancyPct)}</td><td class="center">%</td></tr>
            </tbody>
          </table>

          <div class="sig-grid">
            ${renderSigBox('master', 'Master / Chief Officer (Tugboat)', sig.masterName, '( Name & Tug/Barge Stamp )')}
            ${renderSigBox('surveyor', 'Marine Surveyor', sig.surveyorName, '( Name & Company Stamp )')}
            ${renderSigBox('shipper', 'Shipper / Receiver Rep.', sig.shipperName, '( Name & Stamp )')}
          </div>
        </div>
      </div>
    `;
  }

  function renderSigBox(key, role, name, caption) {
    return `
      <div class="sig-box">
        <div class="sig-role">${role}</div>
        <canvas class="sig-canvas" id="sigCanvas_${key}" data-sig="${key}" width="320" height="110"></canvas>
        <div style="margin-top:5px; display:flex; gap:4px; align-items:center">
          <input type="text" data-bind="signatories.${key}Name" value="${fmt.esc(name)}" placeholder="${caption}" style="font-size:11px; padding:4px 6px; text-align:center" />
          <button class="btn btn-sm btn-outline no-print" type="button" data-action="clearSig" data-sig="${key}" title="Hapus tanda tangan">✕</button>
        </div>
      </div>
    `;
  }

  function initSignaturePads() {
    ['master', 'surveyor', 'shipper'].forEach((key) => {
      const canvas = document.getElementById(`sigCanvas_${key}`);
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#0F172A';

      // Restore saved data URL if exists
      const saved = state.survey.signatures && state.survey.signatures[key];
      if (saved) {
        const img = new Image();
        img.onload = () => ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        img.src = saved;
      }

      let drawing = false;
      const getPos = (e) => {
        const rect = canvas.getBoundingClientRect();
        const pt = e.touches ? e.touches[0] : e;
        return {
          x: ((pt.clientX - rect.left) / rect.width) * canvas.width,
          y: ((pt.clientY - rect.top) / rect.height) * canvas.height,
        };
      };

      const start = (e) => {
        e.preventDefault();
        drawing = true;
        const pos = getPos(e);
        ctx.beginPath();
        ctx.moveTo(pos.x, pos.y);
      };
      const move = (e) => {
        if (!drawing) return;
        e.preventDefault();
        const pos = getPos(e);
        ctx.lineTo(pos.x, pos.y);
        ctx.stroke();
      };
      const end = () => {
        if (!drawing) return;
        drawing = false;
        state.survey.signatures[key] = canvas.toDataURL('image/png');
        persistCurrent();
      };

      canvas.addEventListener('pointerdown', start);
      canvas.addEventListener('pointermove', move);
      window.addEventListener('pointerup', end);
      canvas.addEventListener('touchstart', start, { passive: false });
      canvas.addEventListener('touchmove', move, { passive: false });
      canvas.addEventListener('touchend', end);
    });
  }

  // ---------- TAB 5: RIWAYAT & PENGATURAN ----------
  function renderHistoryTab() {
    const opts = state.survey.options;
    const el = document.getElementById('tab-riwayat');

    const histHtml =
      state.history.length === 0
        ? `<div style="font-size:12px; color:var(--text-muted); padding:8px 0">Belum ada survey tersimpan. Tekan <strong>Simpan Survey Saat Ini</strong> untuk menyimpan ke riwayat offline di perangkat ini.</div>`
        : state.history
            .map((item, idx) => {
              const r = DraftCalc.calculateSurvey(mergeWithDefaults(item));
              return `
                <div class="hist-item">
                  <div class="hist-info">
                    <div class="hist-title">${fmt.esc(item.particulars.bargeName || 'Tanpa Nama')}</div>
                    <div class="hist-meta">
                      ${fmt.esc(item.particulars.operation)} · ${fmt.mt(r.summary.cargoQty)} MT · ${fmt.esc(item.particulars.finalDate || '-')}
                    </div>
                  </div>
                  <div class="btn-row">
                    <button class="btn btn-sm btn-primary" type="button" data-action="loadHist" data-idx="${idx}">Buka</button>
                    <button class="btn btn-sm btn-danger" type="button" data-action="delHist" data-idx="${idx}">Hapus</button>
                  </div>
                </div>
              `;
            })
            .join('');

    el.innerHTML = `
      <div class="card">
        <div class="card-header"><span>Manajemen Survey (Offline)</span></div>
        <div class="card-body">
          <div class="btn-row">
            <button class="btn btn-accent" type="button" data-action="saveToHistory">💾 Simpan Survey Saat Ini</button>
            <button class="btn btn-primary" type="button" data-action="newBlank">➕ Survey Baru (Kosong)</button>
            <button class="btn btn-outline" type="button" data-action="loadSample">📄 Muat Contoh Excel</button>
          </div>
          <div class="btn-row" style="margin-top:8px">
            <button class="btn btn-outline" type="button" data-action="exportJson">⬇️ Export Backup JSON</button>
            <label class="btn btn-outline" style="margin:0">
              ⬆️ Import JSON
              <input type="file" id="importJsonInput" accept="application/json" style="display:none" />
            </label>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header"><span>Riwayat Tersimpan (${state.history.length})</span></div>
        <div class="card-body">${histHtml}</div>
      </div>

      <div class="card">
        <div class="card-header"><span>Pengaturan Rumus &amp; Perbaikan Excel</span></div>
        <div class="card-body">
          <div class="setting-row">
            <div class="setting-label">
              <strong>Perbaiki Bracket MTC 1 &amp; MTC 2</strong>
              <span>ON: MTC1 = D1+0.50 / D2+0.50, MTC2 = D1-0.50 / D2-0.50. OFF: ikuti rumus Excel lama.</span>
            </div>
            <input type="checkbox" data-bind-bool="options.fixMtcBracket" ${opts.fixMtcBracket ? 'checked' : ''} style="width:20px; height:20px" />
          </div>
          <div class="setting-row">
            <div class="setting-label">
              <strong>Auto-sync Bracket TPC &amp; LCF</strong>
              <span>Jika D1/D2 kosong, otomatis mengikuti D1/D2 Displacement.</span>
            </div>
            <input type="checkbox" data-bind-bool="options.autoSyncTpcLcfBracket" ${opts.autoSyncTpcLcfBracket ? 'checked' : ''} style="width:20px; height:20px" />
          </div>
          <div class="setting-row">
            <div class="setting-label">
              <strong>Bedakan Angka 0.000 vs Kosong</strong>
              <span>OFF (default Excel): 0 dianggap tidak ada / 4-titik. ON: hanya sel kosong yang diabaikan.</span>
            </div>
            <input type="checkbox" data-bind-bool="options.distinguishZeroMid" ${opts.distinguishZeroMid ? 'checked' : ''} style="width:20px; height:20px" />
          </div>
          <div class="setting-row">
            <div class="setting-label">
              <strong>Mode Gelap (Night Survey)</strong>
              <span>Nyaman di mata saat survey malam di anchorage.</span>
            </div>
            <button class="btn btn-sm btn-outline" type="button" id="btnThemeToggleInner">${document.body.classList.contains('dark') ? '☀️ Terang' : '🌙 Gelap'}</button>
          </div>
        </div>
      </div>
    `;

    const imp = document.getElementById('importJsonInput');
    if (imp) {
      imp.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(String(reader.result));
            state.survey = mergeWithDefaults(parsed);
            persistCurrent();
            renderAll();
            showToast('Backup JSON berhasil di-import!');
          } catch (_) {
            showToast('File JSON tidak valid.');
          }
        };
        reader.readAsText(file);
      });
    }

    const themeInner = document.getElementById('btnThemeToggleInner');
    if (themeInner) themeInner.addEventListener('click', toggleTheme);
  }

  // ---------- Live Lightweight DOM Update (keeps cursor focus!) ----------
  function setOut(key, text) {
    document.querySelectorAll(`[data-out="${key}"]`).forEach((el) => {
      el.textContent = text;
    });
  }

  function updateCalculatedOutputs() {
    const res = compute();
    updateHeaderAndKpi(res);
    setOut('initLbm', fmt.n(res.initial.lbm, 3) + ' m');

    ['initial', 'final'].forEach((sk) => {
      const r = res[sk];
      setOut(`${sk}.modeBadge`, r.pointMode);
      setOut(`${sk}.fwdMarkCorr`, fmt.m(r.fwdMarkCorr));
      setOut(`${sk}.midMarkCorr`, fmt.m(r.midMarkCorr));
      setOut(`${sk}.aftMarkCorr`, fmt.m(r.aftMarkCorr));
      setOut(`${sk}.fwdCorr`, fmt.m(r.fwdCorr));
      setOut(`${sk}.midCorr`, fmt.m(r.midCorr));
      setOut(`${sk}.aftCorr`, fmt.m(r.aftCorr));
      setOut(`${sk}.appTrim`, fmt.signedM(r.appTrim));
      setOut(`${sk}.trueTrim`, fmt.signedM(r.trueTrim));
      setOut(`${sk}.trimCond`, r.trimCondition);
      setOut(`${sk}.qm`, fmt.m(r.quarterMean) + ' m');
      setOut(`${sk}.deflText`, `${fmt.signedM(r.deflection)} m (${r.deflectionStatus})`);
      setOut(`${sk}.corrDispBox`, fmt.mt(r.correctedDisp) + ' MT');

      const hullEl = document.getElementById(`hullPreview_${sk}`);
      if (hullEl) {
        hullEl.innerHTML = HullChart.renderHullSVG(r, state.survey.visual, {
          title: `Preview Live — ${sk.toUpperCase()}`,
          compact: true,
        });
      }

      // Hydro tab outputs
      setOut(`hydro.${sk}.qm`, fmt.m(r.quarterMean));
      ['disp', 'tpc', 'lcf', 'mtc1', 'mtc2'].forEach((hk) => {
        const calc = r.hydro[hk];
        const unitMap = { disp: 'MT', tpc: 'MT/cm', lcf: 'm', mtc1: 'MT-m/cm', mtc2: 'MT-m/cm' };
        const valText =
          hk === 'lcf' && state.survey.options.lcfFromApMode && !calc.isManual
            ? `${fmt.n(calc.value, 3)} (AP) → Midship: ${fmt.n(calc.effectiveValue, 3)} m`
            : `${fmt.n(calc.value, 3)} ${unitMap[hk]}`;
        setOut(`hydro.${sk}.${hk}.target`, fmt.m(calc.target) + ' m');
        setOut(`hydro.${sk}.${hk}.val`, valText);
        document.querySelectorAll(`[data-out="hydro.${sk}.${hk}.badge"]`).forEach((b) => {
          b.textContent = calc.status;
          b.className = 'badge ' + (calc.isManual ? 'manual' : calc.isOk ? 'ok' : 'warn');
        });
      });

      setOut(`hc.${sk}.disp`, fmt.mt(r.hydro.disp.value) + ' MT');
      setOut(`hc.${sk}.ftc`, fmt.mt(r.ftc) + ' MT');
      setOut(`hc.${sk}.stc`, fmt.mt(r.stc) + ' MT');
      setOut(`hc.${sk}.totalTrim`, fmt.mt(r.totalTrimCorr) + ' MT');
      setOut(`hc.${sk}.trimDisp`, fmt.mt(r.trimCorrectedDisp) + ' MT');
      setOut(`hc.${sk}.obsD`, fmt.dens(r.obsDensity));
      setOut(`hc.${sk}.densCorr`, fmt.mt(r.densityCorr) + ' MT');
      setOut(`hc.${sk}.corrDisp`, fmt.mt(r.correctedDisp) + ' MT');
    });

    // Deductibles outputs
    const dr = res.deductibles;
    dr.voidRows.forEach((row, i) => {
      setOut(`ded.voidBallast.${i}.iWt`, fmt.mt(row.iWt));
      setOut(`ded.voidBallast.${i}.fWt`, fmt.mt(row.fWt));
      setOut(`ded.voidBallast.${i}.diff`, fmt.mt(row.diff));
    });
    setOut('ded.void.iVol', fmt.mt(dr.voidTotal.iVol));
    setOut('ded.void.fVol', fmt.mt(dr.voidTotal.fVol));
    setOut('ded.void.iWt', fmt.mt(dr.voidTotal.iWt));
    setOut('ded.void.fWt', fmt.mt(dr.voidTotal.fWt));
    setOut('ded.void.diff', fmt.mt(dr.voidTotal.diff));

    dr.fwRows.forEach((row, i) => {
      setOut(`ded.freshWater.${i}.iWt`, fmt.mt(row.iWt));
      setOut(`ded.freshWater.${i}.fWt`, fmt.mt(row.fWt));
      setOut(`ded.freshWater.${i}.diff`, fmt.mt(row.diff));
    });
    setOut('ded.fw.iVol', fmt.mt(dr.fwTotal.iVol));
    setOut('ded.fw.fVol', fmt.mt(dr.fwTotal.fVol));
    setOut('ded.fw.iWt', fmt.mt(dr.fwTotal.iWt));
    setOut('ded.fw.fWt', fmt.mt(dr.fwTotal.fWt));
    setOut('ded.fw.diff', fmt.mt(dr.fwTotal.diff));

    setOut('ded.dir.fuelOil.diff', fmt.mt(dr.fuel.diff));
    setOut('ded.dir.bilge.diff', fmt.mt(dr.bilge.diff));
    setOut('ded.dir.heavyEquip.diff', fmt.mt(dr.heavyEquip.diff));
    setOut('ded.dir.others.diff', fmt.mt(dr.others.diff));

    setOut('ded.grand.init', fmt.mt(dr.totalInit) + ' MT');
    setOut('ded.grand.final', fmt.mt(dr.totalFinal) + ' MT');
    setOut('ded.grand.diff', fmt.mt(dr.totalDiff) + ' MT');
  }

  // ---------- Render Active Tab / All ----------
  function renderActiveTab() {
    const res = compute();
    updateHeaderAndKpi(res);
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
    document.getElementById(`tab-${state.activeTab}`).classList.add('active');
    document.querySelectorAll('.nav-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === state.activeTab);
    });

    if (state.activeTab === 'input') renderInputTab(res);
    else if (state.activeTab === 'hidro') renderHydroTab(res);
    else if (state.activeTab === 'deduct') renderDeductTab(res);
    else if (state.activeTab === 'laporan') renderReportTab(res);
    else if (state.activeTab === 'riwayat') renderHistoryTab();
  }

  function renderAll() {
    renderActiveTab();
  }

  // ---------- Actions ----------
  function saveCurrentToHistory() {
    const copy = JSON.parse(JSON.stringify(state.survey));
    copy.updatedAt = new Date().toISOString();
    const existingIdx = state.history.findIndex((h) => h.id === copy.id);
    if (existingIdx >= 0) state.history[existingIdx] = copy;
    else state.history.unshift(copy);
    persistHistory();
    persistCurrent();
    if (state.activeTab === 'riwayat') renderHistoryTab();
    showToast('Survey tersimpan di riwayat ✅');
  }

  function buildSummaryText() {
    const p = state.survey.particulars;
    const r = compute();
    return [
      `*DRAFT SURVEY REPORT — ${p.operation}*`,
      `Barge/Tug: ${p.bargeName || '-'}`,
      `Port: ${p.port || '-'}`,
      `Cargo: ${p.cargoDesc || '-'}`,
      `Initial (${p.initDate}): QM ${fmt.m(r.initial.quarterMean)} m | Net Disp ${fmt.mt(r.initial.netDisp)} MT`,
      `Final (${p.finalDate}): QM ${fmt.m(r.final.quarterMean)} m | Net Disp ${fmt.mt(r.final.netDisp)} MT`,
      `*Total ${r.summary.isLoading ? 'Loaded' : 'Discharged'}: ${fmt.mt(r.summary.cargoQty)} MT*`,
      `Barge Constant: ${fmt.mt(r.summary.bargeConstant)} MT`,
      `B/L: ${fmt.mt(r.summary.blWeight)} MT (Diff: ${fmt.mt(r.summary.discrepancyMt)} MT / ${fmt.pct(r.summary.discrepancyPct)})`,
    ].join('\n');
  }

  function copyFallback(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      showToast(ok ? 'Ringkasan disalin (siap paste ke WA)!' : 'Gagal menyalin teks.');
    } catch (_) {
      showToast('Gagal menyalin teks.');
    }
  }

  function copyWhatsAppSummary() {
    const txt = buildSummaryText();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt)
        .then(() => showToast('Ringkasan disalin (siap paste ke WA)!'))
        .catch(() => copyFallback(txt));
    } else {
      copyFallback(txt);
    }
  }

  function shareWhatsAppSummary() {
    const txt = buildSummaryText();
    const title = `Draft Survey - ${state.survey.particulars.bargeName || 'Barge'}`;
    if (window.AndroidBridge && typeof window.AndroidBridge.shareText === 'function') {
      window.AndroidBridge.shareText(title, txt);
    } else if (navigator.share) {
      navigator.share({ title, text: txt }).catch(() => copyWhatsAppSummary());
    } else {
      copyWhatsAppSummary();
    }
  }

  function handlePrintReport() {
    const subLabel =
      state.reportSubTab === 'initial'
        ? 'Initial'
        : state.reportSubTab === 'final'
        ? 'Final'
        : 'Summary';
    const bargeSafe = (state.survey.particulars.bargeName || 'Barge')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '');
    const jobName = `BargeDraft_${subLabel}_${bargeSafe || 'Report'}`;

    if (window.AndroidBridge && typeof window.AndroidBridge.printReport === 'function') {
      window.AndroidBridge.printReport(jobName);
    } else {
      window.print();
    }
  }

  function toggleTheme() {
    document.body.classList.toggle('dark');
    const isDark = document.body.classList.contains('dark');
    localStorage.setItem(STORAGE_THEME_KEY, isDark ? 'dark' : 'light');
    document.getElementById('btnThemeToggle').textContent = isDark ? '☀️' : '🌙';
    const inner = document.getElementById('btnThemeToggleInner');
    if (inner) inner.textContent = isDark ? '☀️ Terang' : '🌙 Gelap';
  }

  // ---------- Global Delegated Event Listeners ----------
  document.addEventListener('input', (e) => {
    const target = e.target;
    if (target.dataset.bind) {
      setByPath(state.survey, target.dataset.bind, target.value);
      persistCurrent();
      updateCalculatedOutputs();
    }
  });

  document.addEventListener('change', (e) => {
    const target = e.target;
    if (target.dataset.bindBool) {
      setByPath(state.survey, target.dataset.bindBool, target.checked);
      persistCurrent();
      renderActiveTab();
    }
  });

  document.addEventListener('click', (e) => {
    const navBtn = e.target.closest('.nav-btn');
    if (navBtn) {
      state.activeTab = navBtn.dataset.tab;
      renderActiveTab();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const actBtn = e.target.closest('[data-action]');
    if (!actBtn) return;
    const action = actBtn.dataset.action;

    if (action === 'setOp') {
      state.survey.particulars.operation = actBtn.dataset.op;
      persistCurrent();
      renderActiveTab();
    } else if (action === 'setHydroSide') {
      state.hydroSide = actBtn.dataset.side;
      renderActiveTab();
    } else if (action === 'setReportSub') {
      state.reportSubTab = actBtn.dataset.sub;
      renderActiveTab();
    } else if (action === 'addTank') {
      const grp = actBtn.dataset.group;
      state.survey.deductibles[grp].push({
        name: grp === 'voidBallast' ? 'Void / WB Tank Baru' : 'Water Tank Baru',
        initVol: '', initDens: '', finalVol: '', finalDens: '',
      });
      persistCurrent();
      renderActiveTab();
    } else if (action === 'printReport') {
      handlePrintReport();
    } else if (action === 'shareSummaryText') {
      shareWhatsAppSummary();
    } else if (action === 'copySummaryText') {
      copyWhatsAppSummary();
    } else if (action === 'clearSig') {
      const key = actBtn.dataset.sig;
      const canvas = document.getElementById(`sigCanvas_${key}`);
      if (canvas) canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
      state.survey.signatures[key] = null;
      persistCurrent();
    } else if (action === 'saveToHistory') {
      saveCurrentToHistory();
    } else if (action === 'newBlank') {
      state.survey = DraftCalc.createBlankSurvey();
      persistCurrent();
      state.activeTab = 'input';
      renderActiveTab();
      showToast('Survey baru siap diisi!');
    } else if (action === 'loadSample') {
      state.survey = DraftCalc.createDefaultSurvey();
      persistCurrent();
      state.activeTab = 'input';
      renderActiveTab();
      showToast('Contoh Excel BG. NUSANTARA 3001 dimuat!');
    } else if (action === 'loadHist') {
      const idx = Number(actBtn.dataset.idx);
      state.survey = mergeWithDefaults(JSON.parse(JSON.stringify(state.history[idx])));
      persistCurrent();
      state.activeTab = 'input';
      renderActiveTab();
      showToast('Survey dibuka!');
    } else if (action === 'delHist') {
      const idx = Number(actBtn.dataset.idx);
      state.history.splice(idx, 1);
      persistHistory();
      renderHistoryTab();
      showToast('Survey dihapus dari riwayat.');
    } else if (action === 'exportJson') {
      const blob = new Blob([JSON.stringify(state.survey, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      const safeName = (state.survey.particulars.bargeName || 'survey').replace(/[^a-zA-Z0-9_-]+/g, '_');
      a.download = `BargeDraft_${safeName}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
      showToast('Backup JSON diunduh!');
    }
  });

  // Topbar controls
  document.getElementById('btnQuickSave').addEventListener('click', saveCurrentToHistory);
  document.getElementById('btnThemeToggle').addEventListener('click', toggleTheme);

  // Init Theme
  if (localStorage.getItem(STORAGE_THEME_KEY) === 'dark') {
    document.body.classList.add('dark');
    document.getElementById('btnThemeToggle').textContent = '☀️';
  }

  // Register Service Worker for offline PWA use
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  // Initial Render
  renderAll();
})();

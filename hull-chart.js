/**
 * Live Dynamic Barge Hull Profile Renderer (Canvas/SVG)
 * Matches sheet `Data_Grafik` geometry with crisp labels, water surface, sideboard & live markers.
 */
(function (root) {
  'use strict';

  function renderHullSVG(sideResult, visual, opts = {}) {
    const title = opts.title || 'Profil Lambung Tongkang';
    const compact = Boolean(opts.compact);
    const geom = root.DraftCalc.buildHullGeometry(sideResult, visual);

    const allX = [
      ...geom.hullPoints.map((p) => p.x),
      ...geom.sideboardPoints.map((p) => p.x),
      -10,
      110,
    ];
    const allY = [
      ...geom.hullPoints.map((p) => p.y),
      ...geom.sideboardPoints.map((p) => p.y),
      0,
    ];

    const minX = -10;
    const maxX = 110;
    const rawMinY = Math.min(...allY);
    const rawMaxY = Math.max(...allY);
    const padY = Math.max(1.8, (rawMaxY - rawMinY) * 0.22);
    const minY = rawMinY - padY * 0.9;
    const maxY = rawMaxY + padY * 0.95;

    const W = compact ? 360 : 680;
    const H = compact ? 155 : 270;
    const padL = compact ? 22 : 34;
    const padR = compact ? 22 : 34;
    const padT = compact ? 22 : 30;
    const padB = compact ? 18 : 26;

    const mapX = (x) => padL + ((x - minX) / (maxX - minX)) * (W - padL - padR);
    const mapY = (y) => padT + ((maxY - y) / (maxY - minY)) * (H - padT - padB);

    const polyStr = (pts) => pts.map((p) => `${mapX(p.x).toFixed(1)},${mapY(p.y).toFixed(1)}`).join(' ');

    const wlY = mapY(0);
    const hullPts = polyStr(geom.hullPoints);
    const sbPts = polyStr(geom.sideboardPoints);

    // Subtle waterline gradient fill covering submerged area
    const gradId = 'waterGrad_' + Math.random().toString(36).slice(2, 8);
    const hullGradId = 'hullGrad_' + Math.random().toString(36).slice(2, 8);
    const sbGradId = 'sbGrad_' + Math.random().toString(36).slice(2, 8);
    const clipId = 'hullClip_' + Math.random().toString(36).slice(2, 8);

    const markersSvg = geom.markers
      .map((m, idx) => {
        const mx = mapX(m.x);
        const yBot = mapY(m.yBottom);
        const yTop = mapY(m.yTop);
        const labelY = Math.min(H - (compact ? 4 : 7), yBot + (compact ? 11 : 15));
        const anchor = idx === 0 ? 'start' : idx === 2 ? 'end' : 'middle';
        const lx = idx === 0 ? mx - 4 : idx === 2 ? mx + 4 : mx;
        const badgeW = compact ? 74 : 96;
        const badgeH = compact ? 15 : 19;
        const bx = anchor === 'start' ? lx - 2 : anchor === 'end' ? lx - badgeW + 2 : lx - badgeW / 2;
        const by = labelY - (compact ? 11 : 13);
        return `
          <line x1="${mx.toFixed(1)}" y1="${yBot.toFixed(1)}" x2="${mx.toFixed(1)}" y2="${yTop.toFixed(1)}"
                stroke="#F59E0B" stroke-width="${compact ? 1.5 : 2}" stroke-dasharray="3,2"/>
          <circle cx="${mx.toFixed(1)}" cy="${yBot.toFixed(1)}" r="${compact ? 2.5 : 3.5}" fill="#F59E0B" stroke="#1B365D" stroke-width="1"/>
          <circle cx="${mx.toFixed(1)}" cy="${wlY.toFixed(1)}" r="${compact ? 2 : 3}" fill="#0EA5E9" stroke="#FFFFFF" stroke-width="1"/>
          <rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${badgeW}" height="${badgeH}" rx="4" fill="rgba(19,43,74,0.88)"/>
          <text x="${(bx + badgeW / 2).toFixed(1)}" y="${(by + badgeH - (compact ? 4 : 5)).toFixed(1)}"
                fill="#FFFFFF" font-size="${compact ? 8.5 : 10.5}" font-weight="600" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif">
            ${escapeXml(m.label)}
          </text>
        `;
      })
      .join('');

    const statusBadge =
      sideResult.trimCondition === 'BY STERN'
        ? '#0D9488'
        : sideResult.trimCondition === 'BY HEAD'
        ? '#D97706'
        : '#2563EB';

    const deflText =
      sideResult.deflectionStatus === 'SAGGING'
        ? `SAGGING (${formatSigned(sideResult.deflection)} m)`
        : sideResult.deflectionStatus === 'HOGGING'
        ? `HOGGING (${formatSigned(sideResult.deflection)} m)`
        : sideResult.pointMode;

    const aftLabelX = mapX(-4);
    const fwdLabelX = mapX(104);
    const sternDeckY = mapY(geom.hullPoints[geom.hullPoints.length - 1].y) - 6;
    const bowDeckY = mapY(geom.hullPoints[11].y) - 6;

    return `
      <svg class="hull-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeXml(title)}">
        <defs>
          <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#0EA5E9" stop-opacity="0.28"/>
            <stop offset="100%" stop-color="#0369A1" stop-opacity="0.10"/>
          </linearGradient>
          <linearGradient id="${hullGradId}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#334155"/>
            <stop offset="100%" stop-color="#1E293B"/>
          </linearGradient>
          <linearGradient id="${sbGradId}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#CBD5E1" stop-opacity="0.65"/>
            <stop offset="100%" stop-color="#94A3B8" stop-opacity="0.45"/>
          </linearGradient>
          <clipPath id="${clipId}">
            <polygon points="${hullPts}"/>
          </clipPath>
        </defs>

        <!-- Sky / Background -->
        <rect x="0" y="0" width="${W}" height="${H}" rx="10" fill="#F1F5F9" class="svg-bg"/>

        <!-- Top info chip -->
        <text x="${compact ? 10 : 14}" y="${compact ? 14 : 18}" font-size="${compact ? 9 : 11}" font-weight="700" fill="#1B365D" class="svg-title" font-family="system-ui, -apple-system, sans-serif">
          ${escapeXml(title)}
        </text>
        <text x="${W - (compact ? 10 : 14)}" y="${compact ? 14 : 18}" font-size="${compact ? 8.5 : 10.5}" font-weight="700" fill="${statusBadge}" text-anchor="end" font-family="system-ui, -apple-system, sans-serif">
          ${escapeXml(sideResult.trimCondition)} ${formatSigned(sideResult.trueTrim)}m · ${escapeXml(deflText)}
        </text>

        <!-- Underwater band -->
        <rect x="0" y="${wlY.toFixed(1)}" width="${W}" height="${(H - wlY).toFixed(1)}" fill="url(#${gradId})"/>

        <!-- Sideboard (cargo coaming) -->
        <polygon points="${sbPts}" fill="url(#${sbGradId})" stroke="#475569" stroke-width="${compact ? 1.2 : 1.6}" stroke-linejoin="round"/>

        <!-- Barge Hull -->
        <polygon points="${hullPts}" fill="url(#${hullGradId})" stroke="#0F172A" stroke-width="${compact ? 1.6 : 2.2}" stroke-linejoin="round"/>

        <!-- Submerged hull tint -->
        <rect x="0" y="${wlY.toFixed(1)}" width="${W}" height="${(H - wlY).toFixed(1)}" fill="#0EA5E9" fill-opacity="0.18" clip-path="url(#${clipId})"/>

        <!-- Waterline (0.000 m ref) -->
        <line x1="${mapX(-10).toFixed(1)}" y1="${wlY.toFixed(1)}" x2="${mapX(110).toFixed(1)}" y2="${wlY.toFixed(1)}"
              stroke="#0284C7" stroke-width="${compact ? 1.6 : 2}" stroke-dasharray="${compact ? '5,3' : '7,4'}"/>
        <text x="${mapX(-9).toFixed(1)}" y="${(wlY - 4).toFixed(1)}" font-size="${compact ? 7.5 : 9}" font-weight="700" fill="#0369A1" font-family="system-ui, -apple-system, sans-serif">WL</text>

        <!-- AFT / FWD indicators -->
        <text x="${aftLabelX.toFixed(1)}" y="${Math.max(compact ? 26 : 34, sternDeckY).toFixed(1)}" font-size="${compact ? 8 : 9.5}" font-weight="800" fill="#475569" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif">AFT</text>
        <text x="${fwdLabelX.toFixed(1)}" y="${Math.max(compact ? 26 : 34, bowDeckY).toFixed(1)}" font-size="${compact ? 8 : 9.5}" font-weight="800" fill="#475569" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif">FWD</text>

        <!-- Draft Mark Lines & Badges -->
        ${markersSvg}
      </svg>
    `;
  }

  function formatSigned(v) {
    const n = Number(v) || 0;
    const sign = n > 0 ? '+' : n < 0 ? '-' : '';
    return sign + Math.abs(n).toFixed(3);
  }

  function escapeXml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  root.HullChart = { renderHullSVG };
})(typeof self !== 'undefined' ? self : this);

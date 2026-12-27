/* Cross-wiki case study: English Wikipedia vs Arabic Wikipedia (2026 analytics). */
(function () {
  'use strict';

  const PREF_KEY = 'wiki2026_include_bots';
  const COL_EN = '#f5c451';
  const COL_AR = '#2dd4bf';
  const COL_IT = '#60a5fa';
  const COL_UK = '#a78bfa';
  const COL_ZH = '#fb7185';
  const WEEK_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));

  let INCLUDE_BOTS = false;
  let ALL = null;

  const $ = (s, r = document) => r.querySelector(s);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v) => Number(v) || 0;
  const div = (a, b) => (Number(b) ? num(a) / num(b) : 0);
  const f0 = (n) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(num(n));
  const f1 = (n) => new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(num(n));
  const f2 = (n) => new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(num(n));
  const f3 = (n) => new Intl.NumberFormat('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 }).format(num(n));
  const pct = (x, d = 1) => (num(x) * 100).toFixed(d) + '%';
  const pctNum = (x, d = 1) => (num(x) || 0).toFixed(d) + '%';
  const compact = (n) => {
    const x = num(n); const a = Math.abs(x);
    if (a >= 1e12) return (x / 1e12).toFixed(2).replace(/\.00$/, '') + 'T';
    if (a >= 1e9) return (x / 1e9).toFixed(2).replace(/\.00$/, '') + 'B';
    if (a >= 1e6) return (x / 1e6).toFixed(2).replace(/\.00$/, '') + 'M';
    if (a >= 1e3) return (x / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
    return f0(x);
  };
  const bytes = (n) => {
    const x = num(n); const a = Math.abs(x);
    if (a >= 1099511627776) return f2(x / 1099511627776) + ' TB';
    if (a >= 1073741824) return f2(x / 1073741824) + ' GB';
    if (a >= 1048576) return f2(x / 1048576) + ' MB';
    if (a >= 1024) return f1(x / 1024) + ' KB';
    return f0(x) + ' B';
  };
  const ratioFmt = (r) => {
    if (!Number.isFinite(r) || r <= 0) return '—';
    if (r >= 100) return f1(r) + '×';
    if (r >= 10) return f2(r) + '×';
    if (r >= 1) return f2(r) + '×';
    if (r >= 0.1) return f3(r) + '×';
    return r.toPrecision(2) + '×';
  };
  const ratioCell = (r) => {
    if (!Number.isFinite(r) || r <= 0) return '—';
    return `<b>${ratioFmt(r)}</b>`;
  };
  const h = (html) => ({ num: true, html });
  const c = (html) => ({ html });
  const signed = (v, digits = 0) => {
    const x = num(v);
    return `${x >= 0 ? '+' : ''}${digits ? (digits === 1 ? f1(x) : f2(x)) : f0(x)}`;
  };

  function statCard(label, value, hint = '', cls = '', tooltip = '') {
    const tip = tooltip || hint || label;
    return `<div class="stat ${cls}" title="${esc(tip)}">
      <div class="label">${esc(label)} <span class="help" title="${esc(tip)}">?</span></div>
      <div class="value">${value}</div>
      ${hint ? `<div class="hint">${esc(hint)}</div>` : ''}
    </div>`;
  }
  function statGrid(cards) { return `<div class="stats">${cards.join('')}</div>`; }
  function section(title, sub, content, id = '') {
    return `<section class="section"${id ? ` id="${esc(id)}"` : ''}>
      <div class="section-head"><div><h2 class="section-title">${title}</h2>${sub ? `<p class="section-sub">${sub}</p>` : ''}</div></div>
      ${content}
    </section>`;
  }
  function chartCard(title, sub, content) {
    return `<div class="chart-card">
      <div class="chart-title"><span>${title}</span>${sub ? `<small>${sub}</small>` : ''}</div>
      ${content}
    </div>`;
  }
  function chartGrid(content, cols = 2) { return `<div class="grid grid-${cols}">${content}</div>`; }
  function tableBox(headers, rows, opts = {}) {
    if (!rows || !rows.length) return `<div class="empty">No data.</div>`;
    const th = headers.map((x) => `<th${typeof x === 'object' && x.num ? ' class="num"' : ''}>${esc(typeof x === 'object' ? x.label : x)}</th>`).join('');
    const body = rows.map((r) => `<tr>${r.map((cell) => `<td${typeof cell === 'object' && cell.num ? ' class="num"' : ''}>${typeof cell === 'object' ? cell.html : cell}</td>`).join('')}</tr>`).join('');
    return `<div class="table-wrap"><table class="${opts.cls || ''}"><thead><tr>${th}</tr></thead><tbody>${body}</tbody></table></div>`;
  }
  function panel(html, cls = 'panel') { return `<div class="${cls}">${html}</div>`; }
  function chartLegend(items) {
    return `<div class="legend">${items.map((x) => `<span><span class="legend-dot" style="background:${x.color}"></span>${esc(x.name)}</span>`).join('')}</div>`;
  }

  /* ---------- charts ---------- */
  function barChart(items, opts = {}) {
    const fmtFn = opts.fmtFn || compact;
    const max = Math.max(1, ...items.map((i) => Math.abs(num(i.value))));
    const bars = items.map((it) => {
      const val = num(it.value);
      const hgt = val > 0 ? Math.max(3, Math.round((Math.abs(val) / max) * 100)) : 0;
      return `<div class="bar-col" title="${esc(it.title || `${it.label}: ${fmtFn(val)}`)}">
        <span class="bar-val">${esc(it.display !== undefined ? it.display : fmtFn(val))}</span>
        <span class="bar-track"><span class="bar-fill ${it.cls || opts.cls || ''}" style="height:${hgt}%"></span></span>
        <span class="bar-name">${esc(it.label)}</span>
      </div>`;
    }).join('');
    return `<div class="chart"><div class="bars">${bars}</div></div>`;
  }
  function barBox(title, sub, items, opts = {}) {
    return chartCard(title, sub, barChart(items, opts));
  }
  function horizontalBars(items, opts = {}) {
    const max = Math.max(1, ...items.map((i) => Math.abs(num(i.value))));
    const rows = items.map((it) => {
      const val = num(it.value);
      const w = val > 0 ? Math.max(2, Math.round((Math.abs(val) / max) * 100)) : 0;
      const color = it.color || opts.color || 'linear-gradient(90deg, var(--blue), var(--teal))';
      return `<div class="hbar-row" title="${esc(it.title || `${it.label}: ${opts.fmtFn ? opts.fmtFn(val) : f2(val)}`)}">
        <span class="hbar-label" title="${esc(it.label)}">${esc(it.label)}</span>
        <div class="hbar-track"><div class="hbar-fill" style="width:${w}%;background:${color}"></div></div>
        <div class="hbar-val">${esc(it.display !== undefined ? it.display : (opts.fmtFn ? opts.fmtFn(val) : compact(val)))}</div>
      </div>`;
    }).join('');
    return `<div class="hbar-list">${rows}</div>`;
  }
  function horizontalBox(title, sub, items, opts = {}) {
    return chartCard(title, sub, horizontalBars(items, opts));
  }
  function groupedHorizontalBox(title, sub, categories, series, opts = {}) {
    const max = Math.max(1, ...series.flatMap((s) => s.values.map((v) => Math.abs(num(v)))));
    const rows = categories.map((cat, i) => {
      const pair = series.map((s) => {
        const v = num(s.values[i]);
        const w = v > 0 ? Math.max(2, Math.round((Math.abs(v) / max) * 100)) : 0;
        const fmt = s.fmt || opts.fmt || f1;
        return `<div class="cs-ghb-row">
          <span class="cs-ghb-series">${esc(s.name)}</span>
          <span class="cs-ghb-track"><span class="cs-ghb-fill" style="width:${w}%;background:${s.color}"></span></span>
          <span class="cs-ghb-val">${esc(fmt(v))}</span>
        </div>`;
      }).join('');
      return `<div class="cs-ghb-item"><div class="cs-ghb-cat">${esc(cat)}</div><div class="cs-ghb-pair">${pair}</div></div>`;
    }).join('');
    const legend = chartLegend(series.map((s) => ({ name: s.name, color: s.color })));
    return chartCard(title, sub, `<div class="cs-ghb">${rows}</div>${legend}`);
  }
  function lineChart(series, labels, opts = {}) {
    const W = opts.width || 760, H = opts.height || 250;
    const padL = 62, padR = 18, padT = 18, padB = 38;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const allVals = series.flatMap((s) => s.values.map((v) => num(v)));
    const rawMax = Math.max(1e-9, ...allVals);
    const exp = Math.pow(10, Math.floor(Math.log10(rawMax)));
    const f = rawMax / exp;
    const nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
    const max = nf * exp;
    const n = labels.length;
    const x = (i) => (n <= 1 ? padL + plotW / 2 : padL + (i / (n - 1)) * plotW);
    const y = (v) => padT + plotH - (Math.min(max, Math.max(0, v)) / max) * plotH;
    const fmtY = opts.fmtY || ((v) => compact(v));
    let grid = '';
    for (let i = 0; i <= 4; i++) {
      const yy = padT + (plotH / 4) * i;
      const val = max * (1 - i / 4);
      grid += `<line class="lc-grid" x1="${padL}" y1="${yy}" x2="${W - padR}" y2="${yy}" />`;
      grid += `<text class="lc-axis" x="${padL - 8}" y="${yy + 4}" text-anchor="end">${esc(fmtY(val))}</text>`;
    }
    const step = Math.max(1, Math.ceil(n / (opts.maxLabels || 14)));
    const xLabels = labels.map((lbl, i) => {
      if (i % step !== 0 && i !== n - 1) return '';
      return `<text class="lc-axis" x="${x(i)}" y="${H - 12}" text-anchor="middle">${esc(lbl)}</text>`;
    }).join('');
    const paths = series.map((s, si) => {
      const color = s.color || [COL_EN, COL_AR, '#60a5fa', '#a78bfa', '#f472b6'][si % 5];
      const pts = s.values.map((v, i) => ({ x: x(i), y: y(num(v)), v: num(v) }));
      const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
      const fill = s.fill && pts.length ? `<path d="${d} L${pts[pts.length - 1].x.toFixed(1)},${padT + plotH} L${pts[0].x.toFixed(1)},${padT + plotH} Z" fill="${color}" opacity="0.09" />` : '';
      const dots = pts.map((p, i) => `<circle class="lc-dot" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3" fill="${color}"><title>${esc(s.name)} — ${esc(labels[i])}: ${esc(fmtY(p.v))}</title></circle>`).join('');
      return `${fill}<path class="lc-line" d="${d}" stroke="${color}" />${dots}`;
    }).join('');
    const legend = chartLegend(series.map((s, si) => ({ name: s.name, color: s.color || [COL_EN, COL_AR, '#60a5fa', '#a78bfa', '#f472b6'][si % 5] })));
    return `<div class="line-chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.aria || titleText(opts))}">
      ${grid}${xLabels}${paths}
    </svg></div>${legend}`;
  }
  function titleText(opts) { return opts.title || opts.aria || 'line chart'; }
  function lineBox(title, sub, series, labels, opts = {}) {
    return chartCard(title, sub, lineChart(series, labels, Object.assign({ title }, opts)));
  }
  function heatmap(matrix, rowLabels, colLabels, opts = {}) {
    const all = matrix.flat().map((v) => num(v));
    const max = Math.max(1, ...all);
    const cols = colLabels.length;
    const cellW = opts.cellW || 18, rowH = opts.rowH || 16, labelW = opts.labelW || 54;
    let html = `<div class="heat-wrap"><div class="heatmap" style="grid-template-columns:${labelW}px repeat(${cols}, ${cellW}px);gap:2px;">`;
    html += `<div></div>` + colLabels.map((x) => `<div class="hm-axis">${esc(x)}</div>`).join('');
    matrix.forEach((row, ri) => {
      html += `<div class="hm-label">${esc(rowLabels[ri] || '')}</div>`;
      row.forEach((v, ci) => {
        const val = num(v);
        const ratio = val > 0 ? Math.min(1, Math.pow(val / max, 0.55)) : 0;
        const bg = val > 0 ? `rgba(45,212,191,${(0.10 + ratio * 0.85).toFixed(2)})` : 'rgba(148,163,184,.07)';
        const label = opts.valueFmt ? opts.valueFmt(val) : `${f0(val)} edits`;
        html += `<div class="hm-cell" style="height:${rowH}px;background:${bg}" title="${esc((rowLabels[ri] || '') + ' · ' + (colLabels[ci] || '') + ': ' + label)}"></div>`;
      });
    });
    html += `</div></div>`;
    const scale = [0.12, 0.3, 0.5, 0.7, 0.95].map((a) => `<span style="background:rgba(45,212,191,${a})"></span>`).join('');
    html += `<div class="heatmap legend" style="min-width:0;display:flex;gap:8px;margin-top:8px">Less <span class="hm-scale">${scale}</span> More</div>`;
    return html;
  }
  function heatmapBox(title, sub, matrix, rowLabels, colLabels, opts = {}) {
    return chartCard(title, sub, heatmap(matrix, rowLabels, colLabels, opts));
  }

  /* ---------- data helpers ---------- */
  function summary(d) { return d.year.summary; }
  function nr(s) { return num(s.non_redirect_creations !== undefined ? s.non_redirect_creations : s.creations); }
  function ensureLabel(v, fallback = '—') { return v === undefined || v === null ? fallback : v; }

  function derived(d) {
    const s = summary(d), y = d.year;
    const active = num(s.active_users);
    const n = nr(s);
    const pages = num(s.pages);
    const creators = num(s.creators);
    const creations = num(s.creations);
    const redirects = num(s.redirect_creations !== undefined ? s.redirect_creations : creations - n);
    const cs = y.creation_stats || {};
    const gs = cs.gap_stats || {};
    const groups = y.groups || [];
    const bot = groups.find((g) => g.key === 'bot') || null;
    return {
      d, y, s, active, n, pages, creators, creations, redirects,
      edits: num(s.edits),
      added: num(s.added),
      net: num(s.net),
      editsPerUser: div(s.edits, active),
      pagesPerUser: div(pages, active),
      creationsPerUser: div(n, active),
      allCreationsPerUser: div(creations, active),
      addedPerUser: div(s.added, active),
      netPerUser: div(s.net, active),
      creatorsShare: div(creators, active),
      creatorsPer100k: div(creators, active) * 100000,
      creationsPerCreator: div(n, creators),
      bytesPerEdit: num(s.avg_bytes_added_per_edit),
      netPerEdit: div(s.net, s.edits),
      avgRev: num(s.avg_revision_size),
      avgCre: num(s.avg_creation_size),
      gapAvg: num(s.creation_gap_avg_minutes),
      gapMedian: num(s.creation_gap_median_minutes),
      gapSameAvg: num(s.creation_gap_same_day_avg_minutes),
      gapP90: num(gs.p90_gap_minutes),
      gapCount: num(gs.gap_count),
      redirectShare: div(redirects, creations),
      minorShare: s.minor_share !== undefined ? num(s.minor_share) : div(s.minor, s.edits),
      editsPerPage: div(s.edits, pages),
      addedPerPage: div(s.added, pages),
      netPerPage: div(s.net, pages),
      creationsPer1kPages: div(n, pages) * 1000,
      allCreationsPer1kPages: div(creations, pages) * 1000,
      creatorsPer1kPages: div(creators, pages) * 1000,
      botUsers: bot ? num(bot.users) : 0,
      botEdits: bot ? num(bot.edits) : 0,
      botAdded: bot ? num(bot.added) : 0,
      botCreations: bot ? num(bot.nonredirect_creations) : 0,
      botShareUsers: bot ? div(bot.users, active) : 0,
      botShareEdits: bot ? div(bot.edits, s.edits) : 0,
      botShareAdded: bot ? div(bot.added, s.added) : 0
    };
  }

  function normalizedRows(ctx) {
    const sE = ctx.sE, sA = ctx.sA;
    const defs = [
      { key: 'edits', label: 'Namespace 0 edits', get: (s) => num(s.edits), fmt: f0 },
      { key: 'pages', label: 'Articles edited (distinct pages)', get: (s) => num(s.pages), fmt: f0 },
      { key: 'n', label: 'Articles created (non-redirect)', get: (s) => nr(s), fmt: f0 },
      { key: 'creations', label: 'New pages incl. redirects', get: (s) => num(s.creations), fmt: f0 },
      { key: 'redirects', label: 'Redirect pages created', get: (s) => num(s.redirect_creations !== undefined ? s.redirect_creations : num(s.creations) - nr(s)), fmt: f0 },
      { key: 'creators', label: 'Creators of new articles', get: (s) => num(s.creators), fmt: f0 },
      { key: 'added', label: 'Bytes added (positive deltas)', get: (s) => num(s.added), fmt: bytes },
      { key: 'net', label: 'Net bytes', get: (s) => num(s.net), fmt: bytes }
    ];
    const aE = num(sE.active_users), aA = num(sA.active_users);
    return defs.map((r) => {
      const e = r.get(sE), a = r.get(sA);
      const ep = div(e, aE) * 100000, ap = div(a, aA) * 100000;
      return {
        ...r, e, a,
        rawRatio: div(e, a),
        ePer100k: ep, aPer100k: ap,
        normRatio: div(ap, ep)
      };
    });
  }

  function intensityDefs() {
    return [
      { key: 'editsPerUser', label: 'Edits per active user', get: (x) => x.editsPerUser, fmt: f2, def: 'Namespace 0 edits ÷ active users.' },
      { key: 'pagesPerUser', label: 'Articles edited per active user', get: (x) => x.pagesPerUser, fmt: f2, def: 'Distinct namespace 0 pages edited ÷ active users.' },
      { key: 'creationsPerUser', label: 'Articles created per active user', get: (x) => x.creationsPerUser, fmt: f3, def: 'Non-redirect new articles ÷ active users.' },
      { key: 'allCreationsPerUser', label: 'New pages incl. redirects per active user', get: (x) => x.allCreationsPerUser, fmt: f3, def: 'All namespace 0 creations ÷ active users.' },
      { key: 'addedPerUser', label: 'Bytes added per active user', get: (x) => x.addedPerUser, fmt: (v) => f0(v) + ' B', def: 'Positive byte deltas ÷ active users.' },
      { key: 'netPerUser', label: 'Net bytes per active user', get: (x) => x.netPerUser, fmt: (v) => f0(v) + ' B', def: 'Net byte deltas ÷ active users.' },
      { key: 'creatorsShare', label: 'Creators as share of active users', get: (x) => x.creatorsShare, fmt: (v) => pct(v, 2), def: 'Creators of non-redirect new articles ÷ active users.' },
      { key: 'creationsPerCreator', label: 'Non-redirect articles per creator', get: (x) => x.creationsPerCreator, fmt: f2, def: 'New articles ÷ their creators.' },
      { key: 'bytesPerEdit', label: 'Average bytes added per edit', get: (x) => x.bytesPerEdit, fmt: (v) => f1(v) + ' B', def: 'Bytes added ÷ namespace 0 edits.' },
      { key: 'netPerEdit', label: 'Average net bytes per edit', get: (x) => x.netPerEdit, fmt: (v) => f1(v) + ' B', def: 'Net bytes ÷ namespace 0 edits.' },
      { key: 'avgRev', label: 'Mean article length after edit', get: (x) => x.avgRev, fmt: (v) => f1(v) + ' B', def: 'Mean revision length in bytes after namespace 0 edits (len_sum ÷ edits).' },
      { key: 'avgCre', label: 'Average new-article size', get: (x) => x.avgCre, fmt: (v) => f1(v) + ' B', def: 'Mean byte length of non-redirect created articles.' },
      { key: 'redirectShare', label: 'Redirect share of new pages', get: (x) => x.redirectShare, fmt: (v) => pct(v, 2), def: 'Redirect creations ÷ all namespace 0 creations.' },
      { key: 'minorShare', label: 'Minor edit share', get: (x) => x.minorShare, fmt: (v) => pct(v, 2), def: 'Minor edits ÷ namespace 0 edits.' },
      { key: 'editsPerPage', label: 'Edits per article edited', get: (x) => x.editsPerPage, fmt: f2, def: 'Edits ÷ distinct articles edited.' },
      { key: 'addedPerPage', label: 'Bytes added per article edited', get: (x) => x.addedPerPage, fmt: bytes, def: 'Bytes added ÷ distinct articles edited.' },
      { key: 'creationsPer1kPages', label: 'Non-redirect creations per 1,000 articles edited', get: (x) => x.creationsPer1kPages, fmt: f2, def: 'New articles ÷ articles edited × 1,000.' },
      { key: 'gapAvg', label: 'Average creation gap (minutes)', get: (x) => x.gapAvg, fmt: (v) => f2(v) + ' min', def: 'Mean minutes between consecutive non-redirect creations by a user.' },
      { key: 'gapMedian', label: 'Median creation gap (minutes)', get: (x) => x.gapMedian, fmt: (v) => f2(v) + ' min', def: 'Median minutes between consecutive creations.' },
      { key: 'gapSameAvg', label: 'Average same-day creation gap (minutes)', get: (x) => x.gapSameAvg, fmt: (v) => f2(v) + ' min', def: 'Mean gap restricted to pairs on the same UTC date.' },
      { key: 'gapP90', label: 'P90 creation gap (minutes)', get: (x) => x.gapP90, fmt: (v) => f2(v) + ' min', def: '90th percentile of all creation gaps.' }
    ];
  }

  function groupDefs() {
    return [
      { key: 'anonymous', label: 'Anonymous / temporary', match: ['anonymous'] },
      { key: 'new_registered', label: 'New registered', match: ['new_registered'] },
      { key: 'autoconfirmed', label: 'Autoconfirmed', match: ['autoconfirmed'] },
      { key: 'extended_editor', label: 'Extended-confirmed / Editor', match: ['extended_confirmed', 'editor'] },
      { key: 'advanced_editor', label: 'Advanced-rights editor', match: ['advanced_editor'] },
      { key: 'sysop', label: 'Sysop / administrator', match: ['sysop'] },
      { key: 'high_privilege', label: 'High privilege', match: ['high_privilege'] },
      { key: 'bot', label: 'Bots', match: ['bot'] }
    ];
  }
  function combinedGroup(D, matches) {
    const groups = D.year.groups || [];
    const picked = matches.map((m) => groups.find((g) => g.key === m)).filter(Boolean);
    if (!picked.length) return null;
    let users = 0, edits = 0, n = 0, added = 0, pagesSum = 0;
    let gapCount = 0, gapWeighted = 0, medianVals = [], sameWeighted = 0, sameCount = 0, p90Weighted = 0;
    picked.forEach((g) => {
      users += num(g.users); edits += num(g.edits);
      n += num(g.nonredirect_creations !== undefined ? g.nonredirect_creations : g.creations);
      added += num(g.added); pagesSum += num(g.pages_sum);
      const gs = g.gap_stats || {};
      const gc = num(gs.gap_count);
      if (gc) {
        gapCount += gc;
        gapWeighted += num(gs.avg_gap_minutes) * gc;
        sameWeighted += num(gs.avg_same_day_gap_minutes) * num(gs.same_day_count);
        sameCount += num(gs.same_day_count);
        p90Weighted += num(gs.p90_gap_minutes) * gc;
        if (gs.median_gap_minutes !== undefined && gs.median_gap_minutes !== null) medianVals.push(num(gs.median_gap_minutes));
      }
    });
    const active = num(D.year.summary.active_users);
    const totalEdits = num(D.year.summary.edits);
    return {
      users, edits, n, added, pagesSum,
      userShare: div(users, active),
      usersPer100k: div(users, active) * 100000,
      editsShare: div(edits, totalEdits),
      avgEditsPerUser: div(edits, users),
      avgCreationsPerUser: div(n, users),
      avgAddedPerUser: div(added, users),
      gapCount,
      avgGap: gapCount ? gapWeighted / gapCount : 0,
      medianGap: medianVals.length ? medianVals.reduce((a, b) => a + b, 0) / medianVals.length : 0,
      avgSameDayGap: sameCount ? sameWeighted / sameCount : 0,
      p90Gap: gapCount ? p90Weighted / gapCount : 0
    };
  }
  function groupRowsFor(D) {
    const out = {};
    groupDefs().forEach((def) => { out[def.key] = combinedGroup(D, def.match); });
    return out;
  }

  function topStats(D) {
    const s = summary(D), ty = D.top_users['2026'] || {};
    const sumField = (field, n = 10) => (ty[field] || []).slice(0, n).reduce((a, u) => a + num(u[
      field === 'by_edits' ? 'edits' : field === 'by_creations' ? 'creations' : field === 'by_bytes' ? 'added' : field === 'by_edits_nonbot' ? 'edits' : field === 'by_creations_all' ? 'creations_all' : 'active_days'
    ]), 0);
    const first = (field, key) => {
      const arr = ty[field] || [];
      return arr.length ? arr[0][key] : 0;
    };
    const defs = [
      { key: 'edits', label: 'Edits', list: 'by_edits', field: 'edits', total: num(s.edits) },
      { key: 'creations', label: 'Non-redirect articles created', list: 'by_creations', field: 'creations', total: nr(s) },
      { key: 'added', label: 'Bytes added', list: 'by_bytes', field: 'added', total: num(s.added) }
    ];
    return defs.map((x) => {
      const arr = (ty[x.list] || []).slice(0, 10);
      const top10 = arr.reduce((a, u) => a + num(u[x.field]), 0);
      const top1 = arr.length ? num(arr[0][x.field]) : 0;
      return {
        ...x,
        top1, top10,
        top1Share: div(top1, x.total),
        top10Share: div(top10, x.total),
        top1User: arr.length ? arr[0] : null,
        listData: arr
      };
    });
  }

  function activityProfile(D) {
    const y = D.year;
    const hourly = y.hourly || Array(24).fill(0);
    const totalHour = hourly.reduce((a, b) => a + num(b), 0);
    const hourlyShare = hourly.map((v) => div(v, totalHour) * 100);
    const peakHour = hourlyShare.indexOf(Math.max(...hourlyShare));
    const sortedHours = hourlyShare.slice().sort((a, b) => b - a);
    const top4Share = sortedHours.slice(0, 4).reduce((a, b) => a + b, 0);
    let best4 = { start: 0, val: 0 };
    for (let i = 0; i < 24; i++) {
      let v = 0;
      for (let j = 0; j < 4; j++) v += hourlyShare[(i + j) % 24];
      if (v > best4.val) best4 = { start: i, val: v };
    }
    const wh = y.weekday_hour || WEEK_SHORT.map(() => Array(24).fill(0));
    const dayTotals = wh.map((row) => row.reduce((a, b) => a + num(b), 0));
    const dayTotal = dayTotals.reduce((a, b) => a + b, 0);
    const weekdayShare = dayTotals.map((v) => div(v, dayTotal) * 100);
    const peakDay = weekdayShare.indexOf(Math.max(...weekdayShare));
    const weekendShare = weekdayShare[5] + weekdayShare[6];
    const weekdayBlockShare = weekdayShare.slice(0, 5).reduce((a, b) => a + b, 0);
    return {
      hourlyShare, peakHour, peakHourShare: hourlyShare[peakHour] || 0,
      top4Share, best4,
      weekdayShare, peakDay, weekendShare, weekdayBlockShare
    };
  }

  /* ---------- section renderers ---------- */
  function renderHero(ctx) {
    const modeLabel = ctx.mode === 'all' ? 'Bots included (all accounts)' : 'Bots excluded (default view)';
    const pills = [
      `Snapshot: 2026 YTD through ${esc(ctx.en.meta.latest_date || ctx.sE.last_date || '')}`,
      'UTC everywhere',
      'Namespace 0 (articles) only',
      modeLabel,
      'Normalized by active users, content footprint and population scaling',
      'Links to all generated analytics pages'
    ];
    return `<header class="hero cs-hero" id="top">
      <div class="eyebrow">Cross-wiki case study · 2026 · Five Wikipedias</div>
      <h1>Case Study — Five Wikipedias in 2026</h1>
      <p class="subtitle">A research-style, scale-adjusted comparison of article-namespace editing, new-article production, byte growth, contributor composition, temporal rhythms, moderation and top-user concentration on <b>English</b>, <b>Arabic</b>, <b>Italian</b>, <b>Ukrainian</b> and <b>Chinese</b> Wikipedia. The newly added <b>five-wiki sections</b> integrate all five projects on common raw and per-active-user footprints, while the deep-dive sections retain the original <b>English vs Arabic</b> comparison (where English Wikipedia has roughly <b>${ratioFmt(ctx.activeRatio)}</b> as many active users as Arabic Wikipedia: ${f0(ctx.dE.active)} vs ${f0(ctx.dA.active)} in this snapshot). Every comparison is shown as raw, per-user, per-100,000-active-user, same-population counterfactual, or per-1,000-articles-edited, with links to the underlying site pages.</p>
      <div class="pills">${pills.map((p) => `<span class="pill">${p}</span>`).join('')}</div>
    </header>`;
  }

  function renderToc() {
    const items = [
      ['abstract', 'Abstract & executive summary'], ['guide', 'How to read this case study — plain-language guide'],
      ['methodology', 'Data, scope & methodology'], ['five-wikis', 'Five-wiki overview — English, Arabic, Italian, Ukrainian & Chinese'], ['headline', 'Headline comparison — raw volumes (English vs Arabic)'], ['normalization', 'Normalization at equal user base'],
      ['intensity', 'Intensity, efficiency & scale-free metrics'], ['content-size', 'Content footprint & site-size normalization'],
      ['creations', 'Article creation dynamics'], ['groups', 'Editor groups & composition'],
      ['monthly', 'Monthly dynamics & seasonality'], ['activity', 'Activity rhythm — UTC hour & weekday'],
      ['concentration', 'Top-user concentration'], ['top-editors', 'Top editors — deep profile'], ['top-creators', 'Top article creators — deep profile'],
      ['monthly-top', 'Monthly leaders & recurring top users'], ['top-articles', 'Top edited articles — where page edits concentrate'],
      ['group-dist', 'Within-group inequality & user-level distributions'], ['productivity', 'Editing-frequency pyramid — participation tiers'],
      ['correlations', 'Monthly correlations & robustness checks'], ['namespaces', 'Namespace footprint — informational context'],
      ['scorecard', 'Comparative scorecard — all key measures'], ['bots', 'Bot sensitivity — excluded vs included'],
      ['blocks', 'Blocked users & moderation — block logs, reasons and timing (English vs Arabic)'], ['ai-blocks', 'AI-related blocks — LLM misuse, AI agents and generated content (English vs Arabic)'], ['five-wiki-blocks', 'Five-wiki block logs & AI-related blocks'],
      ['faq', 'Interpretive FAQ — common questions'], ['reconciliation', 'Data quality & reconciliation notes'],
      ['limitations', 'Limitations & threats to validity'], ['conclusion', 'Conclusion & synthesis'],
      ['pages', 'Explore all site pages'], ['appendix', 'Appendix — formulas & definitions']
    ];
    return `<nav class="cs-toc panel" aria-label="Case study contents">
      <div class="cs-toc-title">Contents of this case study</div>
      <ol class="cs-toc-list">${items.map(([id, label]) => `<li><a href="#${id}">${esc(label)}</a></li>`).join('')}</ol>
    </nav>`;
  }

  function renderAbstract(ctx) {
    const e = ctx.dE, a = ctx.dA;
    const scale = ctx.activeRatio;
    const cards = [
      statCard('Active-user scale (raw)', ratioFmt(scale), `EN ${f0(e.active)} vs AR ${f0(a.active)} active accounts`, 'gold', 'Ratio of active users in 2026: English Wikipedia ÷ Arabic Wikipedia.'),
      statCard('Edit volume (raw)', ratioFmt(div(e.edits, a.edits)), `EN ${compact(e.edits)} vs AR ${compact(a.edits)} edits`, 'teal'),
      statCard('Edits per active user', ratioFmt(div(a.editsPerUser, e.editsPerUser)) + ' AR', `AR ${f2(a.editsPerUser)} vs EN ${f2(e.editsPerUser)} edits/user`, 'blue'),
      statCard('New articles per active user', ratioFmt(div(a.creationsPerUser, e.creationsPerUser)) + ' AR', `AR ${f2(a.creationsPerUser)} vs EN ${f3(e.creationsPerUser)}/user`, 'purple'),
      statCard('Bytes added per active user', ratioFmt(div(a.addedPerUser, e.addedPerUser)) + ' AR', `AR ${bytes(a.addedPerUser)} vs EN ${bytes(e.addedPerUser)} per user`, 'green'),
      statCard('Mean article length', ratioFmt(div(e.avgRev, a.avgRev)) + ' EN', `EN ${f1(e.avgRev)} B vs AR ${f1(a.avgRev)} B`, 'pink'),
      statCard('Average creation gap', ratioFmt(div(e.gapAvg, a.gapAvg)) + ' EN', `EN ${f1(e.gapAvg)} vs AR ${f1(a.gapAvg)} min`, 'orange')
    ];
    const findings = [
      `<b>Scale is unequal by a large factor.</b> In the ${ctx.modeLabel.toLowerCase()} snapshot, English Wikipedia has <b>${f0(e.active)}</b> active article-namespace users versus <b>${f0(a.active)}</b> on Arabic Wikipedia — <b>${ratioFmt(scale)}</b> more active accounts. Raw edit totals differ by <b>${ratioFmt(div(e.edits, a.edits))}</b>, and distinct articles edited differ by <b>${ratioFmt(div(e.pages, a.pages))}</b>.`,
      `<b>Raw output understates Arabic per-editor intensity.</b> Once active users are the denominator, Arabic Wikipedia editors average <b>${f2(a.editsPerUser)}</b> edits versus <b>${f2(e.editsPerUser)}</b> on English Wikipedia (<b>${ratioFmt(div(a.editsPerUser, e.editsPerUser))}</b> Arabic).`,
      `<b>Article creation is the sharpest divergence.</b> Arabic Wikipedia produces <b>${f2(a.creationsPerUser)}</b> non-redirect new articles per active user versus <b>${f3(e.creationsPerUser)}</b> on English Wikipedia — <b>${ratioFmt(div(a.creationsPerUser, e.creationsPerUser))}</b> higher per active user. Creators are <b>${pct(a.creatorsShare, 2)}</b> of Arabic active users vs <b>${pct(e.creatorsShare, 2)}</b> of English active users, and Arabic creators make <b>${ratioFmt(div(a.creationsPerCreator, e.creationsPerCreator))}</b> more articles each.`,
      `<b>Arabic editors add far more bytes per editor and create larger new articles.</b> Bytes added per active user are <b>${ratioFmt(div(a.addedPerUser, e.addedPerUser))}</b> higher on Arabic Wikipedia (${bytes(a.addedPerUser)} vs ${bytes(e.addedPerUser)}), and average new-article size is <b>${f1(a.avgCre)} B</b> vs <b>${f1(e.avgCre)} B</b> (<b>${ratioFmt(div(a.avgCre, e.avgCre))}</b>). English articles are longer on average after edits (<b>${f1(e.avgRev)} B</b> vs <b>${f1(a.avgRev)} B</b>, <b>${ratioFmt(div(e.avgRev, a.avgRev))}</b> English) and receive more edits per article edited (<b>${ratioFmt(e.editsPerPage ? div(e.editsPerPage, a.editsPerPage) : 0)}</b> English).`,
      `<b>Arabic editors create articles much faster.</b> The average gap between consecutive non-redirect creations is <b>${f1(a.gapAvg)} min</b> on Arabic Wikipedia vs <b>${f1(e.gapAvg)} min</b> on English Wikipedia (${ratioFmt(div(e.gapAvg, a.gapAvg))} shorter); the median gap is <b>${f1(a.gapMedian)} min</b> vs <b>${f1(e.gapMedian)} min</b> (${ratioFmt(div(e.gapMedian, a.gapMedian))} shorter).`,
      `<b>Bot policy is a material sensitivity.</b> Moving from bots excluded to bots included adds <b>${signed(ctx.botEffect.en.editsPct * 100, 1)}%</b> edits on English Wikipedia but <b>${signed(ctx.botEffect.ar.editsPct * 100, 1)}%</b> edits on Arabic Wikipedia. In the all-accounts view bots account for <b>${pct(ctx.botShareAll.en.edits, 2)}</b> of English edits and <b>${pct(ctx.botShareAll.ar.edits, 2)}</b> of Arabic edits. The default site view excludes bots; the header toggle switches every page and this case study between both worlds.`,
      `<b>Normalization changes conclusions, not just magnitudes.</b> On raw totals English Wikipedia dominates every output volume; on a per-active-user basis Arabic Wikipedia leads on edits, article creation, bytes added and creator intensity, while English Wikipedia leads on mean article length and edits per edited article. This case study treats both as descriptive facts about a single 2026 snapshot, not as a ranking.`,
      `<b>Top editors and top edited articles carry substantial, measurable shares.</b> The top 10 editors account for <b>${pct(ctx.topStats.en[0].top10Share, 2)}</b> of English namespace 0 edits and <b>${pct(ctx.topStats.ar[0].top10Share, 2)}</b> of Arabic edits; the top-10 English panel’s average edits per user is <b>${ratioFmt(topEditorsData(ctx.en, ctx.dE).multipleOfOverallAvg)}</b> the overall active-user average (Arabic: <b>${ratioFmt(topEditorsData(ctx.ar, ctx.dA).multipleOfOverallAvg)}</b>). The top-20 monthly edited articles capture on average <b>${pct(topArticlesData(ctx.en).avgTop20Share, 2)}</b> of monthly English edits and <b>${pct(topArticlesData(ctx.ar).avgTop20Share, 2)}</b> of monthly Arabic edits. Dedicated sections profile top editors, recurring monthly leaders, top-20 article persistence, and within-group inequality.`
    ];
    return section('Abstract & executive summary',
      `Research question: how do English and Arabic Wikipedia compare once unequal active-user populations and site footprint are accounted for? Snapshot: 2026 year-to-date, ${esc(ctx.modeLabel)}.`,
      `<div class="cs-abstract panel">
        <p><b>Objective.</b> Compare two Wikimedia projects of very different scale using identical definitions and transparent normalization. The source data are the site's own namespace-0 2026 aggregates: edits, distinct articles edited, creations, bytes added/net, user groups, monthly and hourly activity, and top-user leaderboards. All figures are UTC and cover 2026-01-01 through the latest available replica day (${esc(ctx.en.meta.latest_date || '')}).</p>
        <p><b>Method in one sentence.</b> For count variables we compute both raw values and values per 100,000 active users; for rates and averages we compare directly because they are already scale-free; for site-size effects we divide by distinct articles edited; and we express raw totals at a common active-user population (scaling Arabic Wikipedia up to English Wikipedia's active-user base and English Wikipedia down to Arabic Wikipedia's base) to match the user's requested comparison.</p>
        <p><b>Headline result.</b> English Wikipedia's active-user base is <b>${ratioFmt(scale)}</b> larger and its raw edit volume is <b>${ratioFmt(div(e.edits, a.edits))}</b> larger, yet Arabic Wikipedia produces <b>${ratioFmt(div(a.creationsPerUser, e.creationsPerUser))}</b> more non-redirect articles per active user and adds <b>${ratioFmt(div(a.addedPerUser, e.addedPerUser))}</b> more bytes per active user. English Wikipedia's articles are longer and more heavily edited per article, while Arabic Wikipedia's creator class is larger, more concentrated among creators (${pct(a.creatorsShare, 2)} vs ${pct(e.creatorsShare, 2)} of active users) and faster between creations.</p>
      </div>
      ${statGrid(cards)}
      <div class="cs-finding-grid">${findings.map((x, i) => `<div class="cs-finding"><span class="cs-finding-num">F${i + 1}</span><div>${x}</div></div>`).join('')}</div>`,
      'abstract');
  }

  function renderMethodology(ctx) {
    const e = ctx.en, a = ctx.ar, sE = ctx.sE, sA = ctx.sA;
    const snapshotRows = [
      ['Project', 'English Wikipedia (enwiki)', 'Arabic Wikipedia (arwiki)'],
      ['Analytics database', esc(e.meta.source.database), esc(a.meta.source.database)],
      ['Year / period', '2026 YTD', '2026 YTD'],
      ['Latest revision day', esc(e.meta.latest_date || sE.last_date || ''), esc(a.meta.latest_date || sA.last_date || '')],
      ['Days loaded', f0(e.meta.days_covered || sE.days), f0(a.meta.days_covered || sA.days)],
      ['Namespace scope', 'Namespace 0 (articles) only', 'Namespace 0 (articles) only'],
      ['Timezone', 'UTC', 'UTC'],
      ['Account filter in this view', ctx.mode === 'all' ? 'Bots included' : 'Bots excluded (default)', ctx.mode === 'all' ? 'Bots included' : 'Bots excluded (default)'],
      ['Bot definition', 'bot/flow-bot flag OR username contains bot / بوت (case-insensitive)', 'bot/flow-bot flag OR username contains bot / بوت (case-insensitive)'],
      ['Active user', 'Distinct actor with ≥1 namespace 0 edit in period', 'Distinct actor with ≥1 namespace 0 edit in period'],
      ['Source access', `Toolforge via ${esc(e.meta.source.tool || 'lokasbot')}`, `Toolforge via ${esc(a.meta.source.tool || 'lokasbot')}`]
    ];
    const snapshot = tableBox(['Dimension', 'English Wikipedia', 'Arabic Wikipedia'], snapshotRows.map((r) => [esc(r[0]), esc(r[1]), esc(r[2])]));
    const formulas = [
      ['Per-100,000 active users', 'per_100k(M) = M / active_users × 100,000', 'Removes the size of the active-editor population from count metrics; directly comparable across wikis.'],
      ['Arabic at English user base', 'AR_scaled = M_AR × (active_users_EN / active_users_AR)', 'Counterfactual linear scaling: "what would Arabic Wikipedia\'s observed rate imply with English Wikipedia\'s active-user population?"'],
      ['English at Arabic user base', 'EN_scaled = M_EN × (active_users_AR / active_users_EN)', 'The reverse counterfactual, matching the same-population comparison.'],
      ['Scale-adjusted ratio', 'R = (M_AR / active_users_AR) / (M_EN / active_users_EN)', 'For count metrics only; R > 1 means Arabic Wikipedia has a higher per-active-user rate; R = 1 is parity.'],
      ['Scale-free ratio', 'R = M_AR / M_EN', 'For rates, averages, shares, gaps and sizes that are already independent of active-user count.'],
      ['Per-1,000 articles edited', 'per_1k_pages(M) = M / distinct_articles_edited × 1,000', 'Site-content-footprint normalization using distinct namespace 0 pages edited in 2026 as the observed footprint proxy.']
    ];
    const formulaTable = tableBox(['Normalization', 'Formula', 'Interpretation'], formulas.map((r) => [`<b>${esc(r[0])}</b>`, `<code class="cs-code">${esc(r[1])}</code>`, esc(r[2])]));
    return section('Data, scope & methodology',
      'Same source, same definitions, two projects. The methodology separates raw scale, per-user intensity, and content-footprint normalization so no single denominator silently drives the conclusion.',
      `${snapshot}
      <div class="mt14">${formulaTable}</div>
      <div class="cs-method-grid mt14">
        <div class="panel cs-note"><h3>Why active users are the primary denominator</h3><p>Active users are the most comparable measure of the contributing population available in the dataset: distinct actors with at least one namespace-0 edit in 2026. Normalizing by active users answers: <i>given a fixed pool of 100,000 active editors, how much editing, article creation and byte growth does each project generate?</i> This is the denominator the comparison brief asks for (English numbers at 100k users vs Arabic numbers at their user base, scaled accordingly).</p></div>
        <div class="panel cs-note"><h3>Why site size needs a second lens</h3><p>The dataset does not contain total article counts or full XML-dump size. It does contain <b>distinct namespace-0 pages edited in 2026</b>, <b>bytes added</b>, <b>net bytes</b>, and <b>mean revision length after edit</b>. We therefore use distinct articles edited as an <i>observed 2026 content footprint</i>, not as total wiki size, and report per-1,000-articles-edited metrics alongside per-user metrics. This avoids pretending that active articles are the same thing as all existing articles.</p></div>
        <div class="panel cs-note"><h3>Definitions used throughout</h3><ul class="cs-list"><li><b>Edit:</b> one revision in namespace 0 (articles) in 2026 UTC.</li><li><b>Active user:</b> distinct actor with ≥1 namespace 0 edit in the period.</li><li><b>Articles edited:</b> distinct namespace 0 pages with ≥1 edit in the period.</li><li><b>Article created (non-redirect):</b> namespace 0 revision with parent id 0 and current page not a redirect.</li><li><b>New pages incl. redirects:</b> all namespace 0 creations regardless of redirect status.</li><li><b>Bytes added:</b> sum of positive byte deltas; <b>net bytes:</b> sum of all signed byte deltas.</li><li><b>Mean article length after edit:</b> sum of revision lengths ÷ edits (bytes).</li><li><b>Creation gap:</b> UTC minutes between consecutive non-redirect creations by the same user; median, average, same-day average and P90 are reported.</li></ul></div>
        <div class="panel cs-note"><h3>User-group mapping and bots</h3><p>Both projects assign one exclusive primary tier per account (highest role) to prevent double counting. English Wikipedia has an <code>extended_confirmed</code> tier while Arabic Wikipedia has an <code>editor</code> tier; in cross-wiki group charts they are shown together as <b>Extended-confirmed / Editor</b> and explicitly flagged as not identical rights definitions. Bots are excluded by default; bot status = <code>bot</code>/<code>flow-bot</code> group flag <b>or</b> username containing <code>bot</code> or <code>بوت</code> (case-insensitive), even without a bot flag. The header toggle switches both wikis simultaneously.</p></div>
      </div>
      <div class="panel cs-callout mt14"><b>Reproducibility.</b> The underlying datasets are <code>data.json</code> (all accounts), <code>data-nobot.json</code> (bots excluded), <code>arwiki/data.json</code> and <code>arwiki/data-nobot.json</code>. Query logic lives in <code>fetch_data.py</code> / <code>arwiki/fetch_data.py</code>, aggregation in <code>build_data.py</code> / <code>arwiki/build_data.py</code>, and page generation in <code>generate_pages.py</code> / <code>arwiki/generate_pages.py</code>. See <a href="DOCUMENTATION.md">English documentation</a> and <a href="arwiki/DOCUMENTATION.md">Arabic documentation</a>.</div>`,
      'methodology');
  }

  function renderHeadline(ctx) {
    const rows = normalizedRows(ctx);
    const trs = rows.map((r) => [
      `<b>${esc(r.label)}</b>`,
      h(r.fmt(r.e)), h(r.fmt(r.a)),
      h(ratioCell(div(r.e, r.a))),
      h(r.fmt(r.ePer100k)), h(r.fmt(r.aPer100k)),
      h(ratioCell(r.normRatio))
    ]);
    const table = tableBox([
      'Metric', { label: 'English raw', num: true }, { label: 'Arabic raw', num: true }, { label: 'EN raw ÷ AR raw', num: true },
      { label: 'English per 100k active users', num: true }, { label: 'Arabic per 100k active users', num: true }, { label: 'AR ÷ EN (scale-adjusted)', num: true }
    ], trs);
    const cats = ['Edits', 'Articles edited', 'New articles', 'Redirects', 'Creators', 'Bytes added', 'Net bytes'];
    const rawLead = [div(ctx.dE.edits, ctx.dA.edits), div(ctx.dE.pages, ctx.dA.pages), div(ctx.dE.n, ctx.dA.n), div(ctx.dE.redirects, ctx.dA.redirects), div(ctx.dE.creators, ctx.dA.creators), div(ctx.dE.added, ctx.dA.added), div(ctx.dE.net, ctx.dA.net)];
    const normLead = [div(ctx.dA.editsPerUser, ctx.dE.editsPerUser), div(ctx.dA.pagesPerUser, ctx.dE.pagesPerUser), div(ctx.dA.creationsPerUser, ctx.dE.creationsPerUser), div(div(ctx.dA.redirects, ctx.dA.active), div(ctx.dE.redirects, ctx.dE.active)), div(ctx.dA.creatorsShare, ctx.dE.creatorsShare), div(ctx.dA.addedPerUser, ctx.dE.addedPerUser), div(ctx.dA.netPerUser, ctx.dE.netPerUser)];
    const changeChart = groupedHorizontalBox('How normalization changes the story', 'Raw ratio = EN ÷ AR; scale-adjusted ratio = AR ÷ EN per active user. Values > 1 favor the named side on that measure.', cats, [
      { name: 'English raw lead (EN ÷ AR)', color: COL_EN, values: rawLead, fmt: ratioFmt },
      { name: 'Arabic scale-adjusted lead (AR ÷ EN per active user)', color: COL_AR, values: normLead, fmt: ratioFmt }
    ]);
    return section('Headline comparison — raw volumes',
      `Raw totals and scale-adjusted values for the eight count metrics that drive the rest of the report. ${ctx.mode === 'all' ? 'This view includes bots.' : 'This view excludes bots (the default).'}`,
      `${table}
      <div class="mt14">${changeChart}</div>
      <div class="panel cs-note mt14"><p><b>Reading the table.</b> The first ratio column answers “how many times larger is the English raw number?”. The final column answers “after putting both projects on the same active-user base, how many times larger is the Arabic number?”. For example, raw English edits are <b>${ratioFmt(div(ctx.dE.edits, ctx.dA.edits))}</b> larger, but per active user Arabic edits are <b>${ratioFmt(div(ctx.dA.editsPerUser, ctx.dE.editsPerUser))}</b> larger. Both statements are true because English Wikipedia has <b>${ratioFmt(ctx.activeRatio)}</b> more active users.</p></div>`,
      'headline');
  }

  function renderNormalization(ctx) {
    const e = ctx.dE, a = ctx.dA;
    const scale = ctx.activeRatio;
    const defs = [
      ['Edits', e.edits, a.edits, f0],
      ['Articles edited (distinct pages)', e.pages, a.pages, f0],
      ['Articles created (non-redirect)', e.n, a.n, f0],
      ['New pages incl. redirects', e.creations, a.creations, f0],
      ['Creators of new articles', e.creators, a.creators, f0],
      ['Bytes added', e.added, a.added, bytes],
      ['Net bytes', e.net, a.net, bytes]
    ];
    const rows = defs.map(([label, ev, av, fmt]) => {
      const enAtAr = div(ev, scale), arAtEn = av * scale;
      const normRatio = div(div(av, a.active), div(ev, e.active));
      return [
        `<b>${esc(label)}</b>`, h(fmt(ev)), h(fmt(av)), h(fmt(enAtAr)), h(fmt(arAtEn)), h(ratioCell(normRatio))
      ];
    });
    const table = tableBox([
      'Metric', { label: `EN actual`, num: true }, { label: 'AR actual', num: true },
      { label: `EN at AR user base (÷${f2(scale)})`, num: true },
      { label: `AR at EN user base (×${f2(scale)})`, num: true },
      { label: 'AR ÷ EN per active user', num: true }
    ], rows);
    const boxChart = (title, sub, enVal, arVal, fmt) => barBox(title, sub, [
      { label: 'English Wikipedia', value: enVal, display: fmt(enVal), cls: 'gold' },
      { label: 'Arabic Wikipedia', value: arVal, display: fmt(arVal), cls: 'teal' }
    ], { fmtFn: fmt });
    const per100 = chartGrid([
      boxChart('Edits per 100,000 active users', 'Namespace 0 edits', div(e.edits, e.active) * 100000, div(a.edits, a.active) * 100000, compact),
      boxChart('New articles per 100,000 active users', 'Non-redirect creations', div(e.n, e.active) * 100000, div(a.n, a.active) * 100000, compact),
      boxChart('Bytes added per 100,000 active users', 'Positive byte deltas', div(e.added, e.active) * 100000, div(a.added, a.active) * 100000, bytes),
      boxChart('Creators per 100,000 active users', 'Creators of non-redirect articles', div(e.creators, e.active) * 100000, div(a.creators, a.active) * 100000, compact)
    ], 2);
    return section('Normalization at equal user base',
      `The brief says: if English Wikipedia’s numbers were expressed on 100,000 users while Arabic Wikipedia had 10,000 users, divide the Arabic numbers by 10 so both are comparable. More generally, divide each raw count by its own active-user population and multiply by 100,000. Here the actual scale factor is <b>${f0(ctx.dE.active)} ÷ ${f0(ctx.dA.active)} = ${ratioFmt(scale)}</b>, so Arabic Wikipedia’s raw totals are multiplied by <b>${f2(scale)}</b> when expressed at English Wikipedia’s active-user base and English totals are divided by <b>${f2(scale)}</b> at Arabic Wikipedia’s base.`,
      `${table}
      <div class="panel cs-callout mt14"><p><b>Same-population counterfactual in words.</b> If Arabic Wikipedia had English Wikipedia’s active-user base (${f0(e.active)} users) and its observed per-user rates held, its 2026 output would imply about <b>${compact(a.edits * scale)} edits</b>, <b>${compact(a.n * scale)} non-redirect new articles</b>, <b>${bytes(a.added * scale)} added</b> and <b>${compact(a.creators * scale)} creators</b>. Conversely, if English Wikipedia were scaled down to Arabic Wikipedia’s active-user base (${f0(a.active)} users), its raw totals would imply about <b>${compact(e.edits / scale)} edits</b> and <b>${compact(e.n / scale)} new articles</b>. These are linear counterfactuals for interpretation, not forecasts.</p></div>
      <div class="mt14">${per100}</div>`,
      'normalization');
  }
  function renderIntensity(ctx) {
    const e = ctx.dE, a = ctx.dA;
    const defs = intensityDefs();
    const rows = defs.map((r) => {
      const ev = r.get(e), av = r.get(a);
      return [
        `<b>${esc(r.label)}</b><div class="muted small">${esc(r.def)}</div>`,
        h(r.fmt(ev)), h(r.fmt(av)), h(ratioCell(div(av, ev)))
      ];
    });
    const table = tableBox([
      'Scale-free metric', { label: 'English Wikipedia', num: true }, { label: 'Arabic Wikipedia', num: true }, { label: 'AR ÷ EN', num: true }
    ], rows);
    const chartRows = [
      ['Edits / user', e.editsPerUser, a.editsPerUser, f2],
      ['Articles edited / user', e.pagesPerUser, a.pagesPerUser, f2],
      ['New articles / user', e.creationsPerUser, a.creationsPerUser, f3],
      ['Bytes added / user', div(a.addedPerUser, e.addedPerUser), div(e.addedPerUser, e.addedPerUser), null],
      ['Creators share', e.creatorsShare, a.creatorsShare, (v) => pct(v, 2)],
      ['New articles / creator', e.creationsPerCreator, a.creationsPerCreator, f2],
      ['Bytes added / edit', e.bytesPerEdit, a.bytesPerEdit, (v) => f1(v) + ' B'],
      ['Mean article length', e.avgRev, a.avgRev, (v) => f1(v) + ' B'],
      ['Avg new-article size', e.avgCre, a.avgCre, (v) => f1(v) + ' B'],
      ['Avg creation gap', e.gapAvg, a.gapAvg, (v) => f1(v) + ' min'],
      ['Median creation gap', e.gapMedian, a.gapMedian, (v) => f1(v) + ' min'],
      ['Redirect share', e.redirectShare, a.redirectShare, (v) => pct(v, 2)],
      ['Minor edit share', e.minorShare, a.minorShare, (v) => pct(v, 2)],
      ['Edits / article edited', e.editsPerPage, a.editsPerPage, f2],
      ['New articles / 1,000 articles edited', e.creationsPer1kPages, a.creationsPer1kPages, f2]
    ];
    const indexItems = chartRows.map(([label, ev, av]) => {
      const ratio = div(av, ev);
      return { label, value: ratio, display: ratioFmt(ratio) };
    });
    const chart = horizontalBox('Scale-adjusted performance index — AR ÷ EN', '1.00 = parity. For averages, shares and gaps this is the direct ratio; for counts it already incorporates active-user normalization. Bars above 1 mean Arabic Wikipedia is higher on that measure; below 1 means English Wikipedia is higher.', indexItems, { fmtFn: ratioFmt });
    // Correct the byte-per-user ratio explicitly: it is scale-free ratio of per-user values; the generic logic above already computes av/ev for every item.
    return section('Intensity, efficiency & scale-free metrics',
      'These metrics already divide by edits, active users, creators or pages. They answer what an average editor, edit, creator or edited article looks like in each project, independent of total project population.',
      `${table}
      <div class="mt14">${chart}</div>
      <div class="cs-method-grid mt14">
        <div class="panel cs-note"><h3>Where Arabic Wikipedia is higher per active user</h3><p>Edits per active user: <b>${f2(a.editsPerUser)}</b> vs <b>${f2(e.editsPerUser)}</b> (${ratioFmt(div(a.editsPerUser, e.editsPerUser))}). Non-redirect articles created per active user: <b>${f2(a.creationsPerUser)}</b> vs <b>${f3(e.creationsPerUser)}</b> (${ratioFmt(div(a.creationsPerUser, e.creationsPerUser))}). Bytes added per active user: <b>${bytes(a.addedPerUser)}</b> vs <b>${bytes(e.addedPerUser)}</b> (${ratioFmt(div(a.addedPerUser, e.addedPerUser))}). Creators as a share of active users: <b>${pct(a.creatorsShare, 2)}</b> vs <b>${pct(e.creatorsShare, 2)}</b> (${ratioFmt(div(a.creatorsShare, e.creatorsShare))}).</p></div>
        <div class="panel cs-note"><h3>Where English Wikipedia is higher per active user or per article</h3><p>Mean article length after edits: <b>${f1(e.avgRev)} B</b> vs <b>${f1(a.avgRev)} B</b> (${ratioFmt(div(e.avgRev, a.avgRev))}). Edits per distinct article edited: <b>${f2(e.editsPerPage)}</b> vs <b>${f2(a.editsPerPage)}</b> (${ratioFmt(div(e.editsPerPage, a.editsPerPage))}). Bytes added per edit: <b>${f1(e.bytesPerEdit)} B</b> vs <b>${f1(a.bytesPerEdit)} B</b> (${ratioFmt(div(e.bytesPerEdit, a.bytesPerEdit))}); small positive deltas dominate English edit volume, while Arabic edits add far more bytes per edit.</p></div>
        <div class="panel cs-note"><h3>Creation speed and size</h3><p>Average creation gap is <b>${f1(a.gapAvg)} min</b> on Arabic Wikipedia vs <b>${f1(e.gapAvg)} min</b> on English Wikipedia (${ratioFmt(div(a.gapAvg, e.gapAvg))} as long); median gap is <b>${f1(a.gapMedian)} min</b> vs <b>${f1(e.gapMedian)} min</b> (${ratioFmt(div(a.gapMedian, e.gapMedian))} as long). Average non-redirect new-article size is <b>${f1(a.avgCre)} B</b> vs <b>${f1(e.avgCre)} B</b> (${ratioFmt(div(a.avgCre, e.avgCre))} Arabic).</p></div>
        <div class="panel cs-note"><h3>Interpretation guardrail</h3><p>A per-user ratio is a ratio of aggregates, not a claim that a typical individual account behaves identically. Active-user bases include different mixtures of anonymous/temporary editors, new accounts, established editors and power users; the next sections decompose those mixtures. Raw gaps and averages can be skewed by heavy-tailed distributions, which is why medians and P90s are reported alongside means.</p></div>
      </div>`,
      'intensity');
  }

  function renderContentSize(ctx) {
    const e = ctx.dE, a = ctx.dA;
    const defs = [
      ['Edits per 1,000 articles edited', div(e.edits, e.pages) * 1000, div(a.edits, a.pages) * 1000, f1, 'Revisions per distinct article edited in 2026'],
      ['Bytes added per article edited', div(e.added, e.pages), div(a.added, a.pages), bytes, 'Positive byte delta ÷ articles edited'],
      ['Net bytes per article edited', div(e.net, e.pages), div(a.net, a.pages), bytes, 'Net byte delta ÷ articles edited'],
      ['Non-redirect new articles per 1,000 articles edited', div(e.n, e.pages) * 1000, div(a.n, a.pages) * 1000, f1, 'Creation pressure relative to the 2026 edited-article footprint'],
      ['New pages incl. redirects per 1,000 articles edited', div(e.creations, e.pages) * 1000, div(a.creations, a.pages) * 1000, f1, 'All namespace 0 creations ÷ articles edited'],
      ['Creators per 1,000 articles edited', div(e.creators, e.pages) * 1000, div(a.creators, a.pages) * 1000, f1, 'Creators of new articles ÷ articles edited'],
      ['Mean article length after edit', e.avgRev, a.avgRev, (v) => f1(v) + ' B', 'len_sum ÷ edits']
    ];
    const rows = defs.map(([label, ev, av, fmt, note]) => [
      `<b>${esc(label)}</b><div class="muted small">${esc(note)}</div>`,
      h(fmt(ev)), h(fmt(av)), h(ratioCell(div(av, ev)))
    ]);
    const table = tableBox(['Content-footprint metric', { label: 'English Wikipedia', num: true }, { label: 'Arabic Wikipedia', num: true }, { label: 'AR ÷ EN', num: true }], rows);
    const cards = statGrid([
      statCard('English distinct articles edited', f0(e.pages), `${f2(div(e.pages, e.active))} per active user`, 'gold'),
      statCard('Arabic distinct articles edited', f0(a.pages), `${f2(div(a.pages, a.active))} per active user`, 'teal'),
      statCard('Articles edited scale', ratioFmt(div(e.pages, a.pages)), `EN ÷ AR raw ratio`, 'blue'),
      statCard('English edits per article edited', f2(e.editsPerPage), 'revisions per edited article', 'purple'),
      statCard('Arabic edits per article edited', f2(a.editsPerPage), 'revisions per edited article', 'green'),
      statCard('Bytes added per edited article', ratioFmt(div(a.addedPerPage, e.addedPerPage)) + ' AR', `EN ${bytes(e.addedPerPage)} · AR ${bytes(a.addedPerPage)}`, 'pink')
    ]);
    const charts = chartGrid([
      barBox('Edits per 1,000 articles edited', 'Article-level revision intensity', [
        { label: 'English Wikipedia', value: div(e.edits, e.pages) * 1000, display: f1(div(e.edits, e.pages) * 1000), cls: 'gold' },
        { label: 'Arabic Wikipedia', value: div(a.edits, a.pages) * 1000, display: f1(div(a.edits, a.pages) * 1000), cls: 'teal' }
      ], { fmtFn: f1 }),
      barBox('Bytes added per edited article', 'Observed 2026 article edits footprint', [
        { label: 'English Wikipedia', value: div(e.added, e.pages), display: bytes(div(e.added, e.pages)), cls: 'gold' },
        { label: 'Arabic Wikipedia', value: div(a.added, a.pages), display: bytes(div(a.added, a.pages)), cls: 'teal' }
      ], { fmtFn: bytes }),
      barBox('New non-redirect articles per 1,000 articles edited', 'Creation relative to edited footprint', [
        { label: 'English Wikipedia', value: div(e.n, e.pages) * 1000, display: f1(div(e.n, e.pages) * 1000), cls: 'gold' },
        { label: 'Arabic Wikipedia', value: div(a.n, a.pages) * 1000, display: f1(div(a.n, a.pages) * 1000), cls: 'teal' }
      ], { fmtFn: f1 })
    ], 3);
    return section('Content footprint & site-size normalization',
      'Active users capture the contributor population; “site size” needs a separate lens. We use distinct namespace 0 articles edited in 2026 as the observed content footprint, plus mean article length after edit. This is not the total number of articles in each wiki (that figure is not in the dataset); it is the part of each wiki that actually received editing activity in 2026.',
      `${cards}
      <div class="mt14">${table}</div>
      <div class="mt14">${charts}</div>
      <div class="panel cs-note mt14"><p><b>Site-size takeaway.</b> English Wikipedia's 2026 edited-article footprint is <b>${ratioFmt(div(e.pages, a.pages))}</b> larger than Arabic Wikipedia's, and each edited English article receives <b>${ratioFmt(div(e.editsPerPage, a.editsPerPage))}</b> more edits on average. Arabic Wikipedia's edited-article footprint is <b>${f0(a.pages)}</b> pages, yet its editors add <b>${ratioFmt(div(a.addedPerPage, e.addedPerPage))}</b> more bytes per edited article and create <b>${ratioFmt(div(a.creationsPer1kPages, e.creationsPer1kPages))}</b> more new non-redirect articles per 1,000 edited articles.</p></div>`,
      'content-size');
  }

  function histShare(hist) {
    const arr = (hist || []).map(num);
    const total = arr.reduce((a, b) => a + b, 0) || 1;
    return arr.map((v) => div(v, total) * 100);
  }
  function renderCreations(ctx) {
    const e = ctx.dE, a = ctx.dA;
    const csE = e.y.creation_stats || {}, csA = a.y.creation_stats || {};
    const gsE = csE.gap_stats || {}, gsA = csA.gap_stats || {};
    const defs = [
      ['Creators as share of active users', e.creatorsShare, a.creatorsShare, (v) => pct(v, 2)],
      ['Non-redirect articles created per active user', e.creationsPerUser, a.creationsPerUser, f3],
      ['Non-redirect articles created per creator', e.creationsPerCreator, a.creationsPerCreator, f2],
      ['Redirect share of new pages', e.redirectShare, a.redirectShare, (v) => pct(v, 2)],
      ['Average new-article size', e.avgCre, a.avgCre, (v) => f1(v) + ' B'],
      ['Average creation gap', e.gapAvg, a.gapAvg, (v) => f1(v) + ' min'],
      ['Median creation gap', e.gapMedian, a.gapMedian, (v) => f1(v) + ' min'],
      ['Average same-day creation gap', e.gapSameAvg, a.gapSameAvg, (v) => f1(v) + ' min'],
      ['P90 creation gap', e.gapP90, a.gapP90, (v) => f1(v) + ' min']
    ];
    const table = tableBox(['Creation metric', { label: 'English Wikipedia', num: true }, { label: 'Arabic Wikipedia', num: true }, { label: 'AR ÷ EN', num: true }], defs.map(([label, ev, av, fmt]) => [
      `<b>${esc(label)}</b>`, h(fmt(ev)), h(fmt(av)), h(ratioCell(div(av, ev)))
    ]));
    const cards = statGrid([
      statCard('Non-redirect new articles', `${f0(e.n)} EN · ${f0(a.n)} AR`, `EN ${f1(div(e.n, num(ctx.en.meta.days_covered) || 365))} / day · AR ${f1(div(a.n, num(ctx.ar.meta.days_covered) || 365))} / day over loaded days`, 'teal'),
      statCard('Creators of new articles', `${f0(e.creators)} EN · ${f0(a.creators)} AR`, `share of active users ${pct(e.creatorsShare, 2)} vs ${pct(a.creatorsShare, 2)}`, 'gold'),
      statCard('New articles per creator', `${f2(e.creationsPerCreator)} EN · ${f2(a.creationsPerCreator)} AR`, `${ratioFmt(div(a.creationsPerCreator, e.creationsPerCreator))} Arabic`, 'blue'),
      statCard('Redirect share of new pages', `${pct(e.redirectShare, 2)} EN · ${pct(a.redirectShare, 2)} AR`, `redirect creations ${f0(e.redirects)} vs ${f0(a.redirects)}`, 'purple'),
      statCard('Average new-article size', `${f1(e.avgCre)} B EN · ${f1(a.avgCre)} B AR`, `${ratioFmt(div(a.avgCre, e.avgCre))} Arabic`, 'green'),
      statCard('Average creation gap', `${f1(e.gapAvg)} min EN · ${f1(a.gapAvg)} min AR`, `${ratioFmt(div(a.gapAvg, e.gapAvg))} as long on Arabic`, 'pink')
    ]);
    const intensityCharts = chartGrid([
      barBox('Creators per 100,000 active users', 'Share of active users who create at least one non-redirect article', [
        { label: 'English Wikipedia', value: div(e.creators, e.active) * 100000, display: f0(div(e.creators, e.active) * 100000), cls: 'gold' },
        { label: 'Arabic Wikipedia', value: div(a.creators, a.active) * 100000, display: f0(div(a.creators, a.active) * 100000), cls: 'teal' }
      ], { fmtFn: compact }),
      barBox('New articles per 100,000 active users', 'Non-redirect creations', [
        { label: 'English Wikipedia', value: div(e.n, e.active) * 100000, display: f0(div(e.n, e.active) * 100000), cls: 'gold' },
        { label: 'Arabic Wikipedia', value: div(a.n, a.active) * 100000, display: f0(div(a.n, a.active) * 100000), cls: 'teal' }
      ], { fmtFn: compact }),
      barBox('New pages incl. redirects per 100,000 active users', 'All namespace 0 creations', [
        { label: 'English Wikipedia', value: div(e.creations, e.active) * 100000, display: f0(div(e.creations, e.active) * 100000), cls: 'gold' },
        { label: 'Arabic Wikipedia', value: div(a.creations, a.active) * 100000, display: f0(div(a.creations, a.active) * 100000), cls: 'teal' }
      ], { fmtFn: compact }),
      barBox('Redirect creations per 100,000 active users', 'Redirect pages only', [
        { label: 'English Wikipedia', value: div(e.redirects, e.active) * 100000, display: f0(div(e.redirects, e.active) * 100000), cls: 'gold' },
        { label: 'Arabic Wikipedia', value: div(a.redirects, a.active) * 100000, display: f0(div(a.redirects, a.active) * 100000), cls: 'teal' }
      ], { fmtFn: compact })
    ], 2);
    const gapCharts = chartGrid([
      barBox('Average creation gap (minutes)', 'All consecutive non-redirect creations', [
        { label: 'English Wikipedia', value: e.gapAvg, display: f1(e.gapAvg) + ' min', cls: 'gold' },
        { label: 'Arabic Wikipedia', value: a.gapAvg, display: f1(a.gapAvg) + ' min', cls: 'teal' }
      ], { fmtFn: (v) => f1(v) + ' min' }),
      barBox('Median creation gap (minutes)', 'Median is much lower than mean on both wikis', [
        { label: 'English Wikipedia', value: e.gapMedian, display: f1(e.gapMedian) + ' min', cls: 'gold' },
        { label: 'Arabic Wikipedia', value: a.gapMedian, display: f1(a.gapMedian) + ' min', cls: 'teal' }
      ], { fmtFn: (v) => f1(v) + ' min' }),
      barBox('Average new-article size (bytes)', 'Non-redirect created articles', [
        { label: 'English Wikipedia', value: e.avgCre, display: f1(e.avgCre) + ' B', cls: 'gold' },
        { label: 'Arabic Wikipedia', value: a.avgCre, display: f1(a.avgCre) + ' B', cls: 'teal' }
      ], { fmtFn: (v) => f1(v) + ' B' }),
      barBox('Redirect share of new pages', 'Redirects ÷ all new namespace 0 pages', [
        { label: 'English Wikipedia', value: e.redirectShare, display: pct(e.redirectShare, 2), cls: 'gold' },
        { label: 'Arabic Wikipedia', value: a.redirectShare, display: pct(a.redirectShare, 2), cls: 'teal' }
      ], { fmtFn: (v) => pct(v, 2) })
    ], 2);
    const labelsEdit = (ctx.en.meta.labels && ctx.en.meta.labels.edit_hist) || ['<0', '0', '1–100', '101–500', '501–2k', '2k–10k', '>10k'];
    const labelsSize = (ctx.en.meta.labels && ctx.en.meta.labels.size_hist) || ['<1 KB', '1–5 KB', '5–10 KB', '10–50 KB', '50–100 KB', '≥100 KB'];
    const labelsGap = (ctx.en.meta.labels && ctx.en.meta.labels.gap_hist) || ['<5m', '5–15m', '15–60m', '1–6h', '6–24h', '1–7d', '7–30d', '>30d'];
    const distCharts = chartGrid([
      lineBox('Edit-size distribution', 'Share of namespace 0 edits by byte delta bucket', [
        { name: 'English Wikipedia', values: histShare(e.y.edit_hist), color: COL_EN, fill: true },
        { name: 'Arabic Wikipedia', values: histShare(a.y.edit_hist), color: COL_AR, fill: true }
      ], labelsEdit, { fmtY: (v) => f1(v) + '%', maxLabels: 12, aria: 'edit-size distribution' }),
      lineBox('Article-size distribution', 'Share of edits by resulting article length bucket', [
        { name: 'English Wikipedia', values: histShare(e.y.size_hist), color: COL_EN, fill: true },
        { name: 'Arabic Wikipedia', values: histShare(a.y.size_hist), color: COL_AR, fill: true }
      ], labelsSize, { fmtY: (v) => f1(v) + '%', maxLabels: 12, aria: 'article-size distribution' }),
      lineBox('New-article size distribution', 'Share of non-redirect creations by size bucket', [
        { name: 'English Wikipedia', values: histShare(csE.size_hist), color: COL_EN, fill: true },
        { name: 'Arabic Wikipedia', values: histShare(csA.size_hist), color: COL_AR, fill: true }
      ], labelsSize, { fmtY: (v) => f1(v) + '%', maxLabels: 12, aria: 'new-article size distribution' }),
      lineBox('Creation-gap distribution', 'Share of consecutive creation gaps by duration bucket', [
        { name: 'English Wikipedia', values: histShare(gsE.gap_hist), color: COL_EN, fill: true },
        { name: 'Arabic Wikipedia', values: histShare(gsA.gap_hist), color: COL_AR, fill: true }
      ], labelsGap, { fmtY: (v) => f1(v) + '%', maxLabels: 12, aria: 'creation-gap distribution' })
    ], 2);
    return section('Article creation dynamics',
      `Creation metrics are where English and Arabic Wikipedia differ most in per-editor terms. Raw creation totals are ${ratioFmt(div(e.n, a.n))} larger on English Wikipedia, but Arabic Wikipedia's active-user base is ${ratioFmt(ctx.activeRatio)} smaller; the normalized comparison reverses strongly.`,
      `${cards}
      <div class="mt14">${table}</div>
      <div class="mt14">${intensityCharts}</div>
      <div class="mt14">${gapCharts}</div>
      <div class="mt14">${distCharts}</div>
      <div class="panel cs-note mt14"><p><b>Why redirect share matters for reading the table.</b> English Wikipedia creates many more redirect pages per new article (<b>${pct(e.redirectShare, 2)}</b> of new namespace 0 pages are redirects vs <b>${pct(a.redirectShare, 2)}</b> on Arabic Wikipedia). If one looked only at “new pages including redirects”, the per-editor gap would look smaller than it is for actual non-redirect article creation. The primary “articles created” metric in this report excludes redirects; redirects are reported separately because they are a different editorial activity.</p></div>`,
      'creations');
  }

  function renderGroups(ctx) {
    const defs = groupDefs();
    const enG = groupRowsFor(ctx.en), arG = groupRowsFor(ctx.ar);
    const rows = [];
    defs.forEach((def) => {
      const eg = enG[def.key], ag = arG[def.key];
      if (!eg && !ag) return;
      if (def.key === 'bot' && !eg && !ag) return;
      rows.push([
        `<b>${esc(def.label)}</b>`,
        eg ? h(f0(eg.users)) : '—', eg ? h(f0(eg.usersPer100k)) : '—', eg ? h(pct(eg.editsShare, 2)) : '—', eg ? h(f2(eg.avgEditsPerUser)) : '—', eg ? h(f2(eg.avgCreationsPerUser)) : '—',
        ag ? h(f0(ag.users)) : '—', ag ? h(f0(ag.usersPer100k)) : '—', ag ? h(pct(ag.editsShare, 2)) : '—', ag ? h(f2(ag.avgEditsPerUser)) : '—', ag ? h(f2(ag.avgCreationsPerUser)) : '—'
      ]);
    });
    const table = tableBox([
      'Group', { label: 'EN users', num: true }, { label: 'EN per 100k', num: true }, { label: 'EN edit share', num: true }, { label: 'EN edits/user', num: true }, { label: 'EN new/user', num: true },
      { label: 'AR users', num: true }, { label: 'AR per 100k', num: true }, { label: 'AR edit share', num: true }, { label: 'AR edits/user', num: true }, { label: 'AR new/user', num: true }
    ], rows);
    const catDefs = defs.filter((d) => (enG[d.key] || arG[d.key]) && (d.key !== 'bot' || enG.bot || arG.bot));
    const cats = catDefs.map((d) => d.label);
    const userShares = [catDefs.map((d) => (enG[d.key] ? enG[d.key].userShare * 100 : 0)), catDefs.map((d) => (arG[d.key] ? arG[d.key].userShare * 100 : 0))];
    const editShares = [catDefs.map((d) => (enG[d.key] ? enG[d.key].editsShare * 100 : 0)), catDefs.map((d) => (arG[d.key] ? arG[d.key].editsShare * 100 : 0))];
    const avgEdits = [catDefs.map((d) => (enG[d.key] ? enG[d.key].avgEditsPerUser : 0)), catDefs.map((d) => (arG[d.key] ? arG[d.key].avgEditsPerUser : 0))];
    const avgNew = [catDefs.map((d) => (enG[d.key] ? enG[d.key].avgCreationsPerUser : 0)), catDefs.map((d) => (arG[d.key] ? arG[d.key].avgCreationsPerUser : 0))];
    const pctFmt = (v) => pctNum(v, 1);
    const groupCharts = chartGrid([
      groupedHorizontalBox('Share of active users by group', 'Percentage of each wiki’s active users', cats, [
        { name: 'English Wikipedia', color: COL_EN, values: userShares[0], fmt: pctFmt },
        { name: 'Arabic Wikipedia', color: COL_AR, values: userShares[1], fmt: pctFmt }
      ]),
      groupedHorizontalBox('Share of edits by group', 'Percentage of namespace 0 edits', cats, [
        { name: 'English Wikipedia', color: COL_EN, values: editShares[0], fmt: pctFmt },
        { name: 'Arabic Wikipedia', color: COL_AR, values: editShares[1], fmt: pctFmt }
      ]),
      groupedHorizontalBox('Average edits per active user by group', 'Mean edits per active user within the group', cats, [
        { name: 'English Wikipedia', color: COL_EN, values: avgEdits[0], fmt: f1 },
        { name: 'Arabic Wikipedia', color: COL_AR, values: avgEdits[1], fmt: f1 }
      ]),
      groupedHorizontalBox('Average new articles per active user by group', 'Non-redirect creations per user in group', cats, [
        { name: 'English Wikipedia', color: COL_EN, values: avgNew[0], fmt: f2 },
        { name: 'Arabic Wikipedia', color: COL_AR, values: avgNew[1], fmt: f2 }
      ])
    ], 2);
    const gapRows = catDefs.map((def) => {
      const eg = enG[def.key], ag = arG[def.key];
      return [
        `<b>${esc(def.label)}</b>`,
        eg && eg.gapCount ? h(f0(eg.gapCount)) : '—', eg && eg.gapCount ? h(f1(eg.avgGap)) : '—', eg && eg.gapCount ? h(f1(eg.medianGap)) : '—', eg && eg.gapCount ? h(f1(eg.avgSameDayGap)) : '—',
        ag && ag.gapCount ? h(f0(ag.gapCount)) : '—', ag && ag.gapCount ? h(f1(ag.avgGap)) : '—', ag && ag.gapCount ? h(f1(ag.medianGap)) : '—', ag && ag.gapCount ? h(f1(ag.avgSameDayGap)) : '—'
      ];
    });
    const gapTable = tableBox([
      'Group', { label: 'EN gaps', num: true }, { label: 'EN avg min', num: true }, { label: 'EN median', num: true }, { label: 'EN same-day', num: true },
      { label: 'AR gaps', num: true }, { label: 'AR avg min', num: true }, { label: 'AR median', num: true }, { label: 'AR same-day', num: true }
    ], gapRows);
    const enDesc = (ctx.en.meta.groups || []).filter((g) => g.key !== 'bot').sort((a, b) => div(b.edits, num(ctx.sE.edits)) - div(a.edits, num(ctx.sE.edits)));
    const arDesc = (ctx.ar.meta.groups || []).filter((g) => g.key !== 'bot').sort((a, b) => div(b.edits, num(ctx.sA.edits)) - div(a.edits, num(ctx.sA.edits)));
    const enTop = enDesc[0], arTop = arDesc[0];
    const enAnon = enG.anonymous, arAnon = arG.anonymous;
    return section('Editor groups & composition',
      'Exclusive primary tiers show which contributor classes carry the work. Group counts are normalized per 100,000 active users; averages are within-group per-user means. “Extended-confirmed / Editor” combines English Wikipedia’s extended-confirmed tier with Arabic Wikipedia’s editor tier; they are not identical rights configurations and are flagged accordingly.',
      `${table}
      <div class="mt14">${groupCharts}</div>
      <div class="panel cs-note mt14"><p><b>Composition reading.</b> On English Wikipedia anonymous/temporary accounts are <b>${pct(enAnon ? enAnon.userShare : 0, 1)}</b> of active users and contribute <b>${pct(enAnon ? enAnon.editsShare : 0, 1)}</b> of edits; on Arabic Wikipedia they are <b>${pct(arAnon ? arAnon.userShare : 0, 1)}</b> of active users and contribute <b>${pct(arAnon ? arAnon.editsShare : 0, 1)}</b> of edits. The largest edit-carrying tier is <b>${esc(enTop ? enTop.label : '—')}</b> on English Wikipedia and <b>${esc(arTop ? arTop.label : '—')}</b> on Arabic Wikipedia.</p></div>
      <div class="mt14">${chartCard('Per-group creation-gap characteristics', 'Minutes between consecutive non-redirect creations by creators in each group; — where no gaps were observed', gapTable)}</div>`,
      'groups');
  }

  function monthLabelShort(ym, label) {
    if (label) return label.split(' ')[0].slice(0, 3);
    const m = Number(String(ym).split('-')[1]);
    return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1] || ym;
  }
  function renderMonthly(ctx) {
    const eM = ctx.en.year.months || [], aM = ctx.ar.year.months || [];
    const aBy = {}; aM.forEach((m) => { aBy[m.month] = m; });
    const rows = eM.map((em) => {
      const am = aBy[em.month] || {};
      const ym = em.month;
      const eDays = (ctx.en.months[ym] && ctx.en.months[ym].summary && ctx.en.months[ym].summary.days) || null;
      return { ym, em, am, eDays };
    });
    const labels = rows.map((r) => monthLabelShort(r.ym, r.em.label));
    const sE = ctx.sE, sA = ctx.sA;
    const series = (enFn, arFn) => [
      { name: 'English Wikipedia', values: rows.map((r) => enFn(r.em)), color: COL_EN, fill: false },
      { name: 'Arabic Wikipedia', values: rows.map((r) => arFn(r.am, r.em)), color: COL_AR, fill: false }
    ];
    const charts = chartGrid([
      lineBox('Monthly edits per monthly active user', 'Edits ÷ active users that month', series((m) => div(m.edits, m.active_users), (m) => div(m.edits, m.active_users)), labels, { fmtY: (v) => f2(v), aria: 'monthly edits per active user' }),
      lineBox('Monthly new articles per 100,000 monthly active users', 'Non-redirect creations ÷ monthly active users × 100,000', series((m) => div(m.nonredirect_creations, m.active_users) * 100000, (m) => div(m.nonredirect_creations, m.active_users) * 100000), labels, { fmtY: (v) => compact(v), aria: 'monthly new articles per 100k active users' }),
      lineBox('Monthly bytes added per 100,000 monthly active users', 'Positive bytes added ÷ monthly active users × 100,000', series((m) => div(m.added, m.active_users) * 100000, (m) => div(m.added, m.active_users) * 100000), labels, { fmtY: (v) => bytes(v), aria: 'monthly bytes added per 100k active users' }),
      lineBox('Monthly active users as % of annual active users', 'Monthly distinct active users ÷ annual distinct active users', series((m) => div(m.active_users, sE.active_users) * 100, (m) => div(m.active_users, sA.active_users) * 100), labels, { fmtY: (v) => f1(v) + '%', aria: 'monthly active users share' }),
      lineBox('Monthly share of annual edits', 'Month edits ÷ annual edits', series((m) => div(m.edits, sE.edits) * 100, (m) => div(m.edits, sA.edits) * 100), labels, { fmtY: (v) => f1(v) + '%', aria: 'monthly share of annual edits' }),
      lineBox('Monthly share of annual new articles', 'Month non-redirect creations ÷ annual non-redirect creations', series((m) => div(m.nonredirect_creations, ctx.dE.n) * 100, (m) => div(m.nonredirect_creations, ctx.dA.n) * 100), labels, { fmtY: (v) => f1(v) + '%', aria: 'monthly share of annual new articles' }),
      lineBox('Monthly mean article length after edits', 'Bytes', series((m) => num(m.avg_revision_size), (m) => num(m.avg_revision_size)), labels, { fmtY: (v) => compact(v), aria: 'monthly mean article length' }),
      lineBox('Monthly average creation gap', 'Minutes between non-redirect creations', series((m) => num(m.creation_gap_avg_minutes), (m) => num(m.creation_gap_avg_minutes)), labels, { fmtY: (v) => compact(v), aria: 'monthly average creation gap' })
    ], 2);
    const tableRows = rows.map(({ ym, em, am, eDays }) => {
      const eLink = `<a href="month-${ym}.html">${esc(em.label)}</a>`;
      const aLink = `<a href="arwiki/month-${ym}.html">${esc(am.label || ym)}</a>`;
      return [
        c(eLink + ' · ' + aLink),
        h(f0(em.active_users)), h(f0(am.active_users)),
        h(f0(em.edits)), h(f0(am.edits)),
        h(f2(div(em.edits, em.active_users))), h(f2(div(am.edits, am.active_users))),
        h(f0(div(em.nonredirect_creations, em.active_users) * 100000)), h(f0(div(am.nonredirect_creations, am.active_users) * 100000)),
        h(bytes(div(em.added, em.active_users) * 100000)), h(bytes(div(am.added, am.active_users) * 100000)),
        h(f1(num(em.avg_revision_size))), h(f1(num(am.avg_revision_size)))
      ];
    });
    const table = tableBox([
      'Month (EN · AR pages)', { label: 'EN active', num: true }, { label: 'AR active', num: true },
      { label: 'EN edits', num: true }, { label: 'AR edits', num: true }, { label: 'EN edits/user', num: true }, { label: 'AR edits/user', num: true },
      { label: 'EN new/100k', num: true }, { label: 'AR new/100k', num: true }, { label: 'EN bytes/100k', num: true }, { label: 'AR bytes/100k', num: true },
      { label: 'EN mean length (B)', num: true }, { label: 'AR mean length (B)', num: true }
    ], tableRows);
    const peakE = rows.reduce((a, r) => r.em.edits > a.em.edits ? r : a, rows[0]);
    const peakA = rows.reduce((a, r) => r.am.edits > a.am.edits ? r : a, rows[0]);
    return section('Monthly dynamics & seasonality',
      'Monthly values are normalized by each month’s active-user base for intensity charts. December is a partial month in this snapshot (through the latest replica day), so its raw totals should not be compared with full months without noting the missing days; shares and per-active-user rates remain interpretable.',
      `${charts}
      <div class="mt14">${table}</div>
      <div class="panel cs-note mt14"><p><b>Seasonality summary.</b> The largest raw edit month is <b>${esc(peakE.em.label)}</b> on English Wikipedia (${f0(peakE.em.edits)} edits) and <b>${esc(peakA.am.label || peakA.ym)}</b> on Arabic Wikipedia (${f0(peakA.am.edits)} edits). Monthly edits per monthly active user range from <b>${f2(Math.min(...rows.map((r) => div(r.em.edits, r.em.active_users))))}</b> to <b>${f2(Math.max(...rows.map((r) => div(r.em.edits, r.em.active_users))))}</b> on English Wikipedia and from <b>${f2(Math.min(...rows.map((r) => div(r.am.edits, r.am.active_users))))}</b> to <b>${f2(Math.max(...rows.map((r) => div(r.am.edits, r.am.active_users))))}</b> on Arabic Wikipedia. Both projects show substantial month-to-month variation, so a single-month comparison could easily misstate the annual relationship.</p></div>`,
      'monthly');
  }

  function renderActivity(ctx) {
    const pe = activityProfile(ctx.en), pa = activityProfile(ctx.ar);
    const rows = [
      ['Peak UTC hour (edits)', `${String(pe.peakHour).padStart(2, '0')}:00 UTC`, `${String(pa.peakHour).padStart(2, '0')}:00 UTC`],
      ['Share of edits in peak hour', pctNum(pe.peakHourShare, 2), pctNum(pa.peakHourShare, 2)],
      ['Top-4 UTC hours share of edits', pctNum(pe.top4Share, 2), pctNum(pa.top4Share, 2)],
      ['Most active 4-hour UTC window', `${String(pe.best4.start).padStart(2, '0')}:00–${String((pe.best4.start + 4) % 24).padStart(2, '0')}:00`, `${String(pa.best4.start).padStart(2, '0')}:00–${String((pa.best4.start + 4) % 24).padStart(2, '0')}:00`],
      ['Peak weekday (edits)', WEEK_SHORT[pe.peakDay], WEEK_SHORT[pa.peakDay]],
      ['Saturday + Sunday share of edits', pctNum(pe.weekendShare, 2), pctNum(pa.weekendShare, 2)],
      ['Monday–Friday share of edits', pctNum(pe.weekdayBlockShare, 2), pctNum(pa.weekdayBlockShare, 2)]
    ];
    const table = tableBox(['Activity rhythm indicator', 'English Wikipedia', 'Arabic Wikipedia'], rows.map((r) => [`<b>${esc(r[0])}</b>`, esc(r[1]), esc(r[2])]));
    const hourly = lineBox('Hourly activity profile (UTC)', 'Share of 2026 edits by UTC hour of day', [
      { name: 'English Wikipedia', values: pe.hourlyShare, color: COL_EN, fill: true },
      { name: 'Arabic Wikipedia', values: pa.hourlyShare, color: COL_AR, fill: true }
    ], HOURS, { fmtY: (v) => f1(v) + '%', maxLabels: 24, aria: 'hourly activity profile' });
    const weekday = groupedHorizontalBox('Weekday activity profile', 'Share of 2026 edits by UTC weekday; rows Mon–Sun', WEEK_SHORT, [
      { name: 'English Wikipedia', color: COL_EN, values: pe.weekdayShare, fmt: (v) => f2(v) + '%' },
      { name: 'Arabic Wikipedia', color: COL_AR, values: pa.weekdayShare, fmt: (v) => f2(v) + '%' }
    ]);
    const heat = chartGrid([
      heatmapBox('English Wikipedia — weekday × UTC hour', 'Raw 2026 edits; colours are scaled relative to this wiki’s own maximum',
        ctx.en.year.weekday_hour || WEEK_SHORT.map(() => Array(24).fill(0)), WEEK_SHORT, HOURS, { cellW: 15, rowH: 15, labelW: 42 }),
      heatmapBox('Arabic Wikipedia — weekday × UTC hour', 'Raw 2026 edits; colours are scaled relative to this wiki’s own maximum',
        ctx.ar.year.weekday_hour || WEEK_SHORT.map(() => Array(24).fill(0)), WEEK_SHORT, HOURS, { cellW: 15, rowH: 15, labelW: 42 })
    ], 2);
    return section('Activity rhythm — UTC hour & weekday',
      'Hourly and weekday aggregates use UTC boundaries for both projects. These profiles describe when edits occur in UTC, not the local time zone of editors; Arabic Wikipedia’s audience spans many time zones, so local-time interpretations should be made cautiously.',
      `${statGrid([
        statCard('English peak UTC hour', `${String(pe.peakHour).padStart(2, '0')}:00`, `${pctNum(pe.peakHourShare, 2)} of edits`, 'gold'),
        statCard('Arabic peak UTC hour', `${String(pa.peakHour).padStart(2, '0')}:00`, `${pctNum(pa.peakHourShare, 2)} of edits`, 'teal'),
        statCard('English top-4 hours', pctNum(pe.top4Share, 1), `${String(pe.best4.start).padStart(2, '0')}:00–${String((pe.best4.start + 4) % 24).padStart(2, '0')}:00 UTC`, 'blue'),
        statCard('Arabic top-4 hours', pctNum(pa.top4Share, 1), `${String(pa.best4.start).padStart(2, '0')}:00–${String((pa.best4.start + 4) % 24).padStart(2, '0')}:00 UTC`, 'purple'),
        statCard('English weekend share', pctNum(pe.weekendShare, 1), 'Saturday + Sunday UTC', 'pink'),
        statCard('Arabic weekend share', pctNum(pa.weekendShare, 1), 'Saturday + Sunday UTC', 'orange')
      ])}
      <div class="mt14">${table}</div>
      <div class="mt14">${hourly}</div>
      <div class="mt14">${chartGrid([weekday], 1)}</div>
      <div class="mt14">${heat}</div>
      <div class="panel cs-note mt14"><p><b>Rhythm reading.</b> On both projects, activity is concentrated within a relatively small number of UTC hours: the top four UTC hours account for <b>${pctNum(pe.top4Share, 1)}</b> of English edits and <b>${pctNum(pa.top4Share, 1)}</b> of Arabic edits. The English weekend share (Sat+Sun UTC) is <b>${pctNum(pe.weekendShare, 1)}</b>; the Arabic weekend share is <b>${pctNum(pa.weekendShare, 1)}</b>. The weekday-by-hour heatmaps show the joint distribution, not just marginal totals.</p></div>`,
      'activity');
  }

  function renderConcentration(ctx) {
    const e = ctx.dE, a = ctx.dA;
    const te = topStats(ctx.en), ta = topStats(ctx.ar);
    const rows = te.map((x, i) => {
      const y = ta[i];
      return [
        `<b>${esc(x.label)}</b>`,
        x.top1User ? `${esc(x.top1User.username)} (${pct(x.top1Share, 2)})` : '—', h(pct(x.top10Share, 2)),
        y.top1User ? `${esc(y.top1User.username)} (${pct(y.top1Share, 2)})` : '—', h(pct(y.top10Share, 2))
      ];
    });
    const table = tableBox([
      'Metric', 'English top-1 user (share)', { label: 'English top-10 share', num: true }, 'Arabic top-1 user (share)', { label: 'Arabic top-10 share', num: true }
    ], rows);
    const chart = groupedHorizontalBox('Top-10 user concentration by metric', 'Share of annual total contributed by the top 10 users on that leaderboard', ['Edits', 'Non-redirect articles created', 'Bytes added'], [
      { name: 'English Wikipedia', color: COL_EN, values: te.map((x) => x.top10Share * 100), fmt: (v) => f2(v) + '%' },
      { name: 'Arabic Wikipedia', color: COL_AR, values: ta.map((x) => x.top10Share * 100), fmt: (v) => f2(v) + '%' }
    ]);
    const badge = (u) => `<span class="badge ${esc(u.group || 'anonymous')}">${esc(u.group_label || u.group || '')}</span>`;
    const leaderTable = (D, listKey, field, total, title, sub) => {
      const arr = ((D.top_users['2026'] || {})[listKey] || []).slice(0, 10);
      const trs = arr.map((u, i) => [
        c(`<span class="rank">${i + 1}</span>`),
        `<a href="${esc(u.url || '#')}" target="_blank" rel="noopener">${esc(u.username)}</a>`,
        c(badge(u)),
        h(f0(u[field])),
        h(pct(div(u[field], total), 2))
      ]);
      const tbl = tableBox(['#', 'User', 'Group', { label: title, num: true }, { label: 'Share', num: true }], trs);
      return chartCard(title, sub, tbl);
    };
    const leaderGrid = chartGrid([
      leaderTable(ctx.en, 'by_edits', 'edits', ctx.sE.edits, 'Top 10 by edits — EN', 'English Wikipedia 2026'),
      leaderTable(ctx.ar, 'by_edits', 'edits', ctx.sA.edits, 'Top 10 by edits — AR', 'Arabic Wikipedia 2026'),
      leaderTable(ctx.en, 'by_creations', 'creations', ctx.dE.n, 'Top 10 by new articles — EN', 'English Wikipedia 2026'),
      leaderTable(ctx.ar, 'by_creations', 'creations', ctx.dA.n, 'Top 10 by new articles — AR', 'Arabic Wikipedia 2026')
    ], 2);
    const edTopE = te[0], edTopA = ta[0], crTopE = te[1], crTopA = ta[1];
    return section('Top-user concentration',
      'Top-user leaderboards are the only place where individual usernames appear; group pages remain aggregate-only. The same top-10 lists are available on the separate <a href="top-2026.html">English yearly top users page</a> and <a href="arwiki/top-2026.html">Arabic yearly top users page</a>, with per-month top-10 pages linked in the final section.',
      `${table}
      <div class="mt14">${chart}</div>
      <div class="panel cs-note mt14"><p><b>Concentration reading.</b> The top 10 users by edits account for <b>${pct(edTopE.top10Share, 2)}</b> of all English namespace 0 edits and <b>${pct(edTopA.top10Share, 2)}</b> of all Arabic namespace 0 edits. For non-redirect article creation, the top 10 creators account for <b>${pct(crTopE.top10Share, 2)}</b> (English) and <b>${pct(crTopA.top10Share, 2)}</b> (Arabic). The top single editor accounts for <b>${pct(edTopE.top1Share, 2)}</b> on English Wikipedia and <b>${pct(edTopA.top1Share, 2)}</b> on Arabic Wikipedia. Concentration is therefore not just a consequence of population size; the division of labour differs between projects.</p></div>
      <div class="mt14">${leaderGrid}</div>`,
      'concentration');
  }

  function renderBots(ctx) {
    const all = { en: ALL.en.all, ar: ALL.ar.all };
    const no = { en: ALL.en.nobots, ar: ALL.ar.nobots };
    const pairs = [
      { key: 'active_users', label: 'Active users', get: (d) => num(summary(d).active_users), fmt: f0 },
      { key: 'edits', label: 'Namespace 0 edits', get: (d) => num(summary(d).edits), fmt: f0 },
      { key: 'pages', label: 'Articles edited', get: (d) => num(summary(d).pages), fmt: f0 },
      { key: 'n', label: 'Articles created (non-redirect)', get: (d) => nr(summary(d)), fmt: f0 },
      { key: 'creations', label: 'New pages incl. redirects', get: (d) => num(summary(d).creations), fmt: f0 },
      { key: 'added', label: 'Bytes added', get: (d) => num(summary(d).added), fmt: bytes },
      { key: 'net', label: 'Net bytes', get: (d) => num(summary(d).net), fmt: bytes },
      { key: 'avgRev', label: 'Mean article length after edit', get: (d) => num(summary(d).avg_revision_size), fmt: (v) => f1(v) + ' B' },
      { key: 'avgEdit', label: 'Average bytes added per edit', get: (d) => num(summary(d).avg_bytes_added_per_edit), fmt: (v) => f1(v) + ' B' },
      { key: 'creators', label: 'Creators of new articles', get: (d) => num(summary(d).creators), fmt: f0 }
    ];
    const trs = pairs.map((p) => {
      const enNo = p.get(no.en), enAll = p.get(all.en), arNo = p.get(no.ar), arAll = p.get(all.ar);
      const ePct = div(enAll - enNo, enNo);
      const aPct = div(arAll - arNo, arNo);
      return [
        `<b>${esc(p.label)}</b>`,
        h(p.fmt(enNo)), h(p.fmt(enAll)), h(`<span class="${enAll >= enNo ? 'pos' : 'neg'}">${signed(enAll - enNo, p.key === 'avgRev' || p.key === 'avgEdit' ? 1 : 0)}</span> <span class="muted small">(${signed(ePct * 100, 1)}%)</span>`),
        h(p.fmt(arNo)), h(p.fmt(arAll)), h(`<span class="${arAll >= arNo ? 'pos' : 'neg'}">${signed(arAll - arNo, p.key === 'avgRev' || p.key === 'avgEdit' ? 1 : 0)}</span> <span class="muted small">(${signed(aPct * 100, 1)}%)</span>`)
      ];
    });
    const table = tableBox([
      'Metric', { label: 'EN bots excluded', num: true }, { label: 'EN bots included', num: true }, { label: 'EN change', num: true },
      { label: 'AR bots excluded', num: true }, { label: 'AR bots included', num: true }, { label: 'AR change', num: true }
    ], trs);
    const botGroup = (d) => (d.year.groups || []).find((g) => g.key === 'bot') || null;
    const bgE = botGroup(all.en), bgA = botGroup(all.ar);
    const botCards = statGrid([
      statCard('English bot share of all edits', pct(ctx.botShareAll.en.edits, 2), `${bgE ? f0(bgE.users) : '0'} bot accounts (${bgE ? pct(div(bgE.users, num(summary(all.en).active_users)), 2) : '0%'} of active accounts)`, 'gold'),
      statCard('Arabic bot share of all edits', pct(ctx.botShareAll.ar.edits, 2), `${bgA ? f0(bgA.users) : '0'} bot accounts (${bgA ? pct(div(bgA.users, num(summary(all.ar).active_users)), 2) : '0%'} of active accounts)`, 'teal'),
      statCard('English bot share of bytes added', pct(ctx.botShareAll.en.added, 2), bgE ? `${bytes(num(bgE.added))} of ${bytes(num(summary(all.en).added))}` : '—', 'blue'),
      statCard('Arabic bot share of bytes added', pct(ctx.botShareAll.ar.added, 2), bgA ? `${bytes(num(bgA.added))} of ${bytes(num(summary(all.ar).added))}` : '—', 'purple'),
      statCard('English edit increase when bots added', signed(ctx.botEffect.en.editsPct * 100, 1) + '%', `${f0(ctx.botEffect.en.editsDiff)} extra edits`, 'green'),
      statCard('Arabic edit increase when bots added', signed(ctx.botEffect.ar.editsPct * 100, 1) + '%', `${f0(ctx.botEffect.ar.editsDiff)} extra edits`, 'pink')
    ]);
    const botShareChart = groupedHorizontalBox('Bot group shares in the all-accounts dataset', 'Share of accounts, edits and added bytes attributable to the bot tier', ['Share of active accounts', 'Share of edits', 'Share of bytes added'], [
      { name: 'English Wikipedia', color: COL_EN, values: [div(num(ctx.botShareAll.en.users), 1) * 100, div(num(ctx.botShareAll.en.edits), 1) * 100, div(num(ctx.botShareAll.en.added), 1) * 100], fmt: (v) => f2(v) + '%' },
      { name: 'Arabic Wikipedia', color: COL_AR, values: [div(num(ctx.botShareAll.ar.users), 1) * 100, div(num(ctx.botShareAll.ar.edits), 1) * 100, div(num(ctx.botShareAll.ar.added), 1) * 100], fmt: (v) => f2(v) + '%' }
    ]);
    const editIncreaseChart = groupedHorizontalBox('Bot-inclusion sensitivity by metric', 'Percentage change when moving from bots excluded to bots included', ['Edits', 'Articles edited', 'Non-redirect creations', 'Bytes added', 'Mean article length'], [
      { name: 'English Wikipedia', color: COL_EN, values: ctx.botEffect.en.changes, fmt: (v) => signed(v, 1) + '%' },
      { name: 'Arabic Wikipedia', color: COL_AR, values: ctx.botEffect.ar.changes, fmt: (v) => signed(v, 1) + '%' }
    ]);
    return section('Bot sensitivity — excluded vs included',
      `This section always compares both datasets regardless of the current header-toggle state. Current case-study view: <b>${esc(ctx.modeLabel)}</b>. Bot classification includes any username containing <code>bot</code> or <code>بوت</code> (case-insensitive) even without a bot flag, in addition to <code>bot</code>/<code>flow-bot</code> group membership.`,
      `${botCards}
      <div class="mt14">${table}</div>
      <div class="mt14">${chartGrid([botShareChart, editIncreaseChart], 1)}</div>
      <div class="panel cs-note mt14"><p><b>Why bots are decisive for cross-wiki comparisons.</b> Arabic Wikipedia’s bot share of all edits is <b>${pct(ctx.botShareAll.ar.edits, 2)}</b> versus <b>${pct(ctx.botShareAll.en.edits, 2)}</b> on English Wikipedia. Including bots raises edits by <b>${signed(ctx.botEffect.ar.editsPct * 100, 1)}%</b> on Arabic Wikipedia and <b>${signed(ctx.botEffect.en.editsPct * 100, 1)}%</b> on English Wikipedia, and cuts mean article length substantially on Arabic Wikipedia (from <b>${f1(ctx.dA.avgRev)} B</b> to <b>${f1(num(summary(all.ar).avg_revision_size))} B</b>) because bot edits have a very different byte profile. The header toggle is therefore not cosmetic: it changes both raw and normalized conclusions. The default view of this site excludes bots so that human-editor comparisons are not dominated by bot flags; the all-accounts view remains one click away on every page.</p></div>`,
      'bots');
  }

  function renderLimitations(ctx) {
    const items = [
      ['Snapshot and replication lag', 'All figures are one snapshot of the Toolforge analytics replica covering 2026-01-01 through the latest available revision day. Different query batches can run at slightly different times and the replica can receive late-arriving revisions; tiny month/group reconciliation differences may therefore exist. December is partial in the year-to-date window.'],
      ['Namespace 0 only', 'Core statistics count namespace 0 (article) revisions only. Talk pages, user pages, templates, files, categories and other namespaces are excluded from the comparison; the source pages report namespace breakdowns separately for context.'],
      ['Site-size proxy is not total wiki size', 'The dataset does not include total article counts, total page counts or dump sizes. “Site size” here is operationalized as distinct 2026 namespace-0 articles edited and byte activity. An article edited only by bots or not edited in 2026 is treated differently from a total-content-count definition.'],
      ['Active-user definition', 'An active user is a distinct actor with at least one namespace 0 edit in the period. This includes anonymous/temporary actors and accounts with only one edit; it is not a measure of community membership or retention. The annual-denominator and monthly-denominator charts intentionally answer different questions.'],
      ['Bot classification', 'Bots are excluded by default. Bot status includes bot/flow-bot group membership and username matching for “bot” and “بوت” (case-insensitive). The username heuristic is a transparent operational rule; it can classify an account with “bot” in its name that is not formally flagged, and it cannot detect unlisted automation with human-looking usernames. The sensitivity section quantifies the aggregate effect of switching datasets.'],
      ['Group-tier definitions differ across wikis', 'Both projects assign exclusive primary tiers, but the available group configurations are not identical. Arabic Wikipedia has an editor tier; English Wikipedia has an extended-confirmed tier. The case study groups them as “Extended-confirmed / Editor” for visual comparison and flags that rights and community roles differ. Autoconfirmed status is approximated consistently from account age and edit count where explicit flags are absent.'],
      ['Heavy-tailed distributions', 'Edit counts, byte deltas, creation counts and user productivity are heavy-tailed. Means can be strongly influenced by a small number of power users or bots; medians and P90s are reported where available. A mean is not a typical-user statement.'],
      ['Bytes added vs net bytes', 'Bytes added sums positive byte deltas; net bytes sums signed deltas. An edit can add a small positive delta or remove a large amount of content. Both are reported because article growth and churn are distinct processes. Mean article length after edit is not the same as article importance or quality.'],
      ['Creation-gap interpretation', 'Creation gaps are time-between-events for the same creator. A large gap includes long absences between active periods; same-day gaps restrict both creations to the same UTC date. Short median gaps on Arabic Wikipedia indicate fast consecutive creation sequences, not necessarily article quality or review speed.'],
      ['UTC calendar boundaries', 'All dates, hours, weekday groups and day boundaries use UTC. Editors and readers live in many local time zones, so daily and weekly rhythm descriptions are UTC descriptions, not local-time descriptions.'],
      ['Linear scaling counterfactual', 'The equal-user-base tables multiply or divide raw counts by the active-user ratio. This is an illustrative demographic standardization, not a causal model: it assumes constant per-user rates and ignores diminishing returns, community capacity, language corpus size and policy differences. It is best read as “at the observed per-active-user rate.”'],
      ['No reader, quality or retention outcomes', 'The source data cover editing activity only. They do not include pageviews, readership, article quality assessments, edit reverts, editor retention, language-region demographics or topic coverage. Claims about the value or health of a community cannot be inferred from edit volume alone.']
    ];
    return section('Limitations & threats to validity',
      'A comparative case study is only as strong as its caveats. These limitations bound what the numbers can and cannot support.',
      `<div class="cs-limit-grid">${items.map(([title, body], i) => `<div class="panel cs-note"><h3>${String(i + 1).padStart(2, '0')}. ${esc(title)}</h3><p>${esc(body)}</p></div>`).join('')}</div>`,
      'limitations');
  }

  function renderConclusion(ctx) {
    const e = ctx.dE, a = ctx.dA;
    const scale = ctx.activeRatio;
    const summaryRows = [
      ['Active users', f0(e.active), f0(a.active), ratioFmt(scale) + ' EN'],
      ['Namespace 0 edits', f0(e.edits), f0(a.edits), `${ratioFmt(div(e.edits, a.edits))} EN raw · ${ratioFmt(div(a.editsPerUser, e.editsPerUser))} AR per user`],
      ['Articles edited (distinct)', f0(e.pages), f0(a.pages), `${ratioFmt(div(e.pages, a.pages))} EN raw · ${ratioFmt(div(a.pagesPerUser, e.pagesPerUser))} AR per user`],
      ['Articles created (non-redirect)', f0(e.n), f0(a.n), `${ratioFmt(div(e.n, a.n))} EN raw · ${ratioFmt(div(a.creationsPerUser, e.creationsPerUser))} AR per user`],
      ['Bytes added', bytes(e.added), bytes(a.added), `${ratioFmt(div(e.added, a.added))} EN raw · ${ratioFmt(div(a.addedPerUser, e.addedPerUser))} AR per user`],
      ['Mean article length after edit', f1(e.avgRev) + ' B', f1(a.avgRev) + ' B', `${ratioFmt(div(e.avgRev, a.avgRev))} EN`],
      ['Average creation gap', f1(e.gapAvg) + ' min', f1(a.gapAvg) + ' min', `${ratioFmt(div(e.gapAvg, a.gapAvg))} shorter on AR`]
    ];
    const table = tableBox(['Dimension', 'English Wikipedia', 'Arabic Wikipedia', 'Scale-adjusted reading'], summaryRows.map((r) => [`<b>${esc(r[0])}</b>`, esc(r[1]), esc(r[2]), esc(r[3])]));
    return section('Conclusion & synthesis',
      'The short answer to the comparison question depends on the denominator — and that dependence is itself the main finding.',
      `<div class="cs-abstract panel">
        <p><b>Raw scale.</b> English Wikipedia is the much larger project in absolute activity: <b>${ratioFmt(scale)}</b> more active users, <b>${ratioFmt(div(e.edits, a.edits))}</b> more namespace 0 edits, <b>${ratioFmt(div(e.pages, a.pages))}</b> more distinct articles edited, <b>${ratioFmt(div(e.added, a.added))}</b> more bytes added, and <b>${ratioFmt(div(e.n, a.n))}</b> more non-redirect articles created in 2026.</p>
        <p><b>Equal-user-base comparison.</b> Once each project is expressed per 100,000 active users — equivalent to dividing the smaller Arabic user base by a factor of <b>${f2(scale)}</b> to match the English user base — Arabic Wikipedia leads on editing intensity (<b>${ratioFmt(div(a.editsPerUser, e.editsPerUser))}</b>), article creation (<b>${ratioFmt(div(a.creationsPerUser, e.creationsPerUser))}</b>), byte addition per active user (<b>${ratioFmt(div(a.addedPerUser, e.addedPerUser))}</b>), creator share (<b>${ratioFmt(div(a.creatorsShare, e.creatorsShare))}</b>) and article creation speed (average gap <b>${ratioFmt(div(a.gapAvg, e.gapAvg))}</b> as long; median gap <b>${ratioFmt(div(a.gapMedian, e.gapMedian))}</b> as long). English Wikipedia leads on mean article length (<b>${ratioFmt(div(e.avgRev, a.avgRev))}</b>), edits per edited article (<b>${ratioFmt(div(e.editsPerPage, a.editsPerPage))}</b>) and bytes added per edit (<b>${ratioFmt(div(e.bytesPerEdit, a.bytesPerEdit))}</b>).</p>
        <p><b>Composition and concentration.</b> The projects differ in who does the work and how concentrated it is: on English Wikipedia anonymous accounts are a much larger share of active users and edits, while advanced-rights and extended-confirmed accounts dominate edit share; on Arabic Wikipedia the top edit groups and top-10 users carry a different share of edits (<b>${pct(ctx.topStats.en[0].top10Share, 2)}</b> of English edits vs <b>${pct(ctx.topStats.ar[0].top10Share, 2)}</b> of Arabic edits for the top 10 editors).</p>
        <p><b>Bots.</b> The all-accounts view changes the picture materially, especially on Arabic Wikipedia where bots contribute <b>${pct(ctx.botShareAll.ar.edits, 2)}</b> of all edits (compared with <b>${pct(ctx.botShareAll.en.edits, 2)}</b> on English Wikipedia). The default bot-excluded view is therefore the safer basis for comparing human editor behaviour, and the sensitivity section documents both versions so every claim can be checked under either policy.</p>
      </div>
      <div class="mt14">${table}</div>`,
      'conclusion');
  }

  function renderPages(ctx) {
    const months = ctx.en.meta.months || [];
    const monthRows = months.map((ym) => {
      const [y, m] = ym.split('-').map(Number);
      const name = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m - 1] + ' ' + y;
      return [
        `<b>${esc(name)}</b>`,
        `<a href="month-${ym}.html">English month →</a>`, `<a href="top-${ym}.html">English top 10 →</a>`,
        `<a href="arwiki/month-${ym}.html">Arabic month →</a>`, `<a href="arwiki/top-${ym}.html">Arabic top 10 →</a>`
      ];
    });
    const monthTable = tableBox(['Month', 'English month page', 'English top users', 'Arabic month page', 'Arabic top users'], monthRows);
    const latestE = (ctx.en.year.summary.last_date || ctx.en.meta.latest_date || '2026-12-27');
    const latestA = (ctx.ar.year.summary.last_date || ctx.ar.meta.latest_date || '2026-12-27');
    const firstE = (ctx.en.year.summary.first_date || ctx.en.meta.first_date || '2026-01-01');
    const firstA = (ctx.ar.year.summary.first_date || ctx.ar.meta.first_date || '2026-01-01');
    return section('Explore all site pages',
      'Every number in this case study comes from the generated analytics pages below. Links are included for every month, both top-user leaderboards and the day-level pages; use them to drill down from the cross-wiki comparison to a single month or day.',
      `<div class="cs-link-grid">
        <div class="panel cs-note"><h3>English Wikipedia pages</h3><div class="link-list"><a href="index.html">Home — year at a glance →</a><a href="all.html">All Year 2026 — full analysis →</a><a href="groups.html">User groups — yearly analysis →</a><a href="top-2026.html">Top users 2026 →</a><a href="day-${esc(firstE)}.html">First day page (${esc(firstE)}) →</a><a href="day-${esc(latestE)}.html">Latest day page (${esc(latestE)}) →</a><a href="DOCUMENTATION.md">English documentation →</a><a href="README.md">English README →</a></div></div>
        <div class="panel cs-note"><h3>Arabic Wikipedia pages</h3><div class="link-list"><a href="arwiki/index.html">Home — year at a glance →</a><a href="arwiki/all.html">All Year 2026 — full analysis →</a><a href="arwiki/groups.html">User groups — yearly analysis →</a><a href="arwiki/top-2026.html">Top users 2026 →</a><a href="arwiki/day-${esc(firstA)}.html">First day page (${esc(firstA)}) →</a><a href="arwiki/day-${esc(latestA)}.html">Latest day page (${esc(latestA)}) →</a><a href="arwiki/DOCUMENTATION.md">Arabic documentation →</a><a href="arwiki/README.md">Arabic README →</a></div></div>
        <div class="panel cs-note"><h3>Italian Wikipedia pages</h3><div class="link-list"><a href="itwiki/index.html">Home — year at a glance →</a><a href="itwiki/all.html">All Year 2026 →</a><a href="itwiki/groups.html">User groups →</a><a href="itwiki/top-2026.html">Top users 2026 →</a><a href="itwiki/blocks.html">Block logs & AI blocks →</a><a href="itwiki/DOCUMENTATION.md">Italian wiki documentation →</a></div></div>
        <div class="panel cs-note"><h3>Ukrainian Wikipedia pages</h3><div class="link-list"><a href="ukwiki/index.html">Home — year at a glance →</a><a href="ukwiki/all.html">All Year 2026 →</a><a href="ukwiki/groups.html">User groups →</a><a href="ukwiki/top-2026.html">Top users 2026 →</a><a href="ukwiki/blocks.html">Block logs & AI blocks →</a><a href="ukwiki/DOCUMENTATION.md">Ukrainian wiki documentation →</a></div></div>
        <div class="panel cs-note"><h3>Chinese Wikipedia pages</h3><div class="link-list"><a href="zhwiki/index.html">Home — year at a glance →</a><a href="zhwiki/all.html">All Year 2026 →</a><a href="zhwiki/groups.html">User groups →</a><a href="zhwiki/top-2026.html">Top users 2026 →</a><a href="zhwiki/blocks.html">Block logs & AI blocks →</a><a href="zhwiki/DOCUMENTATION.md">Chinese wiki documentation →</a></div></div>
        <div class="panel cs-note"><h3>Cross-wiki comparison</h3><div class="link-list"><a href="case-study.html">This case study (top) →</a><a href="wikis.html">5-wiki overview hub →</a><a href="#five-wikis">Five-wiki overview →</a><a href="#five-wiki-blocks">Five-wiki blocks & AI →</a><a href="#normalization">Equal-user-base normalization →</a><a href="#intensity">Scale-free intensity metrics →</a><a href="#groups">Group composition →</a><a href="#bots">Bot sensitivity →</a><a href="#limitations">Limitations →</a></div></div>
      </div>
      <div class="mt14">${monthTable}</div>
      <div class="panel cs-note mt14"><p><b>Day-level coverage.</b> Every loaded day has its own standalone page under both sites: <code>day-YYYY-MM-DD.html</code> for English Wikipedia and <code>arwiki/day-YYYY-MM-DD.html</code> for Arabic Wikipedia. The first loaded day is <b>${esc(firstE)}</b> and the latest loaded day is <b>${esc(latestE)}</b>; all dates are UTC.</p></div>`,
      'pages');
  }

  function renderAppendix(ctx) {
    const defs = (ctx.en.meta.definitions || {});
    const rows = Object.entries(defs).map(([k, v]) => [`<code>${esc(k)}</code>`, esc(v)]);
    const table = tableBox(['Key', 'Definition'], rows);
    return section('Appendix — formulas & definitions',
      'Reference definitions imported from the generated dataset metadata, plus the normalization formulas used specifically in this case study.',
      `<div class="panel cs-note"><h3>Normalization summary</h3><ul class="cs-list"><li><b>Per-100k active users:</b> metric ÷ active users × 100,000. Used for all count comparisons.</li><li><b>Same-population scaling:</b> Arabic values × (enwiki active users ÷ arwiki active users) = Arabic values × ${f2(ctx.activeRatio)}; English values ÷ ${f2(ctx.activeRatio)} = English values at Arabic user base.</li><li><b>Scale-free ratio:</b> arwiki value ÷ enwiki value for rates, averages, shares and gaps.</li><li><b>Per-1k articles edited:</b> metric ÷ distinct namespace-0 articles edited × 1,000.</li></ul></div>
      <div class="mt14">${table}</div>
      <div class="panel cs-callout mt14"><b>Raw files behind this page:</b> <code>data.json</code>, <code>data-nobot.json</code>, <code>arwiki/data.json</code>, <code>arwiki/data-nobot.json</code>. The page computes all normalization in the browser from those files; toggle <b>Include bots</b> in the header to switch every chart and table in this case study and all other pages between the two datasets.</div>`,
      'appendix');
  }

  /* ---------- extended top-user / top-article / robustness helpers ---------- */
  function topEditorsData(D, d) {
    const ty = D.top_users['2026'] || {};
    const list = (ty.by_edits || []).slice(0, 10);
    const total = num(D.year.summary.edits);
    const sumEdits = list.reduce((a, u) => a + num(u.edits), 0);
    const sumDays = list.reduce((a, u) => a + num(u.active_days), 0);
    const sumHours = list.reduce((a, u) => a + num(u.active_hours), 0);
    const sumCre = list.reduce((a, u) => a + num(u.creations), 0);
    const sumAdded = list.reduce((a, u) => a + num(u.added), 0);
    const top1 = list[0] || null;
    const n = list.length || 1;
    const groupCounts = {};
    list.forEach((u) => { groupCounts[u.group || 'unknown'] = (groupCounts[u.group || 'unknown'] || 0) + 1; });
    return {
      list, total, sumEdits, sumDays, sumHours, sumCre, sumAdded,
      share: div(sumEdits, total),
      top1, top1Share: div(top1 ? top1.edits : 0, total),
      avgEdits: div(sumEdits, n),
      avgDays: div(sumDays, n),
      avgHours: div(sumHours, n),
      avgCre: div(sumCre, n),
      avgAdded: div(sumAdded, n),
      panelEditsPerDay: div(sumEdits, sumDays),
      panelEditsPerHour: div(sumEdits, sumHours),
      multipleOfOverallAvg: div(div(sumEdits, n), d.editsPerUser),
      groupCounts
    };
  }

  function monthlyLeaderboardData(D) {
    const months = D.meta.months || [];
    const rows = months.map((ym) => {
      const ty = D.top_users[ym] || {};
      const me = (D.months[ym] && D.months[ym].summary) || {};
      const edList = ty.by_edits || [];
      const crList = ty.by_creations || [];
      const edSum = edList.reduce((a, u) => a + num(u.edits), 0);
      const crSum = crList.reduce((a, u) => a + num(u.creations), 0);
      const totalEdits = num(me.edits);
      const totalCre = num(me.nonredirect_creations);
      return {
        ym, label: me.label || ym, days: num(me.days),
        edits: totalEdits, cre: totalCre,
        activeUsers: num(me.active_users),
        leader: edList[0] || null,
        leaderShare: div(edList[0] ? edList[0].edits : 0, totalEdits),
        top10Edits: edSum,
        top10Share: div(edSum, totalEdits),
        creLeader: crList[0] || null,
        creLeaderShare: div(crList[0] ? crList[0].creations : 0, totalCre),
        top10Cre: crSum,
        top10CreShare: div(crSum, totalCre)
      };
    });
    function aggregate(listKey, field) {
      const map = {};
      months.forEach((ym) => {
        const arr = ((D.top_users[ym] || {})[listKey] || []);
        arr.forEach((u, idx) => {
          const key = u.actor_id || u.username;
          if (!map[key]) map[key] = { username: u.username, url: u.url, group: u.group, months: 0, sum: 0, wins: 0, bestRank: 99, monthsList: [] };
          const x = map[key];
          x.months += 1; x.sum += num(u[field]);
          if (idx === 0) x.wins += 1;
          x.bestRank = Math.min(x.bestRank, idx + 1);
          x.monthsList.push(ym);
        });
      });
      return Object.values(map).sort((a, b) => b.months - a.months || b.sum - a.sum || a.bestRank - b.bestRank).slice(0, 10);
    }
    const recurringEdits = aggregate('by_edits', 'edits');
    const recurringCre = aggregate('by_creations', 'creations');
    const distinctEditors = new Set();
    const distinctCreators = new Set();
    const distinctLeaders = new Set();
    const distinctCreLeaders = new Set();
    months.forEach((ym) => {
      const ty = D.top_users[ym] || {};
      (ty.by_edits || []).forEach((u) => distinctEditors.add(u.username));
      (ty.by_creations || []).forEach((u) => distinctCreators.add(u.username));
      if ((ty.by_edits || [])[0]) distinctLeaders.add(ty.by_edits[0].username);
      if ((ty.by_creations || [])[0]) distinctCreLeaders.add(ty.by_creations[0].username);
    });
    return {
      rows, recurringEdits, recurringCre,
      distinctEditors: distinctEditors.size, distinctCreators: distinctCreators.size,
      distinctLeaders: distinctLeaders.size, distinctCreLeaders: distinctCreLeaders.size,
      totalSlots: months.length * 10
    };
  }

  function topArticlesData(D) {
    const months = D.meta.months || [];
    const pages = new Map();
    const monthShares = [];
    const allEntries = [];
    months.forEach((ym) => {
      const list = (D.months[ym] && D.months[ym].top_articles) || [];
      const me = (D.months[ym] && D.months[ym].summary) || {};
      const total = num(me.edits);
      const sum = list.reduce((a, x) => a + num(x.edits), 0);
      monthShares.push({ ym, label: me.label || ym, share: div(sum, total), sum, total });
      list.forEach((a) => {
        const key = a.page_id || a.title;
        if (!pages.has(key)) pages.set(key, { title: a.title, url: a.url, page_id: a.page_id, months: 0, editsSum: 0, addedSum: 0, netSum: 0, bestEdits: 0, bestMonth: '', bestMonthLabel: '', maxEditors: 0 });
        const p = pages.get(key);
        p.months += 1;
        p.editsSum += num(a.edits);
        p.addedSum += num(a.added);
        p.netSum += num(a.net);
        p.maxEditors = Math.max(p.maxEditors, num(a.editors));
        if (num(a.edits) > p.bestEdits) {
          p.bestEdits = num(a.edits);
          p.bestMonth = ym;
          p.bestMonthLabel = me.label || ym;
        }
        if (!p.url && a.url) p.url = a.url;
        allEntries.push({ ...a, ym, monthLabel: me.label || ym });
      });
    });
    const recurring = [...pages.values()].sort((a, b) => b.months - a.months || b.editsSum - a.editsSum).slice(0, 10);
    const single = allEntries.slice().sort((a, b) => num(b.edits) - num(a.edits)).slice(0, 10);
    const avgShare = monthShares.length ? monthShares.reduce((a, x) => a + x.share, 0) / monthShares.length : 0;
    return {
      months, recurring, single, monthShares,
      distinctPages: pages.size,
      totalEntries: allEntries.length,
      avgTop20Share: avgShare,
      maxShare: Math.max(0, ...monthShares.map((x) => x.share)),
      minShare: Math.min(...(monthShares.length ? monthShares.map((x) => x.share) : [0]))
    };
  }

  function groupDistData(D) {
    const out = {};
    groupDefs().forEach((def) => {
      const picked = (D.year.groups || []).filter((g) => def.match.includes(g.key));
      if (!picked.length) { out[def.key] = null; return; }
      const g = picked[0];
      out[def.key] = {
        users: num(g.users),
        edits: num(g.edits),
        editsDist: g.dist_edits || {},
        pagesDist: g.dist_pages || {},
        creDist: g.dist_creations || {},
        addedDist: g.dist_added || {}
      };
    });
    return out;
  }

  function pearsonR(xs, ys) {
    const n = Math.min(xs.length, ys.length);
    if (!n) return 0;
    const mx = xs.reduce((a, b) => a + b, 0) / n;
    const my = ys.reduce((a, b) => a + b, 0) / n;
    let cov = 0, vx = 0, vy = 0;
    for (let i = 0; i < n; i++) {
      const dx = num(xs[i]) - mx, dy = num(ys[i]) - my;
      cov += dx * dy; vx += dx * dx; vy += dy * dy;
    }
    const den = Math.sqrt(vx * vy);
    return den ? cov / den : 0;
  }

  function correlationData(D) {
    const months = D.meta.months || [];
    const ms = months.map((ym) => (D.months[ym] && D.months[ym].summary) || {});
    const series = {
      active: ms.map((m) => num(m.active_users)),
      edits: ms.map((m) => num(m.edits)),
      creations: ms.map((m) => num(m.nonredirect_creations)),
      added: ms.map((m) => num(m.added)),
      size: ms.map((m) => num(m.avg_revision_size))
    };
    const pairs = [
      { key: 'active_edits', x: 'active', y: 'edits' },
      { key: 'active_creations', x: 'active', y: 'creations' },
      { key: 'active_added', x: 'active', y: 'added' },
      { key: 'edits_added', x: 'edits', y: 'added' },
      { key: 'edits_size', x: 'edits', y: 'size' },
      { key: 'creations_added', x: 'creations', y: 'added' }
    ];
    return pairs.map((p) => ({ ...p, r: pearsonR(series[p.x], series[p.y]), n: months.length }));
  }

  function robustnessData(D) {
    const months = D.meta.months || [];
    function agg(ymList) {
      const ms = ymList.map((ym) => (D.months[ym] && D.months[ym].summary) || {});
      const sum = (fn) => ms.reduce((a, m) => a + num(fn(m)), 0);
      return {
        edits: sum((m) => m.edits),
        n: sum((m) => m.nonredirect_creations),
        added: sum((m) => m.added),
        userMonths: sum((m) => m.active_users),
        lenSum: sum((m) => m.len_sum),
        days: sum((m) => m.days)
      };
    }
    const full = agg(months);
    const noDec = agg(months.slice(0, Math.max(0, months.length - 1)));
    const metrics = (x) => ({
      edits: x.edits,
      editsPerUserMonth: div(x.edits, x.userMonths),
      crePerUserMonth: div(x.n, x.userMonths),
      addedPerUserMonth: div(x.added, x.userMonths),
      meanLength: div(x.lenSum, x.edits),
      crePer1kEdits: div(x.n, x.edits) * 1000
    });
    return { full, noDec, fullMetrics: metrics(full), noDecMetrics: metrics(noDec) };
  }

  function namespacesData(D) {
    const arr = D.year.namespace || [];
    const total = arr.reduce((a, x) => a + num(x.edits), 0);
    const map = {};
    arr.forEach((x) => { map[x.key] = { key: x.key, label: x.label, edits: num(x.edits), share: div(num(x.edits), total) }; });
    return { arr, map, total };
  }

  function groupLabelFor(D, key) {
    const g = (D.meta.groups || []).find((x) => x.key === key);
    return g ? g.label : key;
  }
  function userAnchor(u) {
    if (!u) return '—';
    return u.url ? `<a href="${esc(u.url)}" target="_blank" rel="noopener">${esc(u.username)}</a>` : esc(u.username);
  }
  function groupBadgeFor(D, key) {
    return `<span class="badge ${esc(key || 'anonymous')}">${esc(groupLabelFor(D, key || 'anonymous'))}</span>`;
  }
  function signedBytes(n) {
    const x = num(n);
    return `${x >= 0 ? '+' : ''}${bytes(x)}`;
  }

  function renderTopEditors(ctx) {
    const e = ctx.dE, a = ctx.dA;
    const ee = topEditorsData(ctx.en, e), ea = topEditorsData(ctx.ar, a);
    const cards = statGrid([
      statCard('Top-10 share of annual edits', `${pct(ee.share, 2)} EN · ${pct(ea.share, 2)} AR`, `EN ${f0(ee.sumEdits)} edits · AR ${f0(ea.sumEdits)} edits`, 'gold', 'Sum of the top 10 users’ yearly edits divided by all namespace 0 edits.'),
      statCard('Top editor’s share of annual edits', `${pct(ee.top1Share, 2)} EN · ${pct(ea.top1Share, 2)} AR`, `EN: ${ee.top1 ? ee.top1.username : '—'} · AR: ${ea.top1 ? ea.top1.username : '—'}`, 'teal'),
      statCard('Top-10 average vs overall active-user average', `${ratioFmt(ee.multipleOfOverallAvg)} EN · ${ratioFmt(ea.multipleOfOverallAvg)} AR`, 'Top-10 panel average edits per user ÷ all active users’ average edits', 'blue', 'The top-10 average is the sum of the top-10 users’ edits divided by 10; the overall average is total edits ÷ all active users.'),
      statCard('Top-10 panel edits per recorded active day', `${f1(ee.panelEditsPerDay)} EN · ${f1(ea.panelEditsPerDay)} AR`, 'Sum of top-10 edits ÷ sum of their active-day counts', 'purple'),
      statCard('Top-10 panel edits per recorded active hour', `${f1(ee.panelEditsPerHour)} EN · ${f1(ea.panelEditsPerHour)} AR`, 'Sum of top-10 edits ÷ sum of their active-hour counts', 'green'),
      statCard('Top-10 average active days per user', `${f1(ee.avgDays)} EN · ${f1(ea.avgDays)} AR`, `Active hours per user: ${f1(ee.avgHours)} EN · ${f1(ea.avgHours)} AR`, 'pink')
    ]);
    const concentrationChart = groupedHorizontalBox('Top-10 editors versus all other editors', 'Share of annual namespace 0 edits', ['Top 10 users', 'All other editors'], [
      { name: 'English Wikipedia', color: COL_EN, values: [ee.share * 100, (1 - ee.share) * 100], fmt: (v) => f2(v) + '%' },
      { name: 'Arabic Wikipedia', color: COL_AR, values: [ea.share * 100, (1 - ea.share) * 100], fmt: (v) => f2(v) + '%' }
    ]);
    const panelEfficiencyChart = barBox('Top-10 average edits per user relative to the overall active-user average', 'Multiplier: (top-10 panel average edits per user) ÷ (all active users average edits per user)', [
      { label: 'English Wikipedia', value: ee.multipleOfOverallAvg, display: ratioFmt(ee.multipleOfOverallAvg), cls: 'gold' },
      { label: 'Arabic Wikipedia', value: ea.multipleOfOverallAvg, display: ratioFmt(ea.multipleOfOverallAvg), cls: 'teal' }
    ], { fmtFn: ratioFmt });
    const editTable = (D, d, ed, title, sub) => {
      const rows = ed.list.map((u, i) => [
        c(`<span class="rank">${i + 1}</span>`),
        userAnchor(u),
        c(groupBadgeFor(D, u.group)),
        h(f0(u.edits)),
        h(pct(div(u.edits, ed.total), 2)),
        h(f0(u.active_days)),
        h(f1(div(u.edits, u.active_days))),
        h(f0(u.active_hours)),
        h(f2(div(u.edits, u.active_hours))),
        h(f0(u.pages)),
        h(f0(u.creations)),
        h(bytes(u.added)),
        h(signedBytes(u.net)),
        h(f1(u.avg_revision_size) + ' B'),
        h(f0(u.months_active || 0))
      ]);
      return chartCard(title, sub, tableBox([
        '#', 'User', 'Group', { label: 'Edits', num: true }, { label: 'Share of all edits', num: true },
        { label: 'Active days', num: true }, { label: 'Edits / active day', num: true },
        { label: 'Active hours', num: true }, { label: 'Edits / active hour', num: true },
        { label: 'Articles edited', num: true }, { label: 'Articles created', num: true },
        { label: 'Bytes added', num: true }, { label: 'Net bytes', num: true },
        { label: 'Mean article length', num: true }, { label: 'Months active', num: true }
      ], rows));
    };
    const secondaryTable = (D, list, field, metricLabel, secondField, secondLabel, metricFmt, secondFmt, title, sub) => {
      const total = field === 'added' ? num(D.year.summary.added) : num(D.year.summary.active_users);
      const rows = (list || []).slice(0, 10).map((u, i) => [
        c(`<span class="rank">${i + 1}</span>`),
        userAnchor(u),
        c(groupBadgeFor(D, u.group)),
        h(metricFmt ? metricFmt(u[field]) : f0(u[field])),
        h(field === 'added' ? pct(div(u.added, num(D.year.summary.added)), 2) : pct(div(u.active_days, 361), 2)),
        h(f0(u.edits)),
        h(f0(u.pages)),
        h(f0(u.creations)),
        h(secondField ? (secondFmt ? secondFmt(u[secondField]) : f0(u[secondField])) : '—'),
        h(f0(u.active_days)),
        h(f0(u.active_hours)),
        h(f0(u.months_active || 0))
      ]);
      return chartCard(title, sub, tableBox([
        '#', 'User', 'Group', { label: metricLabel, num: true }, { label: 'Share', num: true },
        { label: 'Edits', num: true }, { label: 'Articles edited', num: true }, { label: 'Articles created', num: true },
        { label: secondLabel, num: true }, { label: 'Active days', num: true }, { label: 'Active hours', num: true }, { label: 'Months active', num: true }
      ], rows));
    };
    const bytesList = (D) => ((D.top_users['2026'] || {}).by_bytes || []).slice(0, 10);
    const daysList = (D) => ((D.top_users['2026'] || {}).by_active_days || []).slice(0, 10);
    const mainTables = chartGrid([
      editTable(ctx.en, e, ee, 'Top 10 editors by edits — English Wikipedia', `${ctx.modeLabel} · 2026 · namespace 0`),
      editTable(ctx.ar, a, ea, 'Top 10 editors by edits — Arabic Wikipedia', `${ctx.modeLabel} · 2026 · namespace 0`)
    ], 1);
    const secondary = chartGrid([
      secondaryTable(ctx.en, bytesList(ctx.en), 'added', 'Bytes added', 'edits', 'Edits', bytes, f0, 'Top 10 by bytes added — English Wikipedia', 'Share = user bytes added ÷ all bytes added. Edits column shows total edits.'),
      secondaryTable(ctx.ar, bytesList(ctx.ar), 'added', 'Bytes added', 'edits', 'Edits', bytes, f0, 'Top 10 by bytes added — Arabic Wikipedia', 'Share = user bytes added ÷ all bytes added. Edits column shows total edits.'),
      secondaryTable(ctx.en, daysList(ctx.en), 'active_days', 'Active days', 'active_hours', 'Active hours', f0, f0, 'Top 10 by active days — English Wikipedia', 'Share uses 361 loaded days in 2026 YTD.'),
      secondaryTable(ctx.ar, daysList(ctx.ar), 'active_days', 'Active days', 'active_hours', 'Active hours', f0, f0, 'Top 10 by active days — Arabic Wikipedia', 'Share uses 361 loaded days in 2026 YTD.')
    ], 2);
    const groupCountLines = (D, ed) => Object.entries(ed.groupCounts).sort((x, y) => y[1] - x[1]).map(([k, n]) => `${groupLabelFor(D, k)}: ${n}`).join(', ');
    return section('Top editors — deep profile',
      'Who are the top 10 editors by yearly namespace 0 edits, how much of total editing do they carry, and how efficient are their active days and hours? This section is the individual-level counterpart to the aggregate group analysis; names appear only on leaderboard-style analyses. Also see the full yearly leaderboards: <a href="top-2026.html">English top users</a> and <a href="arwiki/top-2026.html">Arabic top users</a>.',
      `${cards}
      <div class="mt14">${chartGrid([concentrationChart, panelEfficiencyChart], 2)}</div>
      <div class="mt14">${mainTables}</div>
      <div class="panel cs-note mt14"><p><b>Top-10 composition.</b> English top-10 group mix: ${esc(groupCountLines(ctx.en, ee))}. Arabic top-10 group mix: ${esc(groupCountLines(ctx.ar, ea))}. The top-10 English panel averages <b>${f1(ee.avgEdits)}</b> edits per user (<b>${ratioFmt(ee.multipleOfOverallAvg)}</b> the overall active-user average); the Arabic panel averages <b>${f1(ea.avgEdits)}</b> edits per user (<b>${ratioFmt(ea.multipleOfOverallAvg)}</b> its overall average). Their recorded active-day productivity is <b>${f1(ee.panelEditsPerDay)}</b> vs <b>${f1(ea.panelEditsPerDay)}</b> edits per recorded active day, and active-hour productivity is <b>${f1(ee.panelEditsPerHour)}</b> vs <b>${f1(ea.panelEditsPerHour)}</b> edits per recorded active hour (English vs Arabic).</p></div>
      <div class="mt14">${secondary}</div>`,
      'top-editors');
  }

  function renderMonthlyTop(ctx) {
    const e = ctx.dE, a = ctx.dA;
    const mlE = monthlyLeaderboardData(ctx.en), mlA = monthlyLeaderboardData(ctx.ar);
    const avgTop10E = mlE.rows.length ? mlE.rows.reduce((s, r) => s + r.top10Share, 0) / mlE.rows.length : 0;
    const avgTop10A = mlA.rows.length ? mlA.rows.reduce((s, r) => s + r.top10Share, 0) / mlA.rows.length : 0;
    const avgCreE = mlE.rows.length ? mlE.rows.reduce((s, r) => s + r.top10CreShare, 0) / mlE.rows.length : 0;
    const avgCreA = mlA.rows.length ? mlA.rows.reduce((s, r) => s + r.top10CreShare, 0) / mlA.rows.length : 0;
    const cards = statGrid([
      statCard('Average monthly top-10 share of edits', `${pct(avgTop10E, 2)} EN · ${pct(avgTop10A, 2)} AR`, 'Mean of the 12 monthly top-10 edit shares', 'gold'),
      statCard('Average monthly top-10 share of new articles', `${pct(avgCreE, 2)} EN · ${pct(avgCreA, 2)} AR`, 'Mean of the 12 monthly top-10 non-redirect creation shares', 'teal'),
      statCard('Distinct monthly #1 editors', `${mlE.distinctLeaders} EN · ${mlA.distinctLeaders} AR`, 'Different users who led a month by edits', 'blue'),
      statCard('Distinct editors in monthly top-10 slots', `${mlE.distinctEditors} EN · ${mlA.distinctEditors} AR`, `Across 12 months × 10 slots = ${mlE.totalSlots} slots`, 'purple'),
      statCard('Distinct monthly #1 creators', `${mlE.distinctCreLeaders} EN · ${mlA.distinctCreLeaders} AR`, 'Different users who led a month by non-redirect creations', 'green'),
      statCard('Distinct creators in monthly top-10 slots', `${mlE.distinctCreators} EN · ${mlA.distinctCreators} AR`, `Across 12 months × 10 creation slots`, 'pink')
    ]);
    const labels = mlE.rows.map((r) => monthLabelShort(r.ym, r.label));
    const seriesPct = (enKey, arKey) => [
      { name: 'English Wikipedia', values: mlE.rows.map((r) => num(r[enKey]) * 100), color: COL_EN, fill: false },
      { name: 'Arabic Wikipedia', values: mlA.rows.map((r) => num(r[arKey]) * 100), color: COL_AR, fill: false }
    ];
    const charts = chartGrid([
      lineBox('Monthly top-10 share of edits', 'Edits by the month’s top 10 editors ÷ all month edits', seriesPct('top10Share', 'top10Share'), labels, { fmtY: (v) => f1(v) + '%', aria: 'monthly top-10 edit share' }),
      lineBox('Monthly top-1 share of edits', 'Edits by the month’s top editor ÷ all month edits', seriesPct('leaderShare', 'leaderShare'), labels, { fmtY: (v) => f1(v) + '%', aria: 'monthly top-1 edit share' }),
      lineBox('Monthly top-10 share of new articles', 'Non-redirect creations by the month’s top 10 creators ÷ all month creations', seriesPct('top10CreShare', 'top10CreShare'), labels, { fmtY: (v) => f1(v) + '%', aria: 'monthly top-10 creation share' }),
      lineBox('Monthly top-1 share of new articles', 'Non-redirect creations by the month’s top creator ÷ all month creations', seriesPct('creLeaderShare', 'creLeaderShare'), labels, { fmtY: (v) => f1(v) + '%', aria: 'monthly top creator share' })
    ], 2);
    const leaderRows = mlE.rows.map((r, i) => {
      const ar = mlA.rows[i] || {};
      const eL = r.leader ? `${esc(r.leader.username)} (${f0(r.leader.edits)})` : '—';
      const aL = ar.leader ? `${esc(ar.leader.username)} (${f0(ar.leader.edits)})` : '—';
      return [
        `<a href="month-${r.ym}.html">${esc(r.label)}</a> · <a href="arwiki/month-${r.ym}.html">AR</a>`,
        eL, h(pct(r.leaderShare, 2)), h(pct(r.top10Share, 2)),
        aL, h(pct(ar.leaderShare || 0, 2)), h(pct(ar.top10Share || 0, 2))
      ];
    });
    const leaderTable = tableBox([
      'Month (EN · AR pages)', 'English top editor (edits)', { label: 'EN top-1 share', num: true }, { label: 'EN top-10 share', num: true },
      'Arabic top editor (edits)', { label: 'AR top-1 share', num: true }, { label: 'AR top-10 share', num: true }
    ], leaderRows);
    const recurringTable = (D, list, title, sub, metricLabel) => {
      const rows = list.map((u, i) => [
        c(`<span class="rank">${i + 1}</span>`),
        userAnchor(u),
        c(groupBadgeFor(D, u.group)),
        h(f0(u.months)),
        h(metricLabel === 'Edits' ? f0(u.sum) : f0(u.sum)),
        h(f0(u.wins)),
        h(f0(u.bestRank))
      ]);
      return chartCard(title, sub, tableBox([
        '#', 'User', 'Group', { label: 'Months in monthly top 10', num: true }, { label: `${metricLabel} in top-10 months`, num: true }, { label: '#1 monthly finishes', num: true }, { label: 'Best monthly rank', num: true }
      ], rows));
    };
    const recurringGrid = chartGrid([
      recurringTable(ctx.en, mlE.recurringEdits, 'Recurring top editors — English Wikipedia', 'Most months appearing in monthly top-10 by edits', 'Edits'),
      recurringTable(ctx.ar, mlA.recurringEdits, 'Recurring top editors — Arabic Wikipedia', 'Most months appearing in monthly top-10 by edits', 'Edits'),
      recurringTable(ctx.en, mlE.recurringCre, 'Recurring top creators — English Wikipedia', 'Most months appearing in monthly top-10 by non-redirect creations', 'Creations'),
      recurringTable(ctx.ar, mlA.recurringCre, 'Recurring top creators — Arabic Wikipedia', 'Most months appearing in monthly top-10 by non-redirect creations', 'Creations')
    ], 2);
    const topLeaderE = mlE.recurringEdits[0], topLeaderA = mlA.recurringEdits[0];
    return section('Monthly leaders & recurring top users',
      'Monthly leaderboard stability and turnover: does the same small group dominate every month, or does leadership rotate? Monthly top-10 lists are separate from yearly totals; the “sum in top-10 months” column is only the sum of values in months when that user reached the top 10, not their full annual total. December is partial, so its shares and leaders refer to the loaded December days only.',
      `${cards}
      <div class="mt14">${charts}</div>
      <div class="mt14">${leaderTable}</div>
      <div class="panel cs-callout mt14"><p><b>Turnover reading.</b> Across 12 monthly top-10 edit lists, <b>${mlE.distinctEditors}</b> distinct editors appear for English Wikipedia (${mlE.totalSlots} slots) and <b>${mlA.distinctEditors}</b> for Arabic Wikipedia. The number of different monthly #1 editors is <b>${mlE.distinctLeaders}</b> (English) and <b>${mlA.distinctLeaders}</b> (Arabic). The most frequently recurring top-10 editor is <b>${topLeaderE ? esc(topLeaderE.username) : '—'}</b> on English Wikipedia (${topLeaderE ? topLeaderE.months : 0} months, ${topLeaderE ? topLeaderE.wins : 0} monthly #1 finishes) and <b>${topLeaderA ? esc(topLeaderA.username) : '—'}</b> on Arabic Wikipedia (${topLeaderA ? topLeaderA.months : 0} months, ${topLeaderA ? topLeaderA.wins : 0} monthly #1 finishes).</p></div>
      <div class="mt14">${recurringGrid}</div>`,
      'monthly-top');
  }

  function renderTopArticles(ctx) {
    const aE = topArticlesData(ctx.en), aA = topArticlesData(ctx.ar);
    const topRecE = aE.recurring[0] || null;
    const topRecA = aA.recurring[0] || null;
    const topSingleE = aE.single[0] || null;
    const topSingleA = aA.single[0] || null;
    const cards = statGrid([
      statCard('Distinct pages in monthly top-20 lists', `${f0(aE.distinctPages)} EN · ${f0(aA.distinctPages)} AR`, `Across ${aE.totalEntries} English and ${aA.totalEntries} Arabic top-20 entries`, 'gold'),
      statCard('Average top-20 share of monthly edits', `${pct(aE.avgTop20Share, 2)} EN · ${pct(aA.avgTop20Share, 2)} AR`, 'Monthly sum of top-20 article edits ÷ all month edits, averaged', 'teal'),
      statCard('Peak monthly top-20 share of edits', `${pct(aE.maxShare, 2)} EN · ${pct(aA.maxShare, 2)} AR`, `Lowest month: ${pct(aE.minShare, 2)} EN · ${pct(aA.minShare, 2)} AR`, 'blue'),
      statCard('Most recurring top-20 page — English', topRecE ? `${topRecE.months} months` : '—', topRecE ? `${topRecE.title} · ${f0(topRecE.editsSum)} top-20-month edits` : '', 'purple', topRecE ? topRecE.title : ''),
      statCard('Most recurring top-20 page — Arabic', topRecA ? `${topRecA.months} months` : '—', topRecA ? `${topRecA.title} · ${f0(topRecA.editsSum)} top-20-month edits` : '', 'green', topRecA ? topRecA.title : ''),
      statCard('Largest single-month top-article edit count', `${compact(topSingleE ? topSingleE.edits : 0)} EN · ${compact(topSingleA ? topSingleA.edits : 0)} AR`, `EN ${topSingleE ? topSingleE.title : '—'} (${topSingleE ? topSingleE.monthLabel : ''}) · AR ${topSingleA ? topSingleA.title : '—'} (${topSingleA ? topSingleA.monthLabel : ''})`, 'pink')
    ]);
    const labels = aE.months.map((ym) => monthLabelShort(ym, (ctx.en.months[ym].summary || {}).label));
    const shareChart = lineBox('Monthly share of edits going to the top-20 articles', 'Edits in the month’s top 20 articles ÷ all namespace 0 edits that month', [
      { name: 'English Wikipedia', values: aE.monthShares.map((x) => x.share * 100), color: COL_EN, fill: true },
      { name: 'Arabic Wikipedia', values: aA.monthShares.map((x) => x.share * 100), color: COL_AR, fill: true }
    ], labels, { fmtY: (v) => f1(v) + '%', aria: 'monthly top-20 article edit share' });
    const recurringTable = (data, title, sub) => {
      const rows = data.recurring.map((p, i) => [
        c(`<span class="rank">${i + 1}</span>`),
        p.url ? `<a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.title)}</a>` : esc(p.title),
        h(f0(p.months)),
        h(f0(p.editsSum)),
        h(f0(p.bestEdits)),
        c(esc(p.bestMonthLabel || p.bestMonth)),
        h(bytes(p.addedSum)),
        h(signedBytes(p.netSum)),
        h(f0(p.maxEditors))
      ]);
      return chartCard(title, sub, tableBox([
        '#', 'Article', { label: 'Months in top 20', num: true }, { label: 'Edits in top-20 months', num: true },
        { label: 'Best month edits', num: true }, 'Best month', { label: 'Bytes added in top-20 months', num: true },
        { label: 'Net bytes in top-20 months', num: true }, { label: 'Max monthly editors', num: true }
      ], rows));
    };
    const recurringGrid = chartGrid([
      recurringTable(aE, 'Most recurring top-20 articles — English Wikipedia', 'Ranked by months appearing in monthly top-20 article lists, then summed edits in those months'),
      recurringTable(aA, 'Most recurring top-20 articles — Arabic Wikipedia', 'Ranked by months appearing in monthly top-20 article lists, then summed edits in those months')
    ], 1);
    const singleTable = (data, prefix, title, sub) => {
      const rows = data.single.map((x, i) => [
        c(`<span class="rank">${i + 1}</span>`),
        x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title)}</a>` : esc(x.title),
        c(`<a href="${prefix}month-${esc(x.ym)}.html">${esc(x.monthLabel)}</a>`),
        h(f0(x.edits)),
        h(f0(x.editors)),
        h(bytes(x.added)),
        h(signedBytes(x.net))
      ]);
      return chartCard(title, sub, tableBox([
        '#', 'Article', 'Month', { label: 'Edits in month', num: true }, { label: 'Editors in month', num: true },
        { label: 'Bytes added', num: true }, { label: 'Net bytes', num: true }
      ], rows));
    };
    const singleGrid = chartGrid([
      singleTable(aE, '', 'Largest single-month top-article edit counts — English Wikipedia', 'Highest monthly edit counts among pages that entered that month’s top-20 list'),
      singleTable(aA, 'arwiki/', 'Largest single-month top-article edit counts — Arabic Wikipedia', 'Highest monthly edit counts among pages that entered that month’s top-20 list')
    ], 1);
    return section('Top edited articles — where article edits concentrate',
      'Top-20 monthly article lists are aggregated across the year to identify pages that repeatedly receive the most namespace 0 edits. Sums here are lower bounds on annual page activity: a page’s edits are only included for months in which it appears in that month’s top-20 list. Article-level ranks therefore complement the monthly <a href="month-2026-01.html">month pages</a> and top-article tables.',
      `${cards}
      <div class="mt14">${shareChart}</div>
      <div class="mt14">${recurringGrid}</div>
      <div class="panel cs-note mt14"><p><b>Article concentration reading.</b> Across 12 months, <b>${f0(aE.distinctPages)}</b> distinct English articles and <b>${f0(aA.distinctPages)}</b> distinct Arabic articles appeared at least once in a monthly top-20 list. The top-20 articles capture on average <b>${pct(aE.avgTop20Share, 2)}</b> of all English namespace 0 edits in a month and <b>${pct(aA.avgTop20Share, 2)}</b> of Arabic edits, ranging from <b>${pct(aE.minShare, 2)}</b> to <b>${pct(aE.maxShare, 2)}</b> in English and from <b>${pct(aA.minShare, 2)}</b> to <b>${pct(aA.maxShare, 2)}</b> in Arabic. The most persistent top-20 page is <b>${topRecE ? esc(topRecE.title) : '—'}</b> in English Wikipedia (${topRecE ? topRecE.months : 0} months) and <b>${topRecA ? esc(topRecA.title) : '—'}</b> in Arabic Wikipedia (${topRecA ? topRecA.months : 0} months).</p></div>
      <div class="mt14">${singleGrid}</div>`,
      'top-articles');
  }

  function renderGroupDistributions(ctx) {
    const gE = groupDistData(ctx.en), gA = groupDistData(ctx.ar);
    const defs = groupDefs();
    const rows = [];
    defs.forEach((def) => {
      const eg = gE[def.key], ag = gA[def.key];
      if (!eg && !ag) return;
      const eDist = eg ? eg.editsDist : {}, aDist = ag ? ag.editsDist : {};
      const eCre = eg ? eg.creDist : {}, aCre = ag ? ag.creDist : {};
      rows.push([
        `<b>${esc(def.label)}</b>`,
        eg ? h(f0(eg.users)) : '—',
        eg ? h(f1(eDist.median || 0)) : '—', eg ? h(f2(eDist.mean || 0)) : '—', eg ? h(f1(eDist.p90 || 0)) : '—', eg ? h(f0(eDist.max || 0)) : '—',
        eg ? h(f1(eCre.median || 0)) : '—',
        ag ? h(f0(ag.users)) : '—',
        ag ? h(f1(aDist.median || 0)) : '—', ag ? h(f2(aDist.mean || 0)) : '—', ag ? h(f1(aDist.p90 || 0)) : '—', ag ? h(f0(aDist.max || 0)) : '—',
        ag ? h(f1(aCre.median || 0)) : '—'
      ]);
    });
    const table = tableBox([
      'Group', { label: 'EN users', num: true }, { label: 'EN median edits', num: true }, { label: 'EN mean edits', num: true }, { label: 'EN p90 edits', num: true }, { label: 'EN max edits', num: true }, { label: 'EN median new', num: true },
      { label: 'AR users', num: true }, { label: 'AR median edits', num: true }, { label: 'AR mean edits', num: true }, { label: 'AR p90 edits', num: true }, { label: 'AR max edits', num: true }, { label: 'AR median new', num: true }
    ], rows);
    const cats = defs.filter((d) => gE[d.key] || gA[d.key]).map((d) => d.label);
    const mediansE = defs.filter((d) => gE[d.key] || gA[d.key]).map((d) => gE[d.key] ? num(gE[d.key].editsDist.median) : 0);
    const mediansA = defs.filter((d) => gE[d.key] || gA[d.key]).map((d) => gA[d.key] ? num(gA[d.key].editsDist.median) : 0);
    const p90E = defs.filter((d) => gE[d.key] || gA[d.key]).map((d) => gE[d.key] ? num(gE[d.key].editsDist.p90) : 0);
    const p90A = defs.filter((d) => gE[d.key] || gA[d.key]).map((d) => gA[d.key] ? num(gA[d.key].editsDist.p90) : 0);
    const addedMedE = defs.filter((d) => gE[d.key] || gA[d.key]).map((d) => gE[d.key] ? num(gE[d.key].addedDist.median) : 0);
    const addedMedA = defs.filter((d) => gE[d.key] || gA[d.key]).map((d) => gA[d.key] ? num(gA[d.key].addedDist.median) : 0);
    const charts = chartGrid([
      groupedHorizontalBox('Median edits per active user by group', 'User-level median within each exclusive primary tier', cats, [
        { name: 'English Wikipedia', color: COL_EN, values: mediansE, fmt: f1 },
        { name: 'Arabic Wikipedia', color: COL_AR, values: mediansA, fmt: f1 }
      ]),
      groupedHorizontalBox('P90 edits per active user by group', '90th percentile of user-level edits within each tier', cats, [
        { name: 'English Wikipedia', color: COL_EN, values: p90E, fmt: f1 },
        { name: 'Arabic Wikipedia', color: COL_AR, values: p90A, fmt: f1 }
      ]),
      groupedHorizontalBox('Median bytes added per active user by group', 'Median user-level positive byte delta within each tier', cats, [
        { name: 'English Wikipedia', color: COL_EN, values: addedMedE, fmt: bytes },
        { name: 'Arabic Wikipedia', color: COL_AR, values: addedMedA, fmt: bytes }
      ])
    ], 1);
    const topSkewE = (defs.map((d) => ({ def: d, g: gE[d.key] })).filter((x) => x.g && num(x.g.editsDist.median) > 0).sort((a, b) => div(b.g.editsDist.mean, b.g.editsDist.median) - div(a.g.editsDist.mean, a.g.editsDist.median))[0]);
    const anonE = gE.anonymous, anonA = gA.anonymous;
    return section('Within-group inequality & user-level distributions',
      'Group averages hide skewed user-level activity. These distributions show how a typical active account behaves (median), how the upper tail behaves (P90 and maximum), and how far the mean is pulled by power users. Groups are exclusive primary tiers; “Extended-confirmed / Editor” combines the available tier for display.',
      `${table}
      <div class="mt14">${charts}</div>
      <div class="panel cs-note mt14"><p><b>Heavy-tail reading.</b> In both projects, anonymous/temporary editors have a median of <b>${anonE ? f1(anonE.editsDist.median || 0) : 0}</b> (English) and <b>${anonA ? f1(anonA.editsDist.median || 0) : 0}</b> (Arabic) edits per active account while their means are <b>${anonE ? f2(anonE.editsDist.mean || 0) : 0}</b> and <b>${anonA ? f2(anonA.editsDist.mean || 0) : 0}</b>, respectively. The mean-to-median ratio is highest in <b>${topSkewE ? esc(topSkewE.def.label) : '—'}</b> on English Wikipedia (${topSkewE && num(topSkewE.g.editsDist.median) ? ratioFmt(div(topSkewE.g.editsDist.mean, topSkewE.g.editsDist.median)) : '—'}), showing how strongly a small upper tail pulls the average. P90 and max values make the same point: the top 10% of editors are not a small rounding detail, they are a structurally different part of the distribution.</p></div>`,
      'group-dist');
  }

  function renderCorrelations(ctx) {
    const cE = correlationData(ctx.en), cA = correlationData(ctx.ar);
    const labels = {
      active_edits: 'Active users ↔ edits',
      active_creations: 'Active users ↔ new articles',
      active_added: 'Active users ↔ bytes added',
      edits_added: 'Edits ↔ bytes added',
      edits_size: 'Edits ↔ mean article length',
      creations_added: 'New articles ↔ bytes added'
    };
    const rows = cE.map((x, i) => {
      const y = cA[i];
      return [
        `<b>${esc(labels[x.key] || x.key)}</b>`,
        h(f2(x.r)), h(f2(y ? y.r : 0)),
        h(f2(Math.abs((y ? y.r : 0) - x.r))),
        h(f2(x.r * x.r)), h(f2((y ? y.r : 0) * (y ? y.r : 0)))
      ];
    });
    const corrTable = tableBox([
      'Monthly pair (12 months)', { label: 'English r', num: true }, { label: 'Arabic r', num: true },
      { label: '|AR − EN|', num: true }, { label: 'English R²', num: true }, { label: 'Arabic R²', num: true }
    ], rows);
    const rE = robustnessData(ctx.en), rA = robustnessData(ctx.ar);
    const metricDefs = [
      ['edits', 'Edits (sum of monthly summaries)', f0],
      ['editsPerUserMonth', 'Edits per monthly active user-month', f2],
      ['crePerUserMonth', 'New articles per monthly active user-month', f3],
      ['addedPerUserMonth', 'Bytes added per monthly active user-month', bytes],
      ['meanLength', 'Weighted mean article length (bytes)', (v) => f1(v) + ' B'],
      ['crePer1kEdits', 'New articles per 1,000 edits', f1]
    ];
    const robRows = metricDefs.map(([key, label, fmt]) => {
      const fe = rE.fullMetrics[key], fa = rA.fullMetrics[key];
      const ne = rE.noDecMetrics[key], na = rA.noDecMetrics[key];
      const fullRatio = div(fa, fe), noDecRatio = div(na, ne);
      const change = div(noDecRatio - fullRatio, fullRatio);
      return [
        `<b>${esc(label)}</b>`,
        h(fmt(fe)), h(fmt(fa)), h(ratioCell(fullRatio)),
        h(fmt(ne)), h(fmt(na)), h(ratioCell(noDecRatio)),
        h(`${change >= 0 ? '+' : ''}${f1(change * 100)}%`)
      ];
    });
    const robTable = tableBox([
      'Metric', { label: 'Full EN', num: true }, { label: 'Full AR', num: true }, { label: 'Full AR ÷ EN', num: true },
      { label: 'Jan–Nov EN', num: true }, { label: 'Jan–Nov AR', num: true }, { label: 'Jan–Nov AR ÷ EN', num: true }, { label: 'Change in AR ÷ EN', num: true }
    ], robRows);
    const robChartCats = ['Edits per user-month', 'New articles per user-month', 'Bytes added per user-month', 'Mean article length', 'New articles per 1k edits'];
    const robChartKeys = ['editsPerUserMonth', 'crePerUserMonth', 'addedPerUserMonth', 'meanLength', 'crePer1kEdits'];
    const fullVals = robChartKeys.map((k) => div(rA.fullMetrics[k], rE.fullMetrics[k]));
    const noDecVals = robChartKeys.map((k) => div(rA.noDecMetrics[k], rE.noDecMetrics[k]));
    const robChart = groupedHorizontalBox('Robustness: AR ÷ EN ratios with and without December', 'Same-population-free scale-free ratios; full = sum of 12 monthly summaries, Jan–Nov = excluding the partial December month', robChartCats, [
      { name: 'Full 2026 (monthly-sum basis)', color: COL_AR, values: fullVals, fmt: ratioFmt },
      { name: 'January–November only', color: COL_EN, values: noDecVals, fmt: ratioFmt }
    ]);
    const maxChangeRow = robRows.map((r, i) => ({ i, label: metricDefs[i][1], change: Math.abs(div(rA.noDecMetrics[metricDefs[i][0]], rE.noDecMetrics[metricDefs[i][0]]) / div(rA.fullMetrics[metricDefs[i][0]], rE.fullMetrics[metricDefs[i][0]]) - 1) })).sort((a, b) => b.change - a.change)[0];
    const strongestE = cE.slice().sort((a, b) => Math.abs(b.r) - Math.abs(a.r))[0];
    const weakestE = cE.slice().sort((a, b) => Math.abs(a.r) - Math.abs(b.r))[0];
    return section('Monthly correlations & robustness checks',
      'Exploratory statistical appendix: Pearson correlations across 12 monthly observations (descriptive, not causal; n = 12 is small and monthly series can share trends), followed by a robustness check excluding the partial December month.',
      `${chartCard('Pearson correlations between monthly series', 'r across 12 months; R² is the squared correlation. Strong correlations can reflect shared seasonality or scale trends, not proof of causation.', corrTable)}
      <div class="mt14">${robChart}</div>
      <div class="mt14">${chartCard('Robustness table — full 2026 vs January–November only', 'Monthly-sum basis (sum of monthly summaries; may differ slightly from annual year_stats rollup). AR ÷ EN ratios show whether excluding the partial December month changes the scale-free conclusion.', robTable)}</div>
      <div class="panel cs-note mt14"><p><b>What the checks say.</b> The strongest English correlation is <b>${strongestE ? esc(labels[strongestE.key] || strongestE.key) : '—'}</b> (r = <b>${strongestE ? f2(strongestE.r) : '—'}</b>), while the weakest is <b>${weakestE ? esc(labels[weakestE.key] || weakestE.key) : '—'}</b> (r = <b>${weakestE ? f2(weakestE.r) : '—'}</b>). Removing December changes the AR ÷ EN ratio the most for <b>${esc(maxChangeRow.label)}</b> (${f1(maxChangeRow.change * 100)}% difference), but the sign and broad interpretation of every metric remain consistent: Arabic Wikipedia’s per-user-month creation, bytes added and editing intensity remain higher than English Wikipedia’s, while English article length remains longer. This supports treating the headline scale-free findings as robust to the partial-month boundary.</p></div>`,
      'correlations');
  }

  function renderNamespaces(ctx) {
    const nE = namespacesData(ctx.en), nA = namespacesData(ctx.ar);
    const keys = Array.from(new Set([...Object.keys(nE.map), ...Object.keys(nA.map)]));
    const order = ['articles', 'talk', 'user', 'user_talk', 'project', 'file', 'template', 'help', 'category', 'portal', 'draft', 'module'];
    const sortedKeys = keys.sort((a, b) => {
      const ia = order.indexOf(a), ib = order.indexOf(b);
      if (ia !== -1 || ib !== -1) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      return (num(nA.map[b]?.edits) + num(nE.map[b]?.edits)) - (num(nA.map[a]?.edits) + num(nE.map[a]?.edits));
    }).slice(0, 12);
    const labelOf = (key) => (nE.map[key] || nA.map[key] || {}).label || key;
    const rows = sortedKeys.map((key) => {
      const e = nE.map[key], a = nA.map[key];
      return [
        `<b>${esc(labelOf(key))}</b>`,
        e ? h(f0(e.edits)) : '—', e ? h(pct(e.share, 2)) : '—',
        a ? h(f0(a.edits)) : '—', a ? h(pct(a.share, 2)) : '—'
      ];
    });
    const table = tableBox(['Namespace', { label: 'English edits', num: true }, { label: 'English share of all namespace edits', num: true }, { label: 'Arabic edits', num: true }, { label: 'Arabic share of all namespace edits', num: true }], rows);
    const cats = sortedKeys.map(labelOf);
    const sharesE = sortedKeys.map((key) => nE.map[key] ? nE.map[key].share * 100 : 0);
    const sharesA = sortedKeys.map((key) => nA.map[key] ? nA.map[key].share * 100 : 0);
    const chart = groupedHorizontalBox('Namespace composition of all revisions', 'Share of all namespace revisions (including namespaces outside 0); core statistics in this case study remain namespace 0 only', cats, [
      { name: 'English Wikipedia', color: COL_EN, values: sharesE, fmt: (v) => f2(v) + '%' },
      { name: 'Arabic Wikipedia', color: COL_AR, values: sharesA, fmt: (v) => f2(v) + '%' }
    ]);
    const artE = nE.map.articles || { share: 0 }, artA = nA.map.articles || { share: 0 };
    const talkE = nE.map.talk || { share: 0 }, talkA = nA.map.talk || { share: 0 };
    const userE = nE.map.user || { share: 0 }, userA = nA.map.user || { share: 0 };
    return section('Namespace footprint — informational context',
      'Core statistics in this case study are namespace 0 (articles) only. This section uses the separate namespace breakdown to contextualize article work relative to talk, user, project, file and template namespaces; it does not alter any earlier metric.',
      `${table}
      <div class="mt14">${chart}</div>
      <div class="panel cs-note mt14"><p><b>Namespace context.</b> Articles (namespace 0) account for <b>${pct(artE.share, 2)}</b> of all namespace revisions on English Wikipedia and <b>${pct(artA.share, 2)}</b> on Arabic Wikipedia in this dataset. Article talk accounts for <b>${pct(talkE.share, 2)}</b> (EN) and <b>${pct(talkA.share, 2)}</b> (AR); user pages account for <b>${pct(userE.share, 2)}</b> (EN) and <b>${pct(userA.share, 2)}</b> (AR). Namespace composition is contextual only: the case study’s comparisons remain article-namespace comparisons.</p></div>`,
      'namespaces');
  }

  function creatorProfileData(D) {
    const list = ((D.top_users['2026'] || {}).by_creations || []).slice(0, 10);
    const s = D.year.summary;
    const total = nr(s);
    const totalAll = num(s.creations);
    const sumCre = list.reduce((a, u) => a + num(u.creations), 0);
    const sumAll = list.reduce((a, u) => a + num(u.creations_all), 0);
    const sumDays = list.reduce((a, u) => a + num(u.active_days), 0);
    const sumEdits = list.reduce((a, u) => a + num(u.edits), 0);
    let gapWeighted = 0, gapCount = 0, sameWeighted = 0, sameCount = 0;
    list.forEach((u) => {
      const gc = num(u.gap_count);
      if (gc) {
        gapCount += gc;
        gapWeighted += num(u.avg_gap_minutes) * gc;
        sameCount += gc;
        sameWeighted += num(u.same_day_gap_minutes) * gc;
      }
    });
    const allList = ((D.top_users['2026'] || {}).by_creations_all || []).slice(0, 10);
    return {
      list, allList, total, totalAll, sumCre, sumAll, sumDays, sumEdits,
      share: div(sumCre, total), shareAll: div(sumAll, totalAll),
      top1: list[0] || null, top1Share: div(list[0] ? list[0].creations : 0, total),
      avgCre: div(sumCre, list.length || 1),
      multipleOfOverallCreatorAvg: div(div(sumCre, list.length || 1), div(total, num(s.creators))),
      sumCrePerDay: div(sumCre, sumDays),
      gapAvg: gapCount ? gapWeighted / gapCount : 0,
      sameGapAvg: sameCount ? sameWeighted / sameCount : 0,
      gapCount
    };
  }

  function participationData(D) {
    const groups = D.year.groups || [];
    const sumHist = (field, len) => {
      const arr = Array(len).fill(0);
      groups.forEach((g) => { (g[field] || []).forEach((v, i) => { if (i < len) arr[i] += num(v); }); });
      return arr;
    };
    const edits = sumHist('hist_edits', 7);
    const creations = sumHist('hist_creations', 6);
    const added = sumHist('hist_added', 6);
    const sum = (arr) => arr.reduce((a, b) => a + b, 0);
    const editsTotal = sum(edits), creTotal = sum(creations), addTotal = sum(added);
    return {
      edits, creations, added,
      editsTotal, creTotal, addTotal,
      editShares: edits.map((v) => div(v, editsTotal) * 100),
      creationShares: creations.map((v) => div(v, creTotal) * 100),
      addedShares: added.map((v) => div(v, addTotal) * 100)
    };
  }

  function renderGuide(ctx) {
    const e = ctx.dE, a = ctx.dA, scale = ctx.activeRatio;
    const cards = [
      ['What is being compared?', `This case study compares <b>English Wikipedia (enwiki)</b> and <b>Arabic Wikipedia (arwiki)</b> for the 2026 year to date (${esc(ctx.en.meta.latest_date || '')} in this snapshot, ${f0(ctx.en.meta.days_covered || 361)} loaded days). Core metrics count only <b>namespace 0 — articles</b>: revisions to article pages, distinct articles edited, new articles created, and bytes added or removed in those article edits. Other namespaces appear only in the separate namespace-context section. Everything uses <b>UTC</b>. Hover the <span class="help">?</span> icon on any statistic card for its definition.`],
      ['What is an “active user”?', `An active user is a distinct account or actor with at least one namespace 0 edit during the period. In this snapshot there are <b>${f0(e.active)}</b> active users on English Wikipedia and <b>${f0(a.active)}</b> on Arabic Wikipedia. It is <b>not</b> the number of registered accounts, not the number of readers, and not a measure of community membership or retention. Anonymous and temporary accounts count as active users when they edit; bots are excluded by default and can be included with the header switch.`],
      ['Why raw totals mislead', `English Wikipedia has <b>${ratioFmt(scale)}</b> times as many active users as Arabic Wikipedia. A large project naturally produces larger raw totals: English Wikipedia has <b>${f0(e.edits)}</b> edits versus <b>${f0(a.edits)}</b> on Arabic Wikipedia. If you stop there, you have measured project size more than editor behaviour. That is why this study reports both raw totals and normalized numbers side by side.`],
      ['How to read “per 100,000 active users”', `Dividing by active users puts both projects on the same demographic scale. English Wikipedia has <b>${f0(div(e.edits, e.active) * 100000)}</b> edits per 100,000 active users; Arabic Wikipedia has <b>${f0(div(a.edits, a.active) * 100000)}</b> edits per 100,000 active users. Equivalently, an average English active user made <b>${f2(e.editsPerUser)}</b> edits and an average Arabic active user made <b>${f2(a.editsPerUser)}</b> edits. The ratio is <b>${ratioFmt(div(a.editsPerUser, e.editsPerUser))}</b> in Arabic Wikipedia’s favour on this measure.`],
      ['The equal-user-base thought experiment', `Think of it this way: Arabic Wikipedia has <b>${f0(a.active)}</b> active users; English Wikipedia has <b>${f0(e.active)}</b>. If Arabic Wikipedia had English Wikipedia’s active-user base (${f2(scale)} times larger) and its current per-user rates continued, its 2026 output would imply about <b>${compact(a.edits * scale)} edits</b>, <b>${compact(a.n * scale)} non-redirect new articles</b> and <b>${bytes(a.added * scale)} added</b>. In the other direction, English Wikipedia’s raw totals divided by ${f2(scale)} describe what its observed rates imply at Arabic Wikipedia’s active-user base: about <b>${compact(e.edits / scale)} edits</b> and <b>${compact(e.n / scale)} new articles</b>. This is linear arithmetic for comparability, not a forecast or a causal model.`],
      ['What “site size” means here', `The dataset does not contain the total number of articles or the size of an XML dump. Instead, it contains <b>distinct namespace 0 articles edited in 2026</b>: <b>${f0(e.pages)}</b> on English Wikipedia and <b>${f0(a.pages)}</b> on Arabic Wikipedia in this snapshot. We treat this as the <i>observed 2026 content footprint</i>, and also divide metrics by it (for example, edits per 1,000 articles edited). Mean article length after edits is shown in bytes. A longer or more heavily edited article is not automatically better; content quality is not measured here.`],
      ['How groups and top users are treated', `For group analysis, every account is placed in exactly one primary tier (the highest role it holds) so group averages do not double-count multi-rights accounts. Individual usernames appear only in leaderboard and top-user sections — top 10 by yearly edits, bytes, active days and creations, monthly top-10 lists, and top-20 edited articles. The group pages and the rest of the study report aggregates and distributions. Pro-rata leaderboards help answer “how concentrated is the work?”, not “who is the most valuable editor?”.`],
      ['How bots are handled', `By default, bot accounts are excluded from every page. A bot is any account in a <code>bot</code> or <code>flow-bot</code> group, or any account whose username contains <code>bot</code> or <code>بوت</code> (case-insensitive), even without a bot flag. The header switch flips all pages and this study between bot-excluded and all-accounts datasets. Bot inclusion is a sensitivity analysis, not a footnote: in the all-accounts data bots account for <b>${pct(ctx.botShareAll.en.edits, 2)}</b> of English edits and <b>${pct(ctx.botShareAll.ar.edits, 2)}</b> of Arabic edits.`],
      ['What the numbers cannot tell you', `This is editing activity in namespace 0 for one year-to-date snapshot. It contains no pageviews, readership, article-quality scores, editor retention, reversion rates or demographic information. Correlations across 12 months are descriptive and small-sample. Ratios are ratios of aggregates, not claims about every individual account. Higher is not automatically better: projects differ in size, language, community norms, automation and content stage. Read the limitations and robustness sections before drawing broad conclusions.`]
    ];
    const map = [
      ['Is one project bigger in total activity?', '#headline', 'Headline comparison — raw volumes'],
      ['Who contributes more per active editor?', '#intensity', 'Intensity, efficiency & scale-free metrics'],
      ['How many new articles are created?', '#creations', 'Article creation dynamics'],
      ['Who are the top editors and creators?', '#top-editors', 'Top editors — deep profile and Top creators'],
      ['Which articles receive the most edits?', '#top-articles', 'Top edited articles'],
      ['Are bots driving the difference?', '#bots', 'Bot sensitivity — excluded vs included'],
      ['Are results stable and correlated?', '#correlations', 'Monthly correlations & robustness checks'],
      ['What are the caveats?', '#limitations', 'Limitations & threats to validity']
    ];
    return section('How to read this case study — plain-language guide',
      'A short orientation for readers who want the logic before the tables. Each section is self-contained, but this guide explains the denominators and conventions used anywhere in the study.',
      `<div class="cs-method-grid">${cards.map(([h, p]) => `<div class="panel cs-note"><h3>${esc(h)}</h3><p>${p}</p></div>`).join('')}</div>
      <div class="panel cs-callout mt14"><b>Quick reading map.</b> ${map.map(([q, href, label]) => `<a href="${href}">${esc(label)}</a>`).join(' · ')}</div>`,
      'guide');
  }

  function renderTopCreators(ctx) {
    const e = ctx.dE, a = ctx.dA;
    const ce = creatorProfileData(ctx.en), ca = creatorProfileData(ctx.ar);
    const cards = statGrid([
      statCard('Top-10 creators’ share of new articles', `${pct(ce.share, 2)} EN · ${pct(ca.share, 2)} AR`, `EN ${f0(ce.sumCre)} · AR ${f0(ca.sumCre)} non-redirect creations`, 'gold'),
      statCard('Top creator’s share of new articles', `${pct(ce.top1Share, 2)} EN · ${pct(ca.top1Share, 2)} AR`, `EN: ${ce.top1 ? ce.top1.username : '—'} · AR: ${ca.top1 ? ca.top1.username : '—'}`, 'teal'),
      statCard('Top-10 creators vs overall creator average', `${ratioFmt(ce.multipleOfOverallCreatorAvg)} EN · ${ratioFmt(ca.multipleOfOverallCreatorAvg)} AR`, 'Top-10 average creations per creator ÷ all creators’ average', 'blue'),
      statCard('Top-10 share of all new pages incl. redirects', `${pct(ce.shareAll, 2)} EN · ${pct(ca.shareAll, 2)} AR`, 'Top-10 creators’ total creations incl. redirects ÷ all new pages', 'purple'),
      statCard('Top-10 creations per recorded active day', `${f2(ce.sumCrePerDay)} EN · ${f2(ca.sumCrePerDay)} AR`, 'Sum of top-10 non-redirect creations ÷ sum of their active days', 'green'),
      statCard('Top-10 weighted average creation gap', `${f1(ce.gapAvg)} EN · ${f1(ca.gapAvg)} AR minutes`, `Same-day weighted average: ${f1(ce.sameGapAvg)} EN · ${f1(ca.sameGapAvg)} AR min`, 'pink')
    ]);
    const shareChart = groupedHorizontalBox('Top-10 creators versus all other creators', 'Share of annual non-redirect new articles', ['Top 10 creators', 'All other creators'], [
      { name: 'English Wikipedia', color: COL_EN, values: [ce.share * 100, (1 - ce.share) * 100], fmt: (v) => f2(v) + '%' },
      { name: 'Arabic Wikipedia', color: COL_AR, values: [ca.share * 100, (1 - ca.share) * 100], fmt: (v) => f2(v) + '%' }
    ]);
    const creatorTable = (D, cp, title, sub) => {
      const rows = cp.list.map((u, i) => [
        c(`<span class="rank">${i + 1}</span>`),
        userAnchor(u),
        c(groupBadgeFor(D, u.group)),
        h(f0(u.creations)),
        h(pct(div(u.creations, cp.total), 2)),
        h(f0(u.creations_all)),
        h(pct(div(num(u.creations_all) - num(u.creations), u.creations_all), 2)),
        h(f0(u.active_days)),
        h(f2(div(u.creations, u.active_days))),
        h(f0(u.active_hours)),
        h(f1(u.avg_gap_minutes) + ' min'),
        h(f1(u.same_day_gap_minutes) + ' min'),
        h(f0(u.edits)),
        h(f0(u.pages)),
        h(bytes(u.added)),
        h(f0(u.months_active || 0))
      ]);
      return chartCard(title, sub, tableBox([
        '#', 'Creator', 'Group', { label: 'Articles created (non-redirect)', num: true }, { label: 'Share of all new articles', num: true },
        { label: 'All creations incl. redirects', num: true }, { label: 'Own redirect share', num: true },
        { label: 'Active days', num: true }, { label: 'Creations / active day', num: true },
        { label: 'Active hours', num: true }, { label: 'Avg creation gap', num: true }, { label: 'Same-day gap', num: true },
        { label: 'Edits', num: true }, { label: 'Articles edited', num: true }, { label: 'Bytes added', num: true }, { label: 'Months active', num: true }
      ], rows));
    };
    const main = chartGrid([
      creatorTable(ctx.en, ce, 'Top 10 article creators — English Wikipedia', `${ctx.modeLabel} · ranked by non-redirect new articles in 2026`),
      creatorTable(ctx.ar, ca, 'Top 10 article creators — Arabic Wikipedia', `${ctx.modeLabel} · ranked by non-redirect new articles in 2026`)
    ], 1);
    const allTable = (D, cp, title, sub) => {
      const rows = cp.allList.map((u, i) => [
        c(`<span class="rank">${i + 1}</span>`),
        userAnchor(u),
        c(groupBadgeFor(D, u.group)),
        h(f0(u.creations_all)),
        h(f0(u.creations)),
        h(f0(num(u.creations_all) - num(u.creations))),
        h(pct(div(num(u.creations_all) - num(u.creations), u.creations_all), 2)),
        h(f0(u.edits)),
        h(bytes(u.added)),
        h(f0(u.active_days))
      ]);
      return chartCard(title, sub, tableBox([
        '#', 'Creator', 'Group', { label: 'New pages incl. redirects', num: true }, { label: 'Non-redirect articles', num: true },
        { label: 'Redirects created', num: true }, { label: 'Redirect share', num: true }, { label: 'Edits', num: true }, { label: 'Bytes added', num: true }, { label: 'Active days', num: true }
      ], rows));
    };
    const allTables = chartGrid([
      allTable(ctx.en, ce, 'Top 10 by new pages incl. redirects — English Wikipedia', 'Ranked on the separate by-creations-all leaderboard'),
      allTable(ctx.ar, ca, 'Top 10 by new pages incl. redirects — Arabic Wikipedia', 'Ranked on the separate by-creations-all leaderboard')
    ], 1);
    const redirectShareText = (cp) => pct(div(cp.sumAll - cp.sumCre, cp.sumAll), 2);
    return section('Top article creators — deep profile',
      'Article creation is one of the sharpest differences between the two projects. This section profiles the ten users with the most non-redirect new articles per wiki, including their redirect activity, creation pace and share of the annual total. Links to the full leaderboards: <a href="top-2026.html">English top users</a> and <a href="arwiki/top-2026.html">Arabic top users</a>.',
      `${cards}
      <div class="mt14">${chartGrid([shareChart], 1)}</div>
      <div class="mt14">${main}</div>
      <div class="panel cs-note mt14"><p><b>Creator concentration.</b> The top 10 creators account for <b>${pct(ce.share, 2)}</b> of all English non-redirect new articles and <b>${pct(ca.share, 2)}</b> of Arabic non-redirect new articles. Their top creator alone accounts for <b>${pct(ce.top1Share, 2)}</b> (English: ${ce.top1 ? esc(ce.top1.username) : '—'}) and <b>${pct(ca.top1Share, 2)}</b> (Arabic: ${ca.top1 ? esc(ca.top1.username) : '—'}). Top-10 creators’ redirect share of their own new pages is <b>${redirectShareText(ce)}</b> in English and <b>${redirectShareText(ca)}</b> in Arabic, compared with overall redirect shares of <b>${pct(e.redirectShare, 2)}</b> and <b>${pct(a.redirectShare, 2)}</b> across all creators. The top-10 panel averages <b>${ratioFmt(ce.multipleOfOverallCreatorAvg)}</b> (English) and <b>${ratioFmt(ca.multipleOfOverallCreatorAvg)}</b> (Arabic) times the average creations per creator across all creators.</p></div>
      <div class="mt14">${allTables}</div>`,
      'top-creators');
  }

  function renderProductivity(ctx) {
    const pE = participationData(ctx.en), pA = participationData(ctx.ar);
    const editLabels = ['1 edit', '2–4', '5–9', '10–49', '50–199', '200–999', '1,000+'];
    const creLabels = ['0 creations', '1', '2–4', '5–9', '10–49', '50+'];
    const addLabels = ['0 bytes', '1–999 B', '1K–10K B', '10K–100K B', '100K–1M B', '>1M B'];
    const pctSum = (arr, from) => arr.slice(from).reduce((a, b) => a + b, 0);
    const cards = statGrid([
      statCard('Active users with exactly 1 edit', `${pct(pE.editShares[0] / 100, 1)} EN · ${pct(pA.editShares[0] / 100, 1)} AR`, 'Bottom of the participation pyramid', 'gold'),
      statCard('Active users with 10+ edits', `${pct(pctSum(pE.editShares, 3) / 100, 1)} EN · ${pct(pctSum(pA.editShares, 3) / 100, 1)} AR`, 'Buckets: 10–49, 50–199, 200–999, 1,000+', 'teal'),
      statCard('Active users with 50+ edits', `${pct(pctSum(pE.editShares, 4) / 100, 1)} EN · ${pct(pctSum(pA.editShares, 4) / 100, 1)} AR`, 'Upper tail of editing frequency', 'blue'),
      statCard('Active users who created ≥1 article', `${pct((1 - pE.creationShares[0] / 100), 2)} EN · ${pct((1 - pA.creationShares[0] / 100), 2)} AR`, 'Share with at least one non-redirect creation', 'purple'),
      statCard('Active users adding ≥100K bytes', `${pct((pE.addedShares[4] + pE.addedShares[5]) / 100, 2)} EN · ${pct((pA.addedShares[4] + pA.addedShares[5]) / 100, 2)} AR`, 'Users in 100K–1M or >1M byte buckets', 'green'),
      statCard('Active users creating 10+ articles', `${pct((pE.creationShares[4] + pE.creationShares[5]) / 100, 2)} EN · ${pct((pA.creationShares[4] + pA.creationShares[5]) / 100, 2)} AR`, 'Users in 10–49 or 50+ creation buckets', 'pink')
    ]);
    const editChart = groupedHorizontalBox('Participation pyramid — edits per active user', 'Share of active users in each edit-count bucket', editLabels, [
      { name: 'English Wikipedia', color: COL_EN, values: pE.editShares, fmt: (v) => f1(v) + '%' },
      { name: 'Arabic Wikipedia', color: COL_AR, values: pA.editShares, fmt: (v) => f1(v) + '%' }
    ]);
    const creChart = groupedHorizontalBox('Article-creation participation pyramid', 'Share of active users in each non-redirect creation-count bucket', creLabels, [
      { name: 'English Wikipedia', color: COL_EN, values: pE.creationShares, fmt: (v) => f1(v) + '%' },
      { name: 'Arabic Wikipedia', color: COL_AR, values: pA.creationShares, fmt: (v) => f1(v) + '%' }
    ]);
    const addChart = groupedHorizontalBox('Bytes-added participation pyramid', 'Share of active users in each positive bytes-added bucket', addLabels, [
      { name: 'English Wikipedia', color: COL_EN, values: pE.addedShares, fmt: (v) => f1(v) + '%' },
      { name: 'Arabic Wikipedia', color: COL_AR, values: pA.addedShares, fmt: (v) => f1(v) + '%' }
    ]);
    const editRows = editLabels.map((lbl, i) => [
      `<b>${esc(lbl)}</b>`, h(f0(pE.edits[i])), h(pct(pE.editShares[i] / 100, 2)), h(f0(pA.edits[i])), h(pct(pA.editShares[i] / 100, 2))
    ]);
    const creRows = creLabels.map((lbl, i) => [
      `<b>${esc(lbl)}</b>`, h(f0(pE.creations[i])), h(pct(pE.creationShares[i] / 100, 2)), h(f0(pA.creations[i])), h(pct(pA.creationShares[i] / 100, 2))
    ]);
    const addRows = addLabels.map((lbl, i) => [
      `<b>${esc(lbl)}</b>`, h(f0(pE.added[i])), h(pct(pE.addedShares[i] / 100, 2)), h(f0(pA.added[i])), h(pct(pA.addedShares[i] / 100, 2))
    ]);
    return section('Editing-frequency pyramid — how many users do how much?',
      'Average edits per active user are drawn upward by heavy-tailed power users. This section turns the user-level histograms into a participation pyramid: what share of active accounts make only one edit, and what share enter the 10+, 50+ or 1,000+ edit tiers? The same logic is applied to article creation and bytes added.',
      `${cards}
      <div class="mt14">${editChart}</div>
      <div class="mt14">${chartGrid([chartCard('Edit-frequency buckets', 'User counts and shares within each bucket', tableBox(['Edits per active user', { label: 'English users', num: true }, { label: 'English share', num: true }, { label: 'Arabic users', num: true }, { label: 'Arabic share', num: true }], editRows)), chartCard('Article-creation buckets', 'User counts and shares within each bucket', tableBox(['Non-redirect creations', { label: 'English users', num: true }, { label: 'English share', num: true }, { label: 'Arabic users', num: true }, { label: 'Arabic share', num: true }], creRows))], 2)}</div>
      <div class="mt14">${creChart}</div>
      <div class="mt14">${chartGrid([chartCard('Bytes-added buckets', 'User counts and shares within each bucket', tableBox(['Bytes added', { label: 'English users', num: true }, { label: 'English share', num: true }, { label: 'Arabic users', num: true }, { label: 'Arabic share', num: true }], addRows))], 1)}</div>
      <div class="mt14">${addChart}</div>
      <div class="panel cs-note mt14"><p><b>Participation reading.</b> At the bottom of the pyramid, <b>${pct(pE.editShares[0] / 100, 1)}</b> of English active users and <b>${pct(pA.editShares[0] / 100, 1)}</b> of Arabic active users edited exactly once in 2026; <b>${pct(pctSum(pE.editShares, 3) / 100, 1)}</b> (English) and <b>${pct(pctSum(pA.editShares, 3) / 100, 1)}</b> (Arabic) reached at least 10 edits, and <b>${pct(pctSum(pE.editShares, 4) / 100, 1)}</b> vs <b>${pct(pctSum(pA.editShares, 4) / 100, 1)}</b> reached 50 edits. This skew explains why the median active user can have 1 edit while the mean is much higher — and why averages should always be read with the distributions in the next/previous sections.</p></div>`,
      'productivity');
  }

  function renderScorecard(ctx) {
    const e = ctx.dE, a = ctx.dA;
    const taE = topArticlesData(ctx.en), taA = topArticlesData(ctx.ar);
    const nsE = namespacesData(ctx.en), nsA = namespacesData(ctx.ar);
    const sides = [];
    const rows = [];
    function add(label, ev, av, fmt, opts = {}) {
      const ratio = opts.raw ? div(ev, av) : div(av, ev);
      const side = opts.raw ? (ev >= av ? 'English higher' : 'Arabic higher') : (ratio > 1.02 ? 'Arabic higher' : ratio < 0.98 ? 'English higher' : 'Nearly equal');
      if (!opts.raw) sides.push(side);
      rows.push([`<b>${esc(label)}</b>`, h(fmt(num(ev))), h(fmt(num(av))), h(opts.raw ? ratioFmt(ratio) + ' EN÷AR' : ratioCell(ratio)), `<span class="${side === 'Arabic higher' ? 'pos' : side === 'English higher' ? 'neg' : 'muted'}">${esc(side)}</span>`]);
    }
    add('Active users (raw count)', e.active, a.active, f0, { raw: true });
    add('Edits per active user', e.editsPerUser, a.editsPerUser, f2);
    add('Articles edited per active user', e.pagesPerUser, a.pagesPerUser, f2);
    add('New articles per active user', e.creationsPerUser, a.creationsPerUser, f3);
    add('New pages incl. redirects per active user', e.allCreationsPerUser, a.allCreationsPerUser, f3);
    add('Bytes added per active user', e.addedPerUser, a.addedPerUser, (v) => bytes(v));
    add('Net bytes per active user', e.netPerUser, a.netPerUser, (v) => bytes(v));
    add('Creators as share of active users', e.creatorsShare, a.creatorsShare, (v) => pct(v, 2));
    add('New non-redirect articles per creator', e.creationsPerCreator, a.creationsPerCreator, f2);
    add('Average new-article size', e.avgCre, a.avgCre, (v) => f1(v) + ' B');
    add('Average bytes added per edit', e.bytesPerEdit, a.bytesPerEdit, (v) => f1(v) + ' B');
    add('Mean article length after edits', e.avgRev, a.avgRev, (v) => f1(v) + ' B');
    add('Edits per edited article', e.editsPerPage, a.editsPerPage, f2);
    add('Redirect share of new pages', e.redirectShare, a.redirectShare, (v) => pct(v, 2));
    add('Average creation gap (minutes)', e.gapAvg, a.gapAvg, (v) => f1(v) + ' min');
    add('Median creation gap (minutes)', e.gapMedian, a.gapMedian, (v) => f1(v) + ' min');
    add('Top-10 editors’ share of annual edits', ctx.topStats.en[0].top10Share, ctx.topStats.ar[0].top10Share, (v) => pct(v, 2));
    add('Average monthly top-20 article share of edits', taE.avgTop20Share, taA.avgTop20Share, (v) => pct(v, 2));
    add('Bot share of all edits (all-accounts dataset)', ctx.botShareAll.en.edits, ctx.botShareAll.ar.edits, (v) => pct(v, 2));
    add('Articles (namespace 0) share of all namespace revisions', (nsE.map.articles || {}).share || 0, (nsA.map.articles || {}).share || 0, (v) => pct(v, 2));
    const arabHigher = sides.filter((s) => s === 'Arabic higher').length;
    const engHigher = sides.filter((s) => s === 'English higher').length;
    const table = tableBox(['Metric', { label: 'English Wikipedia', num: true }, { label: 'Arabic Wikipedia', num: true }, { label: 'Scale-adjusted ratio (AR ÷ EN)', num: true }, 'Higher value'], rows);
    return section('Comparative scorecard — all key measures in one table',
      'A compact reference card for the main scale-free comparisons. Higher is not better: a lower creation gap can mean faster creation, and different rates reflect community size, language, norms and bot policy rather than simple success or failure. Ratios compare Arabic ÷ English except the raw active-user row, which is English ÷ Arabic and explicitly labelled.',
      `${statGrid([
        statCard('Measures where Arabic Wikipedia is higher', `${arabHigher} / ${sides.length}`, 'Among scale-free measures in the scorecard', 'teal'),
        statCard('Measures where English Wikipedia is higher', `${engHigher} / ${sides.length}`, 'Among scale-free measures in the scorecard', 'gold'),
        statCard('Raw active-user ratio', ratioFmt(ctx.activeRatio) + ' EN', `${f0(e.active)} vs ${f0(a.active)} active users`, 'blue'),
        statCard('Mean article length ratio', ratioFmt(div(e.avgRev, a.avgRev)) + ' EN', `${f1(e.avgRev)} vs ${f1(a.avgRev)} bytes`, 'pink')
      ])}
      <div class="mt14">${table}</div>
      <div class="panel cs-note mt14"><p><b>How to use the scorecard.</b> Pick the question you care about, check whether the measure is a volume, a per-user rate, a per-article rate or a share, and then read the ratio column. A measure such as “new articles per active user” answers what a fixed-size active-editor population produces; “mean article length” answers what an average edited article looks like; “top-10 share” answers how concentrated editing is. No single row is a verdict on community health.</p></div>`,
      'scorecard');
  }

  function renderFaq(ctx) {
    const e = ctx.dE, a = ctx.dA, scale = ctx.activeRatio;
    const taE = topArticlesData(ctx.en), taA = topArticlesData(ctx.ar);
    const teE = topEditorsData(ctx.en, e), teA = topEditorsData(ctx.ar, a);
    const caE = creatorProfileData(ctx.en), caA = creatorProfileData(ctx.ar);
    const qa = [
      ['Does English Wikipedia simply have more edits because it has more editors?',
        `Yes for raw totals, no for per-editor intensity. English Wikipedia has <b>${ratioFmt(scale)}</b> more active users and <b>${ratioFmt(div(e.edits, a.edits))}</b> more raw edits, so its raw edit count is dominated by scale. Once active users are in the denominator, Arabic Wikipedia averages <b>${f2(a.editsPerUser)}</b> edits per active user versus <b>${f2(e.editsPerUser)}</b> on English Wikipedia — <b>${ratioFmt(div(a.editsPerUser, e.editsPerUser))}</b> higher. Both facts belong in the answer; see <a href="#normalization">normalization</a> and <a href="#intensity">intensity</a>.`],
      ['Which project creates more new articles?',
        `In raw numbers English Wikipedia creates more non-redirect articles (<b>${f0(e.n)}</b> vs <b>${f0(a.n)}</b>, ratio <b>${ratioFmt(div(e.n, a.n))}</b>). Per active user the ordering reverses strongly: Arabic Wikipedia creates <b>${f2(a.creationsPerUser)}</b> new articles per active user versus <b>${f3(e.creationsPerUser)}</b> on English Wikipedia (<b>${ratioFmt(div(a.creationsPerUser, e.creationsPerUser))}</b>). Per creator, Arabic creators average <b>${f2(a.creationsPerCreator)}</b> new articles versus <b>${f2(e.creationsPerCreator)}</b> (<b>${ratioFmt(div(a.creationsPerCreator, e.creationsPerCreator))}</b>). Redirects are a separate story: <b>${pct(e.redirectShare, 2)}</b> of English new pages are redirects versus <b>${pct(a.redirectShare, 2)}</b> on Arabic.`],
      ['Why are English articles reported as longer?',
        `Mean article length after edits is <b>${f1(e.avgRev)} bytes</b> on English Wikipedia versus <b>${f1(a.avgRev)} bytes</b> on Arabic Wikipedia — English is <b>${ratioFmt(div(e.avgRev, a.avgRev))}</b> longer in this metric. This is a length-of-revision statistic, not a quality score; it can reflect article maturity, topic mix, translation and community practice. Arabic new articles are larger on average (<b>${f1(a.avgCre)} B</b> vs <b>${f1(e.avgCre)} B</b>, <b>${ratioFmt(div(a.avgCre, e.avgCre))}</b> Arabic), which is a different measure from length after edits.`],
      ['Why do Arabic Wikipedia creators create faster?',
        `Descriptively, the average gap between consecutive non-redirect creations is <b>${f1(a.gapAvg)} minutes</b> on Arabic Wikipedia versus <b>${f1(e.gapAvg)} minutes</b> on English Wikipedia; the median gap is <b>${f1(a.gapMedian)} minutes</b> versus <b>${f1(e.gapMedian)} minutes</b>. This is a difference in observed creation timing, not evidence about why: editorial norms, translation workflows, topic focus, bot/tool use, backlog size and community size all differ. The distribution charts and per-group gap tables show how heterogeneous these gaps are.`],
      ['How concentrated is editing among top users and top articles?',
        `The top 10 English editors account for <b>${pct(ctx.topStats.en[0].top10Share, 2)}</b> of annual edits; the top 10 Arabic editors account for <b>${pct(ctx.topStats.ar[0].top10Share, 2)}</b>. Their panel averages are <b>${ratioFmt(teE.multipleOfOverallAvg)}</b> (English) and <b>${ratioFmt(teA.multipleOfOverallAvg)}</b> (Arabic) times the all-active-user average. On the article side, the top 20 articles capture an average of <b>${pct(taE.avgTop20Share, 2)}</b> of monthly English edits but <b>${pct(taA.avgTop20Share, 2)}</b> of monthly Arabic edits. The <a href="#top-editors">top editors</a>, <a href="#monthly-top">monthly leaders</a> and <a href="#top-articles">top articles</a> sections show the full tables.`],
      ['How much do bots change the comparison?',
        `A lot on edit volume and byte profile, less on active-user counts. In the all-accounts dataset bots account for <b>${pct(ctx.botShareAll.en.edits, 2)}</b> of English edits and <b>${pct(ctx.botShareAll.ar.edits, 2)}</b> of Arabic edits; adding bots increases edits by <b>${signed(ctx.botEffect.en.editsPct * 100, 1)}%</b> on English Wikipedia and <b>${signed(ctx.botEffect.ar.editsPct * 100, 1)}%</b> on Arabic Wikipedia. This is why the default view excludes bots and why the <a href="#bots">bot sensitivity section</a> reports both datasets and lets the header switch toggle all pages.`],
      ['Did excluding the partial December month change the conclusions?',
        `No substantive change. The robustness check removes December and recomputes scale-free ratios for edits per user-month, creations per user-month, bytes added per user-month, mean article length and creations per 1,000 edits. The largest shift in the Arabic ÷ English ratio is modest and the signs and direction of every metric remain the same; see <a href="#correlations">monthly correlations & robustness</a>. December is still included in headline 2026 totals because the site is a year-to-date snapshot through ${esc(ctx.en.meta.latest_date || '')}.`],
      ['Are the monthly correlations causal?',
        `No. The correlation table uses 12 monthly observations, which is a small sample, and time series can share trends or seasonality. Pearson r values describe co-movement in this one year, not the effect of changing one variable. For example, English monthly edits and mean article length correlate negatively, but that does not mean adding edits shrinks articles; it may reflect which kinds of articles were edited in different months. Use the correlations as descriptive guides, not causal findings.`],
      ['Is a higher number always better?',
        `No. Higher edit volume can reflect a larger community, more maintenance or more bot activity; larger articles are not automatically higher quality; shorter creation gaps can mean faster workflows or lower review friction. A higher median editor retention or quality score would need data not present here. This case study compares descriptive activity rates under a shared definition; it does not rank the communities. See <a href="#limitations">limitations</a> for what the dataset does not measure.`],
      ['What information is missing from this dataset?',
        `The dataset covers namespace 0 editing only. It has no pageviews/readership, no article-quality ratings, no editor retention or newcomer-survival cohorts, no revert or deletion counts, no topic/demographic metadata and no total wiki article count or dump size. “Site footprint” here is distinct articles edited in 2026, not full corpus size. Top-user lists are limited to the top 10 per metric and top-20 monthly articles, so page-level and user-level totals here are lower bounds where stated.`]
    ];
    return section('Interpretive FAQ — answers to common questions',
      'Ten direct questions readers often ask when comparing the two projects, answered with the numbers computed in this case study and links to the detailed sections.',
      `<div class="cs-limit-grid">${qa.map(([q, ans], i) => `<div class="panel cs-note"><h3>Q${i + 1}. ${esc(q)}</h3><p>${ans}</p></div>`).join('')}</div>`,
      'faq');
  }

  function renderReconciliation(ctx) {
    const e = ctx.dE, a = ctx.dA;
    const sumMonth = (D, field) => (D.meta.months || []).reduce((acc, ym) => acc + num((D.months[ym] && D.months[ym].summary || {})[field]), 0);
    const defs = [
      ['edits', 'Namespace 0 edits', e.edits, a.edits, f0],
      ['creations', 'New pages incl. redirects', e.creations, a.creations, f0],
      ['nonredirect_creations', 'New articles (non-redirect)', e.n, a.n, f0],
      ['redirect_creations', 'Redirect pages created', e.redirects, a.redirects, f0],
      ['added', 'Bytes added', e.added, a.added, bytes],
      ['net', 'Net bytes', e.net, a.net, bytes],
      ['minor', 'Minor edits', num(ctx.sE.minor), num(ctx.sA.minor), f0]
    ];
    const rows = defs.map(([field, label, enVal, arVal, fmt]) => {
      const enM = sumMonth(ctx.en, field), arM = sumMonth(ctx.ar, field);
      return [
        `<b>${esc(label)}</b>`,
        h(fmt(enVal)), h(fmt(enM)), h(`${signed(enM - enVal)} (${signed(div(enM - enVal, enVal) * 100, 2)}%)`),
        h(fmt(arVal)), h(fmt(arM)), h(`${signed(arM - arVal)} (${signed(div(arM - arVal, arVal) * 100, 2)}%)`)
      ];
    });
    const table = tableBox([
      'Additive metric', { label: 'EN annual rollup', num: true }, { label: 'EN sum of months', num: true }, { label: 'EN difference', num: true },
      { label: 'AR annual rollup', num: true }, { label: 'AR sum of months', num: true }, { label: 'AR difference', num: true }
    ], rows);
    const groupSum = (D, field) => (D.year.groups || []).reduce((acc, g) => acc + num(g[field]), 0);
    const nonAdd = [
      ['Active users (annual distinct vs sum of monthly active users)', f0(e.active), f0(sumMonth(ctx.en, 'active_users')), f0(a.active), f0(sumMonth(ctx.ar, 'active_users')), 'Sum across months counts returning editors once per month; annual distinct counts each editor once.'],
      ['Articles edited (annual distinct vs sum of monthly pages)', f0(e.pages), f0(sumMonth(ctx.en, 'pages')), f0(a.pages), f0(sumMonth(ctx.ar, 'pages')), 'Monthly distinct pages overlap across months; summing them double-counts recurring pages.'],
      ['Edits: sum of group rows vs annual rollup', f0(e.edits), f0(groupSum(ctx.en, 'edits')), f0(a.edits), f0(groupSum(ctx.ar, 'edits')), 'Group aggregates are built from monthly user rows; tiny drift can arise from independent query timings and rounding.'],
      ['Active users: sum of group rows vs annual rollup', f0(e.active), f0(groupSum(ctx.en, 'users')), f0(a.active), f0(groupSum(ctx.ar, 'users')), 'Group classification is intended to partition all active users exactly once; differences are rounding/snapshot drift.']
    ];
    const nonTable = tableBox([
      'Non-additive or cross-check', { label: 'EN annual', num: true }, { label: 'EN comparison value', num: true },
      { label: 'AR annual', num: true }, { label: 'AR comparison value', num: true }, 'Why values differ'
    ], nonAdd.map((r) => [`<b>${esc(r[0])}</b>`, h(r[1]), h(r[2]), h(r[3]), h(r[4]), esc(r[5])]));
    return section('Data quality & reconciliation notes',
      'Research transparency: exactly how the headline totals relate to the monthly and group-level tables, and where small differences come from. These checks help you trust the tables and understand why two valid views may differ in the last digits.',
      `<div class="panel cs-note"><h3>1. Additive metrics: annual rollup vs sum of monthly summaries</h3>${table}<p class="small muted">Annual values come from the exact year_stats rollup query; monthly values are summed from the 12 monthly daily-stat rollups (January–November full months plus 27 loaded days of December in this snapshot). Small positive differences of a few units or a fraction of a percent reflect independent query execution times on a live analytics replica and rounding. Conclusions are unaffected.</p></div>
      <div class="mt14">${chartCard('Non-additive and cross-check comparisons', 'Distinct users and distinct pages are not summable across months; group-row sums are shown to verify partitioning and surface tiny drift.', nonTable)}</div>
      <div class="panel cs-callout mt14"><b>Snapshot & rounding notes.</b> The dataset covers 2026-01-01 through ${esc(ctx.en.meta.latest_date || '')} (${f0(ctx.en.meta.days_covered || 361)} days), with UTC date boundaries. December is partial. Top-user and top-article tables use the top-10/top-20 limits described in their sections, so sums there are lower bounds where noted. Percentages are rounded for display; ratios are computed from unrounded values first and then formatted. All raw files behind these tables are listed in the <a href="#appendix">appendix</a> and in <a href="DOCUMENTATION.md">English documentation</a> / <a href="arwiki/DOCUMENTATION.md">Arabic documentation</a>.</div>`,
      'reconciliation');
  }

  const MONTH_SHORT_CS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const HOURS_CS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
  function blockCatLabel(B, key) {
    const c = ((B.reasons && B.reasons.categories) || []).find((x) => x.key === key)
      || ((B.ai && B.ai.categories) || []).find((x) => x.key === key);
    return c ? c.label : key;
  }
  function blockAiCatLabel(B, key) {
    const c = ((B.ai && B.ai.categories) || []).find((x) => x.key === key);
    return c ? c.label : key;
  }
  function blockTargetLabel(B, key) {
    const c = ((B.target_types) || []).find((x) => x.key === key)
      || ((B.ai && B.ai.target_types) || []).find((x) => x.key === key);
    return c ? c.label : key;
  }
  function renderBlocks(ctx) {
    const be = ctx.blocks.en, ba = ctx.blocks.ar;
    const se = be.summary, sa = ba.summary;
    const ae = ctx.dE.active, aa = ctx.dA.active;
    const perE = div(se.block_actions, ae) * 100000, perA = div(sa.block_actions, aa) * 100000;
    const aiE = be.ai || { count: 0, share_of_block_actions: 0, categories: [], top_raw: [], monthly: [], target_types: [] };
    const aiA = ba.ai || { count: 0, share_of_block_actions: 0, categories: [], top_raw: [], monthly: [], target_types: [] };
    const topE = (be.reasons.categories || [])[0] || { label: '—', share: 0, count: 0 };
    const topA = (ba.reasons.categories || [])[0] || { label: '—', share: 0, count: 0 };
    const tempE = ((be.target_types || []).find((x) => x.key === 'temporary_account') || { share: 0, count: 0 });
    const tempA = ((ba.target_types || []).find((x) => x.key === 'temporary_account') || { share: 0, count: 0 });
    const ipE = ((be.target_types || []).find((x) => x.key === 'ip_address') || { count: 0 }).count + ((be.target_types || []).find((x) => x.key === 'ip_range') || { count: 0 }).count;
    const ipA = ((ba.target_types || []).find((x) => x.key === 'ip_address') || { count: 0 }).count + ((ba.target_types || []).find((x) => x.key === 'ip_range') || { count: 0 }).count;
    const cards = statGrid([
      statCard('Block actions (raw)', `${f0(se.block_actions)} EN · ${f0(sa.block_actions)} AR`, `New blocks: ${f0(se.new_blocks)} EN · ${f0(sa.new_blocks)} AR`, 'gold', 'Block-log actions block + reblock in 2026.'),
      statCard('Block actions per 100k active users', `${f0(perE)} EN · ${f0(perA)} AR`, `${ratioFmt(div(perA, perE))} AR ÷ EN · active-user denominator ${ctx.modeLabel.toLowerCase()}`, 'teal'),
      statCard('Unblocks per new block', `${pct(se.unblocks_per_new_block, 2)} EN · ${pct(sa.unblocks_per_new_block, 2)} AR`, `${f0(se.unblocks)} vs ${f0(sa.unblocks)} unblocks`, 'blue'),
      statCard('Unique blocked targets per 100k active users', `${f0(div(se.unique_block_targets, ae) * 100000)} EN · ${f0(div(sa.unique_block_targets, aa) * 100000)} AR`, `${f0(se.unique_block_targets)} vs ${f0(sa.unique_block_targets)} unique targets`, 'purple'),
      statCard('Temporary accounts share of block actions', `${pct(tempE.share, 1)} EN · ${pct(tempA.share, 1)} AR`, `${f0(tempE.count)} vs ${f0(tempA.count)} blocks`, 'green'),
      statCard('IP addresses + IP ranges share', `${pct(div(ipE, se.block_actions), 1)} EN · ${pct(div(ipA, sa.block_actions), 1)} AR`, `${f0(ipE)} vs ${f0(ipA)} IP/range block actions`, 'pink'),
      statCard('Top reason category share', `${pct(topE.share, 1)} EN · ${pct(topA.share, 1)} AR`, `EN: ${topE.label} · AR: ${topA.label}`, 'orange'),
      statCard('AI-related block actions', `${f0(aiE.count)} EN · ${f0(aiA.count)} AR`, `${pct(aiE.share_of_block_actions, 2)} vs ${pct(aiA.share_of_block_actions, 2)} of block actions`, 'gold')
    ]);
    const metricDefs = [
      ['Block actions (block + reblock)', f0(se.block_actions), f0(sa.block_actions), 'EN raw ÷ AR raw = ' + ratioFmt(div(se.block_actions, sa.block_actions))],
      ['New blocks (action = block)', f0(se.new_blocks), f0(sa.new_blocks), ''],
      ['Reblocks (action = reblock)', f0(se.reblocks), f0(sa.reblocks), ''],
      ['Unblocks (action = unblock)', f0(se.unblocks), f0(sa.unblocks), ''],
      ['Hidden / other / NULL action', f0(se.other_actions), f0(sa.other_actions), ''],
      ['Unique blocked targets', f0(se.unique_block_targets), f0(sa.unique_block_targets), 'EN ÷ AR = ' + ratioFmt(div(se.unique_block_targets, sa.unique_block_targets))],
      ['Block actions per day', f2(se.block_actions_per_day), f2(sa.block_actions_per_day), ''],
      ['Block actions per 100k active users', f0(perE), f0(perA), 'AR ÷ EN = ' + ratioFmt(div(perA, perE))],
      ['Partial blocks', `${f0(se.partial_blocks)} (${pct(div(se.partial_blocks, se.block_actions), 1)})`, `${f0(sa.partial_blocks)} (${pct(div(sa.partial_blocks, sa.block_actions), 1)})`, ''],
      ['Indefinite blocks', `${f0(se.indefinite_blocks)} (${pct(div(se.indefinite_blocks, se.block_actions), 1)})`, `${f0(sa.indefinite_blocks)} (${pct(div(sa.indefinite_blocks, sa.block_actions), 1)})`, ''],
      ['Temporary accounts blocked', `${f0(tempE.count)} (${pct(tempE.share, 1)})`, `${f0(tempA.count)} (${pct(tempA.share, 1)})`, ''],
      ['Registered accounts blocked', `${f0(((be.target_types || []).find((x) => x.key === 'registered_account') || { count: 0 }).count)}`, `${f0(((ba.target_types || []).find((x) => x.key === 'registered_account') || { count: 0 }).count)}`, ''],
      ['AI-related block actions', `${f0(aiE.count)} (${pct(aiE.share_of_block_actions, 2)})`, `${f0(aiA.count)} (${pct(aiA.share_of_block_actions, 2)})`, `Per 100k active: ${f1(div(aiE.count, ae) * 100000)} EN vs ${f1(div(aiA.count, aa) * 100000)} AR`]
    ];
    const summaryTable = tableBox(['Block-log metric', { label: 'English Wikipedia', num: true }, { label: 'Arabic Wikipedia', num: true }, 'Interpretation'], metricDefs.map((r) => [`<b>${esc(r[0])}</b>`, h(r[1]), h(r[2]), esc(r[3])]));
    const monthLbls = be.monthly.map((m) => MONTH_SHORT_CS[Number(m.month.split('-')[1]) - 1] || m.month);
    const monthShareE = be.monthly.map((m) => div(m.block_actions, se.block_actions) * 100);
    const monthShareA = ba.monthly.map((m) => div(m.block_actions, sa.block_actions) * 100);
    const weekKeys = [];
    const eWmap = {}, aWmap = {};
    be.weekly.forEach((w) => { eWmap[w.iso_week] = w; weekKeys.push(w.iso_week); });
    ba.weekly.forEach((w) => { aWmap[w.iso_week] = w; if (!weekKeys.includes(w.iso_week)) weekKeys.push(w.iso_week); });
    weekKeys.sort((x, y) => x - y);
    const weekLabels = weekKeys.map((w) => 'W' + String(w).padStart(2, '0'));
    const weekShareE = weekKeys.map((w) => div((eWmap[w] || {}).block_actions || 0, se.block_actions) * 100);
    const weekShareA = weekKeys.map((w) => div((aWmap[w] || {}).block_actions || 0, sa.block_actions) * 100);
    const wdShort = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const wdShareE = be.weekday.map((d) => div(d.block_actions, se.block_actions) * 100);
    const wdShareA = ba.weekday.map((d) => div(d.block_actions, sa.block_actions) * 100);
    const hrShareE = be.hourly.map((d) => div(d.block_actions, se.block_actions) * 100);
    const hrShareA = ba.hourly.map((d) => div(d.block_actions, sa.block_actions) * 100);
    const timeCharts = chartGrid([
      lineBox('Monthly share of annual block actions', 'Each month’s block actions ÷ annual total; shape compares moderation seasonality', [
        { name: 'English Wikipedia', values: monthShareE, color: COL_EN, fill: true },
        { name: 'Arabic Wikipedia', values: monthShareA, color: COL_AR, fill: true }
      ], monthLbls, { fmtY: (v) => f1(v) + '%', maxLabels: 12, aria: 'monthly block share' }),
      lineBox('Weekly share of annual block actions', 'Each ISO week’s block actions ÷ annual total; 52 ISO weeks of 2026', [
        { name: 'English Wikipedia', values: weekShareE, color: COL_EN, fill: false },
        { name: 'Arabic Wikipedia', values: weekShareA, color: COL_AR, fill: false }
      ], weekLabels, { fmtY: (v) => f1(v) + '%', maxLabels: 18, aria: 'weekly block share' }),
      lineBox('Share of block actions by weekday (UTC)', 'Monday-start weeks; each day’s block actions ÷ annual total', [
        { name: 'English Wikipedia', values: wdShareE, color: COL_EN, fill: false },
        { name: 'Arabic Wikipedia', values: wdShareA, color: COL_AR, fill: false }
      ], wdShort, { fmtY: (v) => f1(v) + '%', maxLabels: 7, aria: 'weekday block share' }),
      lineBox('Share of block actions by UTC hour', 'Each hour’s block actions ÷ annual total', [
        { name: 'English Wikipedia', values: hrShareE, color: COL_EN, fill: true },
        { name: 'Arabic Wikipedia', values: hrShareA, color: COL_AR, fill: true }
      ], HOURS_CS, { fmtY: (v) => f2(v) + '%', maxLabels: 24, aria: 'hourly block share' })
    ], 2);
    const monthRows = be.monthly.map((em, i) => {
      const am = ba.monthly[i] || {};
      return [
        `<b>${esc(em.label)}</b>`,
        h(f0(em.new_blocks)), h(f0(em.reblocks)), h(f0(em.block_actions)), h(f0(div(em.block_actions, ae) * 100000)), h(f0(em.ai_blocks || 0)),
        h(f0(am.new_blocks || 0)), h(f0(am.block_actions || 0)), h(f0(div((am.block_actions || 0), aa) * 100000)), h(f0(am.ai_blocks || 0))
      ];
    });
    const monthTable = tableBox([
      'Month', { label: 'EN new blocks', num: true }, { label: 'EN reblocks', num: true }, { label: 'EN block actions', num: true }, { label: 'EN per 100k active', num: true }, { label: 'EN AI blocks', num: true },
      { label: 'AR new blocks', num: true }, { label: 'AR block actions', num: true }, { label: 'AR per 100k active', num: true }, { label: 'AR AI blocks', num: true }
    ], monthRows);
    const catKeys = [];
    const catMapE = {}, catMapA = {};
    (be.reasons.categories || []).forEach((c) => { catMapE[c.key] = c; if (!catKeys.includes(c.key)) catKeys.push(c.key); });
    (ba.reasons.categories || []).forEach((c) => { catMapA[c.key] = c; if (!catKeys.includes(c.key)) catKeys.push(c.key); });
    catKeys.sort((a, b) => Math.max((catMapA[b] || { share: 0 }).share, (catMapE[b] || { share: 0 }).share) - Math.max((catMapA[a] || { share: 0 }).share, (catMapE[a] || { share: 0 }).share));
    const catLabels = catKeys.map((k) => blockCatLabel(be, k));
    const reasonChart = groupedHorizontalBox('Block reason categories — share of block actions', 'Primary automated reason category; share of all block + reblock actions', catLabels.slice(0, 12), [
      { name: 'English Wikipedia', color: COL_EN, values: catKeys.slice(0, 12).map((k) => ((catMapE[k] || { share: 0 }).share) * 100), fmt: (v) => f1(v) + '%' },
      { name: 'Arabic Wikipedia', color: COL_AR, values: catKeys.slice(0, 12).map((k) => ((catMapA[k] || { share: 0 }).share) * 100), fmt: (v) => f1(v) + '%' }
    ]);
    const reasonRows = catKeys.map((k) => {
      const e = catMapE[k] || { count: 0, share: 0 }, a = catMapA[k] || { count: 0, share: 0 };
      return [`<b>${esc(blockCatLabel(be, k))}</b>`, h(f0(e.count)), h(pct(e.share, 2)), h(f0(a.count)), h(pct(a.share, 2))];
    });
    const reasonTable = tableBox(['Reason category', { label: 'EN block actions', num: true }, { label: 'EN share', num: true }, { label: 'AR block actions', num: true }, { label: 'AR share', num: true }], reasonRows);
    const rawTopTable = (B, title) => {
      const rows = (B.reasons.top_raw || []).slice(0, 8).map((x, i) => [
        c(`<span class="rank">${i + 1}</span>`),
        `<span title="${esc(x.reason)}">${esc(x.reason)}</span>`,
        c(esc(blockCatLabel(B, x.category))),
        h(f0(x.count)), h(pct(x.share, 2))
      ]);
      return chartCard(title, 'Top cleaned block summaries and their category', tableBox(['#', 'Block summary (cleaned)', 'Category', { label: 'Count', num: true }, { label: 'Share', num: true }], rows));
    };
    const reasonRawGrid = chartGrid([rawTopTable(be, 'Top block reasons — English Wikipedia'), rawTopTable(ba, 'Top block reasons — Arabic Wikipedia')], 1);
    const targetKeys = ['registered_account', 'temporary_account', 'ip_address', 'ip_range', 'unknown'];
    const targetMapE = {}, targetMapA = {};
    (be.target_types || []).forEach((t) => { targetMapE[t.key] = t; });
    (ba.target_types || []).forEach((t) => { targetMapA[t.key] = t; });
    const targetChart = groupedHorizontalBox('Who is blocked — target type shares', 'Share of block actions by inferred target type', targetKeys.map((k) => blockTargetLabel(be, k)), [
      { name: 'English Wikipedia', color: COL_EN, values: targetKeys.map((k) => ((targetMapE[k] || { share: 0 }).share) * 100), fmt: (v) => f1(v) + '%' },
      { name: 'Arabic Wikipedia', color: COL_AR, values: targetKeys.map((k) => ((targetMapA[k] || { share: 0 }).share) * 100), fmt: (v) => f1(v) + '%' }
    ]);
    const targetTable = tableBox(['Target type', { label: 'EN count', num: true }, { label: 'EN share', num: true }, { label: 'AR count', num: true }, { label: 'AR share', num: true }], targetKeys.map((k) => {
      const e = targetMapE[k] || { count: 0, share: 0 }, a = targetMapA[k] || { count: 0, share: 0 };
      return [`<b>${esc(blockTargetLabel(be, k))}</b>`, h(f0(e.count)), h(pct(e.share, 2)), h(f0(a.count)), h(pct(a.share, 2))];
    }));
    const durKeys = ['indefinite', 'up_to_1_day', '2_to_7_days', '8_to_31_days', '32_to_365_days', 'over_1_year', 'unknown'];
    const durMapE = {}, durMapA = {};
    (be.durations || []).forEach((t) => { durMapE[t.key] = t; });
    (ba.durations || []).forEach((t) => { durMapA[t.key] = t; });
    const durLabel = (key) => ((be.durations || []).find((x) => x.key === key) || { label: key }).label;
    const durationTable = tableBox(['Duration bucket', { label: 'EN block actions', num: true }, { label: 'EN share', num: true }, { label: 'AR block actions', num: true }, { label: 'AR share', num: true }], durKeys.map((k) => {
      const e = durMapE[k] || { count: 0, share: 0 }, a = durMapA[k] || { count: 0, share: 0 };
      return [`<b>${esc(durLabel(k))}</b>`, h(f0(e.count)), h(pct(e.share, 2)), h(f0(a.count)), h(pct(a.share, 2))];
    }));
    const aiMonthlyE = (aiE.monthly || []).map((m, i) => div(m.count || 0, (be.monthly[i] || {}).block_actions || 1) * 100);
    const aiMonthlyA = (aiA.monthly || []).map((m, i) => div(m.count || 0, (ba.monthly[i] || {}).block_actions || 1) * 100);
    const aiCatKeys = [];
    const aiCatE = {}, aiCatA = {};
    (aiE.categories || []).forEach((c) => { aiCatE[c.key] = c; if (!aiCatKeys.includes(c.key)) aiCatKeys.push(c.key); });
    (aiA.categories || []).forEach((c) => { aiCatA[c.key] = c; if (!aiCatKeys.includes(c.key)) aiCatKeys.push(c.key); });
    aiCatKeys.sort((a, b) => Math.max((aiCatE[b] || { count: 0 }).count, (aiCatA[b] || { count: 0 }).count) - Math.max((aiCatE[a] || { count: 0 }).count, (aiCatA[a] || { count: 0 }).count));
    const aiCatLabel = (k) => { const c = (aiE.categories || []).find((x) => x.key === k) || (aiA.categories || []).find((x) => x.key === k); return c ? c.label : k; };
    const aiReasonFromData = (B) => ((B.ai && B.ai.top_raw) || []).slice(0, 8);
    const aiRawTable = (B, title) => {
      const rows = aiReasonFromData(B).map((x, i) => [
        c(`<span class="rank">${i + 1}</span>`),
        `<span title="${esc(x.reason)}">${esc(x.reason)}</span>`,
        c(esc(blockAiCatLabel(B, x.category))),
        h(f0(x.count)), h(pct(x.share, 2))
      ]);
      return chartCard(title, 'Top cleaned AI-related block summaries', tableBox(['#', 'AI-related block summary (cleaned)', 'AI subcategory', { label: 'Count', num: true }, { label: 'Share of AI blocks', num: true }], rows));
    };
    return section('Blocked users & moderation — block logs, reasons and timing',
      `MediaWiki block-log analysis for both wikis in 2026. Counts are raw log events (<code>block</code> + <code>reblock</code> = block actions; unblocks and hidden entries separate). Per-100k rates use the currently selected active-user denominator (${ctx.modeLabel.toLowerCase()}: ${f0(ae)} EN, ${f0(aa)} AR). Full dedicated pages: <a href="blocks.html">English Wikipedia blocks</a> and <a href="arwiki/blocks.html">Arabic Wikipedia blocks</a>.`,
      `${cards}
      <div class="mt14">${summaryTable}</div>
      <div class="panel cs-note mt14"><p><b>Key block-log findings.</b> English Wikipedia records <b>${f0(se.block_actions)}</b> block actions versus <b>${f0(sa.block_actions)}</b> on Arabic Wikipedia — <b>${ratioFmt(div(se.block_actions, sa.block_actions))}</b> more raw block actions. Once normalized by active users, the gap narrows dramatically: <b>${f0(perE)}</b> vs <b>${f0(perA)}</b> block actions per 100,000 active users (<b>${ratioFmt(div(perA, perE))}</b> Arabic ÷ English). The reason mix differs: the top English category is <b>${esc(topE.label)}</b> (${pct(topE.share, 1)}), while the top Arabic category is <b>${esc(topA.label)}</b> (${pct(topA.share, 1)}). Target composition is very different: temporary accounts are <b>${pct(tempE.share, 1)}</b> of English block actions vs <b>${pct(tempA.share, 1)}</b> of Arabic, while IP addresses/ranges are <b>${pct(div(ipE, se.block_actions), 1)}</b> vs <b>${pct(div(ipA, sa.block_actions), 1)}</b>.</p></div>
      <div class="mt14">${timeCharts}</div>
      <div class="mt14">${monthTable}</div>
      <div class="mt14">${reasonChart}</div>
      <div class="mt14">${reasonTable}</div>
      <div class="mt14">${reasonRawGrid}</div>
      <div class="mt14">${chartGrid([targetChart, chartCard('Target type table', 'Counts and shares of block actions', targetTable)], 2)}</div>
      <div class="mt14">${chartCard('Duration buckets comparison', 'Parsed duration buckets for block + reblock actions', durationTable)}</div>`,
      'blocks');
  }

  function renderAiBlocks(ctx) {
    const be = ctx.blocks.en, ba = ctx.blocks.ar;
    const ae = ctx.dE.active, aa = ctx.dA.active;
    const aiE = be.ai || { count: 0, share_of_block_actions: 0, categories: [], top_raw: [], monthly: [], target_types: [] };
    const aiA = ba.ai || { count: 0, share_of_block_actions: 0, categories: [], top_raw: [], monthly: [], target_types: [] };
    const peakE = (aiE.monthly || []).slice().sort((x, y) => y.count - x.count)[0] || { label: '—', count: 0 };
    const peakA = (aiA.monthly || []).slice().sort((x, y) => y.count - x.count)[0] || { label: '—', count: 0 };
    const topAiE = (aiE.categories || [])[0] || { label: '—', share: 0, count: 0 };
    const topAiA = (aiA.categories || [])[0] || { label: '—', share: 0, count: 0 };
    const cards = statGrid([
      statCard('AI-related block actions (raw)', `${f0(aiE.count)} EN · ${f0(aiA.count)} AR`, `Total in 2026; English raw ÷ Arabic = ${ratioFmt(div(aiE.count, aiA.count))}`, 'pink'),
      statCard('Share of all block actions', `${pct(aiE.share_of_block_actions, 2)} EN · ${pct(aiA.share_of_block_actions, 2)} AR`, `${f0(be.summary.block_actions)} vs ${f0(ba.summary.block_actions)} total block actions`, 'gold'),
      statCard('AI-related blocks per 100k active users', `${f1(div(aiE.count, ae) * 100000)} EN · ${f1(div(aiA.count, aa) * 100000)} AR`, `${ratioFmt(div(div(aiE.count, ae), div(aiA.count, aa)))} English vs Arabic`, 'teal'),
      statCard('Peak AI-related month', `${esc(peakE.label)} EN · ${esc(peakA.label)} AR`, `${f0(peakE.count)} vs ${f0(peakA.count)} AI-related blocks`, 'purple'),
      statCard('Top AI subcategory', `${pct(topAiE.share, 1)} EN · ${pct(topAiA.share, 1)} AR`, `EN: ${topAiE.label} · AR: ${topAiA.label}`, 'blue'),
      statCard('AI-related target mix', `${f0(((aiE.target_types || []).find((x) => x.key === 'registered_account') || { share: 0 }).count)} EN · ${f0(((aiA.target_types || []).find((x) => x.key === 'registered_account') || { share: 0 }).count)} AR`, `Registered-account AI blocks; see tables for other target types`, 'green')
    ]);
    const monthLbls = be.monthly.map((m) => MONTH_SHORT_CS[Number(m.month.split('-')[1]) - 1] || m.month);
    const aiMonthShareE = (aiE.monthly || []).map((m, i) => div(m.count || 0, (be.monthly[i] || {}).block_actions || 1) * 100);
    const aiMonthShareA = (aiA.monthly || []).map((m, i) => div(m.count || 0, (ba.monthly[i] || {}).block_actions || 1) * 100);
    const monthChart = lineBox('AI-related blocks as a share of monthly block actions', 'AI-related block actions ÷ all block actions in the same month (UTC)', [
      { name: 'English Wikipedia', values: aiMonthShareE, color: COL_EN, fill: true },
      { name: 'Arabic Wikipedia', values: aiMonthShareA, color: COL_AR, fill: true }
    ], monthLbls, { fmtY: (v) => f2(v) + '%', maxLabels: 12, aria: 'AI-related block share by month' });
    const catKeys = [];
    const catE = {}, catA = {};
    (aiE.categories || []).forEach((c) => { catE[c.key] = c; if (!catKeys.includes(c.key)) catKeys.push(c.key); });
    (aiA.categories || []).forEach((c) => { catA[c.key] = c; if (!catKeys.includes(c.key)) catKeys.push(c.key); });
    const aiCatLabel = (k) => { const c = (aiE.categories || []).find((x) => x.key === k) || (aiA.categories || []).find((x) => x.key === k); return c ? c.label : k; };
    const aiCatChart = groupedHorizontalBox('AI-related block subcategories', 'Share of all block actions in that wiki (both on same % scale)', catKeys.map(aiCatLabel), [
      { name: 'English Wikipedia', color: COL_EN, values: catKeys.map((k) => div((catE[k] || { count: 0 }).count, be.summary.block_actions) * 100), fmt: (v) => f2(v) + '%' },
      { name: 'Arabic Wikipedia', color: COL_AR, values: catKeys.map((k) => div((catA[k] || { count: 0 }).count, ba.summary.block_actions) * 100), fmt: (v) => f2(v) + '%' }
    ]);
    const aiCatRows = catKeys.map((k) => {
      const e = catE[k] || { count: 0, share: 0 }, a = catA[k] || { count: 0, share: 0 };
      return [`<b>${esc(aiCatLabel(k))}</b>`, h(f0(e.count)), h(pct(e.share, 2)), h(f0(a.count)), h(pct(a.share, 2))];
    });
    const aiCatTable = tableBox(['AI-related subcategory', { label: 'EN count', num: true }, { label: 'EN share of EN AI blocks', num: true }, { label: 'AR count', num: true }, { label: 'AR share of AR AI blocks', num: true }], aiCatRows);
    const aiRawCard = (B, title) => {
      const rows = ((B.ai && B.ai.top_raw) || []).slice(0, 8).map((x, i) => [
        c(`<span class="rank">${i + 1}</span>`),
        `<span title="${esc(x.reason)}">${esc(x.reason)}</span>`,
        c(esc(blockAiCatLabel(B, x.category))),
        h(f0(x.count)), h(pct(x.share, 2))
      ]);
      return chartCard(title, 'Top cleaned AI-related block summaries', tableBox(['#', 'AI-related block summary (cleaned)', 'AI subcategory', { label: 'Count', num: true }, { label: 'Share of AI blocks', num: true }], rows));
    };
    const targetRowsFor = (B) => (B.ai.target_types || []).map((t) => ({ label: t.label, count: t.count, share: t.share }));
    const aiTargetTable = tableBox(['AI target type', { label: 'EN count', num: true }, { label: 'EN share', num: true }, { label: 'AR count', num: true }, { label: 'AR share', num: true }], ['registered_account', 'temporary_account', 'ip_address', 'ip_range', 'unknown'].map((key) => {
      const e = (aiE.target_types || []).find((x) => x.key === key) || { count: 0, share: 0 };
      const a = (aiA.target_types || []).find((x) => x.key === key) || { count: 0, share: 0 };
      const label = ((aiE.target_types || []).find((x) => x.key === key) || (aiA.target_types || []).find((x) => x.key === key) || { label: key }).label;
      return [`<b>${esc(label)}</b>`, h(f0(e.count)), h(pct(e.share, 2)), h(f0(a.count)), h(pct(a.share, 2))];
    }));
    const diffCats = (aiE.categories || []).map((c) => `${c.label}: ${f0(c.count)}`).slice(0, 5);
    return section('AI-related blocks — LLM misuse, AI agents and AI-generated content',
      `Dedicated analysis of block actions whose summaries mention AI, LLMs / large language models, ChatGPT / OpenAI, AI agents, AI bots, AI slop/spam or AI-generated content, in either English or Arabic wording. Keyword matching is recall-oriented and depends on what the blocking administrator wrote in the summary; it cannot detect undocumented AI use. Full block-log page: <a href="blocks.html#ai">English Wikipedia blocks — AI section</a> / <a href="arwiki/blocks.html#ai">Arabic Wikipedia blocks — AI section</a>.`,
      `${cards}
      <div class="mt14">${monthChart}</div>
      <div class="mt14">${chartGrid([aiCatChart, chartCard('AI subcategory comparison', 'Counts and shares of each wiki’s AI-related block actions', aiCatTable)], 1)}</div>
      <div class="mt14">${chartCard('AI-related target types', 'Target mix of AI-related block actions', aiTargetTable)}</div>
      <div class="mt14">${chartGrid([aiRawCard(be, 'Top AI-related block reasons — English Wikipedia'), aiRawCard(ba, 'Top AI-related block reasons — Arabic Wikipedia')], 1)}</div>
      <div class="panel cs-note mt14"><p><b>AI-block reading.</b> English Wikipedia has <b>${f0(aiE.count)}</b> AI-related block actions (<b>${pct(aiE.share_of_block_actions, 2)}</b> of block actions; <b>${f1(div(aiE.count, ae) * 100000)}</b> per 100k active users), peaking in <b>${esc(peakE.label)}</b> (${f0(peakE.count)} blocks). Its top AI subcategory is <b>${esc(topAiE.label)}</b> (${pct(topAiE.share, 1)} of AI blocks). Arabic Wikipedia has <b>${f0(aiA.count)}</b> AI-related block actions (<b>${pct(aiA.share_of_block_actions, 2)}</b>; <b>${f1(div(aiA.count, aa) * 100000)}</b> per 100k active users), peaking in <b>${esc(peakA.label)}</b> (${f0(peakA.count)}). Because block summaries are free text, these counts reflect both the incidence of AI-related abuse <i>and</i> whether administrators mention AI in block rationales; Arabic Wikipedia’s small count (${f0(aiA.count)}) should be interpreted as documented AI-related block rationales in 2026, not proof of lower underlying AI abuse.</p></div>`,
      'ai-blocks');
  }

  function fiveWikiList(ctx) {
    const mode = ctx.mode;
    const defs = [
      { key: 'en', name: 'English Wikipedia', short: 'English', color: COL_EN, data: ctx.datasets.en, blocks: ctx.blocks.en, site: 'index.html', blocksPage: 'blocks.html', cls: 'gold' },
      { key: 'ar', name: 'Arabic Wikipedia', short: 'Arabic', color: COL_AR, data: ctx.datasets.ar, blocks: ctx.blocks.ar, site: 'arwiki/index.html', blocksPage: 'arwiki/blocks.html', cls: 'teal' },
      { key: 'it', name: 'Italian Wikipedia', short: 'Italian', color: COL_IT, data: ctx.datasets.it, blocks: ctx.blocks.it, site: 'itwiki/index.html', blocksPage: 'itwiki/blocks.html', cls: 'blue' },
      { key: 'uk', name: 'Ukrainian Wikipedia', short: 'Ukrainian', color: COL_UK, data: ctx.datasets.uk, blocks: ctx.blocks.uk, site: 'ukwiki/index.html', blocksPage: 'ukwiki/blocks.html', cls: 'purple' },
      { key: 'zh', name: 'Chinese Wikipedia', short: 'Chinese', color: COL_ZH, data: ctx.datasets.zh, blocks: ctx.blocks.zh, site: 'zhwiki/index.html', blocksPage: 'zhwiki/blocks.html', cls: 'pink' }
    ];
    return defs.map((w) => {
      const d = derived(w.data);
      const s = summary(w.data);
      return { ...w, d, s, t: topStats(w.data), y: w.data.year, blocksData: w.blocks || {} };
    });
  }

  function fiveWikiGroupShares(w) {
    const groups = (w.y.groups || []);
    const total = num(w.s.edits) || 1;
    const m = {};
    groups.forEach((g) => { m[g.key] = num(g.edits); });
    return {
      anonymous: div(m.anonymous, total),
      new_registered: div(m.new_registered, total),
      autoconfirmed: div(m.autoconfirmed, total),
      mid: div(num(m.extended_confirmed) + num(m.editor), total),
      advanced_editor: div(m.advanced_editor, total),
      sysop: div(m.sysop, total),
      high_privilege: div(m.high_privilege, total),
      bot: div(m.bot, total)
    };
  }

  function renderFiveWikis(ctx) {
    const list = fiveWikiList(ctx);
    const en = list[0];
    const monthLabels = ((en.y.months || []).map((m, i) => MONTH_SHORT_CS[i] || m.month));
    const cards = statGrid(list.map((w) => statCard(
      w.name,
      f0(w.d.active) + ' active users',
      `${f0(w.s.edits)} edits · ${f0(w.d.n)} new articles · ${f0(w.blocksData.summary ? w.blocksData.summary.block_actions : 0)} block actions`,
      w.cls,
      `${w.name} 2026 snapshot; selected bot view`
    )));
    const headlineRows = list.map((w) => [
      `<b><a href="${w.site}">${esc(w.name)}</a></b>`,
      h(f0(w.s.active_users)), h(f0(w.s.edits)), h(f0(w.s.pages)), h(f0(w.d.n)), h(f0(w.s.creations)), h(bytes(w.s.added)), h(f0(w.s.avg_revision_size) + ' B'),
      c(`<a href="${w.site}">Home</a> · <a href="${w.blocksPage}">Blocks</a> · <a href="${w.blocksPage}#ai">AI blocks</a>`)
    ]);
    const headlineTable = tableBox([
      'Wiki', { label: 'Active users', num: true }, { label: 'Namespace 0 edits', num: true },
      { label: 'Articles edited', num: true }, { label: 'New articles', num: true },
      { label: 'New pages incl. redirects', num: true }, { label: 'Bytes added', num: true },
      { label: 'Avg article size', num: true }, 'Site pages'
    ], headlineRows);
    const normRows = list.map((w) => {
      const base = w.site.replace(/index\.html$/, '');
      return [
      `<b><a href="${w.site}">${esc(w.name)}</a></b>`,
      h(f2(w.d.editsPerUser)), h(f2(w.d.pagesPerUser)), h(f0(div(w.d.n, w.d.active) * 100000)),
      h(bytes(w.d.addedPerUser)), h(pct(w.d.creatorsShare, 2)), h(pct(w.d.minorShare, 2)),
      h(pct(w.t[0].top10Share, 2)), h(f2(w.d.gapMedian) + ' min'),
      c(`<a href="${base}all.html">All year</a> · <a href="${base}groups.html">Groups</a>`)
      ];
    });
    const normTable = tableBox([
      'Wiki', { label: 'Edits / active user', num: true }, { label: 'Articles edited / user', num: true },
      { label: 'New articles / 100k active', num: true }, { label: 'Bytes added / active user', num: true },
      { label: 'Creators share of active', num: true }, { label: 'Minor edit share', num: true },
      { label: 'Top-10 edit share', num: true }, { label: 'Median creation gap', num: true }, 'More'
    ], normRows);
    const normCharts = chartGrid([
      horizontalBox('Edits per active user — all five wikis', 'Namespace 0 edits ÷ active users (selected bot view)', list.map((w) => ({ label: w.name, value: w.d.editsPerUser, display: f2(w.d.editsPerUser), color: w.color }))),
      horizontalBox('New articles per 100k active users', 'Non-redirect namespace 0 creations ÷ active users × 100,000', list.map((w) => ({ label: w.name, value: div(w.d.n, w.d.active) * 100000, display: f0(div(w.d.n, w.d.active) * 100000), color: w.color }))),
      horizontalBox('Average article length after edit', 'Mean revision length in bytes after namespace 0 edits', list.map((w) => ({ label: w.name, value: w.d.avgRev, display: f0(w.d.avgRev) + ' B', color: w.color }), { fmtFn: (v) => f0(v) + ' B' })),
      horizontalBox('Bytes added per active user', 'Positive byte deltas ÷ active users', list.map((w) => ({ label: w.name, value: w.d.addedPerUser, display: bytes(w.d.addedPerUser), color: w.color }), { fmtFn: bytes }))
    ], 2);
    const seasonSeries = list.map((w) => ({
      name: w.name,
      color: w.color,
      values: (w.y.months || []).map((m) => div(m.edits, w.s.edits) * 100),
      fill: false
    }));
    const seasonChart = lineBox('Monthly share of annual edits — all five wikis', 'Each wiki’s monthly namespace 0 edits ÷ its own annual edits (%)', seasonSeries, monthLabels, { fmtY: (v) => f1(v) + '%', maxLabels: 12, aria: 'Monthly edit share for five wikis' });
    const groupShares = list.map((w) => ({ w, g: fiveWikiGroupShares(w) }));
    const groupTable = tableBox([
      'Wiki', { label: 'Anonymous / temp', num: true }, { label: 'New registered', num: true }, { label: 'Autoconfirmed', num: true },
      { label: 'Editor / extended', num: true }, { label: 'Advanced rights', num: true }, { label: 'Sysop', num: true },
      { label: 'High privilege', num: true }, { label: 'Bots', num: true }
    ], groupShares.map(({ w, g }) => [
      `<b><a href="${w.site.replace(/index\.html$/, '')}groups.html">${esc(w.name)}</a></b>`,
      h(pct(g.anonymous, 1)), h(pct(g.new_registered, 1)), h(pct(g.autoconfirmed, 1)), h(pct(g.mid, 1)),
      h(pct(g.advanced_editor, 1)), h(pct(g.sysop, 1)), h(pct(g.high_privilege, 1)), h(pct(g.bot, 1))
    ]));
    const topEdits = list.slice().sort((a, b) => b.s.edits - a.s.edits)[0];
    const topActive = list.slice().sort((a, b) => b.d.active - a.d.active)[0];
    const topPerUser = list.slice().sort((a, b) => b.d.editsPerUser - a.d.editsPerUser)[0];
    const topCre = list.slice().sort((a, b) => b.d.creationsPerUser - a.d.creationsPerUser)[0];
    const totalEdits = list.reduce((a, w) => a + num(w.s.edits), 0);
    const totalActive = list.reduce((a, w) => a + num(w.s.active_users), 0);
    return section('Five-wiki overview — English, Arabic, Italian, Ukrainian and Chinese Wikipedia (2026)',
      `This section integrates the three newly added projects into the cross-wiki comparison. The deep-dive sections that follow retain the original English-vs-Arabic analysis; this five-wiki lens puts all five projects on common raw and scale-free footprints using the currently selected bot view (${ctx.modeLabel.toLowerCase()}). Open each project’s own site from the <a href="wikis.html">5-wiki overview hub</a> or the links below.`,
      `${cards}
      <div class="panel cs-note mt14"><p><b>Scale snapshot.</b> Together the five wikis total <b>${f0(totalEdits)}</b> namespace 0 edits and <b>${f0(totalActive)}</b> summed per-wiki active users (the same person can edit multiple wikis). <b>${esc(topEdits.name)}</b> contributes the most raw edits (${f0(topEdits.s.edits)}), <b>${esc(topActive.name)}</b> the most active users (${f0(topActive.d.active)}), while <b>${esc(topPerUser.name)}</b> has the highest edits per active user (${f2(topPerUser.d.editsPerUser)}) and <b>${esc(topCre.name)}</b> the highest new articles per active user (${f3(topCre.d.creationsPerUser)}).</p></div>
      <div class="mt14">${headlineTable}</div>
      <div class="mt14">${tableBox(['Normalized measure (2026)', 'Scale-free value'], [
        ['Edits per active user', 'Namespace 0 edits ÷ active users'],
        ['New articles per 100k active users', 'Non-redirect creations ÷ active users × 100,000'],
        ['Bytes added per active user', 'Positive byte deltas ÷ active users'],
        ['Creator share', 'Creators of new articles ÷ active users'],
        ['Top-10 edit share', 'Top 10 users’ edits ÷ all namespace 0 edits'],
        ['Median creation gap', 'Median minutes between consecutive creations by the same user']
      ])}</div>
      <div class="mt14">${normTable}</div>
      <div class="mt14">${normCharts}</div>
      <div class="mt14">${seasonChart}</div>
      <div class="mt14">${chartCard('Editor-group composition across five wikis', 'Share of 2026 namespace 0 edits by exclusive primary user tier; Italian Wikipedia has no separate editor/extended-confirmed tier', groupTable)}</div>
      <div class="panel cs-note mt14"><p><b>How to read the five-wiki tables.</b> Italian, Ukrainian and Chinese Wikipedia are independent language communities with their own right structures, so tiers are harmonized into comparable categories: “Editor / extended” merges the editor group (Arabic, Ukrainian) and extended-confirmed group (English, Chinese); Italian Wikipedia has no such middle tier. Raw totals differ by orders of magnitude, while per-user and per-100k figures make the projects comparable. Use the header bot switch to check how bots change each wiki; all five sites have the same switch and datasets.</p></div>`,
      'five-wikis');
  }

  function renderFiveWikiBlocks(ctx) {
    const list = fiveWikiList(ctx).map((w) => {
      const B = w.blocksData || {};
      const s = B.summary || {};
      const ai = B.ai || { count: 0, share_of_block_actions: 0 };
      const per = div(s.block_actions || 0, w.d.active) * 100000;
      const aiPer = div(ai.count || 0, w.d.active) * 100000;
      const topCat = ((B.reasons && B.reasons.categories) || [])[0] || { label: '—', count: 0, share: 0 };
      const topAi = (ai.top_raw || [])[0] || { reason: '—', count: 0 };
      const topRaw = ((B.reasons && B.reasons.top_raw) || [])[0] || { reason: '—', count: 0 };
      return { ...w, B, bs: s, ai, per, aiPer, topCat, topAi, topRaw };
    });
    const totals = {
      blocks: list.reduce((a, w) => a + num(w.bs.block_actions), 0),
      ai: list.reduce((a, w) => a + num(w.ai.count), 0),
      active: list.reduce((a, w) => a + num(w.d.active), 0)
    };
    const highestRate = list.slice().sort((a, b) => b.per - a.per)[0];
    const highestAiRate = list.slice().sort((a, b) => b.aiPer - a.aiPer)[0];
    const topAiRaw = list.slice().sort((a, b) => num(b.ai.count) - num(a.ai.count))[0];
    const cards = statGrid([
      statCard('Block actions across five wikis', f0(totals.blocks), `${f0(list.reduce((a, w) => a + num(w.ai.count), 0))} AI-related; sum of per-wiki block + reblock`, 'gold'),
      statCard('Highest block action rate', `${f0(highestRate.per)} / 100k`, `${highestRate.name} (${f0(highestRate.bs.block_actions)} block actions)`, 'teal'),
      statCard('AI-related block actions across five wikis', f0(totals.ai), `Largest: ${topAiRaw.name} — ${f0(topAiRaw.ai.count)} (${pct(topAiRaw.ai.share_of_block_actions, 2)} of its block actions)`, 'pink'),
      statCard('Highest AI-related block rate', `${f1(highestAiRate.aiPer)} / 100k`, `${highestAiRate.name} — ${f0(highestAiRate.ai.count)} AI-related blocks`, 'purple')
    ]);
    const rows = list.map((w) => [
      `<b><a href="${w.site}">${esc(w.name)}</a></b>`,
      h(f0(w.bs.block_actions)), h(f0(w.per)), h(f0(w.bs.new_blocks)), h(f0(w.bs.unblocks)),
      h(esc(w.topCat.label)), h(pct(w.topCat.share, 1)),
      c(pct(div((w.B.target_types || []).find((x) => x.key === 'temporary_account')?.count || 0, w.bs.block_actions || 1), 1)),
      h(f0(w.ai.count)), h(pct(w.ai.share_of_block_actions, 2)), h(f1(w.aiPer)),
      c(`<a href="${w.blocksPage}">Blocks</a> · <a href="${w.blocksPage}#ai">AI section</a>`)
    ]);
    const table = tableBox([
      'Wiki', { label: 'Block actions', num: true }, { label: 'Per 100k active', num: true },
      { label: 'New blocks', num: true }, { label: 'Unblocks', num: true },
      'Top reason category', { label: 'Share', num: true }, { label: 'Temp accounts', num: true },
      { label: 'AI blocks', num: true }, { label: 'AI share', num: true }, { label: 'AI / 100k', num: true }, 'Pages'
    ], rows);
    const rateCharts = chartGrid([
      horizontalBox('Block actions per 100k active users — five wikis', 'Block + reblock actions ÷ active users × 100,000 (selected bot view)', list.map((w) => ({ label: w.name, value: w.per, display: f0(w.per), color: w.color }))),
      horizontalBox('AI-related block actions per 100k active users', 'Keyword-detected AI-related block + reblock actions ÷ active users × 100,000', list.map((w) => ({ label: w.name, value: w.aiPer, display: f1(w.aiPer), color: w.color }))),
      horizontalBox('AI-related share of all block actions', 'AI-related block actions ÷ all block + reblock actions', list.map((w) => ({ label: w.name, value: num(w.ai.share_of_block_actions) * 100, display: pct(w.ai.share_of_block_actions, 2), color: w.color }), { fmtFn: (v) => f2(v) + '%' })),
      horizontalBox('AI-related block actions — raw counts', 'Raw counts are dominated by English Wikipedia; compare per-100k above', list.map((w) => ({ label: w.name, value: num(w.ai.count), display: f0(w.ai.count), color: w.color })))
    ], 2);
    const aiMonths = ((list[0].B && list[0].B.monthly) || []).map((m, i) => MONTH_SHORT_CS[i] || m.month);
    const aiSeason = lineBox('Monthly share of each wiki’s AI-related block actions', 'Each wiki’s monthly AI-related block actions ÷ its own annual AI-related count (%)', list.map((w) => ({
      name: w.name, color: w.color, fill: false,
      values: ((w.ai.monthly || []).map((m) => div(m.count || 0, num(w.ai.count) || 1) * 100))
    })), aiMonths, { fmtY: (v) => f1(v) + '%', maxLabels: 12, aria: 'Monthly AI-related block share across five wikis' });
    const aiKeys = [];
    list.forEach((w) => (w.ai.categories || []).forEach((c) => { if (!aiKeys.includes(c.key)) aiKeys.push(c.key); }));
    const aiCatMap = {};
    list.forEach((w) => { aiCatMap[w.key] = {}; (w.ai.categories || []).forEach((c) => { aiCatMap[w.key][c.key] = c; }); });
    const aiCatLabel = (key) => {
      for (const w of list) { const c = (w.ai.categories || []).find((x) => x.key === key); if (c) return c.label; }
      return key;
    };
    const aiTableRows = aiKeys.map((key) => [
      `<b>${esc(aiCatLabel(key))}</b>`,
      ...list.map((w) => {
        const c = aiCatMap[w.key][key];
        return h(c ? `${f0(c.count)} (${pct(num(c.count) / (num(w.ai.count) || 1), 1)})` : '—');
      })
    ]);
    const aiCatTable = tableBox(['AI subcategory', ...list.map((w) => ({ label: `${w.short} count`, num: true }))], aiTableRows);
    const rawRows = list.map((w) => [
      `<b>${esc(w.name)}</b>`,
      `<span title="${esc(w.topRaw.reason)}">${esc(w.topRaw.reason)}</span>`,
      h(f0(w.topRaw.count)),
      `<span title="${esc(w.topAi.reason)}">${esc(w.topAi.reason)}</span>`,
      h(f0(w.topAi.count))
    ]);
    const rawTable = tableBox(['Wiki', 'Top block summary (cleaned)', { label: 'Count', num: true }, 'Top AI-related block summary (cleaned)', { label: 'AI count', num: true }], rawRows);
    return section('Five-wiki block logs & AI-related blocks',
      `Comparison of 2026 MediaWiki block-log activity across English, Arabic, Italian, Ukrainian and Chinese Wikipedia, including the AI-related block subset. Reason categories and AI detection now include Italian, Ukrainian and Chinese keywords; block summaries are free text, so keyword detection is recall-oriented and depends on what administrators wrote. Full per-wiki pages: ${list.map((w) => `<a href="${w.blocksPage}">${esc(w.short)} blocks</a>`).join(' · ')}.`,
      `${cards}
      <div class="mt14">${table}</div>
      <div class="mt14">${rateCharts}</div>
      <div class="mt14">${aiSeason}</div>
      <div class="mt14">${chartCard('AI-related block subcategories across five wikis', 'Counts and (in parentheses) share of that wiki’s AI-related block actions', aiCatTable)}</div>
      <div class="mt14">${rawTable}</div>
      <div class="panel cs-note mt14"><p><b>Block-log reading.</b> Raw block-log volume follows wiki size, so the per-100k chart is the fair comparison: <b>${esc(highestRate.name)}</b> has the highest block-action rate (${f0(highestRate.per)} per 100k active users). For AI-related blocks, <b>${esc(highestAiRate.name)}</b> has the highest documented rate (${f1(highestAiRate.aiPer)} per 100k); <b>${esc(topAiRaw.name)}</b> accounts for ${f0(topAiRaw.ai.count)} of the ${f0(totals.ai)} AI-related block actions across the five wikis. Italian, Ukrainian and Chinese block summaries are written in local languages, so lower documented AI counts in those wikis may reflect wording/mentioning as much as underlying incidence; treat the comparison as an indicator of administrator-documented AI-related blocks, not a prevalence estimate.</p></div>`,
      'five-wiki-blocks');
  }

  /* ---------- context, render, load ---------- */
  function buildContext() {
    const mode = INCLUDE_BOTS ? 'all' : 'nobots';
    const en = ALL.en[mode], ar = ALL.ar[mode];
    const sE = summary(en), sA = summary(ar);
    const dE = derived(en), dA = derived(ar);
    const activeRatio = div(dE.active, dA.active);
    const summaryAll = { en: summary(ALL.en.all), ar: summary(ALL.ar.all) };
    const botGroupAll = (d) => (d.year.groups || []).find((g) => g.key === 'bot') || null;
    const bgE = botGroupAll(ALL.en.all), bgA = botGroupAll(ALL.ar.all);
    const botShareAll = {
      en: {
        users: bgE ? div(bgE.users, summaryAll.en.active_users) : 0,
        edits: bgE ? div(bgE.edits, summaryAll.en.edits) : 0,
        added: bgE ? div(bgE.added, summaryAll.en.added) : 0
      },
      ar: {
        users: bgA ? div(bgA.users, summaryAll.ar.active_users) : 0,
        edits: bgA ? div(bgA.edits, summaryAll.ar.edits) : 0,
        added: bgA ? div(bgA.added, summaryAll.ar.added) : 0
      }
    };
    /* compute changes for edits, pages, n, added, bytes, avgRev */
    const effect = (allD, noD) => {
      const a = summary(allD), n = summary(noD);
      const changes = [
        div(num(a.edits) - num(n.edits), num(n.edits)) * 100,
        div(num(a.pages) - num(n.pages), num(n.pages)) * 100,
        div(nr(a) - nr(n), nr(n)) * 100,
        div(num(a.added) - num(n.added), num(n.added)) * 100,
        div(num(a.avg_revision_size) - num(n.avg_revision_size), num(n.avg_revision_size)) * 100
      ];
      return {
        changes,
        editsDiff: num(a.edits) - num(n.edits),
        editsPct: div(num(a.edits) - num(n.edits), num(n.edits)),
        pagesPct: div(num(a.pages) - num(n.pages), num(n.pages)),
        nPct: div(nr(a) - nr(n), nr(n)),
        addedPct: div(num(a.added) - num(n.added), num(n.added)),
        avgRevPct: div(num(a.avg_revision_size) - num(n.avg_revision_size), num(n.avg_revision_size))
      };
    };
    const botEffect = {
      en: effect(ALL.en.all, ALL.en.nobots),
      ar: effect(ALL.ar.all, ALL.ar.nobots)
    };
    return {
      mode, modeLabel: mode === 'all' ? 'Bots included' : 'Bots excluded (default)',
      en, ar, sE, sA, dE, dA, activeRatio,
      botShareAll, botEffect,
      topStats: { en: topStats(en), ar: topStats(ar) },
      blocks: ALL.blocks,
      datasets: { en: ALL.en[mode], ar: ALL.ar[mode], it: ALL.it[mode], uk: ALL.uk[mode], zh: ALL.zh[mode] }
    };
  }

  function renderCaseStudy() {
    const ctx = buildContext();
    const brand = document.querySelector('.brand');
    if (brand) brand.innerHTML = '<span class="dot">📊</span> Five-Wiki Case Study · 2026';
    document.title = 'Five Wikipedias 2026 — Cross-Wiki Case Study';
    const navLink = document.querySelector('.topnav a[data-nav="case-study"]');
    if (navLink) navLink.classList.add('active');
    const html = [
      renderHero(ctx),
      renderToc(),
      renderAbstract(ctx),
      renderGuide(ctx),
      renderMethodology(ctx),
      renderFiveWikis(ctx),
      renderHeadline(ctx),
      renderNormalization(ctx),
      renderIntensity(ctx),
      renderContentSize(ctx),
      renderCreations(ctx),
      renderGroups(ctx),
      renderMonthly(ctx),
      renderActivity(ctx),
      renderConcentration(ctx),
      renderTopEditors(ctx),
      renderTopCreators(ctx),
      renderMonthlyTop(ctx),
      renderTopArticles(ctx),
      renderGroupDistributions(ctx),
      renderProductivity(ctx),
      renderCorrelations(ctx),
      renderNamespaces(ctx),
      renderScorecard(ctx),
      renderBots(ctx),
      renderBlocks(ctx),
      renderAiBlocks(ctx),
      renderFiveWikiBlocks(ctx),
      renderFaq(ctx),
      renderReconciliation(ctx),
      renderLimitations(ctx),
      renderConclusion(ctx),
      renderPages(ctx),
      renderAppendix(ctx)
    ].join('');
    $('#main').innerHTML = html;
    $('#main').style.display = '';
    $('#loading').style.display = 'none';
    renderFooter(ctx);
    renderNav();
    if (location.hash) {
      const el = document.getElementById(location.hash.slice(1));
      if (el) el.scrollIntoView();
    }
  }

  function renderFooter(ctx) {
    const el = $('#footer');
    if (!el) return;
    const mode = ctx.mode === 'all' ? 'bots included' : 'bots excluded (default)';
    el.innerHTML = `<div><b>Cross-wiki case study — English, Arabic, Italian, Ukrainian & Chinese Wikipedia 2026</b> · generated ${esc(ctx.en.meta.generated_at || '')} / ${esc(ctx.ar.meta.generated_at || '')} · UTC · namespace 0 (articles) · <b>${mode}</b></div>
      <div>Data: ${esc(ctx.en.meta.source.database || '')} and ${esc(ctx.ar.meta.source.database || '')} analytics replicas via Toolforge · static HTML/JSON · open through HTTP, not file://</div>`;
  }

  function renderNav() {
    const el = $('#navdays');
    if (!el) return;
    const months = (ALL && ALL.en.nobots.meta.months) || [];
    let html = `<a href="index.html">Home</a><a href="all.html">All Year</a>`;
    months.forEach((ym) => {
      const m = Number(ym.split('-')[1]);
      const short = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1];
      html += `<a href="month-${ym}.html">${short}</a>`;
    });
    html += `<a href="groups.html">Groups</a><a href="top-2026.html">Yearly Top</a>`;
    el.innerHTML = html;
  }

  function syncToggle() {
    const cb = $('#includeBotsToggle');
    if (!cb) return;
    cb.checked = INCLUDE_BOTS;
    const label = cb.closest('.bot-toggle');
    if (label) label.title = INCLUDE_BOTS
      ? 'Bots are included in all statistics — click to exclude'
      : 'Bots are excluded from all statistics — click to include';
  }

  function loadAll() {
    if (ALL) return Promise.resolve(ALL);
    const urls = {
      enAll: 'data.json', enNo: 'data-nobot.json',
      arAll: 'arwiki/data.json', arNo: 'arwiki/data-nobot.json',
      itAll: 'itwiki/data.json', itNo: 'itwiki/data-nobot.json',
      ukAll: 'ukwiki/data.json', ukNo: 'ukwiki/data-nobot.json',
      zhAll: 'zhwiki/data.json', zhNo: 'zhwiki/data-nobot.json',
      blocksEn: 'blocks.json', blocksAr: 'arwiki/blocks.json',
      blocksIt: 'itwiki/blocks.json', blocksUk: 'ukwiki/blocks.json', blocksZh: 'zhwiki/blocks.json'
    };
    return Promise.all(Object.entries(urls).map(([key, url]) => fetch(url).then((r) => {
      if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
      return r.json();
    }).then((d) => [key, d]))).then((entries) => {
      const o = Object.fromEntries(entries);
      ALL = {
        en: { all: o.enAll, nobots: o.enNo },
        ar: { all: o.arAll, nobots: o.arNo },
        it: { all: o.itAll, nobots: o.itNo },
        uk: { all: o.ukAll, nobots: o.ukNo },
        zh: { all: o.zhAll, nobots: o.zhNo },
        blocks: { en: o.blocksEn, ar: o.blocksAr, it: o.blocksIt, uk: o.blocksUk, zh: o.blocksZh }
      };
      return ALL;
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    try { INCLUDE_BOTS = localStorage.getItem(PREF_KEY) === '1'; } catch (e) { INCLUDE_BOTS = false; }
    syncToggle();
    const cb = $('#includeBotsToggle');
    if (cb) {
      cb.addEventListener('change', () => {
        INCLUDE_BOTS = cb.checked;
        try { localStorage.setItem(PREF_KEY, INCLUDE_BOTS ? '1' : '0'); } catch (e) {}
        syncToggle();
        if (!ALL) return;
        const loading = $('#loading');
        if (loading) { loading.style.display = ''; loading.textContent = 'Updating case study datasets ...'; }
        setTimeout(() => { try { renderCaseStudy(); } catch (err) { showError(err); } }, 0);
      });
    }
    const loading = $('#loading');
    if (loading) loading.textContent = 'Loading five Wikipedia datasets ...';
    loadAll().then(() => {
      try { renderCaseStudy(); } catch (err) { showError(err); }
    }).catch((err) => showError(err));
  });

  function showError(err) {
    const main = $('#main'), loading = $('#loading');
    if (loading) loading.style.display = 'none';
    if (main) {
      main.style.display = '';
      main.innerHTML = `<div class="callout">Could not build the case study: ${esc(err.message || err)}. Open the site through an HTTP server (for example <code>python3 -m http.server 8080</code>), not file://.</div>`;
    }
  }
})();

/* دراسة حالة عابرة للويكيات: ويكيبيديا الإنجليزية مقابل ويكيبيديا العربية (تحليلات 2026). */
(function () {
  'use strict';

  const PREF_KEY = 'wiki2026_include_bots';
  const COL_EN = '#f5c451';
  const COL_AR = '#2dd4bf';
  const COL_IT = '#60a5fa';
  const COL_UK = '#a78bfa';
  const COL_ZH = '#fb7185';
  const WEEK_SHORT = ['الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت', 'الأحد'];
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
    return f0(x) + ' بايت';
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
  function titleText(opts) { return opts.title || opts.aria || 'مخطط خطي'; }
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
        const label = opts.valueFmt ? opts.valueFmt(val) : `${f0(val)} تعديل`;
        html += `<div class="hm-cell" style="height:${rowH}px;background:${bg}" title="${esc((rowLabels[ri] || '') + ' · ' + (colLabels[ci] || '') + ': ' + label)}"></div>`;
      });
    });
    html += `</div></div>`;
    const scale = [0.12, 0.3, 0.5, 0.7, 0.95].map((a) => `<span style="background:rgba(45,212,191,${a})"></span>`).join('');
    html += `<div class="heatmap legend" style="min-width:0;display:flex;gap:8px;margin-top:8px">أقل <span class="hm-scale">${scale}</span> أكثر</div>`;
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
      { key: 'edits', label: 'تعديلات النطاق 0', get: (s) => num(s.edits), fmt: f0 },
      { key: 'pages', label: 'المقالات المُحرَّرة (صفحات فريدة)', get: (s) => num(s.pages), fmt: f0 },
      { key: 'n', label: 'المقالات المُنشأة (بدون تحويل)', get: (s) => nr(s), fmt: f0 },
      { key: 'creations', label: 'الصفحات الجديدة مع التحويلات', get: (s) => num(s.creations), fmt: f0 },
      { key: 'redirects', label: 'صفحات التحويل المُنشأة', get: (s) => num(s.redirect_creations !== undefined ? s.redirect_creations : num(s.creations) - nr(s)), fmt: f0 },
      { key: 'creators', label: 'منشئو المقالات الجديدة', get: (s) => num(s.creators), fmt: f0 },
      { key: 'added', label: 'البايتات المُضافة (الفروق الموجبة)', get: (s) => num(s.added), fmt: bytes },
      { key: 'net', label: 'صافي البايتات', get: (s) => num(s.net), fmt: bytes }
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
      { key: 'editsPerUser', label: 'التعديلات لكل مستخدم نشط', get: (x) => x.editsPerUser, fmt: f2, def: 'تعديلات النطاق 0 ÷ المستخدمون النشطون.' },
      { key: 'pagesPerUser', label: 'المقالات المُحرَّرة لكل مستخدم نشط', get: (x) => x.pagesPerUser, fmt: f2, def: 'صفحات النطاق 0 الفريدة المُحرَّرة ÷ المستخدمون النشطون.' },
      { key: 'creationsPerUser', label: 'المقالات المُنشأة لكل مستخدم نشط', get: (x) => x.creationsPerUser, fmt: f3, def: 'المقالات الجديدة بدون تحويل ÷ المستخدمون النشطون.' },
      { key: 'allCreationsPerUser', label: 'الصفحات الجديدة مع التحويلات لكل مستخدم نشط', get: (x) => x.allCreationsPerUser, fmt: f3, def: 'جميع إنشاءات النطاق 0 ÷ المستخدمون النشطون.' },
      { key: 'addedPerUser', label: 'البايتات المُضافة لكل مستخدم نشط', get: (x) => x.addedPerUser, fmt: (v) => f0(v) + ' بايت', def: 'الفروق الموجبة للبايتات ÷ المستخدمون النشطون.' },
      { key: 'netPerUser', label: 'صافي البايتات لكل مستخدم نشط', get: (x) => x.netPerUser, fmt: (v) => f0(v) + ' بايت', def: 'صافي فروق البايتات ÷ المستخدمون النشطون.' },
      { key: 'creatorsShare', label: 'نسبة المنشئين إلى المستخدمين النشطين', get: (x) => x.creatorsShare, fmt: (v) => pct(v, 2), def: 'منشئو المقالات الجديدة بدون تحويل ÷ المستخدمون النشطون.' },
      { key: 'creationsPerCreator', label: 'المقالات بدون تحويل لكل منشئ', get: (x) => x.creationsPerCreator, fmt: f2, def: 'المقالات الجديدة ÷ منشئيها.' },
      { key: 'bytesPerEdit', label: 'متوسط البايتات المُضافة لكل تعديل', get: (x) => x.bytesPerEdit, fmt: (v) => f1(v) + ' بايت', def: 'البايتات المُضافة ÷ تعديلات النطاق 0.' },
      { key: 'netPerEdit', label: 'متوسط صافي البايتات لكل تعديل', get: (x) => x.netPerEdit, fmt: (v) => f1(v) + ' بايت', def: 'صافي البايتات ÷ تعديلات النطاق 0.' },
      { key: 'avgRev', label: 'متوسط طول المقالة بعد التعديل', get: (x) => x.avgRev, fmt: (v) => f1(v) + ' بايت', def: 'متوسط طول المراجعة بالبايت بعد تعديلات النطاق 0 (len_sum ÷ التعديلات).' },
      { key: 'avgCre', label: 'متوسط حجم المقالة الجديدة', get: (x) => x.avgCre, fmt: (v) => f1(v) + ' بايت', def: 'متوسط طول المقالات المُنشأة بدون تحويل بالبايت.' },
      { key: 'redirectShare', label: 'نسبة التحويلات من الصفحات الجديدة', get: (x) => x.redirectShare, fmt: (v) => pct(v, 2), def: 'إنشاءات التحويل ÷ جميع إنشاءات النطاق 0.' },
      { key: 'minorShare', label: 'نسبة التعديلات الطفيفة', get: (x) => x.minorShare, fmt: (v) => pct(v, 2), def: 'التعديلات الطفيفة ÷ تعديلات النطاق 0.' },
      { key: 'editsPerPage', label: 'التعديلات لكل مقالة مُحرَّرة', get: (x) => x.editsPerPage, fmt: f2, def: 'التعديلات ÷ المقالات الفريدة المُحرَّرة.' },
      { key: 'addedPerPage', label: 'البايتات المُضافة لكل مقالة مُحرَّرة', get: (x) => x.addedPerPage, fmt: bytes, def: 'البايتات المُضافة ÷ المقالات الفريدة المُحرَّرة.' },
      { key: 'creationsPer1kPages', label: 'إنشاءات بدون تحويل لكل 1,000 مقالة مُحرَّرة', get: (x) => x.creationsPer1kPages, fmt: f2, def: 'المقالات الجديدة ÷ المقالات المُحرَّرة × 1,000.' },
      { key: 'gapAvg', label: 'متوسط فجوة الإنشاء (دقائق)', get: (x) => x.gapAvg, fmt: (v) => f2(v) + ' د', def: 'متوسط الدقائق بين إنشاءات متتالية بدون تحويل لمستخدم واحد.' },
      { key: 'gapMedian', label: 'وسيط فجوة الإنشاء (دقائق)', get: (x) => x.gapMedian, fmt: (v) => f2(v) + ' د', def: 'وسيط الدقائق بين الإنشاءات المتتالية.' },
      { key: 'gapSameAvg', label: 'متوسط فجوة الإنشاء في اليوم نفسه (دقائق)', get: (x) => x.gapSameAvg, fmt: (v) => f2(v) + ' د', def: 'متوسط الفجوة للأزواج الواقعة في التاريخ نفسه بتوقيت UTC.' },
      { key: 'gapP90', label: 'المئين 90 لفجوة الإنشاء (دقائق)', get: (x) => x.gapP90, fmt: (v) => f2(v) + ' د', def: 'المئين 90 لجميع فجوات الإنشاء.' }
    ];
  }

  function groupDefs() {
    return [
      { key: 'anonymous', label: 'مجهول / حساب مؤقت', match: ['anonymous'] },
      { key: 'new_registered', label: 'مسجَّل جديد', match: ['new_registered'] },
      { key: 'autoconfirmed', label: 'مؤكَّد تلقائيًا', match: ['autoconfirmed'] },
      { key: 'extended_editor', label: 'مؤكَّد ممتد / محرر', match: ['extended_confirmed', 'editor'] },
      { key: 'advanced_editor', label: 'محرر بصلاحيات متقدمة', match: ['advanced_editor'] },
      { key: 'sysop', label: 'إداري', match: ['sysop'] },
      { key: 'high_privilege', label: 'صلاحيات عليا', match: ['high_privilege'] },
      { key: 'bot', label: 'البوتات', match: ['bot'] }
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
      { key: 'edits', label: 'التعديلات', list: 'by_edits', field: 'edits', total: num(s.edits) },
      { key: 'creations', label: 'المقالات المُنشأة بدون تحويل', list: 'by_creations', field: 'creations', total: nr(s) },
      { key: 'added', label: 'البايتات المُضافة', list: 'by_bytes', field: 'added', total: num(s.added) }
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
    const modeLabel = ctx.mode === 'all' ? 'البوتات مُضمَّنة (جميع الحسابات)' : 'البوتات مستبعدة (العرض الافتراضي)';
    const pills = [
      `لقطة البيانات: 2026 حتى ${esc(ctx.en.meta.latest_date || ctx.sE.last_date || '')}`,
      'جميع الأوقات بتوقيت UTC',
      'النطاق 0 (المقالات) فقط',
      modeLabel,
      'مُطبَّع حسب المستخدمين النشطين وبصمة المحتوى وتحجيم السكان',
      'روابط لجميع صفحات التحليلات المُنشأة'
    ];
    return `<header class="hero cs-hero" id="top">
      <div class="eyebrow">دراسة حالة عابرة للويكيات · 2026 · خمس ويكيبيديات</div>
      <h1>دراسة حالة — خمس ويكيبيديات في 2026</h1>
      <p class="subtitle">مقارنة بأسلوب بحثي ومُعدَّلة حسب الحجم لتعديلات نطاق المقالات، وإنتاج المقالات الجديدة، ونمو البايتات، وتركيبة المساهمين، والإيقاع الزمني، والإشراف، وتركز أفضل المستخدمين في <b>ويكيبيديا الإنجليزية</b> و<b>العربية</b> و<b>الإيطالية</b> و<b>الأوكرانية</b> و<b>الصينية</b>. تدمج <b>أقسام الويكيبيديا الخمس</b> الجديدة جميع المشاريع على أساس خام وأساس لكل مستخدم نشط، بينما تحتفظ الأقسام المعمّقة بمقارنة <b>الإنجليزية مقابل العربية</b> الأصلية (حيث لديها الإنجليزية تقريبًا <b>${ratioFmt(ctx.activeRatio)}</b> ضعف عدد المستخدمين النشطين في العربية: ${f0(ctx.dE.active)} مقابل ${f0(ctx.dA.active)} في هذه اللقطة). كل مقارنة معروضة كرقم خام، أو لكل مستخدم، أو لكل 100,000 مستخدم نشط، أو بسيناريو تعداد السكان نفسه، أو لكل 1,000 مقالة مُحرَّرة، مع روابط للصفحات الأساسية على الموقع.</p>
      <div class="pills">${pills.map((p) => `<span class="pill">${p}</span>`).join('')}</div>
    </header>`;
  }

  function renderToc() {
    const items = [
      ['abstract', 'الملخص والاستنتاجات التنفيذية'], ['guide', 'كيف تقرأ دراسة الحالة — دليل باللغة الواضحة'],
      ['methodology', 'البيانات والنطاق والمنهجية'], ['five-wikis', 'نظرة عامة على الويكيبيديا الخمس — الإنجليزية والعربية والإيطالية والأوكرانية والصينية'], ['headline', 'المقارنة الرئيسية — الأحجام الخام (الإنجليزية مقابل العربية)'], ['normalization', 'التطبيع عند تعداد المستخدمين المتساوي'],
      ['intensity', 'الكثافة والكفاءة والمقاييس المستقلة عن الحجم'], ['content-size', 'بصمة المحتوى وتطبيع حجم الموقع'],
      ['creations', 'ديناميكيات إنشاء المقالات'], ['groups', 'مجموعات المحررين وتكوينهم'],
      ['monthly', 'الديناميكيات الشهرية والموسمية'], ['activity', 'إيقاع النشاط — ساعة UTC ويوم الأسبوع'],
      ['concentration', 'تركز أفضل المستخدمين'], ['top-editors', 'أفضل المحررين — ملف معمّق'], ['top-creators', 'أفضل منشئي المقالات — ملف معمّق'],
      ['monthly-top', 'متسابقو الأشهر والمستخدمون المتكررون'], ['top-articles', 'أكثر المقالات تحريرًا — حيث تتركز تعديلات المقالات'],
      ['group-dist', 'عدم المساواة داخل المجموعات وتوزيعات المستخدمين'], ['productivity', 'هرم كثافة التحرير — فئات المشاركة'],
      ['correlations', 'الارتباطات الشهرية وفحوص المتانة'], ['namespaces', 'بصمة النطاقات — سياق معلوماتي'],
      ['scorecard', 'بطاقة المقارنة — جميع المقاييس الرئيسية'], ['bots', 'حساسية البوتات — مستبعدة مقابل مُضمَّنة'],
      ['blocks', 'المستخدمون الممنوعون والإشراف — سجلات المنع والأسباب والتوقيت (الإنجليزية مقابل العربية)'], ['ai-blocks', 'المنع المتعلق بالذكاء الاصطناعي — إساءة النماذج والوكلاء والمحتوى المولد (الإنجليزية مقابل العربية)'], ['five-wiki-blocks', 'سجلات المنع والمنع المتعلق بالذكاء الاصطناعي في الويكيبيديا الخمس'],
      ['faq', 'الأسئلة الشائعة التفسيرية — أسئلة متكررة'], ['reconciliation', 'جودة البيانات وملاحظات المطابقة'],
      ['limitations', 'القيود ومهددات الصلاحية'], ['conclusion', 'الخلاصة والتركيب'],
      ['pages', 'استكشاف جميع صفحات الموقع'], ['appendix', 'الملحق — الصيغ والتعريفات']
    ];
    return `<nav class="cs-toc panel" aria-label="محتويات دراسة الحالة">
      <div class="cs-toc-title">محتويات دراسة الحالة</div>
      <ol class="cs-toc-list">${items.map(([id, label]) => `<li><a href="#${id}">${esc(label)}</a></li>`).join('')}</ol>
    </nav>`;
  }

  function renderAbstract(ctx) {
    const e = ctx.dE, a = ctx.dA;
    const scale = ctx.activeRatio;
    const cards = [
      statCard('حجم المستخدمين النشطين (خام)', ratioFmt(scale), `الإنجليزية ${f0(e.active)} مقابل العربية ${f0(a.active)} حسابًا نشطًا`, 'gold', 'نسبة المستخدمين النشطين في 2026: ويكيبيديا الإنجليزية ÷ ويكيبيديا العربية.'),
      statCard('حجم التعديلات (خام)', ratioFmt(div(e.edits, a.edits)), `الإنجليزية ${compact(e.edits)} مقابل العربية ${compact(a.edits)} تعديلًا`, 'teal'),
      statCard('التعديلات لكل مستخدم نشط', ratioFmt(div(a.editsPerUser, e.editsPerUser)) + ' للعربية', `العربية ${f2(a.editsPerUser)} مقابل الإنجليزية ${f2(e.editsPerUser)} تعديل/مستخدم`, 'blue'),
      statCard('المقالات الجديدة لكل مستخدم نشط', ratioFmt(div(a.creationsPerUser, e.creationsPerUser)) + ' للعربية', `العربية ${f2(a.creationsPerUser)} مقابل الإنجليزية ${f3(e.creationsPerUser)}/مستخدم`, 'purple'),
      statCard('البايتات المُضافة لكل مستخدم نشط', ratioFmt(div(a.addedPerUser, e.addedPerUser)) + ' للعربية', `العربية ${bytes(a.addedPerUser)} مقابل الإنجليزية ${bytes(e.addedPerUser)} لكل مستخدم`, 'green'),
      statCard('متوسط طول المقالة', ratioFmt(div(e.avgRev, a.avgRev)) + ' للإنجليزية', `الإنجليزية ${f1(e.avgRev)} بايت مقابل العربية ${f1(a.avgRev)} بايت`, 'pink'),
      statCard('متوسط فجوة الإنشاء', ratioFmt(div(e.gapAvg, a.gapAvg)) + ' للإنجليزية', `الإنجليزية ${f1(e.gapAvg)} مقابل العربية ${f1(a.gapAvg)} دقيقة`, 'orange')
    ];
    const findings = [
      `<b>الفرق في الحجم كبير جدًا.</b> في لقطة «${ctx.modeLabel}»، تمتلك ويكيبيديا الإنجليزية <b>${f0(e.active)}</b> مستخدمًا نشطًا في نطاق المقالات مقابل <b>${f0(a.active)}</b> في ويكيبيديا العربية — أي <b>${ratioFmt(scale)}</b> حسابات نشطة أكثر. يختلف إجمالي التعديلات الخام بفارق <b>${ratioFmt(div(e.edits, a.edits))}</b>، وتختلف المقالات الفريدة المُحرَّرة بفارق <b>${ratioFmt(div(e.pages, a.pages))}</b>.`,
      `<b>الإنتاج الخام يقلل من كثافة المحرر العربي.</b> عندما يكون المستخدمون النشطون هو المقام، يحقق محررو ويكيبيديا العربية في المتوسط <b>${f2(a.editsPerUser)}</b> تعديلًا مقابل <b>${f2(e.editsPerUser)}</b> في ويكيبيديا الإنجليزية (<b>${ratioFmt(div(a.editsPerUser, e.editsPerUser))}</b> للعربية).`,
      `<b>إنشاء المقالات هو أكبر فجوة.</b> تنتج ويكيبيديا العربية <b>${f2(a.creationsPerUser)}</b> مقالة جديدة بدون تحويل لكل مستخدم نشط مقابل <b>${f3(e.creationsPerUser)}</b> في ويكيبيديا الإنجليزية — أعلى بنسبة <b>${ratioFmt(div(a.creationsPerUser, e.creationsPerUser))}</b> لكل مستخدم نشط. يشكل المنشئون <b>${pct(a.creatorsShare, 2)}</b> من المستخدمين النشطين في العربية مقابل <b>${pct(e.creatorsShare, 2)}</b> في الإنجليزية، وينشئ المنشئ العربي <b>${ratioFmt(div(a.creationsPerCreator, e.creationsPerCreator))}</b> مقالة إضافية لكل منشئ.`,
      `<b>يضيف المحررون العرب بايتات أكثر بكثير لكل محرر وينشئون مقالات جديدة أكبر.</b> البايتات المُضافة لكل مستخدم نشط أعلى بنسبة <b>${ratioFmt(div(a.addedPerUser, e.addedPerUser))}</b> في ويكيبيديا العربية (${bytes(a.addedPerUser)} مقابل ${bytes(e.addedPerUser)})، ومتوسط حجم المقالة الجديدة <b>${f1(a.avgCre)} بايت</b> مقابل <b>${f1(e.avgCre)} بايت</b> (<b>${ratioFmt(div(a.avgCre, e.avgCre))}</b>). المقالات الإنجليزية أطول في المتوسط بعد التعديلات (<b>${f1(e.avgRev)} بايت</b> مقابل <b>${f1(a.avgRev)} بايت</b>، <b>${ratioFmt(div(e.avgRev, a.avgRev))}</b> للإنجليزية) وتتلقى تعديلات أكثر لكل مقالة مُحرَّرة (<b>${ratioFmt(e.editsPerPage ? div(e.editsPerPage, a.editsPerPage) : 0)}</b> للإنجليزية).`,
      `<b>ينشئ المحررون العرب المقالات أسرع بكثير.</b> متوسط الفجوة بين إنشاءات متتالية بدون تحويل هو <b>${f1(a.gapAvg)} دقيقة</b> في ويكيبيديا العربية مقابل <b>${f1(e.gapAvg)} دقيقة</b> في الإنجليزية (أقصر بـ <b>${ratioFmt(div(e.gapAvg, a.gapAvg))}</b>)؛ ووسيط الفجوة <b>${f1(a.gapMedian)} دقيقة</b> مقابل <b>${f1(e.gapMedian)} دقيقة</b> (أقصر بـ <b>${ratioFmt(div(e.gapMedian, a.gapMedian))}</b>).`,
      `<b>سياسة البوتات حساسية جوهرية.</b> الانتقال من استبعاد البوتات إلى تضمينها يضيف <b>${signed(ctx.botEffect.en.editsPct * 100, 1)}%</b> تعديلًا في ويكيبيديا الإنجليزية و<b>${signed(ctx.botEffect.ar.editsPct * 100, 1)}%</b> في ويكيبيديا العربية. في عرض جميع الحسابات تشكل البوتات <b>${pct(ctx.botShareAll.en.edits, 2)}</b> من تعديلات الإنجليزية و<b>${pct(ctx.botShareAll.ar.edits, 2)}</b> من تعديلات العربية. العرض الافتراضي للموقع يستبعد البوتات؛ ومفتاح الهيدر يبدّل كل الصفحات وهذه الدراسة بين العالمين.`,
      `<b>التطبيع يغيّر الاستنتاجات وليس الأحجام فقط.</b> في الأرقام الخام تهيمن ويكيبيديا الإنجليزية على كل أحجام الإنتاج؛ وعلى أساس كل مستخدم نشط تتقدم ويكيبيديا العربية في التعديلات وإنشاء المقالات والبايتات المُضافة وكثافة المنشئين، بينما تتقدم الإنجليزية في متوسط طول المقالة والتعديلات لكل مقالة مُحرَّرة. تتعامل الدراسة مع الجانبين كوقائع وصفية للقطة واحدة في 2026، وليس كترتيب أفضلية.`,
      `<b>أفضل المحررين وأكثر المقالات تحريرًا يحملون حصصًا كبيرة قابلة للقياس.</b> يستحوذ أفضل 10 محررين على <b>${pct(ctx.topStats.en[0].top10Share, 2)}</b> من تعديلات النطاق 0 الإنجليزية و<b>${pct(ctx.topStats.ar[0].top10Share, 2)}</b> من التعديلات العربية؛ ومتوسط تعديلات أفضل 10 لكل مستخدم في الإنجليزية يعادل <b>${ratioFmt(topEditorsData(ctx.en, ctx.dE).multipleOfOverallAvg)}</b> من متوسط المستخدم النشط العام (وفي العربية: <b>${ratioFmt(topEditorsData(ctx.ar, ctx.dA).multipleOfOverallAvg)}</b>). وتستحوذ أفضل 20 مقالة شهريًا على متوسط <b>${pct(topArticlesData(ctx.en).avgTop20Share, 2)}</b> من تعديلات الإنجليزية الشهرية و<b>${pct(topArticlesData(ctx.ar).avgTop20Share, 2)}</b> من التعديلات العربية الشهرية. وتفصّل أقسام مخصصة ملف أفضل المحررين، والمتصدرين الشهريين المتكررين، واستمرار المقالات في أفضل 20، وعدم المساواة داخل المجموعات.`
    ];
    return section('الملخص والاستنتاجات التنفيذية',
      `سؤال البحث: كيف تتقارن ويكيبيديا الإنجليزية والعربية بعد أخذ اختلاف تعداد المستخدمين النشطين وبصمة الموقع في الحسبان؟ اللقطة: سنة 2026 حتى تاريخها، ${esc(ctx.modeLabel)}.`,
      `<div class="cs-abstract panel">
        <p><b>الهدف.</b> مقارنة مشروعين لويكيميديا بحجمين مختلفين جدًا باستخدام تعريفات متطابقة وتطبيع شفاف. البيانات المصدر هي تجميعات النطاق 0 الخاصة بالموقعين لعام 2026: التعديلات، والمقالات الفريدة المُحرَّرة، والإنشاءات، والبايتات المُضافة والصافية، ومجموعات المستخدمين، والنشاط الشهري والساعي، وقوائم أفضل المستخدمين. جميع الأرقام بتوقيت UTC وتغطي الفترة من 2026-01-01 حتى آخر يوم متاح في النسخة المتماثلة (${esc(ctx.en.meta.latest_date || '')}).</p>
        <p><b>المنهج في جملة واحدة.</b> لمتغيرات العدد نحسب القيم الخام والقيم لكل 100,000 مستخدم نشط؛ وللمعدلات والمتوسطات نقارن مباشرة لأنها مستقلة عن الحجم؛ ولآثار حجم الموقع نقسم على المقالات الفريدة المُحرَّرة؛ ونعرض الإجماليات الخام على تعداد مستخدمين مشترك (بتحجيم ويكيبيديا العربية إلى قاعدة مستخدمي الإنجليزية وبتحجيم الإنجليزية إلى قاعدة العربية) لتلبية طلب المقارنة.</p>
        <p><b>النتيجة الرئيسية.</b> قاعدة المستخدمين النشطين في ويكيبيديا الإنجليزية أكبر <b>${ratioFmt(scale)}</b> وحجم التعديلات الخام أكبر <b>${ratioFmt(div(e.edits, a.edits))}</b>، ومع ذلك تنتج ويكيبيديا العربية <b>${ratioFmt(div(a.creationsPerUser, e.creationsPerUser))}</b> مقالات جديدة بدون تحويل أكثر لكل مستخدم نشط وتضيف <b>${ratioFmt(div(a.addedPerUser, e.addedPerUser))}</b> بايتات أكثر لكل مستخدم نشط. مقالات ويكيبيديا الإنجليزية أطول وأكثر تحريرًا لكل مقالة، بينما فئة منشئي المقالات في العربية أكبر وأكثر تركيزًا بين المنشئين (${pct(a.creatorsShare, 2)} مقابل ${pct(e.creatorsShare, 2)} من المستخدمين النشطين) وأسرع بين عمليات الإنشاء.</p>
      </div>
      ${statGrid(cards)}
      <div class="cs-finding-grid">${findings.map((x, i) => `<div class="cs-finding"><span class="cs-finding-num">F${i + 1}</span><div>${x}</div></div>`).join('')}</div>`,
      'abstract');
  }

  function renderMethodology(ctx) {
    const e = ctx.en, a = ctx.ar, sE = ctx.sE, sA = ctx.sA;
    const snapshotRows = [
      ['المشروع', 'ويكيبيديا الإنجليزية (enwiki)', 'ويكيبيديا العربية (arwiki)'],
      ['قاعدة بيانات التحليلات', esc(e.meta.source.database), esc(a.meta.source.database)],
      ['السنة / الفترة', '2026 حتى تاريخها', '2026 حتى تاريخها'],
      ['آخر يوم مراجعة متاح', esc(e.meta.latest_date || sE.last_date || ''), esc(a.meta.latest_date || sA.last_date || '')],
      ['عدد الأيام المُحمَّلة', f0(e.meta.days_covered || sE.days), f0(a.meta.days_covered || sA.days)],
      ['نطاق الصفحات', 'النطاق 0 (المقالات) فقط', 'النطاق 0 (المقالات) فقط'],
      ['المنطقة الزمنية', 'UTC', 'UTC'],
      ['تصفية الحسابات في هذا العرض', ctx.mode === 'all' ? 'البوتات مُضمَّنة' : 'البوتات مستبعدة (افتراضيًا)', ctx.mode === 'all' ? 'البوتات مُضمَّنة' : 'البوتات مستبعدة (افتراضيًا)'],
      ['تعريف البوت', 'مجموعة bot/flow-bot أو اسم المستخدم يحتوي bot / بوت (دون حساسية لحالة الأحرف)', 'مجموعة bot/flow-bot أو اسم المستخدم يحتوي bot / بوت (دون حساسية لحالة الأحرف)'],
      ['المستخدم النشط', 'فاعل فريد لديه تعديل واحد على الأقل في النطاق 0 خلال الفترة', 'فاعل فريد لديه تعديل واحد على الأقل في النطاق 0 خلال الفترة'],
      ['مصدر الوصول', 'Toolforge عبر lokasbot · ssh toolforge ← sql -N enwiki', 'Toolforge عبر lokasbot · ssh toolforge ← sql -N arwiki']
    ];
    const snapshot = tableBox(['البُعد', 'ويكيبيديا الإنجليزية', 'ويكيبيديا العربية'], snapshotRows.map((r) => [esc(r[0]), esc(r[1]), esc(r[2])]));
    const formulas = [
      ['لكل 100,000 مستخدم نشط', 'per_100k(M) = M / active_users × 100,000', 'تزيل حجم تعداد المحررين النشطين من مقاييس العدد؛ قابلة للمقارنة مباشرة بين الويكيين.'],
      ['العربية عند قاعدة مستخدمي الإنجليزية', 'AR_scaled = M_AR × (active_users_EN / active_users_AR)', 'تحجيم خطي افتراضي: «ماذا سيعني معدل ويكيبيديا العربية المرصود لو كان لديها تعداد مستخدمي ويكيبيديا الإنجليزية النشطين؟»'],
      ['الإنجليزية عند قاعدة مستخدمي العربية', 'EN_scaled = M_EN × (active_users_AR / active_users_EN)', 'السيناريو العكسي المطابق للمقارنة عند نفس التعداد السكاني.'],
      ['النسبة المُعدَّلة بالحجم', 'R = (M_AR / active_users_AR) / (M_EN / active_users_EN)', 'لمقاييس العدد فقط؛ R > 1 يعني معدلًا أعلى لكل مستخدم نشط في ويكيبيديا العربية؛ R = 1 يعني التكافؤ.'],
      ['النسبة المستقلة عن الحجم', 'R = M_AR / M_EN', 'للمعدلات والمتوسطات والحصص والفجوات والأحجام المستقلة أصلًا عن عدد المستخدمين النشطين.'],
      ['لكل 1,000 مقالة مُحرَّرة', 'per_1k_pages(M) = M / distinct_articles_edited × 1,000', 'تطبيع حسب بصمة محتوى الموقع باستخدام صفحات النطاق 0 الفريدة المُحرَّرة في 2026 كمؤشر تقريبي مرصود.']
    ];
    const formulaTable = tableBox(['التطبيع', 'الصيغة', 'التفسير'], formulas.map((r) => [`<b>${esc(r[0])}</b>`, `<code class="cs-code">${esc(r[1])}</code>`, esc(r[2])]));
    return section('البيانات والنطاق والمنهجية',
      'المصدر نفسه، والتعريفات نفسها، ومشروعان مختلفان. تفصل المنهجية بين الحجم الخام، وكثافة الاستخدام لكل مستخدم، وتطبيع بصمة المحتوى حتى لا يتحكم مقام واحد في الاستنتاج.',
      `${snapshot}
      <div class="mt14">${formulaTable}</div>
      <div class="cs-method-grid mt14">
        <div class="panel cs-note"><h3>لماذا المستخدمون النشطون هو المقام الأساسي</h3><p>المستخدمون النشطون هم المقياس الأكثر قابلية للمقارنة لتعداد المساهمين المتاح في البيانات: فاعلون فريدون لديهم تعديل واحد على الأقل في النطاق 0 خلال 2026. الإجابة بالتطبيع حسب المستخدمين النشطين هي: <i>بالنظر إلى مجموعة ثابتة من 100,000 محرر نشط، كم ينتج كل مشروع من التعديلات وإنشاء المقالات ونمو البايتات؟</i> هذا هو المقام الذي يطلبه طلب المقارنة (أرقام الإنجليزية على 100 ألف مستخدم مقابل أرقام العربية على قاعدتها، مع التحجيم المناسب).</p></div>
        <div class="panel cs-note"><h3>لماذا يحتاج حجم الموقع إلى عدسة ثانية</h3><p>لا تحتوي البيانات على العدد الإجمالي للمقالات أو حجم التفريغ الكامل XML. لكنها تحتوي على <b>صفحات النطاق 0 الفريدة المُحرَّرة في 2026</b>، و<b>البايتات المُضافة</b>، و<b>صافي البايتات</b>، و<b>متوسط طول المراجعة بعد التعديل</b>. لذلك نستخدم المقالات الفريدة المُحرَّرة باعتبارها <i>بصمة محتوى مرصودة لعام 2026</i>، وليست حجم الويكي الكلي، ونعرض مقاييس لكل 1,000 مقالة مُحرَّرة إلى جانب مقاييس كل مستخدم. بذلك لا ندّعي أن المقالات النشطة هي كل المقالات الموجودة.</p></div>
        <div class="panel cs-note"><h3>التعريفات المستخدمة في الدراسة</h3><ul class="cs-list"><li><b>التعديل:</b> مراجعة واحدة في النطاق 0 (المقالات) خلال 2026 بتوقيت UTC.</li><li><b>المستخدم النشط:</b> فاعل فريد لديه تعديل واحد على الأقل في النطاق 0 خلال الفترة.</li><li><b>المقالات المُحرَّرة:</b> صفحات النطاق 0 الفريدة التي تلقت تعديلًا واحدًا على الأقل خلال الفترة.</li><li><b>مقالة مُنشأة (بدون تحويل):</b> مراجعة في النطاق 0 مع parent id = 0 والصفحة الحالية ليست تحويلًا.</li><li><b>الصفحات الجديدة مع التحويلات:</b> جميع إنشاءات النطاق 0 بغض النظر عن حالة التحويل.</li><li><b>البايتات المُضافة:</b> مجموع فروق البايتات الموجبة؛ <b>صافي البايتات:</b> مجموع كل فروق البايتات الموقعة.</li><li><b>متوسط طول المقالة بعد التعديل:</b> مجموع أطوال المراجعات ÷ التعديلات (بايت).</li><li><b>فجوة الإنشاء:</b> الدقائق بتوقيت UTC بين إنشاءات متتالية بدون تحويل للمستخدم نفسه؛ ونعرض الوسيط والمتوسط ومتوسط اليوم نفسه والمئين 90.</li></ul></div>
        <div class="panel cs-note"><h3>ربط مجموعات المستخدمين والبوتات</h3><p>يعيّن المشروعان مستوى أساسيًا حصريًا واحدًا لكل حساب (أعلى دور) لمنع العد المزدوج. لدى ويكيبيديا الإنجليزية مستوى <code>extended_confirmed</code> بينما لدى ويكيبيديا العربية مستوى <code>editor</code>؛ ولذلك يظهران معًا في مخططات المجموعات العابرة للويكيات باسم <b>مؤكَّد ممتد / محرر</b> مع التنبيه صراحةً إلى أنهما ليسا تعريفين متطابقين للصلاحيات. البوتات مستبعدة افتراضيًا؛ حالة البوت = مجموعة <code>bot</code>/<code>flow-bot</code> <b>أو</b> احتواء اسم المستخدم على <code>bot</code> أو <code>بوت</code> (دون حساسية لحالة الأحرف)، حتى بدون علم بوت. مفتاح الهيدر يبدّل الويكيين معًا.</p></div>
      </div>
      <div class="panel cs-callout mt14"><b>إمكانية إعادة الإنتاج.</b> مجموعات البيانات الأساسية هي <code>data.json</code> (جميع الحسابات)، و<code>data-nobot.json</code> (البوتات مستبعدة)، و<code>arwiki/data.json</code>، و<code>arwiki/data-nobot.json</code>. منطق الاستعلامات في <code>fetch_data.py</code> / <code>arwiki/fetch_data.py</code>، والتجميع في <code>build_data.py</code> / <code>arwiki/build_data.py</code>، وتوليد الصفحات في <code>generate_pages.py</code> / <code>arwiki/generate_pages.py</code>. انظر <a href="../DOCUMENTATION.md">توثيق ويكيبيديا الإنجليزية</a> و<a href="DOCUMENTATION.md">توثيق ويكيبيديا العربية</a>.</div>`,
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
      'المقياس', { label: 'الإنجليزية خام', num: true }, { label: 'العربية خام', num: true }, { label: 'خام الإنجليزية ÷ العربية', num: true },
      { label: 'الإنجليزية لكل 100 ألف مستخدم نشط', num: true }, { label: 'العربية لكل 100 ألف مستخدم نشط', num: true }, { label: 'العربية ÷ الإنجليزية (مُعدَّلة بالحجم)', num: true }
    ], trs);
    const cats = ['التعديلات', 'المقالات المُحرَّرة', 'المقالات الجديدة', 'التحويلات', 'المنشئون', 'البايتات المُضافة', 'صافي البايتات'];
    const rawLead = [div(ctx.dE.edits, ctx.dA.edits), div(ctx.dE.pages, ctx.dA.pages), div(ctx.dE.n, ctx.dA.n), div(ctx.dE.redirects, ctx.dA.redirects), div(ctx.dE.creators, ctx.dA.creators), div(ctx.dE.added, ctx.dA.added), div(ctx.dE.net, ctx.dA.net)];
    const normLead = [div(ctx.dA.editsPerUser, ctx.dE.editsPerUser), div(ctx.dA.pagesPerUser, ctx.dE.pagesPerUser), div(ctx.dA.creationsPerUser, ctx.dE.creationsPerUser), div(div(ctx.dA.redirects, ctx.dA.active), div(ctx.dE.redirects, ctx.dE.active)), div(ctx.dA.creatorsShare, ctx.dE.creatorsShare), div(ctx.dA.addedPerUser, ctx.dE.addedPerUser), div(ctx.dA.netPerUser, ctx.dE.netPerUser)];
    const changeChart = groupedHorizontalBox('كيف يغيّر التطبيع القصة', 'النسبة الخام = الإنجليزية ÷ العربية؛ النسبة المُعدَّلة بالحجم = العربية ÷ الإنجليزية لكل مستخدم نشط. القيم أكبر من 1 ترجّح الجهة المذكورة في ذلك المقياس.', cats, [
      { name: 'التقدم الخام للإنجليزية (EN ÷ AR)', color: COL_EN, values: rawLead, fmt: ratioFmt },
      { name: 'التقدم المُعدَّل بالحجم للعربية (AR ÷ EN لكل مستخدم نشط)', color: COL_AR, values: normLead, fmt: ratioFmt }
    ]);
    return section('المقارنة الرئيسية — الأحجام الخام',
      `الإجماليات الخام والقيم المُعدَّلة بالحجم لمقاييس العدد الثمانية التي تقود بقية التقرير. ${ctx.mode === 'all' ? 'هذا العرض يتضمن البوتات.' : 'هذا العرض يستبعد البوتات (الافتراضي).'}`,
      `${table}
      <div class="mt14">${changeChart}</div>
      <div class="panel cs-note mt14"><p><b>قراءة الجدول.</b> عمود النسبة الأول يجيب: «كم مرة أكبر رقم الإنجليزية الخام؟». العمود الأخير يجيب: «بعد وضع المشروعين على قاعدة المستخدمين النشطين نفسها، كم مرة أكبر رقم العربية؟». مثلًا، تعديلات الإنجليزية الخام أكبر <b>${ratioFmt(div(ctx.dE.edits, ctx.dA.edits))}</b>، لكن لكل مستخدم نشط تعديلات العربية أكبر <b>${ratioFmt(div(ctx.dA.editsPerUser, ctx.dE.editsPerUser))}</b>. العبارتان صحيحتان لأن ويكيبيديا الإنجليزية لديها <b>${ratioFmt(ctx.activeRatio)}</b> مستخدمين نشطين أكثر.</p></div>`,
      'headline');
  }

  function renderNormalization(ctx) {
    const e = ctx.dE, a = ctx.dA;
    const scale = ctx.activeRatio;
    const defs = [
      ['التعديلات', e.edits, a.edits, f0],
      ['المقالات المُحرَّرة (صفحات فريدة)', e.pages, a.pages, f0],
      ['المقالات المُنشأة (بدون تحويل)', e.n, a.n, f0],
      ['الصفحات الجديدة مع التحويلات', e.creations, a.creations, f0],
      ['منشئو المقالات الجديدة', e.creators, a.creators, f0],
      ['البايتات المُضافة', e.added, a.added, bytes],
      ['صافي البايتات', e.net, a.net, bytes]
    ];
    const rows = defs.map(([label, ev, av, fmt]) => {
      const enAtAr = div(ev, scale), arAtEn = av * scale;
      const normRatio = div(div(av, a.active), div(ev, e.active));
      return [
        `<b>${esc(label)}</b>`, h(fmt(ev)), h(fmt(av)), h(fmt(enAtAr)), h(fmt(arAtEn)), h(ratioCell(normRatio))
      ];
    });
    const table = tableBox([
      'المقياس', { label: 'الإنجليزية الفعلي', num: true }, { label: 'العربية الفعلي', num: true },
      { label: `الإنجليزية عند قاعدة العربية (÷${f2(scale)})`, num: true },
      { label: `العربية عند قاعدة الإنجليزية (×${f2(scale)})`, num: true },
      { label: 'العربية ÷ الإنجليزية لكل مستخدم نشط', num: true }
    ], rows);
    const boxChart = (title, sub, enVal, arVal, fmt) => barBox(title, sub, [
      { label: 'ويكيبيديا الإنجليزية', value: enVal, display: fmt(enVal), cls: 'gold' },
      { label: 'ويكيبيديا العربية', value: arVal, display: fmt(arVal), cls: 'teal' }
    ], { fmtFn: fmt });
    const per100 = chartGrid([
      boxChart('التعديلات لكل 100,000 مستخدم نشط', 'تعديلات النطاق 0', div(e.edits, e.active) * 100000, div(a.edits, a.active) * 100000, compact),
      boxChart('المقالات الجديدة لكل 100,000 مستخدم نشط', 'إنشاءات بدون تحويل', div(e.n, e.active) * 100000, div(a.n, a.active) * 100000, compact),
      boxChart('البايتات المُضافة لكل 100,000 مستخدم نشط', 'فروق البايتات الموجبة', div(e.added, e.active) * 100000, div(a.added, a.active) * 100000, bytes),
      boxChart('المنشئون لكل 100,000 مستخدم نشط', 'منشئو المقالات بدون تحويل', div(e.creators, e.active) * 100000, div(a.creators, a.active) * 100000, compact)
    ], 2);
    return section('التطبيع عند تعداد المستخدمين المتساوي',
      `يقول الطلب: إذا عُرضت أرقام ويكيبيديا الإنجليزية على 100,000 مستخدم بينما لدى ويكيبيديا العربية 10,000 مستخدم، فاقسم أرقام العربية على 10 لتصبح المقارنة ممكنة. وبشكل أعم، اقسم كل عدد خام على تعداد المستخدمين النشطين الخاص به واضرب في 100,000. هنا معامل الحجم الفعلي هو <b>${f0(ctx.dE.active)} ÷ ${f0(ctx.dA.active)} = ${ratioFmt(scale)}</b>، لذا تُضرب إجماليات ويكيبيديا العربية الخام في <b>${f2(scale)}</b> عند التعبير عنها على قاعدة مستخدمي ويكيبيديا الإنجليزية النشطين، وتُقسم إجماليات الإنجليزية على <b>${f2(scale)}</b> عند قاعدة مستخدمي ويكيبيديا العربية.`,
      `${table}
      <div class="panel cs-callout mt14"><p><b>السيناريو المقابل بنفس التعداد السكاني بالكلمات.</b> لو كان لدى ويكيبيديا العربية عدد مستخدمي ويكيبيديا الإنجليزية النشطين (${f0(e.active)} مستخدمًا) واستمرت معدلاتها المرصودة لكل مستخدم، فإن إنتاجها في 2026 سيعني تقريبًا <b>${compact(a.edits * scale)} تعديلًا</b>، و<b>${compact(a.n * scale)} مقالة جديدة بدون تحويل</b>، و<b>${bytes(a.added * scale)} بايت مُضافة</b>، و<b>${compact(a.creators * scale)} منشئًا</b>. وبالعكس، لو حُجّمت ويكيبيديا الإنجليزية إلى قاعدة مستخدمي ويكيبيديا العربية النشطين (${f0(a.active)} مستخدمًا)، فإن إجمالياتها الخام ستعني نحو <b>${compact(e.edits / scale)} تعديلًا</b> و<b>${compact(e.n / scale)} مقالة جديدة</b>. هذه سيناريوهات خطية للتفسير وليست تنبؤات.</p></div>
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
      'مقياس مستقل عن الحجم', { label: 'ويكيبيديا الإنجليزية', num: true }, { label: 'ويكيبيديا العربية', num: true }, { label: 'العربية ÷ الإنجليزية', num: true }
    ], rows);
    const chartRows = [
      ['التعديلات / مستخدم', e.editsPerUser, a.editsPerUser, f2],
      ['المقالات المُحرَّرة / مستخدم', e.pagesPerUser, a.pagesPerUser, f2],
      ['المقالات الجديدة / مستخدم', e.creationsPerUser, a.creationsPerUser, f3],
      ['البايتات المُضافة / مستخدم', e.addedPerUser, a.addedPerUser, (v) => bytes(v)],
      ['نسبة المنشئين', e.creatorsShare, a.creatorsShare, (v) => pct(v, 2)],
      ['المقالات الجديدة / منشئ', e.creationsPerCreator, a.creationsPerCreator, f2],
      ['البايتات المُضافة / تعديل', e.bytesPerEdit, a.bytesPerEdit, (v) => f1(v) + ' بايت'],
      ['متوسط طول المقالة', e.avgRev, a.avgRev, (v) => f1(v) + ' بايت'],
      ['متوسط حجم المقالة الجديدة', e.avgCre, a.avgCre, (v) => f1(v) + ' بايت'],
      ['متوسط فجوة الإنشاء', e.gapAvg, a.gapAvg, (v) => f1(v) + ' د'],
      ['وسيط فجوة الإنشاء', e.gapMedian, a.gapMedian, (v) => f1(v) + ' د'],
      ['نسبة التحويلات', e.redirectShare, a.redirectShare, (v) => pct(v, 2)],
      ['نسبة التعديلات الطفيفة', e.minorShare, a.minorShare, (v) => pct(v, 2)],
      ['التعديلات / مقالة مُحرَّرة', e.editsPerPage, a.editsPerPage, f2],
      ['المقالات الجديدة / 1,000 مقالة مُحرَّرة', e.creationsPer1kPages, a.creationsPer1kPages, f2]
    ];
    const indexItems = chartRows.map(([label, ev, av]) => {
      const ratio = div(av, ev);
      return { label, value: ratio, display: ratioFmt(ratio) };
    });
    const chart = horizontalBox('مؤشر الأداء المُعدَّل بالحجم — العربية ÷ الإنجليزية', '1.00 = التكافؤ. بالنسبة للمتوسطات والحصص والفجوات هذه هي النسبة المباشرة؛ وبالنسبة للأعداد فهي تتضمن أصلًا التطبيع حسب المستخدمين النشطين. الأشرطة فوق 1 تعني أن ويكيبيديا العربية أعلى في ذلك المقياس؛ وتحت 1 تعني أن ويكيبيديا الإنجليزية أعلى.', indexItems, { fmtFn: ratioFmt });
    return section('الكثافة والكفاءة والمقاييس المستقلة عن الحجم',
      'هذه المقاييس تقسم أصلًا على التعديلات أو المستخدمين النشطين أو المنشئين أو الصفحات. وهي تجيب عن شكل المحرر أو التعديل أو المنشئ أو المقالة المُحرَّرة في المتوسط في كل مشروع، بمعزل عن إجمالي تعداد المشروع.',
      `${table}
      <div class="mt14">${chart}</div>
      <div class="cs-method-grid mt14">
        <div class="panel cs-note"><h3>حيث تكون ويكيبيديا العربية أعلى لكل مستخدم نشط</h3><p>التعديلات لكل مستخدم نشط: <b>${f2(a.editsPerUser)}</b> مقابل <b>${f2(e.editsPerUser)}</b> (${ratioFmt(div(a.editsPerUser, e.editsPerUser))}). المقالات المُنشأة بدون تحويل لكل مستخدم نشط: <b>${f2(a.creationsPerUser)}</b> مقابل <b>${f3(e.creationsPerUser)}</b> (${ratioFmt(div(a.creationsPerUser, e.creationsPerUser))}). البايتات المُضافة لكل مستخدم نشط: <b>${bytes(a.addedPerUser)}</b> مقابل <b>${bytes(e.addedPerUser)}</b> (${ratioFmt(div(a.addedPerUser, e.addedPerUser))}). نسبة المنشئين إلى المستخدمين النشطين: <b>${pct(a.creatorsShare, 2)}</b> مقابل <b>${pct(e.creatorsShare, 2)}</b> (${ratioFmt(div(a.creatorsShare, e.creatorsShare))}).</p></div>
        <div class="panel cs-note"><h3>حيث تكون ويكيبيديا الإنجليزية أعلى لكل مستخدم نشط أو لكل مقالة</h3><p>متوسط طول المقالة بعد التعديلات: <b>${f1(e.avgRev)} بايت</b> مقابل <b>${f1(a.avgRev)} بايت</b> (${ratioFmt(div(e.avgRev, a.avgRev))}). التعديلات لكل مقالة فريدة مُحرَّرة: <b>${f2(e.editsPerPage)}</b> مقابل <b>${f2(a.editsPerPage)}</b> (${ratioFmt(div(e.editsPerPage, a.editsPerPage))}). البايتات المُضافة لكل تعديل: <b>${f1(e.bytesPerEdit)} بايت</b> مقابل <b>${f1(a.bytesPerEdit)} بايت</b> (${ratioFmt(div(e.bytesPerEdit, a.bytesPerEdit))})؛ الفروق الموجبة الصغيرة تهيمن على حجم التعديل الإنجليزي، بينما تضيف التعديلات العربية بايتات أكثر بكثير لكل تعديل.</p></div>
        <div class="panel cs-note"><h3>سرعة الإنشاء وحجمه</h3><p>متوسط فجوة الإنشاء <b>${f1(a.gapAvg)} دقيقة</b> في ويكيبيديا العربية مقابل <b>${f1(e.gapAvg)} دقيقة</b> في الإنجليزية (${ratioFmt(div(a.gapAvg, e.gapAvg))} بهذا الطول)؛ ووسيط الفجوة <b>${f1(a.gapMedian)} دقيقة</b> مقابل <b>${f1(e.gapMedian)} دقيقة</b> (${ratioFmt(div(a.gapMedian, e.gapMedian))} بهذا الطول). متوسط حجم المقالة الجديدة بدون تحويل <b>${f1(a.avgCre)} بايت</b> مقابل <b>${f1(e.avgCre)} بايت</b> (${ratioFmt(div(a.avgCre, e.avgCre))} للعربية).</p></div>
        <div class="panel cs-note"><h3>ضابط التفسير</h3><p>نسبة كل مستخدم هي نسبة تجميعات، وليست ادعاءً بأن الحساب الفردي النمطي يتصرف بالطريقة نفسها. تتضمن قواعد المستخدمين النشطين مزيجًا مختلفًا من المحررين المجهولين/المؤقتين والحسابات الجديدة والمحررين المخضرمين والمستخدمين ذوي النشاط الكثيف؛ والأقسام التالية تفكك هذه الخلائط. يمكن أن تشوّه التوزيعات ذات الذيل الثقيل الفجوات والمتوسطات الخام، لذلك يُعرض الوسيط والمئين 90 إلى جانب المتوسط.</p></div>
      </div>`,
      'intensity');
  }

  function renderContentSize(ctx) {
    const e = ctx.dE, a = ctx.dA;
    const defs = [
      ['التعديلات لكل 1,000 مقالة مُحرَّرة', div(e.edits, e.pages) * 1000, div(a.edits, a.pages) * 1000, f1, 'المراجعات لكل مقالة فريدة مُحرَّرة خلال 2026'],
      ['البايتات المُضافة لكل مقالة مُحرَّرة', div(e.added, e.pages), div(a.added, a.pages), bytes, 'فرق البايتات الموجب ÷ المقالات المُحرَّرة'],
      ['صافي البايتات لكل مقالة مُحرَّرة', div(e.net, e.pages), div(a.net, a.pages), bytes, 'صافي فرق البايتات ÷ المقالات المُحرَّرة'],
      ['مقالات جديدة بدون تحويل لكل 1,000 مقالة مُحرَّرة', div(e.n, e.pages) * 1000, div(a.n, a.pages) * 1000, f1, 'ضغط الإنشاء نسبةً إلى بصمة المقالات المُحرَّرة في 2026'],
      ['صفحات جديدة مع التحويلات لكل 1,000 مقالة مُحرَّرة', div(e.creations, e.pages) * 1000, div(a.creations, a.pages) * 1000, f1, 'جميع إنشاءات النطاق 0 ÷ المقالات المُحرَّرة'],
      ['المنشئون لكل 1,000 مقالة مُحرَّرة', div(e.creators, e.pages) * 1000, div(a.creators, a.pages) * 1000, f1, 'منشئو المقالات الجديدة ÷ المقالات المُحرَّرة'],
      ['متوسط طول المقالة بعد التعديل', e.avgRev, a.avgRev, (v) => f1(v) + ' بايت', 'len_sum ÷ التعديلات']
    ];
    const rows = defs.map(([label, ev, av, fmt, note]) => [
      `<b>${esc(label)}</b><div class="muted small">${esc(note)}</div>`,
      h(fmt(ev)), h(fmt(av)), h(ratioCell(div(av, ev)))
    ]);
    const table = tableBox(['مقياس بصمة المحتوى', { label: 'ويكيبيديا الإنجليزية', num: true }, { label: 'ويكيبيديا العربية', num: true }, { label: 'العربية ÷ الإنجليزية', num: true }], rows);
    const cards = statGrid([
      statCard('المقالات الفريدة المُحرَّرة — الإنجليزية', f0(e.pages), `${f2(div(e.pages, e.active))} لكل مستخدم نشط`, 'gold'),
      statCard('المقالات الفريدة المُحرَّرة — العربية', f0(a.pages), `${f2(div(a.pages, a.active))} لكل مستخدم نشط`, 'teal'),
      statCard('فارق حجم المقالات المُحرَّرة', ratioFmt(div(e.pages, a.pages)), 'نسبة الإنجليزية ÷ العربية الخام', 'blue'),
      statCard('التعديلات لكل مقالة مُحرَّرة — الإنجليزية', f2(e.editsPerPage), 'مراجعات لكل مقالة مُحرَّرة', 'purple'),
      statCard('التعديلات لكل مقالة مُحرَّرة — العربية', f2(a.editsPerPage), 'مراجعات لكل مقالة مُحرَّرة', 'green'),
      statCard('البايتات المُضافة لكل مقالة مُحرَّرة', ratioFmt(div(a.addedPerPage, e.addedPerPage)) + ' للعربية', `الإنجليزية ${bytes(e.addedPerPage)} · العربية ${bytes(a.addedPerPage)}`, 'pink')
    ]);
    const charts = chartGrid([
      barBox('التعديلات لكل 1,000 مقالة مُحرَّرة', 'كثافة المراجعات على مستوى المقالة', [
        { label: 'ويكيبيديا الإنجليزية', value: div(e.edits, e.pages) * 1000, display: f1(div(e.edits, e.pages) * 1000), cls: 'gold' },
        { label: 'ويكيبيديا العربية', value: div(a.edits, a.pages) * 1000, display: f1(div(a.edits, a.pages) * 1000), cls: 'teal' }
      ], { fmtFn: f1 }),
      barBox('البايتات المُضافة لكل مقالة مُحرَّرة', 'بصمة تعديلات المقالات المرصودة في 2026', [
        { label: 'ويكيبيديا الإنجليزية', value: div(e.added, e.pages), display: bytes(div(e.added, e.pages)), cls: 'gold' },
        { label: 'ويكيبيديا العربية', value: div(a.added, a.pages), display: bytes(div(a.added, a.pages)), cls: 'teal' }
      ], { fmtFn: bytes }),
      barBox('مقالات جديدة بدون تحويل لكل 1,000 مقالة مُحرَّرة', 'الإنشاء نسبةً إلى البصمة المُحرَّرة', [
        { label: 'ويكيبيديا الإنجليزية', value: div(e.n, e.pages) * 1000, display: f1(div(e.n, e.pages) * 1000), cls: 'gold' },
        { label: 'ويكيبيديا العربية', value: div(a.n, a.pages) * 1000, display: f1(div(a.n, a.pages) * 1000), cls: 'teal' }
      ], { fmtFn: f1 })
    ], 3);
    return section('بصمة المحتوى وتطبيع حجم الموقع',
      'يصف المستخدمون النشطون تعداد المساهمين؛ أما «حجم الموقع» فيحتاج إلى عدسة منفصلة. نستخدم المقالات الفريدة في النطاق 0 التي حُرِّرت في 2026 كبصمة محتوى مرصودة، إضافة إلى متوسط طول المقالة بعد التعديل. هذا ليس العدد الإجمالي للمقالات في كل ويكيبيديا (فهذا الرقم غير موجود في البيانات)، بل الجزء من كل ويكيبيديا الذي تلقى نشاط تحرير فعليًا في 2026.',
      `${cards}
      <div class="mt14">${table}</div>
      <div class="mt14">${charts}</div>
      <div class="panel cs-note mt14"><p><b>خلاصة حجم الموقع.</b> بصمة المقالات المُحرَّرة في ويكيبيديا الإنجليزية خلال 2026 أكبر <b>${ratioFmt(div(e.pages, a.pages))}</b> من نظيرتها في ويكيبيديا العربية، وكل مقالة إنجليزية مُحرَّرة تتلقى <b>${ratioFmt(div(e.editsPerPage, a.editsPerPage))}</b> تعديلات أكثر في المتوسط. بصمة ويكيبيديا العربية هي <b>${f0(a.pages)}</b> مقالة، ومع ذلك يضيف محرروها <b>${ratioFmt(div(a.addedPerPage, e.addedPerPage))}</b> بايتات أكثر لكل مقالة مُحرَّرة وينشئون <b>${ratioFmt(div(a.creationsPer1kPages, e.creationsPer1kPages))}</b> مقالة جديدة بدون تحويل لكل 1,000 مقالة مُحرَّرة.</p></div>`,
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
      ['نسبة المنشئين إلى المستخدمين النشطين', e.creatorsShare, a.creatorsShare, (v) => pct(v, 2)],
      ['المقالات الجديدة بدون تحويل لكل مستخدم نشط', e.creationsPerUser, a.creationsPerUser, f3],
      ['المقالات الجديدة بدون تحويل لكل منشئ', e.creationsPerCreator, a.creationsPerCreator, f2],
      ['نسبة التحويلات من الصفحات الجديدة', e.redirectShare, a.redirectShare, (v) => pct(v, 2)],
      ['متوسط حجم المقالة الجديدة', e.avgCre, a.avgCre, (v) => f1(v) + ' بايت'],
      ['متوسط فجوة الإنشاء', e.gapAvg, a.gapAvg, (v) => f1(v) + ' دقيقة'],
      ['وسيط فجوة الإنشاء', e.gapMedian, a.gapMedian, (v) => f1(v) + ' دقيقة'],
      ['متوسط فجوة الإنشاء في اليوم نفسه', e.gapSameAvg, a.gapSameAvg, (v) => f1(v) + ' دقيقة'],
      ['المئين 90 لفجوة الإنشاء', e.gapP90, a.gapP90, (v) => f1(v) + ' دقيقة']
    ];
    const table = tableBox(['مقياس الإنشاء', { label: 'ويكيبيديا الإنجليزية', num: true }, { label: 'ويكيبيديا العربية', num: true }, { label: 'العربية ÷ الإنجليزية', num: true }], defs.map(([label, ev, av, fmt]) => [
      `<b>${esc(label)}</b>`, h(fmt(ev)), h(fmt(av)), h(ratioCell(div(av, ev)))
    ]));
    const cards = statGrid([
      statCard('مقالات جديدة بدون تحويل', `${f0(e.n)} إنجليزية · ${f0(a.n)} عربية`, `الإنجليزية ${f1(div(e.n, num(ctx.en.meta.days_covered) || 365))} / يوم · العربية ${f1(div(a.n, num(ctx.ar.meta.days_covered) || 365))} / يوم على مدار الأيام المُحمَّلة`, 'teal'),
      statCard('منشئو المقالات الجديدة', `${f0(e.creators)} إنجليزية · ${f0(a.creators)} عربية`, `نسبة المستخدمين النشطين ${pct(e.creatorsShare, 2)} مقابل ${pct(a.creatorsShare, 2)}`, 'gold'),
      statCard('مقالات جديدة لكل منشئ', `${f2(e.creationsPerCreator)} إنجليزية · ${f2(a.creationsPerCreator)} عربية`, `${ratioFmt(div(a.creationsPerCreator, e.creationsPerCreator))} للعربية`, 'blue'),
      statCard('نسبة التحويلات من الصفحات الجديدة', `${pct(e.redirectShare, 2)} إنجليزية · ${pct(a.redirectShare, 2)} عربية`, `إنشاءات التحويل ${f0(e.redirects)} مقابل ${f0(a.redirects)}`, 'purple'),
      statCard('متوسط حجم المقالة الجديدة', `${f1(e.avgCre)} بايت إنجليزية · ${f1(a.avgCre)} بايت عربية`, `${ratioFmt(div(a.avgCre, e.avgCre))} للعربية`, 'green'),
      statCard('متوسط فجوة الإنشاء', `${f1(e.gapAvg)} د إنجليزية · ${f1(a.gapAvg)} د عربية`, `${ratioFmt(div(a.gapAvg, e.gapAvg))} من مدة الإنجليزية للعربية`, 'pink')
    ]);
    const intensityCharts = chartGrid([
      barBox('المنشئون لكل 100,000 مستخدم نشط', 'نسبة المستخدمين النشطين الذين ينشئون مقالة واحدة على الأقل بدون تحويل', [
        { label: 'ويكيبيديا الإنجليزية', value: div(e.creators, e.active) * 100000, display: f0(div(e.creators, e.active) * 100000), cls: 'gold' },
        { label: 'ويكيبيديا العربية', value: div(a.creators, a.active) * 100000, display: f0(div(a.creators, a.active) * 100000), cls: 'teal' }
      ], { fmtFn: compact }),
      barBox('المقالات الجديدة لكل 100,000 مستخدم نشط', 'إنشاءات بدون تحويل', [
        { label: 'ويكيبيديا الإنجليزية', value: div(e.n, e.active) * 100000, display: f0(div(e.n, e.active) * 100000), cls: 'gold' },
        { label: 'ويكيبيديا العربية', value: div(a.n, a.active) * 100000, display: f0(div(a.n, a.active) * 100000), cls: 'teal' }
      ], { fmtFn: compact }),
      barBox('الصفحات الجديدة مع التحويلات لكل 100,000 مستخدم نشط', 'جميع إنشاءات النطاق 0', [
        { label: 'ويكيبيديا الإنجليزية', value: div(e.creations, e.active) * 100000, display: f0(div(e.creations, e.active) * 100000), cls: 'gold' },
        { label: 'ويكيبيديا العربية', value: div(a.creations, a.active) * 100000, display: f0(div(a.creations, a.active) * 100000), cls: 'teal' }
      ], { fmtFn: compact }),
      barBox('إنشاءات التحويل لكل 100,000 مستخدم نشط', 'صفحات التحويل فقط', [
        { label: 'ويكيبيديا الإنجليزية', value: div(e.redirects, e.active) * 100000, display: f0(div(e.redirects, e.active) * 100000), cls: 'gold' },
        { label: 'ويكيبيديا العربية', value: div(a.redirects, a.active) * 100000, display: f0(div(a.redirects, a.active) * 100000), cls: 'teal' }
      ], { fmtFn: compact })
    ], 2);
    const gapCharts = chartGrid([
      barBox('متوسط فجوة الإنشاء (دقائق)', 'جميع الإنشاءات المتتالية بدون تحويل', [
        { label: 'ويكيبيديا الإنجليزية', value: e.gapAvg, display: f1(e.gapAvg) + ' د', cls: 'gold' },
        { label: 'ويكيبيديا العربية', value: a.gapAvg, display: f1(a.gapAvg) + ' د', cls: 'teal' }
      ], { fmtFn: (v) => f1(v) + ' د' }),
      barBox('وسيط فجوة الإنشاء (دقائق)', 'الوسيط أقل بكثير من المتوسط في الويكيين', [
        { label: 'ويكيبيديا الإنجليزية', value: e.gapMedian, display: f1(e.gapMedian) + ' د', cls: 'gold' },
        { label: 'ويكيبيديا العربية', value: a.gapMedian, display: f1(a.gapMedian) + ' د', cls: 'teal' }
      ], { fmtFn: (v) => f1(v) + ' د' }),
      barBox('متوسط حجم المقالة الجديدة (بايت)', 'مقالات مُنشأة بدون تحويل', [
        { label: 'ويكيبيديا الإنجليزية', value: e.avgCre, display: f1(e.avgCre) + ' بايت', cls: 'gold' },
        { label: 'ويكيبيديا العربية', value: a.avgCre, display: f1(a.avgCre) + ' بايت', cls: 'teal' }
      ], { fmtFn: (v) => f1(v) + ' بايت' }),
      barBox('نسبة التحويلات من الصفحات الجديدة', 'التحويلات ÷ كل صفحات النطاق 0 الجديدة', [
        { label: 'ويكيبيديا الإنجليزية', value: e.redirectShare, display: pct(e.redirectShare, 2), cls: 'gold' },
        { label: 'ويكيبيديا العربية', value: a.redirectShare, display: pct(a.redirectShare, 2), cls: 'teal' }
      ], { fmtFn: (v) => pct(v, 2) })
    ], 2);
    const labelsEdit = ['< 0', '0', '1–100', '101–500', '501–2 ألف', '2–10 آلاف', '> 10 آلاف'];
    const labelsSize = ['< 1 ك.بايت', '1–5 ك.بايت', '5–10 ك.بايت', '10–50 ك.بايت', '50–100 ك.بايت', '> 100 ك.بايت'];
    const labelsGap = ['< 0.5 د', '0.5–1 د', '1–5 د', '5–15 د', '15–60 د', '1–4 س', '4–24 س', '> 24 س'];
    const distCharts = chartGrid([
      lineBox('توزيع حجم التعديل', 'نسبة تعديلات النطاق 0 حسب فئة فرق البايتات', [
        { name: 'ويكيبيديا الإنجليزية', values: histShare(e.y.edit_hist), color: COL_EN, fill: true },
        { name: 'ويكيبيديا العربية', values: histShare(a.y.edit_hist), color: COL_AR, fill: true }
      ], labelsEdit, { fmtY: (v) => f1(v) + '%', maxLabels: 12, aria: 'توزيع حجم التعديل' }),
      lineBox('توزيع حجم المقالة', 'نسبة التعديلات حسب فئة طول المقالة الناتجة', [
        { name: 'ويكيبيديا الإنجليزية', values: histShare(e.y.size_hist), color: COL_EN, fill: true },
        { name: 'ويكيبيديا العربية', values: histShare(a.y.size_hist), color: COL_AR, fill: true }
      ], labelsSize, { fmtY: (v) => f1(v) + '%', maxLabels: 12, aria: 'توزيع حجم المقالة' }),
      lineBox('توزيع حجم المقالة الجديدة', 'نسبة المقالات المُنشأة بدون تحويل حسب فئة الحجم', [
        { name: 'ويكيبيديا الإنجليزية', values: histShare(csE.size_hist), color: COL_EN, fill: true },
        { name: 'ويكيبيديا العربية', values: histShare(csA.size_hist), color: COL_AR, fill: true }
      ], labelsSize, { fmtY: (v) => f1(v) + '%', maxLabels: 12, aria: 'توزيع حجم المقالة الجديدة' }),
      lineBox('توزيع فجوة الإنشاء', 'نسبة فجوات الإنشاء المتتالية حسب فئة المدة', [
        { name: 'ويكيبيديا الإنجليزية', values: histShare(gsE.gap_hist), color: COL_EN, fill: true },
        { name: 'ويكيبيديا العربية', values: histShare(gsA.gap_hist), color: COL_AR, fill: true }
      ], labelsGap, { fmtY: (v) => f1(v) + '%', maxLabels: 12, aria: 'توزيع فجوة الإنشاء' })
    ], 2);
    return section('ديناميكيات إنشاء المقالات',
      `تُظهر مقاييس الإنشاء أكبر فرق بين الويكيين من حيث كل محرر. إجماليات الإنشاء الخام أكبر ${ratioFmt(div(e.n, a.n))} في ويكيبيديا الإنجليزية، لكن قاعدة مستخدمي ويكيبيديا العربية أصغر ${ratioFmt(ctx.activeRatio)}؛ لذا تنقلب المقارنة المُطبَّعة بقوة.`,
      `${cards}
      <div class="mt14">${table}</div>
      <div class="mt14">${intensityCharts}</div>
      <div class="mt14">${gapCharts}</div>
      <div class="mt14">${distCharts}</div>
      <div class="panel cs-note mt14"><p><b>لماذا تهم نسبة التحويلات عند قراءة الجدول.</b> تنشئ ويكيبيديا الإنجليزية صفحات تحويل أكثر بكثير لكل مقالة جديدة (<b>${pct(e.redirectShare, 2)}</b> من صفحات النطاق 0 الجديدة تحويلات مقابل <b>${pct(a.redirectShare, 2)}</b> في ويكيبيديا العربية). إذا نظرنا فقط إلى «الصفحات الجديدة مع التحويلات»، فستبدو فجوة كل محرر أصغر مما هي عليه في إنشاء المقالات الفعلي بدون تحويل. مقياس «المقالات المُنشأة» الأساسي في هذا التقرير يستبعد التحويلات؛ وتُعرض التحويلات منفصلة لأنها نشاط تحريري مختلف.</p></div>`,
      'creations');
  }

  function groupLabelAr(key) {
    const def = groupDefs().find((d) => d.match.includes(key));
    return def ? def.label : key;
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
      'المجموعة', { label: 'مستخدمو الإنجليزية', num: true }, { label: 'الإنجليزية لكل 100 ألف', num: true }, { label: 'نسبة تعديلات الإنجليزية', num: true }, { label: 'تعديلات/مستخدم إنجليزية', num: true }, { label: 'جديدة/مستخدم إنجليزية', num: true },
      { label: 'مستخدمو العربية', num: true }, { label: 'العربية لكل 100 ألف', num: true }, { label: 'نسبة تعديلات العربية', num: true }, { label: 'تعديلات/مستخدم عربية', num: true }, { label: 'جديدة/مستخدم عربية', num: true }
    ], rows);
    const catDefs = defs.filter((d) => (enG[d.key] || arG[d.key]) && (d.key !== 'bot' || enG.bot || arG.bot));
    const cats = catDefs.map((d) => d.label);
    const userShares = [catDefs.map((d) => (enG[d.key] ? enG[d.key].userShare * 100 : 0)), catDefs.map((d) => (arG[d.key] ? arG[d.key].userShare * 100 : 0))];
    const editShares = [catDefs.map((d) => (enG[d.key] ? enG[d.key].editsShare * 100 : 0)), catDefs.map((d) => (arG[d.key] ? arG[d.key].editsShare * 100 : 0))];
    const avgEdits = [catDefs.map((d) => (enG[d.key] ? enG[d.key].avgEditsPerUser : 0)), catDefs.map((d) => (arG[d.key] ? arG[d.key].avgEditsPerUser : 0))];
    const avgNew = [catDefs.map((d) => (enG[d.key] ? enG[d.key].avgCreationsPerUser : 0)), catDefs.map((d) => (arG[d.key] ? arG[d.key].avgCreationsPerUser : 0))];
    const pctFmt = (v) => pctNum(v, 1);
    const groupCharts = chartGrid([
      groupedHorizontalBox('نسبة المستخدمين النشطين حسب المجموعة', 'نسبة من المستخدمين النشطين في كل ويكيبيديا', cats, [
        { name: 'ويكيبيديا الإنجليزية', color: COL_EN, values: userShares[0], fmt: pctFmt },
        { name: 'ويكيبيديا العربية', color: COL_AR, values: userShares[1], fmt: pctFmt }
      ]),
      groupedHorizontalBox('نسبة التعديلات حسب المجموعة', 'نسبة تعديلات النطاق 0', cats, [
        { name: 'ويكيبيديا الإنجليزية', color: COL_EN, values: editShares[0], fmt: pctFmt },
        { name: 'ويكيبيديا العربية', color: COL_AR, values: editShares[1], fmt: pctFmt }
      ]),
      groupedHorizontalBox('متوسط التعديلات لكل مستخدم نشط حسب المجموعة', 'متوسط التعديلات لكل مستخدم نشط داخل المجموعة', cats, [
        { name: 'ويكيبيديا الإنجليزية', color: COL_EN, values: avgEdits[0], fmt: f1 },
        { name: 'ويكيبيديا العربية', color: COL_AR, values: avgEdits[1], fmt: f1 }
      ]),
      groupedHorizontalBox('متوسط المقالات الجديدة لكل مستخدم نشط حسب المجموعة', 'إنشاءات بدون تحويل لكل مستخدم في المجموعة', cats, [
        { name: 'ويكيبيديا الإنجليزية', color: COL_EN, values: avgNew[0], fmt: f2 },
        { name: 'ويكيبيديا العربية', color: COL_AR, values: avgNew[1], fmt: f2 }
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
      'المجموعة', { label: 'فجوات الإنجليزية', num: true }, { label: 'متوسط إنجليزية (د)', num: true }, { label: 'وسيط إنجليزية', num: true }, { label: 'نفس اليوم إنجليزية', num: true },
      { label: 'فجوات العربية', num: true }, { label: 'متوسط عربية (د)', num: true }, { label: 'وسيط عربية', num: true }, { label: 'نفس اليوم عربية', num: true }
    ], gapRows);
    const enDesc = (ctx.en.meta.groups || []).filter((g) => g.key !== 'bot').sort((a, b) => div(b.edits, num(ctx.sE.edits)) - div(a.edits, num(ctx.sE.edits)));
    const arDesc = (ctx.ar.meta.groups || []).filter((g) => g.key !== 'bot').sort((a, b) => div(b.edits, num(ctx.sA.edits)) - div(a.edits, num(ctx.sA.edits)));
    const enTop = enDesc[0], arTop = arDesc[0];
    const enAnon = enG.anonymous, arAnon = arG.anonymous;
    return section('مجموعات المحررين وتكوينهم',
      'تُظهر المستويات الأساسية الحصرية أي فئات المساهمين تحمل العمل. تُطبَّع أعداد المجموعات لكل 100,000 مستخدم نشط؛ والمتوسطات هي متوسطات داخل المجموعة لكل مستخدم. «مؤكَّد ممتد / محرر» يجمع بين مستوى extended-confirmed في ويكيبيديا الإنجليزية ومستوى editor في ويكيبيديا العربية؛ وليسا تكوينًا متطابقًا للصلاحيات، وقد وُضِّح ذلك.',
      `${table}
      <div class="mt14">${groupCharts}</div>
      <div class="panel cs-note mt14"><p><b>قراءة التكوين.</b> في ويكيبيديا الإنجليزية تشكل الحسابات المجهولة/المؤقتة <b>${pct(enAnon ? enAnon.userShare : 0, 1)}</b> من المستخدمين النشطين وتساهم بـ <b>${pct(enAnon ? enAnon.editsShare : 0, 1)}</b> من التعديلات؛ وفي ويكيبيديا العربية تشكل <b>${pct(arAnon ? arAnon.userShare : 0, 1)}</b> من المستخدمين النشطين وتساهم بـ <b>${pct(arAnon ? arAnon.editsShare : 0, 1)}</b> من التعديلات. أكبر فئة من حيث التعديلات هي <b>${esc(enTop ? groupLabelAr(enTop.key) : '—')}</b> في ويكيبيديا الإنجليزية و<b>${esc(arTop ? groupLabelAr(arTop.key) : '—')}</b> في ويكيبيديا العربية.</p></div>
      <div class="mt14">${chartCard('خصائص فجوة الإنشاء حسب المجموعة', 'الدقائق بين إنشاءات متتالية بدون تحويل من قِبل المنشئين في كل مجموعة؛ — حيث لم تُرصد فجوات', gapTable)}</div>`,
      'groups');
  }

  function monthLabelShort(ym, label) {
    const m = Number(String(ym).split('-')[1]);
    return ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'][m - 1] || ym;
  }
  function monthNameAr(ym) {
    const [y, m] = String(ym).split('-').map(Number);
    return `${['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'][m - 1]} ${y}`;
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
      { name: 'ويكيبيديا الإنجليزية', values: rows.map((r) => enFn(r.em)), color: COL_EN, fill: false },
      { name: 'ويكيبيديا العربية', values: rows.map((r) => arFn(r.am, r.em)), color: COL_AR, fill: false }
    ];
    const charts = chartGrid([
      lineBox('التعديلات الشهرية لكل مستخدم نشط شهريًا', 'التعديلات ÷ المستخدمون النشطون في الشهر', series((m) => div(m.edits, m.active_users), (m) => div(m.edits, m.active_users)), labels, { fmtY: (v) => f2(v), aria: 'التعديلات الشهرية لكل مستخدم نشط' }),
      lineBox('المقالات الجديدة الشهرية لكل 100,000 مستخدم نشط شهريًا', 'إنشاءات بدون تحويل ÷ المستخدمون النشطون شهريًا × 100,000', series((m) => div(m.nonredirect_creations, m.active_users) * 100000, (m) => div(m.nonredirect_creations, m.active_users) * 100000), labels, { fmtY: (v) => compact(v), aria: 'المقالات الجديدة الشهرية لكل 100 ألف مستخدم' }),
      lineBox('البايتات المُضافة الشهرية لكل 100,000 مستخدم نشط شهريًا', 'البايتات المُضافة ÷ المستخدمون النشطون شهريًا × 100,000', series((m) => div(m.added, m.active_users) * 100000, (m) => div(m.added, m.active_users) * 100000), labels, { fmtY: (v) => bytes(v), aria: 'البايتات المُضافة الشهرية لكل 100 ألف مستخدم' }),
      lineBox('المستخدمون النشطون شهريًا كنسبة من المستخدمين النشطين سنويًا', 'المستخدمون النشطون الفريدون شهريًا ÷ المستخدمون النشطون الفريدون سنويًا', series((m) => div(m.active_users, sE.active_users) * 100, (m) => div(m.active_users, sA.active_users) * 100), labels, { fmtY: (v) => f1(v) + '%', aria: 'حصة المستخدمين النشطين الشهرية' }),
      lineBox('حصة الشهر من تعديلات السنة', 'تعديلات الشهر ÷ تعديلات السنة', series((m) => div(m.edits, sE.edits) * 100, (m) => div(m.edits, sA.edits) * 100), labels, { fmtY: (v) => f1(v) + '%', aria: 'حصة الشهر من تعديلات السنة' }),
      lineBox('حصة الشهر من المقالات الجديدة سنويًا', 'إنشاءات الشهر بدون تحويل ÷ إنشاءات السنة بدون تحويل', series((m) => div(m.nonredirect_creations, ctx.dE.n) * 100, (m) => div(m.nonredirect_creations, ctx.dA.n) * 100), labels, { fmtY: (v) => f1(v) + '%', aria: 'حصة الشهر من المقالات الجديدة' }),
      lineBox('متوسط طول المقالة الشهري بعد التعديلات', 'بايت', series((m) => num(m.avg_revision_size), (m) => num(m.avg_revision_size)), labels, { fmtY: (v) => compact(v), aria: 'متوسط طول المقالة الشهري' }),
      lineBox('متوسط فجوة الإنشاء الشهري', 'الدقائق بين الإنشاءات بدون تحويل', series((m) => num(m.creation_gap_avg_minutes), (m) => num(m.creation_gap_avg_minutes)), labels, { fmtY: (v) => compact(v), aria: 'متوسط فجوة الإنشاء الشهري' })
    ], 2);
    const tableRows = rows.map(({ ym, em, am }) => {
      const eLink = `<a href="../month-${ym}.html">الإنجليزية</a>`;
      const aLink = `<a href="month-${ym}.html">${esc(monthNameAr(ym))} (العربية)</a>`;
      return [
        c(aLink + ' · ' + eLink),
        h(f0(em.active_users)), h(f0(am.active_users)),
        h(f0(em.edits)), h(f0(am.edits)),
        h(f2(div(em.edits, em.active_users))), h(f2(div(am.edits, am.active_users))),
        h(f0(div(em.nonredirect_creations, em.active_users) * 100000)), h(f0(div(am.nonredirect_creations, am.active_users) * 100000)),
        h(bytes(div(em.added, em.active_users) * 100000)), h(bytes(div(am.added, am.active_users) * 100000)),
        h(f1(num(em.avg_revision_size))), h(f1(num(am.avg_revision_size)))
      ];
    });
    const table = tableBox([
      'الشهر (العربية · الإنجليزية)', { label: 'نشط إنجليزية', num: true }, { label: 'نشط عربية', num: true },
      { label: 'تعديلات إنجليزية', num: true }, { label: 'تعديلات عربية', num: true }, { label: 'تعديلات/مستخدم إنجليزية', num: true }, { label: 'تعديلات/مستخدم عربية', num: true },
      { label: 'جديدة/100 ألف إنجليزية', num: true }, { label: 'جديدة/100 ألف عربية', num: true }, { label: 'بايتات/100 ألف إنجليزية', num: true }, { label: 'بايتات/100 ألف عربية', num: true },
      { label: 'متوسط الطول إنجليزية (بايت)', num: true }, { label: 'متوسط الطول عربية (بايت)', num: true }
    ], tableRows);
    const peakE = rows.reduce((a, r) => r.em.edits > a.em.edits ? r : a, rows[0]);
    const peakA = rows.reduce((a, r) => r.am.edits > a.am.edits ? r : a, rows[0]);
    return section('الديناميكيات الشهرية والموسمية',
      'تُطبَّع القيم الشهرية حسب قاعدة المستخدمين النشطين في كل شهر في مخططات الكثافة. ديسمبر شهر جزئي في هذه اللقطة (حتى آخر يوم متاح في النسخة المتماثلة)، لذا لا ينبغي مقارنة إجمالياته الخام بالأشهر الكاملة دون ملاحظة الأيام الناقصة؛ أما الحصص والمعدلات لكل مستخدم نشط فتبقى قابلة للتفسير.',
      `${charts}
      <div class="mt14">${table}</div>
      <div class="panel cs-note mt14"><p><b>خلاصة الموسمية.</b> أكبر شهر من حيث التعديلات الخام هو <b>${esc(monthNameAr(peakE.ym))}</b> في ويكيبيديا الإنجليزية (${f0(peakE.em.edits)} تعديلًا) و<b>${esc(monthNameAr(peakA.ym))}</b> في ويكيبيديا العربية (${f0(peakA.am.edits)} تعديلًا). تتراوح التعديلات الشهرية لكل مستخدم نشط شهريًا بين <b>${f2(Math.min(...rows.map((r) => div(r.em.edits, r.em.active_users))))}</b> و<b>${f2(Math.max(...rows.map((r) => div(r.em.edits, r.em.active_users))))}</b> في ويكيبيديا الإنجليزية، وبين <b>${f2(Math.min(...rows.map((r) => div(r.am.edits, r.am.active_users))))}</b> و<b>${f2(Math.max(...rows.map((r) => div(r.am.edits, r.am.active_users))))}</b> في ويكيبيديا العربية. يُظهر المشروعان تباينًا شهريًا كبيرًا، لذا فإن مقارنة شهر واحد يمكن أن تشوّه العلاقة السنوية بسهولة.</p></div>`,
      'monthly');
  }

  function renderActivity(ctx) {
    const pe = activityProfile(ctx.en), pa = activityProfile(ctx.ar);
    const rows = [
      ['ساعة UTC الأكثر نشاطًا (تعديلات)', `${String(pe.peakHour).padStart(2, '0')}:00 UTC`, `${String(pa.peakHour).padStart(2, '0')}:00 UTC`],
      ['حصة التعديلات في ساعة الذروة', pctNum(pe.peakHourShare, 2), pctNum(pa.peakHourShare, 2)],
      ['حصة أعلى 4 ساعات UTC من التعديلات', pctNum(pe.top4Share, 2), pctNum(pa.top4Share, 2)],
      ['أكثر نافذة 4 ساعات نشاطًا (UTC)', `${String(pe.best4.start).padStart(2, '0')}:00–${String((pe.best4.start + 4) % 24).padStart(2, '0')}:00`, `${String(pa.best4.start).padStart(2, '0')}:00–${String((pa.best4.start + 4) % 24).padStart(2, '0')}:00`],
      ['يوم الأسبوع الأكثر نشاطًا (تعديلات)', WEEK_SHORT[pe.peakDay], WEEK_SHORT[pa.peakDay]],
      ['حصة السبت + الأحد من التعديلات', pctNum(pe.weekendShare, 2), pctNum(pa.weekendShare, 2)],
      ['حصة الإثنين–الجمعة من التعديلات', pctNum(pe.weekdayBlockShare, 2), pctNum(pa.weekdayBlockShare, 2)]
    ];
    const table = tableBox(['مؤشر إيقاع النشاط', 'ويكيبيديا الإنجليزية', 'ويكيبيديا العربية'], rows.map((r) => [`<b>${esc(r[0])}</b>`, esc(r[1]), esc(r[2])]));
    const hourly = lineBox('ملف النشاط الساعي (UTC)', 'نسبة تعديلات 2026 حسب ساعة اليوم بتوقيت UTC', [
      { name: 'ويكيبيديا الإنجليزية', values: pe.hourlyShare, color: COL_EN, fill: true },
      { name: 'ويكيبيديا العربية', values: pa.hourlyShare, color: COL_AR, fill: true }
    ], HOURS, { fmtY: (v) => f1(v) + '%', maxLabels: 24, aria: 'ملف النشاط الساعي' });
    const weekday = groupedHorizontalBox('ملف النشاط حسب يوم الأسبوع', 'نسبة تعديلات 2026 حسب يوم الأسبوع بتوقيت UTC؛ الصفوف من الإثنين إلى الأحد', WEEK_SHORT, [
      { name: 'ويكيبيديا الإنجليزية', color: COL_EN, values: pe.weekdayShare, fmt: (v) => f2(v) + '%' },
      { name: 'ويكيبيديا العربية', color: COL_AR, values: pa.weekdayShare, fmt: (v) => f2(v) + '%' }
    ]);
    const heat = chartGrid([
      heatmapBox('ويكيبيديا الإنجليزية — يوم الأسبوع × ساعة UTC', 'تعديلات 2026 الخام؛ تُقاس الألوان نسبيًا وفق الحد الأقصى الخاص بهذه الويكيبيديا',
        ctx.en.year.weekday_hour || WEEK_SHORT.map(() => Array(24).fill(0)), WEEK_SHORT, HOURS, { cellW: 15, rowH: 15, labelW: 48 }),
      heatmapBox('ويكيبيديا العربية — يوم الأسبوع × ساعة UTC', 'تعديلات 2026 الخام؛ تُقاس الألوان نسبيًا وفق الحد الأقصى الخاص بهذه الويكيبيديا',
        ctx.ar.year.weekday_hour || WEEK_SHORT.map(() => Array(24).fill(0)), WEEK_SHORT, HOURS, { cellW: 15, rowH: 15, labelW: 48 })
    ], 2);
    return section('إيقاع النشاط — ساعة UTC ويوم الأسبوع',
      'تُستخدم حدود UTC في تجميعات الساعة ويوم الأسبوع للمشروعين. تصف هذه الملفات متى تحدث التعديلات بتوقيت UTC، وليس المنطقة الزمنية المحلية للمحررين؛ فجمهور ويكيبيديا العربية يمتد عبر مناطق زمنية عديدة، لذا يجب الحذر عند التفسير بالتوقيت المحلي.',
      `${statGrid([
        statCard('ساعة الذروة UTC — الإنجليزية', `${String(pe.peakHour).padStart(2, '0')}:00`, `${pctNum(pe.peakHourShare, 2)} من التعديلات`, 'gold'),
        statCard('ساعة الذروة UTC — العربية', `${String(pa.peakHour).padStart(2, '0')}:00`, `${pctNum(pa.peakHourShare, 2)} من التعديلات`, 'teal'),
        statCard('أعلى 4 ساعات — الإنجليزية', pctNum(pe.top4Share, 1), `${String(pe.best4.start).padStart(2, '0')}:00–${String((pe.best4.start + 4) % 24).padStart(2, '0')}:00 UTC`, 'blue'),
        statCard('أعلى 4 ساعات — العربية', pctNum(pa.top4Share, 1), `${String(pa.best4.start).padStart(2, '0')}:00–${String((pa.best4.start + 4) % 24).padStart(2, '0')}:00 UTC`, 'purple'),
        statCard('حصة عطلة الأسبوع — الإنجليزية', pctNum(pe.weekendShare, 1), 'السبت + الأحد بتوقيت UTC', 'pink'),
        statCard('حصة عطلة الأسبوع — العربية', pctNum(pa.weekendShare, 1), 'السبت + الأحد بتوقيت UTC', 'orange')
      ])}
      <div class="mt14">${table}</div>
      <div class="mt14">${hourly}</div>
      <div class="mt14">${chartGrid([weekday], 1)}</div>
      <div class="mt14">${heat}</div>
      <div class="panel cs-note mt14"><p><b>قراءة الإيقاع.</b> في المشروعين يتركز النشاط في عدد قليل نسبيًا من ساعات UTC: أعلى أربع ساعات UTC تشكل <b>${pctNum(pe.top4Share, 1)}</b> من تعديلات الإنجليزية و<b>${pctNum(pa.top4Share, 1)}</b> من تعديلات العربية. حصة عطلة نهاية الأسبوع (السبت+الأحد UTC) في الإنجليزية <b>${pctNum(pe.weekendShare, 1)}</b>، وفي العربية <b>${pctNum(pa.weekendShare, 1)}</b>. تُظهر خرائط الحرارة ليوم الأسبوع × الساعة التوزيع المشترك، وليس الهوامش فقط.</p></div>`,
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
      'المقياس', 'مستخدم الإنجليزية الأول (الحصة)', { label: 'حصة أفضل 10 إنجليزية', num: true }, 'مستخدم العربية الأول (الحصة)', { label: 'حصة أفضل 10 عربية', num: true }
    ], rows);
    const chart = groupedHorizontalBox('تركز أفضل 10 مستخدمين حسب المقياس', 'حصة الإجمالي السنوي التي ساهم بها أفضل 10 مستخدمين في تلك القائمة', ['التعديلات', 'المقالات الجديدة بدون تحويل', 'البايتات المُضافة'], [
      { name: 'ويكيبيديا الإنجليزية', color: COL_EN, values: te.map((x) => x.top10Share * 100), fmt: (v) => f2(v) + '%' },
      { name: 'ويكيبيديا العربية', color: COL_AR, values: ta.map((x) => x.top10Share * 100), fmt: (v) => f2(v) + '%' }
    ]);
    const badge = (u) => `<span class="badge ${esc(u.group || 'anonymous')}">${esc(groupLabelAr(u.group || 'anonymous'))}</span>`;
    const leaderTable = (D, listKey, field, total, title, sub) => {
      const arr = ((D.top_users['2026'] || {})[listKey] || []).slice(0, 10);
      const trs = arr.map((u, i) => [
        c(`<span class="rank">${i + 1}</span>`),
        `<a href="${esc(u.url || '#')}" target="_blank" rel="noopener">${esc(u.username)}</a>`,
        c(badge(u)),
        h(f0(u[field])),
        h(pct(div(u[field], total), 2))
      ]);
      const tbl = tableBox(['#', 'المستخدم', 'المجموعة', { label: title, num: true }, { label: 'الحصة', num: true }], trs);
      return chartCard(title, sub, tbl);
    };
    const leaderGrid = chartGrid([
      leaderTable(ctx.en, 'by_edits', 'edits', ctx.sE.edits, 'أفضل 10 حسب التعديلات — الإنجليزية', 'ويكيبيديا الإنجليزية 2026'),
      leaderTable(ctx.ar, 'by_edits', 'edits', ctx.sA.edits, 'أفضل 10 حسب التعديلات — العربية', 'ويكيبيديا العربية 2026'),
      leaderTable(ctx.en, 'by_creations', 'creations', ctx.dE.n, 'أفضل 10 حسب المقالات الجديدة — الإنجليزية', 'ويكيبيديا الإنجليزية 2026'),
      leaderTable(ctx.ar, 'by_creations', 'creations', ctx.dA.n, 'أفضل 10 حسب المقالات الجديدة — العربية', 'ويكيبيديا العربية 2026')
    ], 2);
    const edTopE = te[0], edTopA = ta[0], crTopE = te[1], crTopA = ta[1];
    return section('تركز أفضل المستخدمين',
      'قوائم أفضل المستخدمين هي المكان الوحيد الذي تظهر فيه أسماء المستخدمين الفردية؛ أما صفحات المجموعات فتبقى تجميعية فقط. القوائم نفسها لأفضل 10 متاحة في <a href="../top-2026.html">صفحة أفضل مستخدمي الإنجليزية السنوية</a> و<a href="top-2026.html">صفحة أفضل مستخدمي العربية السنوية</a>، مع صفحات أفضل 10 الشهرية المرتبطة في القسم الأخير.',
      `${table}
      <div class="mt14">${chart}</div>
      <div class="panel cs-note mt14"><p><b>قراءة التركز.</b> يشكل أفضل 10 مستخدمين حسب التعديلات <b>${pct(edTopE.top10Share, 2)}</b> من جميع تعديلات النطاق 0 في ويكيبيديا الإنجليزية و<b>${pct(edTopA.top10Share, 2)}</b> في ويكيبيديا العربية. وبالنسبة لإنشاء المقالات الجديدة بدون تحويل، يشكل أفضل 10 منشئين <b>${pct(crTopE.top10Share, 2)}</b> (الإنجليزية) و<b>${pct(crTopA.top10Share, 2)}</b> (العربية). المستخدم الأول وحده يشكل <b>${pct(edTopE.top1Share, 2)}</b> في ويكيبيديا الإنجليزية و<b>${pct(edTopA.top1Share, 2)}</b> في ويكيبيديا العربية. لذا فالتركز ليس مجرد نتيجة لحجم التعداد؛ فقسمة العمل تختلف بين المشروعين.</p></div>
      <div class="mt14">${leaderGrid}</div>`,
      'concentration');
  }

  function renderBots(ctx) {
    const all = { en: ALL.en.all, ar: ALL.ar.all };
    const no = { en: ALL.en.nobots, ar: ALL.ar.nobots };
    const pairs = [
      { key: 'active_users', label: 'المستخدمون النشطون', get: (d) => num(summary(d).active_users), fmt: f0 },
      { key: 'edits', label: 'تعديلات النطاق 0', get: (d) => num(summary(d).edits), fmt: f0 },
      { key: 'pages', label: 'المقالات المُحرَّرة', get: (d) => num(summary(d).pages), fmt: f0 },
      { key: 'n', label: 'المقالات المُنشأة (بدون تحويل)', get: (d) => nr(summary(d)), fmt: f0 },
      { key: 'creations', label: 'الصفحات الجديدة مع التحويلات', get: (d) => num(summary(d).creations), fmt: f0 },
      { key: 'added', label: 'البايتات المُضافة', get: (d) => num(summary(d).added), fmt: bytes },
      { key: 'net', label: 'صافي البايتات', get: (d) => num(summary(d).net), fmt: bytes },
      { key: 'avgRev', label: 'متوسط طول المقالة بعد التعديل', get: (d) => num(summary(d).avg_revision_size), fmt: (v) => f1(v) + ' بايت' },
      { key: 'avgEdit', label: 'متوسط البايتات المُضافة لكل تعديل', get: (d) => num(summary(d).avg_bytes_added_per_edit), fmt: (v) => f1(v) + ' بايت' },
      { key: 'creators', label: 'منشئو المقالات الجديدة', get: (d) => num(summary(d).creators), fmt: f0 }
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
      'المقياس', { label: 'الإنجليزية بدون بوتات', num: true }, { label: 'الإنجليزية مع البوتات', num: true }, { label: 'التغير في الإنجليزية', num: true },
      { label: 'العربية بدون بوتات', num: true }, { label: 'العربية مع البوتات', num: true }, { label: 'التغير في العربية', num: true }
    ], trs);
    const botGroup = (d) => (d.year.groups || []).find((g) => g.key === 'bot') || null;
    const bgE = botGroup(all.en), bgA = botGroup(all.ar);
    const botCards = statGrid([
      statCard('حصة البوتات من تعديلات الإنجليزية', pct(ctx.botShareAll.en.edits, 2), `${bgE ? f0(bgE.users) : '0'} حساب بوت (${bgE ? pct(div(bgE.users, num(summary(all.en).active_users)), 2) : '0%'} من الحسابات النشطة)`, 'gold'),
      statCard('حصة البوتات من تعديلات العربية', pct(ctx.botShareAll.ar.edits, 2), `${bgA ? f0(bgA.users) : '0'} حساب بوت (${bgA ? pct(div(bgA.users, num(summary(all.ar).active_users)), 2) : '0%'} من الحسابات النشطة)`, 'teal'),
      statCard('حصة البوتات من البايتات المُضافة — الإنجليزية', pct(ctx.botShareAll.en.added, 2), bgE ? `${bytes(num(bgE.added))} من ${bytes(num(summary(all.en).added))}` : '—', 'blue'),
      statCard('حصة البوتات من البايتات المُضافة — العربية', pct(ctx.botShareAll.ar.added, 2), bgA ? `${bytes(num(bgA.added))} من ${bytes(num(summary(all.ar).added))}` : '—', 'purple'),
      statCard('زيادة تعديلات الإنجليزية عند إضافة البوتات', signed(ctx.botEffect.en.editsPct * 100, 1) + '%', `${f0(ctx.botEffect.en.editsDiff)} تعديلًا إضافيًا`, 'green'),
      statCard('زيادة تعديلات العربية عند إضافة البوتات', signed(ctx.botEffect.ar.editsPct * 100, 1) + '%', `${f0(ctx.botEffect.ar.editsDiff)} تعديلًا إضافيًا`, 'pink')
    ]);
    const botShareChart = groupedHorizontalBox('حصص مجموعة البوتات في مجموعة بيانات جميع الحسابات', 'الحصة من الحسابات والتعديلات والبايتات المُضافة المنسوبة إلى مستوى البوتات', ['الحصة من الحسابات النشطة', 'الحصة من التعديلات', 'الحصة من البايتات المُضافة'], [
      { name: 'ويكيبيديا الإنجليزية', color: COL_EN, values: [div(num(ctx.botShareAll.en.users), 1) * 100, div(num(ctx.botShareAll.en.edits), 1) * 100, div(num(ctx.botShareAll.en.added), 1) * 100], fmt: (v) => f2(v) + '%' },
      { name: 'ويكيبيديا العربية', color: COL_AR, values: [div(num(ctx.botShareAll.ar.users), 1) * 100, div(num(ctx.botShareAll.ar.edits), 1) * 100, div(num(ctx.botShareAll.ar.added), 1) * 100], fmt: (v) => f2(v) + '%' }
    ]);
    const editIncreaseChart = groupedHorizontalBox('حساسية تضمين البوتات حسب المقياس', 'النسبة المئوية للتغير عند الانتقال من استبعاد البوتات إلى تضمينها', ['التعديلات', 'المقالات المُحرَّرة', 'إنشاءات بدون تحويل', 'البايتات المُضافة', 'متوسط طول المقالة'], [
      { name: 'ويكيبيديا الإنجليزية', color: COL_EN, values: ctx.botEffect.en.changes, fmt: (v) => signed(v, 1) + '%' },
      { name: 'ويكيبيديا العربية', color: COL_AR, values: ctx.botEffect.ar.changes, fmt: (v) => signed(v, 1) + '%' }
    ]);
    return section('حساسية البوتات — مستبعدة مقابل مُضمَّنة',
      `يقارن هذا القسم دائمًا مجموعتي البيانات بغض النظر عن حالة مفتاح الهيدر الحالية. العرض الحالي لدراسة الحالة: <b>${esc(ctx.modeLabel)}</b>. يشمل تصنيف البوتات أي اسم مستخدم يحتوي <code>bot</code> أو <code>بوت</code> (دون حساسية لحالة الأحرف) حتى بدون علم بوت، بالإضافة إلى عضوية مجموعة <code>bot</code>/<code>flow-bot</code>.`,
      `${botCards}
      <div class="mt14">${table}</div>
      <div class="mt14">${chartGrid([botShareChart, editIncreaseChart], 1)}</div>
      <div class="panel cs-note mt14"><p><b>لماذا البوتات حاسمة للمقارنات العابرة للويكيات.</b> حصة البوتات من جميع التعديلات في ويكيبيديا العربية هي <b>${pct(ctx.botShareAll.ar.edits, 2)}</b> مقابل <b>${pct(ctx.botShareAll.en.edits, 2)}</b> في ويكيبيديا الإنجليزية. تضمين البوتات يزيد التعديلات بـ <b>${signed(ctx.botEffect.ar.editsPct * 100, 1)}%</b> في ويكيبيديا العربية و<b>${signed(ctx.botEffect.en.editsPct * 100, 1)}%</b> في الإنجليزية، ويخفض متوسط طول المقالة كثيرًا في ويكيبيديا العربية (من <b>${f1(ctx.dA.avgRev)} بايت</b> إلى <b>${f1(num(summary(all.ar).avg_revision_size))} بايت</b>) لأن تعديلات البوتات لها بصمة بايتات مختلفة جدًا. لذلك فإن مفتاح الهيدر ليس شكليًا: فهو يغيّر الاستنتاجات الخام والمُطبَّعة معًا. العرض الافتراضي للموقع يستبعد البوتات حتى لا تهيمن رايات البوتات على مقارنات المحررين البشريين؛ ويبقى عرض جميع الحسابات على بُعد نقرة واحدة في كل صفحة.</p></div>`,
      'bots');
  }

  function renderLimitations(ctx) {
    const items = [
      ['اللقطة وتأخر النسخ المتماثل', 'جميع الأرقام من لقطة واحدة لقاعدة بيانات التحليلات على Toolforge تغطي 2026-01-01 حتى آخر يوم مراجعة متاح. يمكن أن تعمل دفعات الاستعلامات في أوقات مختلفة قليلًا وقد تستقبل النسخة المتماثلة مراجعات متأخرة؛ لذلك قد توجد فروق طفيفة جدًا في مطابقة الأشهر أو المجموعات. ديسمبر شهر جزئي داخل نافذة السنة حتى تاريخها.'],
      ['النطاق 0 فقط', 'تحسب الإحصائيات الأساسية مراجعات النطاق 0 (المقالات) فقط. تُستبعد صفحات النقاش وصفحات المستخدمين والقوالب والملفات والتصنيفات والنطاقات الأخرى من المقارنة؛ وتعرض الصفحات المصدرية تفصيل النطاقات منفصلة للسياق.'],
      ['مؤشر حجم الموقع ليس حجم الويكي الكلي', 'لا تتضمن البيانات إجمالي عدد المقالات أو إجمالي الصفحات أو أحجام التفريغ. يُستخدم هنا «حجم الموقع» تشغيليًا كمقالات فريدة في النطاق 0 حُرِّرت خلال 2026 ونشاط البايتات. تختلف معالجة مقالة حرّرها البوتات فقط أو لم تُحرَّر في 2026 عن تعريف يعتمد على إجمالي عدد المحتوى.'],
      ['تعريف المستخدم النشط', 'المستخدم النشط هو فاعل فريد لديه تعديل واحد على الأقل في النطاق 0 خلال الفترة. يشمل ذلك الفاعلين المجهولين/المؤقتين والحسابات التي قامت بتعديل واحد فقط؛ وهو ليس مقياسًا لعضوية المجتمع أو الاستمرارية. المخططات ذات المقام السنوي والمقام الشهري تجيب عمدًا عن أسئلة مختلفة.'],
      ['تصنيف البوتات', 'البوتات مستبعدة افتراضيًا. تشمل حالة البوت عضوية مجموعتي bot/flow-bot ومطابقة اسم المستخدم لـ «bot» و«بوت» (دون حساسية لحالة الأحرف). قاعدة الاسم الإرشادية الشفافة قد تصنف حسابًا يحمل «bot» في اسمه دون أن يكون علمه رسميًا، ولا تستطيع كشف الأتمتة غير المُعلنة بأسماء تشبه البشر. يقيس قسم الحساسية الأثر الإجمالي لتبديل مجموعتي البيانات.'],
      ['تعريفات مستويات المجموعات تختلف بين الويكيين', 'يعيّن المشروعان مستويات أساسية حصرية، لكن إعدادات المجموعات المتاحة ليست متطابقة. لدى ويكيبيديا العربية مستوى editor ولدى ويكيبيديا الإنجليزية مستوى extended-confirmed. تجمع الدراسة بينهما بصريًا تحت «مؤكَّد ممتد / محرر» وتوضح أن الحقوق والأدوار المجتمعية تختلف. ويُقرَّب وضع التأكيد التلقائي بشكل متسق من عمر الحساب وعدد التعديلات عند غياب الأعلام الصريحة.'],
      ['التوزيعات ذات الذيل الثقيل', 'أعداد التعديلات وفروق البايتات وأعداد الإنشاءات وإنتاجية المستخدمين ذات ذيول ثقيلة. يمكن أن تتأثر المتوسطات بشدة بعدد قليل من المستخدمين ذوي النشاط الكثيف أو البوتات؛ ويُعرض الوسيط والمئين 90 حيث توفرا. المتوسط ليس وصفًا للحساب النمطي.'],
      ['البايتات المُضافة مقابل صافي البايتات', 'تجمع البايتات المُضافة فروق البايتات الموجبة؛ ويجمع صافي البايتات الفروق الموقعة. قد يضيف التعديل فرقًا موجبًا صغيرًا أو يزيل كمية كبيرة من المحتوى. يُعرض الاثنان لأن نمو المقالة والتقلب عمليتان مختلفتان. متوسط طول المقالة بعد التعديل ليس مقياسًا لأهمية المقالة أو جودتها.'],
      ['تفسير فجوة الإنشاء', 'فجوات الإنشاء هي الزمن بين الأحداث للمنشئ نفسه. تتضمن الفجوة الكبيرة فترات غياب طويلة بين فترات النشاط؛ وفجوات اليوم نفسه تقيّد الإنشاءين في التاريخ نفسه بتوقيت UTC. تشير الفجوات الوسيطة القصيرة في ويكيبيديا العربية إلى تسلسلات إنشاء سريعة متتالية، وليس بالضرورة إلى جودة المقالة أو سرعة المراجعة.'],
      ['حدود التقويم بتوقيت UTC', 'تستخدم جميع التواريخ والساعات ومجموعات أيام الأسبوع وحدود اليوم توقيت UTC. يعيش المحررون والقراء في مناطق زمنية محلية متعددة، لذا فإن أوصاف الإيقاع اليومي والأسبوعي هي أوصاف بتوقيت UTC وليست بالتوقيت المحلي.'],
      ['سيناريو التحجيم الخطي', 'تضرب جداول تعداد المستخدمين المتساوي الإجماليات الخام أو تقسمها حسب نسبة المستخدمين النشطين. هذا توحيد ديموغرافي توضيحي وليس نموذجًا سببيًا: يفترض ثبات المعدلات لكل مستخدم ويتجاهل تناقص العوائد وقدرة المجتمع وحجم المدونة اللغوية واختلاف السياسات. من الأفضل قراءته كـ «عند المعدل المرصود لكل مستخدم نشط».'],
      ['لا نتائج عن القراء أو الجودة أو الاستمرارية', 'تغطي البيانات المصدرية نشاط التحرير فقط. لا تتضمن مشاهدات الصفحات أو القراء أو تقييمات جودة المقالات أو التراجعات أو استمرارية المحررين أو ديموغرافيا اللغة-المنطقة أو تغطية المواضيع. لا يمكن استنتاج أحكام حول قيمة المجتمع أو صحته من حجم التعديلات وحده.']
    ];
    return section('القيود ومهددات الصلاحية',
      'الدراسة المقارنة لا تكون أقوى من تحفظاتها. هذه القيود تحدد ما يمكن أن تدعمه الأرقام وما لا يمكنها دعمه.',
      `<div class="cs-limit-grid">${items.map(([title, body], i) => `<div class="panel cs-note"><h3>${String(i + 1).padStart(2, '0')}. ${esc(title)}</h3><p>${esc(body)}</p></div>`).join('')}</div>`,
      'limitations');
  }

  function renderConclusion(ctx) {
    const e = ctx.dE, a = ctx.dA;
    const scale = ctx.activeRatio;
    const summaryRows = [
      ['المستخدمون النشطون', f0(e.active), f0(a.active), ratioFmt(scale) + ' للإنجليزية'],
      ['تعديلات النطاق 0', f0(e.edits), f0(a.edits), `${ratioFmt(div(e.edits, a.edits))} للإنجليزية خام · ${ratioFmt(div(a.editsPerUser, e.editsPerUser))} للعربية لكل مستخدم`],
      ['المقالات المُحرَّرة (فريدة)', f0(e.pages), f0(a.pages), `${ratioFmt(div(e.pages, a.pages))} للإنجليزية خام · ${ratioFmt(div(a.pagesPerUser, e.pagesPerUser))} للعربية لكل مستخدم`],
      ['المقالات المُنشأة (بدون تحويل)', f0(e.n), f0(a.n), `${ratioFmt(div(e.n, a.n))} للإنجليزية خام · ${ratioFmt(div(a.creationsPerUser, e.creationsPerUser))} للعربية لكل مستخدم`],
      ['البايتات المُضافة', bytes(e.added), bytes(a.added), `${ratioFmt(div(e.added, a.added))} للإنجليزية خام · ${ratioFmt(div(a.addedPerUser, e.addedPerUser))} للعربية لكل مستخدم`],
      ['متوسط طول المقالة بعد التعديل', f1(e.avgRev) + ' بايت', f1(a.avgRev) + ' بايت', `${ratioFmt(div(e.avgRev, a.avgRev))} للإنجليزية`],
      ['متوسط فجوة الإنشاء', f1(e.gapAvg) + ' دقيقة', f1(a.gapAvg) + ' دقيقة', `${ratioFmt(div(e.gapAvg, a.gapAvg))} أقصر في العربية`]
    ];
    const table = tableBox(['البُعد', 'ويكيبيديا الإنجليزية', 'ويكيبيديا العربية', 'القراءة المُعدَّلة بالحجم'], summaryRows.map((r) => [`<b>${esc(r[0])}</b>`, esc(r[1]), esc(r[2]), esc(r[3])]));
    return section('الخلاصة والتركيب',
      'الإجابة المختصرة عن سؤال المقارنة تعتمد على المقام — وهذا الاعتماد نفسه هو النتيجة الرئيسية.',
      `<div class="cs-abstract panel">
        <p><b>الحجم الخام.</b> ويكيبيديا الإنجليزية هي المشروع الأكبر بكثير في النشاط المطلق: <b>${ratioFmt(scale)}</b> مستخدمين نشطين أكثر، و<b>${ratioFmt(div(e.edits, a.edits))}</b> تعديلات نطاق 0 أكثر، و<b>${ratioFmt(div(e.pages, a.pages))}</b> مقالات فريدة مُحرَّرة أكثر، و<b>${ratioFmt(div(e.added, a.added))}</b> بايتات مُضافة أكثر، و<b>${ratioFmt(div(e.n, a.n))}</b> مقالات جديدة بدون تحويل أكثر في 2026.</p>
        <p><b>المقارنة عند تعداد المستخدمين المتساوي.</b> بعد التعبير عن كل مشروع لكل 100,000 مستخدم نشط — أي ما يعادل قسمة قاعدة المستخدمين العربية الأصغر على معامل <b>${f2(scale)}</b> لتطابق قاعدة المستخدمين الإنجليزية — تتقدم ويكيبيديا العربية في كثافة التحرير (<b>${ratioFmt(div(a.editsPerUser, e.editsPerUser))}</b>)، وإنشاء المقالات (<b>${ratioFmt(div(a.creationsPerUser, e.creationsPerUser))}</b>)، وإضافة البايتات لكل مستخدم نشط (<b>${ratioFmt(div(a.addedPerUser, e.addedPerUser))}</b>)، ونسبة المنشئين (<b>${ratioFmt(div(a.creatorsShare, e.creatorsShare))}</b>)، وسرعة إنشاء المقالات (متوسط الفجوة <b>${ratioFmt(div(a.gapAvg, e.gapAvg))}</b> من مدة الإنجليزية؛ ووسيط الفجوة <b>${ratioFmt(div(a.gapMedian, e.gapMedian))}</b> من مدة الإنجليزية). وتتقدم ويكيبيديا الإنجليزية في متوسط طول المقالة (<b>${ratioFmt(div(e.avgRev, a.avgRev))}</b>)، والتعديلات لكل مقالة مُحرَّرة (<b>${ratioFmt(div(e.editsPerPage, a.editsPerPage))}</b>)، والبايتات المُضافة لكل تعديل (<b>${ratioFmt(div(e.bytesPerEdit, a.bytesPerEdit))}</b>).</p>
        <p><b>التكوين والتركز.</b> يختلف المشروعان في من يقوم بالعمل ومدى تركيزه: في ويكيبيديا الإنجليزية تشكل الحسابات المجهولة حصة أكبر بكثير من المستخدمين النشطين والتعديلات، بينما تهيمن حسابات الصلاحيات المتقدمة والمؤكدة الممتدة على حصة التعديلات؛ وفي ويكيبيديا العربية تحمل مجموعات التحرير الأولى وأفضل 10 مستخدمين حصة مختلفة من التعديلات (<b>${pct(ctx.topStats.en[0].top10Share, 2)}</b> من تعديلات الإنجليزية مقابل <b>${pct(ctx.topStats.ar[0].top10Share, 2)}</b> من تعديلات العربية لأفضل 10 محررين).</p>
        <p><b>البوتات.</b> يغيّر عرض جميع الحسابات الصورة جوهريًا، خصوصًا في ويكيبيديا العربية حيث تساهم البوتات بـ <b>${pct(ctx.botShareAll.ar.edits, 2)}</b> من جميع التعديلات (مقابل <b>${pct(ctx.botShareAll.en.edits, 2)}</b> في ويكيبيديا الإنجليزية). لذلك فإن العرض الافتراضي المستبعد للبوتات هو الأساس الأكثر أمانًا لمقارنة سلوك المحررين البشريين، ويوثق قسم الحساسية النسختين حتى يمكن التحقق من كل ادعاء تحت أي سياسة.</p>
      </div>
      <div class="mt14">${table}</div>`,
      'conclusion');
  }

  function renderPages(ctx) {
    const months = ctx.en.meta.months || [];
    const monthRows = months.map((ym) => {
      const [y, m] = ym.split('-').map(Number);
      const name = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'][m - 1] + ' ' + y;
      return [
        `<b>${esc(name)}</b>`,
        `<a href="../month-${ym}.html">صفحة الشهر الإنجليزية →</a>`, `<a href="../top-${ym}.html">أفضل 10 إنجليزية →</a>`,
        `<a href="month-${ym}.html">صفحة الشهر العربية →</a>`, `<a href="top-${ym}.html">أفضل 10 عربية →</a>`
      ];
    });
    const monthTable = tableBox(['الشهر', 'صفحة الشهر الإنجليزية', 'أفضل المستخدمين بالإنجليزية', 'صفحة الشهر العربية', 'أفضل المستخدمين بالعربية'], monthRows);
    const latestE = (ctx.en.year.summary.last_date || ctx.en.meta.latest_date || '2026-12-27');
    const latestA = (ctx.ar.year.summary.last_date || ctx.ar.meta.latest_date || '2026-12-27');
    const firstE = (ctx.en.year.summary.first_date || ctx.en.meta.first_date || '2026-01-01');
    const firstA = (ctx.ar.year.summary.first_date || ctx.ar.meta.first_date || '2026-01-01');
    return section('استكشاف جميع صفحات الموقع',
      'كل رقم في دراسة الحالة هذه يأتي من صفحات التحليلات المُنشأة أدناه. الروابط مضمَّنة لكل شهر، ولقائمتي أفضل المستخدمين، ولصفحات الأيام؛ استخدمها للانتقال من المقارنة العابرة للويكيات إلى شهر واحد أو يوم واحد.',
      `<div class="cs-link-grid">
        <div class="panel cs-note"><h3>صفحات ويكيبيديا الإنجليزية</h3><div class="link-list"><a href="../index.html">الرئيسية — نظرة عامة →</a><a href="../all.html">السنة كاملة 2026 — التحليل الكامل →</a><a href="../groups.html">مجموعات المستخدمين — التحليل السنوي →</a><a href="../top-2026.html">أفضل المستخدمين 2026 →</a><a href="../day-${esc(firstE)}.html">صفحة أول يوم (${esc(firstE)}) →</a><a href="../day-${esc(latestE)}.html">صفحة آخر يوم (${esc(latestE)}) →</a><a href="../DOCUMENTATION.md">توثيق الإنجليزية →</a><a href="../README.md">دليل الإنجليزية →</a></div></div>
        <div class="panel cs-note"><h3>صفحات ويكيبيديا العربية</h3><div class="link-list"><a href="index.html">الرئيسية — نظرة عامة →</a><a href="all.html">السنة كاملة 2026 — التحليل الكامل →</a><a href="groups.html">مجموعات المستخدمين — التحليل السنوي →</a><a href="top-2026.html">أفضل المستخدمين 2026 →</a><a href="day-${esc(firstA)}.html">صفحة أول يوم (${esc(firstA)}) →</a><a href="day-${esc(latestA)}.html">صفحة آخر يوم (${esc(latestA)}) →</a><a href="DOCUMENTATION.md">توثيق العربية →</a><a href="README.md">دليل العربية →</a></div></div>
        <div class="panel cs-note"><h3>صفحات ويكيبيديا الإيطالية</h3><div class="link-list"><a href="../itwiki/index.html">الرئيسية — نظرة عامة →</a><a href="../itwiki/all.html">السنة كاملة 2026 →</a><a href="../itwiki/groups.html">مجموعات المستخدمين →</a><a href="../itwiki/top-2026.html">أفضل المستخدمين 2026 →</a><a href="../itwiki/blocks.html">سجل المنع والذكاء الاصطناعي →</a><a href="../itwiki/DOCUMENTATION.md">توثيق الويكيبيديا الإيطالية →</a></div></div>
        <div class="panel cs-note"><h3>صفحات ويكيبيديا الأوكرانية</h3><div class="link-list"><a href="../ukwiki/index.html">الرئيسية — نظرة عامة →</a><a href="../ukwiki/all.html">السنة كاملة 2026 →</a><a href="../ukwiki/groups.html">مجموعات المستخدمين →</a><a href="../ukwiki/top-2026.html">أفضل المستخدمين 2026 →</a><a href="../ukwiki/blocks.html">سجل المنع والذكاء الاصطناعي →</a><a href="../ukwiki/DOCUMENTATION.md">توثيق الويكيبيديا الأوكرانية →</a></div></div>
        <div class="panel cs-note"><h3>صفحات ويكيبيديا الصينية</h3><div class="link-list"><a href="../zhwiki/index.html">الرئيسية — نظرة عامة →</a><a href="../zhwiki/all.html">السنة كاملة 2026 →</a><a href="../zhwiki/groups.html">مجموعات المستخدمين →</a><a href="../zhwiki/top-2026.html">أفضل المستخدمين 2026 →</a><a href="../zhwiki/blocks.html">سجل المنع والذكاء الاصطناعي →</a><a href="../zhwiki/DOCUMENTATION.md">توثيق الويكيبيديا الصينية →</a></div></div>
        <div class="panel cs-note"><h3>المقارنة العابرة للويكيات</h3><div class="link-list"><a href="case-study.html#top">دراسة الحالة العربية (أعلى الصفحة) →</a><a href="../case-study.html">النسخة الإنجليزية من دراسة الحالة →</a><a href="../wikis.html">مركز نظرة الويكيبيديا الخمس →</a><a href="#five-wikis">نظرة عامة على الويكيبيديا الخمس →</a><a href="#five-wiki-blocks">سجلات المنع والذكاء للويكيبيديا الخمس →</a><a href="#normalization">التطبيع عند تعداد المستخدمين المتساوي →</a><a href="#intensity">مقاييس الكثافة المستقلة عن الحجم →</a><a href="#groups">تكوين المجموعات →</a><a href="#bots">حساسية البوتات →</a><a href="#limitations">القيود →</a></div></div>
      </div>
      <div class="mt14">${monthTable}</div>
      <div class="panel cs-note mt14"><p><b>تغطية الأيام.</b> لكل يوم مُحمَّل صفحة مستقلة على الموقعين: <code>day-YYYY-MM-DD.html</code> لويكيبيديا الإنجليزية و<code>arwiki/day-YYYY-MM-DD.html</code> لويكيبيديا العربية. أول يوم مُحمَّل هو <b>${esc(firstE)}</b> وآخر يوم مُحمَّل هو <b>${esc(latestE)}</b>؛ جميع التواريخ بتوقيت UTC.</p></div>`,
      'pages');
  }

  function renderAppendix(ctx) {
    const defs = [
      ['edits', 'عدد التعديلات: مراجعات النطاق 0 (المقالات) خلال الفترة.'],
      ['pages', 'المقالات المُحرَّرة: العدد الفريد لصفحات النطاق 0 التي تلقت تعديلًا واحدًا على الأقل في الفترة.'],
      ['creations', 'الصفحات الجديدة: إنشاءات النطاق 0 (rev_parent_id = 0)، وتشمل صفحات التحويل.'],
      ['non_redirect_creations', 'المقالات المُنشأة: إنشاءات النطاق 0 بدون تحويل (page_is_redirect = 0).'],
      ['redirect_creations', 'صفحات التحويل المُنشأة: إنشاءات النطاق 0 التي صفحتها الحالية تحويل.'],
      ['added', 'البايتات المُضافة: مجموع فروق البايتات الموجبة (rev_len − parent_len) لتعديلات النطاق 0.'],
      ['net', 'صافي البايتات: مجموع كل فروق البايتات الموقعة لتعديلات النطاق 0.'],
      ['avg_revision_size', 'متوسط طول المقالة بعد التعديل: مجموع rev_len ÷ التعديلات.'],
      ['active_users', 'المستخدمون النشطون: الفاعلون الفريدون لديهم تعديل واحد على الأقل في النطاق 0 خلال الفترة.'],
      ['creation_gap', 'فجوة الإنشاء: الدقائق بين إنشاءات متتالية بدون تحويل للمستخدم نفسه؛ فجوات اليوم نفسه تقيّد الإنشاءين في التاريخ نفسه بتوقيت UTC.'],
      ['group_tiers', 'مستويات المجموعات: مستوى أساسي حصري واحد لكل مستخدم (الأعلى دورًا): بوت > صلاحيات عليا > إداري > محرر متقدم > مؤكَّد ممتد/محرر > مؤكَّد تلقائيًا > مسجل جديد > مجهول/مؤقت. مستوى البوت يشمل مجموعة bot/flow-bot وأي اسم مستخدم يحتوي bot أو بوت (دون حساسية لحالة الأحرف) حتى بدون علم بوت.'],
      ['timezone', 'توقيت UTC: تُحسب جميع التواريخ والساعات والفجوات وحدود اليوم بتوقيت UTC.']
    ];
    const table = tableBox(['المفتاح', 'التعريف'], defs.map(([k, v]) => [`<code>${esc(k)}</code>`, esc(v)]));
    return section('الملحق — الصيغ والتعريفات',
      'تعريفات مرجعية مستخدمة في هذه الدراسة، بالإضافة إلى صيغ التطبيع الخاصة بها.',
      `<div class="panel cs-note"><h3>ملخص التطبيع</h3><ul class="cs-list"><li><b>لكل 100,000 مستخدم نشط:</b> المقياس ÷ المستخدمون النشطون × 100,000. يُستخدم لجميع مقارنات العدد.</li><li><b>التحجيم عند تعداد السكان نفسه:</b> قيم العربية × (مستخدمو الإنجليزية النشطون ÷ مستخدمو العربية النشطون) = قيم العربية × ${f2(ctx.activeRatio)}؛ وقيم الإنجليزية ÷ ${f2(ctx.activeRatio)} = قيم الإنجليزية عند قاعدة المستخدمين العربية.</li><li><b>النسبة المستقلة عن الحجم:</b> قيمة العربية ÷ قيمة الإنجليزية للمعدلات والمتوسطات والحصص والفجوات.</li><li><b>لكل 1,000 مقالة مُحرَّرة:</b> المقياس ÷ المقالات الفريدة المُحرَّرة في النطاق 0 × 1,000.</li></ul></div>
      <div class="mt14">${table}</div>
      <div class="panel cs-callout mt14"><b>الملفات الخام وراء هذه الصفحة:</b> <code>data.json</code>، <code>data-nobot.json</code>، <code>arwiki/data.json</code>، <code>arwiki/data-nobot.json</code>. تحسب الصفحة كل التطبيع في المتصفح من هذه الملفات؛ استخدم مفتاح <b>تضمين البوتات</b> في الهيدر لتبديل كل الجداول والمخططات في دراسة الحالة وجميع الصفحات الأخرى بين مجموعتي البيانات.</div>`,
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
    return groupLabelAr(key || 'anonymous');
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
      statCard('حصة أفضل 10 من تعديلات السنة', `${pct(ee.share, 2)} إنجليزية · ${pct(ea.share, 2)} عربية`, `${f0(ee.sumEdits)} تعديلًا إنجليزيًا · ${f0(ea.sumEdits)} تعديلًا عربيًا`, 'gold', 'مجموع تعديلات أفضل 10 مستخدمين سنويًا ÷ جميع تعديلات النطاق 0.'),
      statCard('حصة المحرر الأول من تعديلات السنة', `${pct(ee.top1Share, 2)} إنجليزية · ${pct(ea.top1Share, 2)} عربية`, `الإنجليزية: ${ee.top1 ? ee.top1.username : '—'} · العربية: ${ea.top1 ? ea.top1.username : '—'}`, 'teal'),
      statCard('متوسط أفضل 10 مقابل متوسط جميع المستخدمين النشطين', `${ratioFmt(ee.multipleOfOverallAvg)} إنجليزية · ${ratioFmt(ea.multipleOfOverallAvg)} عربية`, 'متوسط تعديلات أفضل 10 لكل مستخدم ÷ متوسط جميع المستخدمين النشطين', 'blue', 'متوسط أفضل 10 = مجموع تعديلاتهم ÷ 10؛ المتوسط العام = مجموع التعديلات ÷ جميع المستخدمين النشطين.'),
      statCard('تعديلات أفضل 10 لكل يوم نشاط مسجل', `${f1(ee.panelEditsPerDay)} إنجليزية · ${f1(ea.panelEditsPerDay)} عربية`, 'مجموع تعديلات أفضل 10 ÷ مجموع أيام نشاطهم', 'purple'),
      statCard('تعديلات أفضل 10 لكل ساعة نشاط مسجلة', `${f1(ee.panelEditsPerHour)} إنجليزية · ${f1(ea.panelEditsPerHour)} عربية`, 'مجموع تعديلات أفضل 10 ÷ مجموع ساعات نشاطهم', 'green'),
      statCard('متوسط أيام النشاط لكل مستخدم في أفضل 10', `${f1(ee.avgDays)} إنجليزية · ${f1(ea.avgDays)} عربية`, `ساعات النشاط لكل مستخدم: ${f1(ee.avgHours)} إنجليزية · ${f1(ea.avgHours)} عربية`, 'pink')
    ]);
    const concentrationChart = groupedHorizontalBox('أفضل 10 محررين مقابل جميع المحررين الآخرين', 'نسبة تعديلات النطاق 0 السنوية', ['أفضل 10 مستخدمين', 'جميع المحررين الآخرين'], [
      { name: 'ويكيبيديا الإنجليزية', color: COL_EN, values: [ee.share * 100, (1 - ee.share) * 100], fmt: (v) => f2(v) + '%' },
      { name: 'ويكيبيديا العربية', color: COL_AR, values: [ea.share * 100, (1 - ea.share) * 100], fmt: (v) => f2(v) + '%' }
    ]);
    const panelEfficiencyChart = barBox('متوسط تعديلات أفضل 10 لكل مستخدم مقارنة بمتوسط المستخدم النشط العام', 'المضاعف: (متوسط تعديلات أفضل 10 لكل مستخدم) ÷ (متوسط تعديلات جميع المستخدمين النشطين)', [
      { label: 'ويكيبيديا الإنجليزية', value: ee.multipleOfOverallAvg, display: ratioFmt(ee.multipleOfOverallAvg), cls: 'gold' },
      { label: 'ويكيبيديا العربية', value: ea.multipleOfOverallAvg, display: ratioFmt(ea.multipleOfOverallAvg), cls: 'teal' }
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
        h(f1(u.avg_revision_size) + ' بايت'),
        h(f0(u.months_active || 0))
      ]);
      return chartCard(title, sub, tableBox([
        '#', 'المستخدم', 'المجموعة', { label: 'التعديلات', num: true }, { label: 'الحصة من جميع التعديلات', num: true },
        { label: 'أيام النشاط', num: true }, { label: 'تعديلات / يوم نشاط', num: true },
        { label: 'ساعات النشاط', num: true }, { label: 'تعديلات / ساعة نشاط', num: true },
        { label: 'المقالات المُحرَّرة', num: true }, { label: 'المقالات المُنشأة', num: true },
        { label: 'البايتات المُضافة', num: true }, { label: 'صافي البايتات', num: true },
        { label: 'متوسط طول المقالة', num: true }, { label: 'أشهر النشاط', num: true }
      ], rows));
    };
    const secondaryTable = (D, list, field, metricLabel, secondField, secondLabel, metricFmt, secondFmt, title, sub) => {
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
        '#', 'المستخدم', 'المجموعة', { label: metricLabel, num: true }, { label: 'الحصة', num: true },
        { label: 'التعديلات', num: true }, { label: 'المقالات المُحرَّرة', num: true }, { label: 'المقالات المُنشأة', num: true },
        { label: secondLabel, num: true }, { label: 'أيام النشاط', num: true }, { label: 'ساعات النشاط', num: true }, { label: 'أشهر النشاط', num: true }
      ], rows));
    };
    const bytesList = (D) => ((D.top_users['2026'] || {}).by_bytes || []).slice(0, 10);
    const daysList = (D) => ((D.top_users['2026'] || {}).by_active_days || []).slice(0, 10);
    const mainTables = chartGrid([
      editTable(ctx.en, e, ee, 'أفضل 10 محررين حسب التعديلات — ويكيبيديا الإنجليزية', `${ctx.modeLabel} · 2026 · النطاق 0`),
      editTable(ctx.ar, a, ea, 'أفضل 10 محررين حسب التعديلات — ويكيبيديا العربية', `${ctx.modeLabel} · 2026 · النطاق 0`)
    ], 1);
    const secondary = chartGrid([
      secondaryTable(ctx.en, bytesList(ctx.en), 'added', 'البايتات المُضافة', 'edits', 'التعديلات', bytes, f0, 'أفضل 10 حسب البايتات المُضافة — ويكيبيديا الإنجليزية', 'الحصة = بايتات المستخدم المُضافة ÷ جميع البايتات المُضافة. عمود التعديلات يعرض إجمالي التعديلات.'),
      secondaryTable(ctx.ar, bytesList(ctx.ar), 'added', 'البايتات المُضافة', 'edits', 'التعديلات', bytes, f0, 'أفضل 10 حسب البايتات المُضافة — ويكيبيديا العربية', 'الحصة = بايتات المستخدم المُضافة ÷ جميع البايتات المُضافة. عمود التعديلات يعرض إجمالي التعديلات.'),
      secondaryTable(ctx.en, daysList(ctx.en), 'active_days', 'أيام النشاط', 'active_hours', 'ساعات النشاط', f0, f0, 'أفضل 10 حسب أيام النشاط — ويكيبيديا الإنجليزية', 'تستخدم الحصة 361 يومًا مُحمَّلًا في 2026 حتى تاريخها.'),
      secondaryTable(ctx.ar, daysList(ctx.ar), 'active_days', 'أيام النشاط', 'active_hours', 'ساعات النشاط', f0, f0, 'أفضل 10 حسب أيام النشاط — ويكيبيديا العربية', 'تستخدم الحصة 361 يومًا مُحمَّلًا في 2026 حتى تاريخها.')
    ], 2);
    const groupCountLines = (D, ed) => Object.entries(ed.groupCounts).sort((x, y) => y[1] - x[1]).map(([k, n]) => `${groupLabelFor(D, k)}: ${n}`).join('، ');
    return section('أفضل المحررين — ملف معمّق',
      'من هم أفضل 10 محررين حسب تعديلات النطاق 0 السنوية، وما حصتهم من إجمالي التعديل؟ وكيف تبدو كفاءتهم في أيام وساعات النشاط؟ هذا القسم هو النظير الفردي لتحليل المجموعات؛ تظهر الأسماء هنا فقط لأن التحليل على نمط لوحات المتصدرين. انظر أيضًا القوائم السنوية الكاملة: <a href="../top-2026.html">أفضل مستخدمي ويكيبيديا الإنجليزية</a> و<a href="top-2026.html">أفضل مستخدمي ويكيبيديا العربية</a>.',
      `${cards}
      <div class="mt14">${chartGrid([concentrationChart, panelEfficiencyChart], 2)}</div>
      <div class="mt14">${mainTables}</div>
      <div class="panel cs-note mt14"><p><b>تكوين أفضل 10.</b> توزيع مجموعات أفضل 10 في الإنجليزية: ${esc(groupCountLines(ctx.en, ee))}. وفي العربية: ${esc(groupCountLines(ctx.ar, ea))}. يحقق فريق أفضل 10 الإنجليزي متوسط <b>${f1(ee.avgEdits)}</b> تعديلًا لكل مستخدم (<b>${ratioFmt(ee.multipleOfOverallAvg)}</b> من متوسط المستخدم النشط العام)؛ ويحقق الفريق العربي متوسط <b>${f1(ea.avgEdits)}</b> تعديلًا لكل مستخدم (<b>${ratioFmt(ea.multipleOfOverallAvg)}</b> من متوسطه العام). إنتاجيتهم لكل يوم نشاط مسجل هي <b>${f1(ee.panelEditsPerDay)}</b> مقابل <b>${f1(ea.panelEditsPerDay)}</b> تعديلًا لكل يوم نشاط، ولكل ساعة نشاط مسجلة <b>${f1(ee.panelEditsPerHour)}</b> مقابل <b>${f1(ea.panelEditsPerHour)}</b> تعديلًا لكل ساعة نشاط (الإنجليزية مقابل العربية).</p></div>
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
      statCard('متوسط حصة أفضل 10 الشهرية من التعديلات', `${pct(avgTop10E, 2)} إنجليزية · ${pct(avgTop10A, 2)} عربية`, 'متوسط نسب أفضل 10 في الأشهر الاثني عشر', 'gold'),
      statCard('متوسط حصة أفضل 10 الشهرية من المقالات الجديدة', `${pct(avgCreE, 2)} إنجليزية · ${pct(avgCreA, 2)} عربية`, 'متوسط حصص أفضل 10 منشئي مقالات بدون تحويل شهريًا', 'teal'),
      statCard('عدد المحررين المختلفين في المركز الأول شهريًا', `${mlE.distinctLeaders} إنجليزية · ${mlA.distinctLeaders} عربية`, 'مستخدمون مختلفون تصدروا شهرًا حسب التعديلات', 'blue'),
      statCard('المحررون المختلفون في مقاعد أفضل 10 الشهرية', `${mlE.distinctEditors} إنجليزية · ${mlA.distinctEditors} عربية`, `عبر 12 شهرًا × 10 مقاعد = ${mlE.totalSlots} مقعدًا`, 'purple'),
      statCard('عدد المنشئين المختلفين في المركز الأول شهريًا', `${mlE.distinctCreLeaders} إنجليزية · ${mlA.distinctCreLeaders} عربية`, 'مستخدمون مختلفون تصدروا شهرًا حسب الإنشاءات بدون تحويل', 'green'),
      statCard('المنشئون المختلفون في مقاعد أفضل 10 الشهرية', `${mlE.distinctCreators} إنجليزية · ${mlA.distinctCreators} عربية`, `عبر 12 شهرًا × 10 مقاعد إنشاء`, 'pink')
    ]);
    const labels = mlE.rows.map((r) => monthLabelShort(r.ym, r.label));
    const seriesPct = (enKey, arKey) => [
      { name: 'ويكيبيديا الإنجليزية', values: mlE.rows.map((r) => num(r[enKey]) * 100), color: COL_EN, fill: false },
      { name: 'ويكيبيديا العربية', values: mlA.rows.map((r) => num(r[arKey]) * 100), color: COL_AR, fill: false }
    ];
    const charts = chartGrid([
      lineBox('حصة أفضل 10 من تعديلات الشهر', 'تعديلات أفضل 10 محررين في الشهر ÷ جميع تعديلات الشهر', seriesPct('top10Share', 'top10Share'), labels, { fmtY: (v) => f1(v) + '%', aria: 'حصة أفضل 10 من تعديلات الشهر' }),
      lineBox('حصة المحرر الأول من تعديلات الشهر', 'تعديلات محرر الشهر الأول ÷ جميع تعديلات الشهر', seriesPct('leaderShare', 'leaderShare'), labels, { fmtY: (v) => f1(v) + '%', aria: 'حصة المحرر الأول من تعديلات الشهر' }),
      lineBox('حصة أفضل 10 من المقالات الجديدة الشهرية', 'إنشاءات أفضل 10 منشئين في الشهر ÷ جميع إنشاءات الشهر بدون تحويل', seriesPct('top10CreShare', 'top10CreShare'), labels, { fmtY: (v) => f1(v) + '%', aria: 'حصة أفضل 10 من المقالات الجديدة' }),
      lineBox('حصة المنشئ الأول من المقالات الجديدة الشهرية', 'إنشاءات منشئ الشهر الأول ÷ جميع إنشاءات الشهر بدون تحويل', seriesPct('creLeaderShare', 'creLeaderShare'), labels, { fmtY: (v) => f1(v) + '%', aria: 'حصة المنشئ الأول من المقالات الجديدة' })
    ], 2);
    const leaderRows = mlE.rows.map((r, i) => {
      const ar = mlA.rows[i] || {};
      const eL = r.leader ? `${esc(r.leader.username)} (${f0(r.leader.edits)})` : '—';
      const aL = ar.leader ? `${esc(ar.leader.username)} (${f0(ar.leader.edits)})` : '—';
      return [
        `<a href="month-${r.ym}.html">${esc(monthNameAr(r.ym))}</a> · <a href="../month-${r.ym}.html">الإنجليزية</a>`,
        eL, h(pct(r.leaderShare, 2)), h(pct(r.top10Share, 2)),
        aL, h(pct(ar.leaderShare || 0, 2)), h(pct(ar.top10Share || 0, 2))
      ];
    });
    const leaderTable = tableBox([
      'الشهر (صفحات العربية · الإنجليزية)', 'محرر الشهر الأول إنجليزيًا (تعديلات)', { label: 'حصة الأول إنجليزية', num: true }, { label: 'حصة أفضل 10 إنجليزية', num: true },
      'محرر الشهر الأول عربيًا (تعديلات)', { label: 'حصة الأول عربية', num: true }, { label: 'حصة أفضل 10 عربية', num: true }
    ], leaderRows);
    const recurringTable = (D, list, title, sub, metricLabel) => {
      const rows = list.map((u, i) => [
        c(`<span class="rank">${i + 1}</span>`),
        userAnchor(u),
        c(groupBadgeFor(D, u.group)),
        h(f0(u.months)),
        h(f0(u.sum)),
        h(f0(u.wins)),
        h(f0(u.bestRank))
      ]);
      return chartCard(title, sub, tableBox([
        '#', 'المستخدم', 'المجموعة', { label: 'أشهر ضمن أفضل 10 شهريًا', num: true }, { label: `${metricLabel} في أشهر أفضل 10`, num: true }, { label: 'مرات المركز الأول الشهرية', num: true }, { label: 'أفضل ترتيب شهري', num: true }
      ], rows));
    };
    const recurringGrid = chartGrid([
      recurringTable(ctx.en, mlE.recurringEdits, 'المحررون المتكررون في أفضل 10 — ويكيبيديا الإنجليزية', 'أكثر المستخدمين ظهورًا في أفضل 10 شهريًا حسب التعديلات', 'التعديلات'),
      recurringTable(ctx.ar, mlA.recurringEdits, 'المحررون المتكررون في أفضل 10 — ويكيبيديا العربية', 'أكثر المستخدمين ظهورًا في أفضل 10 شهريًا حسب التعديلات', 'التعديلات'),
      recurringTable(ctx.en, mlE.recurringCre, 'المنشئون المتكررون في أفضل 10 — ويكيبيديا الإنجليزية', 'أكثر المستخدمين ظهورًا في أفضل 10 شهريًا حسب الإنشاءات بدون تحويل', 'الإنشاءات'),
      recurringTable(ctx.ar, mlA.recurringCre, 'المنشئون المتكررون في أفضل 10 — ويكيبيديا العربية', 'أكثر المستخدمين ظهورًا في أفضل 10 شهريًا حسب الإنشاءات بدون تحويل', 'الإنشاءات')
    ], 2);
    const topLeaderE = mlE.recurringEdits[0], topLeaderA = mlA.recurringEdits[0];
    return section('متسابقو الأشهر والمستخدمون المتكررون',
      'استقرار لوحات المتصدرين الشهرية وتغيّرها: هل تهيمن المجموعة الصغيرة نفسها كل شهر أم يتناوب التصدر؟ قوائم أفضل 10 الشهرية منفصلة عن الإجماليات السنوية؛ وعمود «المجموع في أشهر أفضل 10» هو فقط مجموع القيم في الأشهر التي وصل فيها المستخدم إلى أفضل 10، وليس إجماليه السنوي الكامل. ديسمبر شهر جزئي، لذا تشير حصصه ومتصدروه إلى الأيام المُحمَّلة من ديسمبر فقط.',
      `${cards}
      <div class="mt14">${charts}</div>
      <div class="mt14">${leaderTable}</div>
      <div class="panel cs-callout mt14"><p><b>قراءة التناوب.</b> عبر قوائم أفضل 10 الشهرية الاثنتي عشرة للتعديلات، يظهر <b>${mlE.distinctEditors}</b> محررًا مختلفًا في ويكيبيديا الإنجليزية (${mlE.totalSlots} مقعدًا) و<b>${mlA.distinctEditors}</b> في ويكيبيديا العربية. وعدد المحررين المختلفين الذين احتلوا المركز الأول شهريًا هو <b>${mlE.distinctLeaders}</b> (الإنجليزية) و<b>${mlA.distinctLeaders}</b> (العربية). المحرر الأكثر تكرارًا في أفضل 10 هو <b>${topLeaderE ? esc(topLeaderE.username) : '—'}</b> في ويكيبيديا الإنجليزية (${topLeaderE ? topLeaderE.months : 0} أشهر، ${topLeaderE ? topLeaderE.wins : 0} مرة في المركز الأول شهريًا) و<b>${topLeaderA ? esc(topLeaderA.username) : '—'}</b> في ويكيبيديا العربية (${topLeaderA ? topLeaderA.months : 0} أشهر، ${topLeaderA ? topLeaderA.wins : 0} مرة في المركز الأول شهريًا).</p></div>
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
      statCard('الصفحات الفريدة في قوائم أفضل 20 شهريًا', `${f0(aE.distinctPages)} إنجليزية · ${f0(aA.distinctPages)} عربية`, `عبر ${aE.totalEntries} مدخلًا إنجليزيًا و${aA.totalEntries} مدخلًا عربيًا`, 'gold'),
      statCard('متوسط حصة أفضل 20 من تعديلات الشهر', `${pct(aE.avgTop20Share, 2)} إنجليزية · ${pct(aA.avgTop20Share, 2)} عربية`, 'متوسط مجموع تعديلات المقالات العشرين الأولى ÷ جميع تعديلات الشهر', 'teal'),
      statCard('أعلى حصة شهرية لأفضل 20 مقالة', `${pct(aE.maxShare, 2)} إنجليزية · ${pct(aA.maxShare, 2)} عربية`, `أدنى شهر: ${pct(aE.minShare, 2)} إنجليزية · ${pct(aA.minShare, 2)} عربية`, 'blue'),
      statCard('أكثر صفحة تكرارًا في أفضل 20 — الإنجليزية', topRecE ? `${topRecE.months} أشهر` : '—', topRecE ? `${topRecE.title} · ${f0(topRecE.editsSum)} تعديلًا في أشهر أفضل 20` : '', 'purple', topRecE ? topRecE.title : ''),
      statCard('أكثر صفحة تكرارًا في أفضل 20 — العربية', topRecA ? `${topRecA.months} أشهر` : '—', topRecA ? `${topRecA.title} · ${f0(topRecA.editsSum)} تعديلًا في أشهر أفضل 20` : '', 'green', topRecA ? topRecA.title : ''),
      statCard('أكبر عدد تعديلات لمقالة في شهر واحد', `${compact(topSingleE ? topSingleE.edits : 0)} إنجليزية · ${compact(topSingleA ? topSingleA.edits : 0)} عربية`, `الإنجليزية: ${topSingleE ? topSingleE.title : '—'} (${topSingleE ? topSingleE.monthLabel : ''}) · العربية: ${topSingleA ? topSingleA.title : '—'} (${topSingleA ? topSingleA.monthLabel : ''})`, 'pink')
    ]);
    const labels = aE.months.map((ym) => monthLabelShort(ym, (ctx.en.months[ym].summary || {}).label));
    const shareChart = lineBox('الحصة الشهرية من التعديلات الذاهبة إلى أفضل 20 مقالة', 'تعديلات أفضل 20 مقالة في الشهر ÷ جميع تعديلات النطاق 0 في ذلك الشهر', [
      { name: 'ويكيبيديا الإنجليزية', values: aE.monthShares.map((x) => x.share * 100), color: COL_EN, fill: true },
      { name: 'ويكيبيديا العربية', values: aA.monthShares.map((x) => x.share * 100), color: COL_AR, fill: true }
    ], labels, { fmtY: (v) => f1(v) + '%', aria: 'الحصة الشهرية لتعديلات أفضل 20 مقالة' });
    const recurringTable = (data, title, sub) => {
      const rows = data.recurring.map((p, i) => [
        c(`<span class="rank">${i + 1}</span>`),
        p.url ? `<a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.title)}</a>` : esc(p.title),
        h(f0(p.months)),
        h(f0(p.editsSum)),
        h(f0(p.bestEdits)),
        c(esc(p.bestMonthLabel ? monthNameAr(p.bestMonth) : p.bestMonth)),
        h(bytes(p.addedSum)),
        h(signedBytes(p.netSum)),
        h(f0(p.maxEditors))
      ]);
      return chartCard(title, sub, tableBox([
        '#', 'المقالة', { label: 'أشهر ضمن أفضل 20', num: true }, { label: 'التعديلات في أشهر أفضل 20', num: true },
        { label: 'أفضل شهر تعديلات', num: true }, 'أفضل شهر', { label: 'البايتات المُضافة في أشهر أفضل 20', num: true },
        { label: 'صافي البايتات في أشهر أفضل 20', num: true }, { label: 'أقصى محررين شهريًا', num: true }
      ], rows));
    };
    const recurringGrid = chartGrid([
      recurringTable(aE, 'المقالات الأكثر تكرارًا في أفضل 20 — ويكيبيديا الإنجليزية', 'مرتبة حسب عدد الأشهر التي ظهرت فيها ضمن قائمة أفضل 20 مقالة شهريًا، ثم مجموع التعديلات في تلك الأشهر'),
      recurringTable(aA, 'المقالات الأكثر تكرارًا في أفضل 20 — ويكيبيديا العربية', 'مرتبة حسب عدد الأشهر التي ظهرت فيها ضمن قائمة أفضل 20 مقالة شهريًا، ثم مجموع التعديلات في تلك الأشهر')
    ], 1);
    const singleTable = (data, prefix, title, sub) => {
      const rows = data.single.map((x, i) => [
        c(`<span class="rank">${i + 1}</span>`),
        x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title)}</a>` : esc(x.title),
        c(`<a href="${prefix}month-${esc(x.ym)}.html">${esc(monthNameAr(x.ym))}</a>`),
        h(f0(x.edits)),
        h(f0(x.editors)),
        h(bytes(x.added)),
        h(signedBytes(x.net))
      ]);
      return chartCard(title, sub, tableBox([
        '#', 'المقالة', 'الشهر', { label: 'تعديلات الشهر', num: true }, { label: 'المحررون في الشهر', num: true },
        { label: 'البايتات المُضافة', num: true }, { label: 'صافي البايتات', num: true }
      ], rows));
    };
    const singleGrid = chartGrid([
      singleTable(aE, '../', 'أكبر عدد تعديلات شهرية لمقالة ضمن أفضل 20 — ويكيبيديا الإنجليزية', 'أعلى أعداد التعديلات الشهرية بين الصفحات التي دخلت قائمة أفضل 20 لذلك الشهر'),
      singleTable(aA, '', 'أكبر عدد تعديلات شهرية لمقالة ضمن أفضل 20 — ويكيبيديا العربية', 'أعلى أعداد التعديلات الشهرية بين الصفحات التي دخلت قائمة أفضل 20 لذلك الشهر')
    ], 1);
    return section('أكثر المقالات تحريرًا — حيث تتركز تعديلات المقالات',
      'تُجمع قوائم أفضل 20 مقالة الشهرية عبر السنة لتحديد الصفحات التي تتلقى أعلى تعديلات النطاق 0 بشكل متكرر. المجاميع هنا حدود دنيا لنشاط الصفحة السنوي: لا تُضاف تعديلات الصفحة إلا في الأشهر التي ظهرت فيها ضمن قائمة أفضل 20 لذلك الشهر. لذلك تكمل رتب المقالات صفحات الأشهر وجداول المقالات الأعلى تعديلًا، مثل <a href="../month-2026-01.html">شهر يناير بالإنجليزية</a> و<a href="month-2026-01.html">شهر يناير بالعربية</a>.',
      `${cards}
      <div class="mt14">${shareChart}</div>
      <div class="mt14">${recurringGrid}</div>
      <div class="panel cs-note mt14"><p><b>قراءة تركز المقالات.</b> عبر 12 شهرًا، ظهر <b>${f0(aE.distinctPages)}</b> مقالة إنجليزية فريدة و<b>${f0(aA.distinctPages)}</b> مقالة عربية فريدة مرة واحدة على الأقل في قائمة أفضل 20 شهرية. وتستحوذ المقالات العشرون الأولى في المتوسط على <b>${pct(aE.avgTop20Share, 2)}</b> من جميع تعديلات النطاق 0 الإنجليزية في الشهر و<b>${pct(aA.avgTop20Share, 2)}</b> من التعديلات العربية، بمدى من <b>${pct(aE.minShare, 2)}</b> إلى <b>${pct(aE.maxShare, 2)}</b> في الإنجليزية ومن <b>${pct(aA.minShare, 2)}</b> إلى <b>${pct(aA.maxShare, 2)}</b> في العربية. الصفحة الأكثر استمرارًا في أفضل 20 هي <b>${topRecE ? esc(topRecE.title) : '—'}</b> في ويكيبيديا الإنجليزية (${topRecE ? topRecE.months : 0} أشهر) و<b>${topRecA ? esc(topRecA.title) : '—'}</b> في ويكيبيديا العربية (${topRecA ? topRecA.months : 0} أشهر).</p></div>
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
      'المجموعة', { label: 'مستخدمو الإنجليزية', num: true }, { label: 'وسيط تعديلات إنجليزية', num: true }, { label: 'متوسط تعديلات إنجليزية', num: true }, { label: 'المئين 90 إنجليزية', num: true }, { label: 'أقصى تعديلات إنجليزية', num: true }, { label: 'وسيط مقالات جديدة إنجليزية', num: true },
      { label: 'مستخدمو العربية', num: true }, { label: 'وسيط تعديلات عربية', num: true }, { label: 'متوسط تعديلات عربية', num: true }, { label: 'المئين 90 عربية', num: true }, { label: 'أقصى تعديلات عربية', num: true }, { label: 'وسيط مقالات جديدة عربية', num: true }
    ], rows);
    const cats = defs.filter((d) => gE[d.key] || gA[d.key]).map((d) => d.label);
    const mediansE = defs.filter((d) => gE[d.key] || gA[d.key]).map((d) => gE[d.key] ? num(gE[d.key].editsDist.median) : 0);
    const mediansA = defs.filter((d) => gE[d.key] || gA[d.key]).map((d) => gA[d.key] ? num(gA[d.key].editsDist.median) : 0);
    const p90E = defs.filter((d) => gE[d.key] || gA[d.key]).map((d) => gE[d.key] ? num(gE[d.key].editsDist.p90) : 0);
    const p90A = defs.filter((d) => gE[d.key] || gA[d.key]).map((d) => gA[d.key] ? num(gA[d.key].editsDist.p90) : 0);
    const addedMedE = defs.filter((d) => gE[d.key] || gA[d.key]).map((d) => gE[d.key] ? num(gE[d.key].addedDist.median) : 0);
    const addedMedA = defs.filter((d) => gE[d.key] || gA[d.key]).map((d) => gA[d.key] ? num(gA[d.key].addedDist.median) : 0);
    const charts = chartGrid([
      groupedHorizontalBox('وسيط التعديلات لكل مستخدم نشط حسب المجموعة', 'وسيط المستخدم داخل كل مستوى أساسي حصري', cats, [
        { name: 'ويكيبيديا الإنجليزية', color: COL_EN, values: mediansE, fmt: f1 },
        { name: 'ويكيبيديا العربية', color: COL_AR, values: mediansA, fmt: f1 }
      ]),
      groupedHorizontalBox('المئين 90 لتعديلات المستخدم حسب المجموعة', 'المئين 90 لتعديلات المستخدم داخل كل مستوى', cats, [
        { name: 'ويكيبيديا الإنجليزية', color: COL_EN, values: p90E, fmt: f1 },
        { name: 'ويكيبيديا العربية', color: COL_AR, values: p90A, fmt: f1 }
      ]),
      groupedHorizontalBox('وسيط البايتات المُضافة لكل مستخدم نشط حسب المجموعة', 'وسيط فرق البايتات الموجب على مستوى المستخدم داخل كل مستوى', cats, [
        { name: 'ويكيبيديا الإنجليزية', color: COL_EN, values: addedMedE, fmt: bytes },
        { name: 'ويكيبيديا العربية', color: COL_AR, values: addedMedA, fmt: bytes }
      ])
    ], 1);
    const topSkewE = (defs.map((d) => ({ def: d, g: gE[d.key] })).filter((x) => x.g && num(x.g.editsDist.median) > 0).sort((a, b) => div(b.g.editsDist.mean, b.g.editsDist.median) - div(a.g.editsDist.mean, a.g.editsDist.median))[0]);
    const anonE = gE.anonymous, anonA = gA.anonymous;
    return section('عدم المساواة داخل المجموعات وتوزيعات المستخدمين',
      'تخفي متوسطات المجموعات نشاط المستخدمين المائل. تُظهر هذه التوزيعات سلوك الحساب النشط النمطي (الوسيط)، وسلوك الذيل الأعلى (المئين 90 والحد الأقصى)، ومدى سحب المتوسط بواسطة المستخدمين ذوي النشاط الكثيف. المجموعات مستويات أساسية حصرية؛ و«مؤكَّد ممتد / محرر» يجمع المستوى المتاح للعرض.',
      `${table}
      <div class="mt14">${charts}</div>
      <div class="panel cs-note mt14"><p><b>قراءة الذيل الثقيل.</b> في المشروعين، يكون وسيط المحررين المجهولين/المؤقتين <b>${anonE ? f1(anonE.editsDist.median || 0) : 0}</b> (الإنجليزية) و<b>${anonA ? f1(anonA.editsDist.median || 0) : 0}</b> (العربية) تعديلًا لكل حساب نشط، بينما متوسطاتهم <b>${anonE ? f2(anonE.editsDist.mean || 0) : 0}</b> و<b>${anonA ? f2(anonA.editsDist.mean || 0) : 0}</b> على التوالي. نسبة المتوسط إلى الوسيط هي الأعلى في <b>${topSkewE ? esc(topSkewE.def.label) : '—'}</b> في ويكيبيديا الإنجليزية (${topSkewE && num(topSkewE.g.editsDist.median) ? ratioFmt(div(topSkewE.g.editsDist.mean, topSkewE.g.editsDist.median)) : '—'})، مما يوضح مدى سحب الذيل الأعلى للمتوسط. وتؤكد قيم المئين 90 والحد الأقصى النتيجة نفسها: أعلى 10% من المحررين ليسوا تفصيلًا هامشيًا، بل جزءًا مختلفًا بنيويًا من التوزيع.</p></div>`,
      'group-dist');
  }

  function renderCorrelations(ctx) {
    const cE = correlationData(ctx.en), cA = correlationData(ctx.ar);
    const labels = {
      active_edits: 'المستخدمون النشطون ↔ التعديلات',
      active_creations: 'المستخدمون النشطون ↔ المقالات الجديدة',
      active_added: 'المستخدمون النشطون ↔ البايتات المُضافة',
      edits_added: 'التعديلات ↔ البايتات المُضافة',
      edits_size: 'التعديلات ↔ متوسط طول المقالة',
      creations_added: 'المقالات الجديدة ↔ البايتات المُضافة'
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
      'الزوج الشهري (12 شهرًا)', { label: 'r الإنجليزية', num: true }, { label: 'r العربية', num: true },
      { label: '|العربية − الإنجليزية|', num: true }, { label: 'R² الإنجليزية', num: true }, { label: 'R² العربية', num: true }
    ], rows);
    const rE = robustnessData(ctx.en), rA = robustnessData(ctx.ar);
    const metricDefs = [
      ['edits', 'التعديلات (مجموع ملخصات الأشهر)', f0],
      ['editsPerUserMonth', 'التعديلات لكل مستخدم نشط-شهر', f2],
      ['crePerUserMonth', 'المقالات الجديدة لكل مستخدم نشط-شهر', f3],
      ['addedPerUserMonth', 'البايتات المُضافة لكل مستخدم نشط-شهر', bytes],
      ['meanLength', 'متوسط طول المقالة المرجّح (بايت)', (v) => f1(v) + ' بايت'],
      ['crePer1kEdits', 'المقالات الجديدة لكل 1,000 تعديل', f1]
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
      'المقياس', { label: 'كامل الإنجليزية', num: true }, { label: 'كامل العربية', num: true }, { label: 'كامل العربية ÷ الإنجليزية', num: true },
      { label: 'يناير–نوفمبر الإنجليزية', num: true }, { label: 'يناير–نوفمبر العربية', num: true }, { label: 'يناير–نوفمبر العربية ÷ الإنجليزية', num: true }, { label: 'التغير في العربية ÷ الإنجليزية', num: true }
    ], robRows);
    const robChartCats = ['تعديلات لكل مستخدم-شهر', 'مقالات جديدة لكل مستخدم-شهر', 'بايتات مُضافة لكل مستخدم-شهر', 'متوسط طول المقالة', 'مقالات جديدة لكل 1,000 تعديل'];
    const robChartKeys = ['editsPerUserMonth', 'crePerUserMonth', 'addedPerUserMonth', 'meanLength', 'crePer1kEdits'];
    const fullVals = robChartKeys.map((k) => div(rA.fullMetrics[k], rE.fullMetrics[k]));
    const noDecVals = robChartKeys.map((k) => div(rA.noDecMetrics[k], rE.noDecMetrics[k]));
    const robChart = groupedHorizontalBox('المتانة: نسب العربية ÷ الإنجليزية مع ديسمبر وبدونه', 'نسب مستقلة عن الحجم؛ الكامل = مجموع ملخصات 12 شهرًا، يناير–نوفمبر = استبعاد شهر ديسمبر الجزئي', robChartCats, [
      { name: 'كامل 2026 (أساس مجموع الأشهر)', color: COL_AR, values: fullVals, fmt: ratioFmt },
      { name: 'يناير–نوفمبر فقط', color: COL_EN, values: noDecVals, fmt: ratioFmt }
    ]);
    const maxChangeRow = robRows.map((r, i) => ({ i, label: metricDefs[i][1], change: Math.abs(div(rA.noDecMetrics[metricDefs[i][0]], rE.noDecMetrics[metricDefs[i][0]]) / div(rA.fullMetrics[metricDefs[i][0]], rE.fullMetrics[metricDefs[i][0]]) - 1) })).sort((a, b) => b.change - a.change)[0];
    const strongestE = cE.slice().sort((a, b) => Math.abs(b.r) - Math.abs(a.r))[0];
    const weakestE = cE.slice().sort((a, b) => Math.abs(a.r) - Math.abs(b.r))[0];
    return section('الارتباطات الشهرية وفحوص المتانة',
      'ملحق إحصائي استكشافي: معاملات ارتباط بيرسون عبر 12 مشاهدة شهرية (وصفية وليست سببية؛ حجم العينة n = 12 صغير والسلاسل الشهرية قد تشترك في الاتجاهات)، يليه فحص متانة باستبعاد شهر ديسمبر الجزئي.',
      `${chartCard('ارتباطات بيرسون بين السلاسل الشهرية', 'r عبر 12 شهرًا؛ R² هو مربع الارتباط. الارتباطات القوية قد تعكس موسمية مشتركة أو اتجاهات حجم، وليست دليلًا على السببية.', corrTable)}
      <div class="mt14">${robChart}</div>
      <div class="mt14">${chartCard('جدول المتانة — كامل 2026 مقابل يناير–نوفمبر فقط', 'على أساس مجموع الأشهر (قد يختلف قليلًا عن تجميع year_stats السنوي). تُظهر نسب العربية ÷ الإنجليزية ما إذا كان استبعاد شهر ديسمبر الجزئي يغيّر الاستنتاج المستقل عن الحجم.', robTable)}</div>
      <div class="panel cs-note mt14"><p><b>ماذا تقول الفحوص.</b> أقوى ارتباط إنجليزي هو <b>${strongestE ? esc(labels[strongestE.key] || strongestE.key) : '—'}</b> (r = <b>${strongestE ? f2(strongestE.r) : '—'}</b>)، وأضعفه <b>${weakestE ? esc(labels[weakestE.key] || weakestE.key) : '—'}</b> (r = <b>${weakestE ? f2(weakestE.r) : '—'}</b>). استبعاد ديسمبر يغيّر نسبة العربية ÷ الإنجليزية أكثر ما يغيّرها في <b>${esc(maxChangeRow.label)}</b> (فرق ${f1(maxChangeRow.change * 100)}%)، لكن إشارة وتفسير كل مقياس يبقيان متسقين: تظل كثافة التعديل والإنشاء والبايتات لكل مستخدم-شهر في ويكيبيديا العربية أعلى من الإنجليزية، بينما يبقى طول المقالة الإنجليزية أطول. هذا يدعم اعتبار النتائج الرئيسية المستقلة عن الحجم متينة تجاه حد الشهر الجزئي.</p></div>`,
      'correlations');
  }

  function renderNamespaces(ctx) {
    const nE = namespacesData(ctx.en), nA = namespacesData(ctx.ar);
    const keys = Array.from(new Set([...Object.keys(nE.map), ...Object.keys(nA.map)]));
    const order = ['articles', 'talk', 'user', 'user_talk', 'project', 'file', 'template', 'help', 'category', 'portal', 'draft', 'module'];
    const nsAr = { articles: 'المقالات', talk: 'نقاش المقالات', user: 'المستخدم', user_talk: 'نقاش المستخدم', project: 'المشروع / ويكيبيديا', file: 'الملف', template: 'القالب', help: 'المساعدة', category: 'التصنيف', portal: 'البوابة', draft: 'المسودة', module: 'الوحدة' };
    const sortedKeys = keys.sort((a, b) => {
      const ia = order.indexOf(a), ib = order.indexOf(b);
      if (ia !== -1 || ib !== -1) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      return (num(nA.map[b]?.edits) + num(nE.map[b]?.edits)) - (num(nA.map[a]?.edits) + num(nE.map[a]?.edits));
    }).slice(0, 12);
    const labelOf = (key) => nsAr[key] || (nE.map[key] || nA.map[key] || {}).label || key;
    const rows = sortedKeys.map((key) => {
      const e = nE.map[key], a = nA.map[key];
      return [
        `<b>${esc(labelOf(key))}</b>`,
        e ? h(f0(e.edits)) : '—', e ? h(pct(e.share, 2)) : '—',
        a ? h(f0(a.edits)) : '—', a ? h(pct(a.share, 2)) : '—'
      ];
    });
    const table = tableBox(['النطاق', { label: 'تعديلات الإنجليزية', num: true }, { label: 'حصة الإنجليزية من جميع تعديلات النطاقات', num: true }, { label: 'تعديلات العربية', num: true }, { label: 'حصة العربية من جميع تعديلات النطاقات', num: true }], rows);
    const cats = sortedKeys.map(labelOf);
    const sharesE = sortedKeys.map((key) => nE.map[key] ? nE.map[key].share * 100 : 0);
    const sharesA = sortedKeys.map((key) => nA.map[key] ? nA.map[key].share * 100 : 0);
    const chart = groupedHorizontalBox('تركيبة النطاقات من جميع المراجعات', 'الحصة من جميع مراجعات النطاقات (بما فيها ما هو خارج النطاق 0)؛ تبقى الإحصائيات الأساسية في هذه الدراسة للنطاق 0 فقط', cats, [
      { name: 'ويكيبيديا الإنجليزية', color: COL_EN, values: sharesE, fmt: (v) => f2(v) + '%' },
      { name: 'ويكيبيديا العربية', color: COL_AR, values: sharesA, fmt: (v) => f2(v) + '%' }
    ]);
    const artE = nE.map.articles || { share: 0 }, artA = nA.map.articles || { share: 0 };
    const talkE = nE.map.talk || { share: 0 }, talkA = nA.map.talk || { share: 0 };
    const userE = nE.map.user || { share: 0 }, userA = nA.map.user || { share: 0 };
    return section('بصمة النطاقات — سياق معلوماتي',
      'الإحصائيات الأساسية في هذه الدراسة للنطاق 0 (المقالات) فقط. يستخدم هذا القسم تفصيل النطاقات المنفصل لوضع العمل المقالي في سياقه مقارنة بنطاقات النقاش والمستخدم والمشروع والملف والقالب؛ ولا يغيّر أي مقياس سابق.',
      `${table}
      <div class="mt14">${chart}</div>
      <div class="panel cs-note mt14"><p><b>سياق النطاقات.</b> تشكل المقالات (النطاق 0) <b>${pct(artE.share, 2)}</b> من جميع مراجعات النطاقات في ويكيبيديا الإنجليزية و<b>${pct(artA.share, 2)}</b> في ويكيبيديا العربية في هذه البيانات. ويشكل نقاش المقالات <b>${pct(talkE.share, 2)}</b> (الإنجليزية) و<b>${pct(talkA.share, 2)}</b> (العربية)، بينما تشكل صفحات المستخدم <b>${pct(userE.share, 2)}</b> (الإنجليزية) و<b>${pct(userA.share, 2)}</b> (العربية). تركيبة النطاقات سياقية فقط: تبقى مقارنات دراسة الحالة مقارنات لنطاق المقالات.</p></div>`,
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
      ['ما الذي تتم مقارنته؟', `تقارن دراسة الحالة هذه بين <b>ويكيبيديا الإنجليزية (enwiki)</b> و<b>ويكيبيديا العربية (arwiki)</b> في سنة 2026 حتى تاريخها (${esc(ctx.en.meta.latest_date || '')} في هذه اللقطة، ${f0(ctx.en.meta.days_covered || 361)} يومًا مُحمَّلًا). تحسب المقاييس الأساسية <b>النطاق 0 — المقالات</b> فقط: المراجعات على صفحات المقالات، والمقالات الفريدة المُحرَّرة، والمقالات الجديدة المُنشأة، والبايتات المُضافة أو المحذوفة في تعديلات المقالات. لا تظهر النطاقات الأخرى إلا في قسم سياق النطاقات المنفصل. كل الأوقات بتوقيت <b>UTC</b>. مرّر المؤشر على أيقونة <span class="help">؟</span> في أي بطاقة إحصائية لقراءة تعريفها.`],
      ['ما هو «المستخدم النشط»؟', `المستخدم النشط هو حساب أو فاعل فريد قام بتعديل واحد على الأقل في النطاق 0 خلال الفترة. في هذه اللقطة يوجد <b>${f0(e.active)}</b> مستخدمًا نشطًا في ويكيبيديا الإنجليزية و<b>${f0(a.active)}</b> في ويكيبيديا العربية. هذا <b>ليس</b> عدد الحسابات المسجلة، ولا عدد القراء، ولا مقياسًا لعضوية المجتمع أو استمرار المحررين. الحسابات المجهولة والمؤقتة تُحتسب مستخدمين نشطين عندما تحرر؛ أما البوتات فمستبعدة افتراضيًا ويمكن تضمينها عبر مفتاح الهيدر.`],
      ['لماذا تُضلل الإجماليات الخام؟', `تمتلك ويكيبيديا الإنجليزية <b>${ratioFmt(scale)}</b> ضعف عدد المستخدمين النشطين في ويكيبيديا العربية. المشروع الأكبر ينتج طبيعيًا إجماليات أكبر: لدى ويكيبيديا الإنجليزية <b>${f0(e.edits)}</b> تعديلًا مقابل <b>${f0(a.edits)}</b> في ويكيبيديا العربية. إذا توقفت عند هذا الرقم فقد قست حجم المشروع أكثر من سلوك المحررين. لهذا تعرض الدراسة الإجماليات الخام والأرقام المُطبَّعة جنبًا إلى جنب.`],
      ['كيف تقرأ «لكل 100,000 مستخدم نشط»؟', `القسمة على المستخدمين النشطين تضع المشروعين على مقياس سكاني متساوٍ. تحقق ويكيبيديا الإنجليزية <b>${f0(div(e.edits, e.active) * 100000)}</b> تعديلًا لكل 100,000 مستخدم نشط، وتحقق ويكيبيديا العربية <b>${f0(div(a.edits, a.active) * 100000)}</b> تعديلًا لكل 100,000 مستخدم نشط. بالمكافئ، يقوم المستخدم الإنجليزي النشط في المتوسط بـ <b>${f2(e.editsPerUser)}</b> تعديلًا والمستخدم العربي النشط بـ <b>${f2(a.editsPerUser)}</b> تعديلًا. النسبة <b>${ratioFmt(div(a.editsPerUser, e.editsPerUser))}</b> لصالح ويكيبيديا العربية في هذا المقياس.`],
      ['سيناريو تعداد المستخدمين المتساوي', `فكّر بها بهذه الطريقة: لدى ويكيبيديا العربية <b>${f0(a.active)}</b> مستخدمًا نشطًا، ولدى الإنجليزية <b>${f0(e.active)}</b>. لو كان لدى ويكيبيديا العربية قاعدة مستخدمين بحجم قاعدة الإنجليزية (${f2(scale)} مرة أكبر) واستمرت معدلاتها الحالية لكل مستخدم، فإن إنتاجها في 2026 سيعني نحو <b>${compact(a.edits * scale)} تعديلًا</b>، و<b>${compact(a.n * scale)} مقالة جديدة بدون تحويل</b>، و<b>${bytes(a.added * scale)} بايت مُضافة</b>. وفي الاتجاه الآخر، قسمة إجماليات ويكيبيديا الإنجليزية الخام على ${f2(scale)} تصف ما تعنيه معدلاتها المرصودة عند قاعدة مستخدمي ويكيبيديا العربية: نحو <b>${compact(e.edits / scale)} تعديلًا</b> و<b>${compact(e.n / scale)} مقالة جديدة</b>. هذه عملية حسابية خطية للمقارنة، وليست تنبؤًا أو نموذجًا سببيًا.`],
      ['ماذا يعني «حجم الموقع» هنا؟', `لا تحتوي البيانات على العدد الإجمالي للمقالات أو حجم تفريغ XML. لكنها تحتوي على <b>مقالات النطاق 0 الفريدة المُحرَّرة في 2026</b>: <b>${f0(e.pages)}</b> في ويكيبيديا الإنجليزية و<b>${f0(a.pages)}</b> في ويكيبيديا العربية في هذه اللقطة. نتعامل معها باعتبارها <i>بصمة المحتوى المرصودة في 2026</i>، ونقسم عليها المقاييس أيضًا (مثل التعديلات لكل 1,000 مقالة مُحرَّرة). ويُعرض متوسط طول المقالة بعد التعديل بالبايت. المقالة الأطول أو الأكثر تعديلًا ليست تلقائيًا أفضل؛ جودة المحتوى غير مقيسة هنا.`],
      ['كيف تُعامل المجموعات وأفضل المستخدمين؟', `في تحليل المجموعات يوضع كل حساب في مستوى أساسي واحد فقط (أعلى دور لديه) حتى لا تُحتسب الحسابات متعددة الصلاحيات مرتين. تظهر أسماء المستخدمين الأفراد فقط في أقسام المتصدرين: أفضل 10 حسب التعديلات والبايتات وأيام النشاط والإنشاءات، وقوائم أفضل 10 الشهرية، وأفضل 20 مقالة مُحرَّرة. أما صفحات المجموعات وبقية الدراسة فتعرض تجميعات وتوزيعات. تساعد قوائم المتصدرين في الإجابة عن سؤال «ما مدى تركز العمل؟» وليس «من هو المحرر الأكثر قيمة؟».`],
      ['كيف تُعامل البوتات؟', `افتراضيًا تُستبعد حسابات البوتات من كل الصفحات. البوت هو أي حساب في مجموعة <code>bot</code> أو <code>flow-bot</code>، أو أي حساب يحتوي اسمه على <code>bot</code> أو <code>بوت</code> (دون حساسية لحالة الأحرف) حتى بدون علم بوت. مفتاح الهيدر يبدّل جميع الصفحات وهذه الدراسة بين مجموعتي «بدون بوتات» و«جميع الحسابات». تضمين البوتات تحليل حساسية وليس هامشًا: في بيانات جميع الحسابات تشكل البوتات <b>${pct(ctx.botShareAll.en.edits, 2)}</b> من تعديلات الإنجليزية و<b>${pct(ctx.botShareAll.ar.edits, 2)}</b> من تعديلات العربية.`],
      ['ما الذي لا تستطيع هذه الأرقام قوله؟', `هذا نشاط تحريري في النطاق 0 للقطة سنة حتى تاريخها. لا تتضمن البيانات مشاهدات الصفحات أو القراء أو درجات جودة المقالات أو استمرار المحررين أو معدلات التراجع أو المعلومات الديموغرافية. الارتباطات عبر 12 شهرًا وصفية وصغيرة العينة. النسب هي نسب تجميعات وليست أحكامًا عن كل حساب فردي. الأعلى ليس تلقائيًا أفضل: تختلف المشاريع في الحجم واللغة وأعراف المجتمع والأتمتة ومرحلة المحتوى. اقرأ قسمي القيود والمتانة قبل أي استنتاج واسع.`]
    ];
    const map = [
      ['هل أحد المشروعين أكبر في النشاط الكلي؟', '#headline', 'المقارنة الرئيسية — الأحجام الخام'],
      ['من يساهم أكثر لكل محرر نشط؟', '#intensity', 'الكثافة والكفاءة والمقاييس المستقلة عن الحجم'],
      ['كم مقالة جديدة تُنشأ؟', '#creations', 'ديناميكيات إنشاء المقالات'],
      ['من هم أفضل المحررين والمنشئين؟', '#top-editors', 'أفضل المحررين — ملف معمّق وأفضل المنشئين'],
      ['ما المقالات الأكثر تلقيًا للتعديلات؟', '#top-articles', 'أكثر المقالات تحريرًا'],
      ['هل البوتات هي سبب الفرق؟', '#bots', 'حساسية البوتات — مستبعدة مقابل مُضمَّنة'],
      ['هل النتائج مستقرة ومترابطة؟', '#correlations', 'الارتباطات الشهرية وفحوص المتانة'],
      ['ما التحفظات المنهجية؟', '#limitations', 'القيود ومهددات الصلاحية']
    ];
    return section('كيف تقرأ دراسة الحالة — دليل باللغة الواضحة',
      'توجيه قصير للقراء الذين يريدون فهم المنطق قبل الجداول. كل قسم مستقل بذاته، لكن هذا الدليل يشرح المقامات والاصطلاحات المستخدمة في الدراسة كلها.',
      `<div class="cs-method-grid">${cards.map(([h, p]) => `<div class="panel cs-note"><h3>${esc(h)}</h3><p>${p}</p></div>`).join('')}</div>
      <div class="panel cs-callout mt14"><b>خريطة قراءة سريعة.</b> ${map.map(([q, href, label]) => `<a href="${href}">${esc(label)}</a>`).join(' · ')}</div>`,
      'guide');
  }

  function renderTopCreators(ctx) {
    const e = ctx.dE, a = ctx.dA;
    const ce = creatorProfileData(ctx.en), ca = creatorProfileData(ctx.ar);
    const cards = statGrid([
      statCard('حصة أفضل 10 منشئين من المقالات الجديدة', `${pct(ce.share, 2)} إنجليزية · ${pct(ca.share, 2)} عربية`, `${f0(ce.sumCre)} إنشاء إنجليزي · ${f0(ca.sumCre)} إنشاء عربي بدون تحويل`, 'gold'),
      statCard('حصة المنشئ الأول من المقالات الجديدة', `${pct(ce.top1Share, 2)} إنجليزية · ${pct(ca.top1Share, 2)} عربية`, `الإنجليزية: ${ce.top1 ? ce.top1.username : '—'} · العربية: ${ca.top1 ? ca.top1.username : '—'}`, 'teal'),
      statCard('أفضل 10 منشئين مقابل متوسط جميع المنشئين', `${ratioFmt(ce.multipleOfOverallCreatorAvg)} إنجليزية · ${ratioFmt(ca.multipleOfOverallCreatorAvg)} عربية`, 'متوسط إنشاءات أفضل 10 لكل منشئ ÷ متوسط جميع المنشئين', 'blue'),
      statCard('حصة أفضل 10 من جميع الصفحات الجديدة مع التحويلات', `${pct(ce.shareAll, 2)} إنجليزية · ${pct(ca.shareAll, 2)} عربية`, 'إجمالي إنشاءات أفضل 10 مع التحويلات ÷ جميع الصفحات الجديدة', 'purple'),
      statCard('إنشاءات أفضل 10 لكل يوم نشاط مسجل', `${f2(ce.sumCrePerDay)} إنجليزية · ${f2(ca.sumCrePerDay)} عربية`, 'مجموع إنشاءات أفضل 10 بدون تحويل ÷ مجموع أيام نشاطهم', 'green'),
      statCard('متوسط فجوة الإنشاء المرجّح لأفضل 10', `${f1(ce.gapAvg)} إنجليزية · ${f1(ca.gapAvg)} عربية دقيقة`, `متوسط اليوم نفسه المرجّح: ${f1(ce.sameGapAvg)} إنجليزية · ${f1(ca.sameGapAvg)} عربية د`, 'pink')
    ]);
    const shareChart = groupedHorizontalBox('أفضل 10 منشئين مقابل جميع المنشئين الآخرين', 'الحصة من مقالات السنة الجديدة بدون تحويل', ['أفضل 10 منشئين', 'جميع المنشئين الآخرين'], [
      { name: 'ويكيبيديا الإنجليزية', color: COL_EN, values: [ce.share * 100, (1 - ce.share) * 100], fmt: (v) => f2(v) + '%' },
      { name: 'ويكيبيديا العربية', color: COL_AR, values: [ca.share * 100, (1 - ca.share) * 100], fmt: (v) => f2(v) + '%' }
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
        h(f1(u.avg_gap_minutes) + ' د'),
        h(f1(u.same_day_gap_minutes) + ' د'),
        h(f0(u.edits)),
        h(f0(u.pages)),
        h(bytes(u.added)),
        h(f0(u.months_active || 0))
      ]);
      return chartCard(title, sub, tableBox([
        '#', 'المنشئ', 'المجموعة', { label: 'المقالات المُنشأة (بدون تحويل)', num: true }, { label: 'الحصة من جميع المقالات الجديدة', num: true },
        { label: 'جميع الإنشاءات مع التحويلات', num: true }, { label: 'نسبة تحويلاته الخاصة', num: true },
        { label: 'أيام النشاط', num: true }, { label: 'إنشاءات / يوم نشاط', num: true },
        { label: 'ساعات النشاط', num: true }, { label: 'متوسط فجوة الإنشاء', num: true }, { label: 'فجوة اليوم نفسه', num: true },
        { label: 'التعديلات', num: true }, { label: 'المقالات المُحرَّرة', num: true }, { label: 'البايتات المُضافة', num: true }, { label: 'أشهر النشاط', num: true }
      ], rows));
    };
    const main = chartGrid([
      creatorTable(ctx.en, ce, 'أفضل 10 منشئي مقالات — ويكيبيديا الإنجليزية', `${ctx.modeLabel} · مرتبون حسب المقالات الجديدة بدون تحويل في 2026`),
      creatorTable(ctx.ar, ca, 'أفضل 10 منشئي مقالات — ويكيبيديا العربية', `${ctx.modeLabel} · مرتبون حسب المقالات الجديدة بدون تحويل في 2026`)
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
        '#', 'المنشئ', 'المجموعة', { label: 'الصفحات الجديدة مع التحويلات', num: true }, { label: 'مقالات بدون تحويل', num: true },
        { label: 'التحويلات المُنشأة', num: true }, { label: 'نسبة التحويلات', num: true }, { label: 'التعديلات', num: true }, { label: 'البايتات المُضافة', num: true }, { label: 'أيام النشاط', num: true }
      ], rows));
    };
    const allTables = chartGrid([
      allTable(ctx.en, ce, 'أفضل 10 حسب الصفحات الجديدة مع التحويلات — ويكيبيديا الإنجليزية', 'مرتبون حسب قائمة الإنشاءات جميعها مع التحويلات'),
      allTable(ctx.ar, ca, 'أفضل 10 حسب الصفحات الجديدة مع التحويلات — ويكيبيديا العربية', 'مرتبون حسب قائمة الإنشاءات جميعها مع التحويلات')
    ], 1);
    const redirectShareText = (cp) => pct(div(cp.sumAll - cp.sumCre, cp.sumAll), 2);
    return section('أفضل منشئي المقالات — ملف معمّق',
      'إنشاء المقالات من أبرز الفروق بين المشروعين. يستعرض هذا القسم أفضل عشرة مستخدمين من حيث المقالات الجديدة بدون تحويل في كل ويكيبيديا، مع نشاطهم في التحويلات وسرعة الإنشاء وحصتهم من الإجمالي السنوي. روابط القوائم الكاملة: <a href="../top-2026.html">أفضل مستخدمي ويكيبيديا الإنجليزية</a> و<a href="top-2026.html">أفضل مستخدمي ويكيبيديا العربية</a>.',
      `${cards}
      <div class="mt14">${chartGrid([shareChart], 1)}</div>
      <div class="mt14">${main}</div>
      <div class="panel cs-note mt14"><p><b>تركز المنشئين.</b> يستحوذ أفضل 10 منشئين على <b>${pct(ce.share, 2)}</b> من جميع المقالات الإنجليزية الجديدة بدون تحويل و<b>${pct(ca.share, 2)}</b> من المقالات العربية الجديدة بدون تحويل. ويستحوذ المنشئ الأول وحده على <b>${pct(ce.top1Share, 2)}</b> (الإنجليزية: ${ce.top1 ? esc(ce.top1.username) : '—'}) و<b>${pct(ca.top1Share, 2)}</b> (العربية: ${ca.top1 ? esc(ca.top1.username) : '—'}). نسبة التحويلات من صفحات أفضل 10 منشئين أنفسهم هي <b>${redirectShareText(ce)}</b> في الإنجليزية و<b>${redirectShareText(ca)}</b> في العربية، مقابل نسب تحويلات إجمالية <b>${pct(e.redirectShare, 2)}</b> و<b>${pct(a.redirectShare, 2)}</b> لدى جميع المنشئين. ويحقق فريق أفضل 10 في المتوسط <b>${ratioFmt(ce.multipleOfOverallCreatorAvg)}</b> (الإنجليزية) و<b>${ratioFmt(ca.multipleOfOverallCreatorAvg)}</b> (العربية) ضعف متوسط الإنشاءات لكل منشئ على مستوى جميع المنشئين.</p></div>
      <div class="mt14">${allTables}</div>`,
      'top-creators');
  }

  function renderProductivity(ctx) {
    const pE = participationData(ctx.en), pA = participationData(ctx.ar);
    const editLabels = ['تعديل واحد', '2–4', '5–9', '10–49', '50–199', '200–999', '1,000+'];
    const creLabels = ['0 إنشاء', '1', '2–4', '5–9', '10–49', '50+'];
    const addLabels = ['0 بايت', '1–999 بايت', '1 ألف–10 آلاف', '10 آلاف–100 ألف', '100 ألف–1 مليون', '> 1 مليون'];
    const pctSum = (arr, from) => arr.slice(from).reduce((a, b) => a + b, 0);
    const cards = statGrid([
      statCard('مستخدمون نشطون بتعديل واحد فقط', `${pct(pE.editShares[0] / 100, 1)} إنجليزية · ${pct(pA.editShares[0] / 100, 1)} عربية`, 'قاعدة هرم المشاركة', 'gold'),
      statCard('مستخدمون نشطون بـ 10 تعديلات أو أكثر', `${pct(pctSum(pE.editShares, 3) / 100, 1)} إنجليزية · ${pct(pctSum(pA.editShares, 3) / 100, 1)} عربية`, 'الفئات: 10–49، 50–199، 200–999، 1,000+', 'teal'),
      statCard('مستخدمون نشطون بـ 50 تعديلًا أو أكثر', `${pct(pctSum(pE.editShares, 4) / 100, 1)} إنجليزية · ${pct(pctSum(pA.editShares, 4) / 100, 1)} عربية`, 'الذيل الأعلى لكثافة التحرير', 'blue'),
      statCard('مستخدمون نشطون أنشؤوا مقالة واحدة على الأقل', `${pct((1 - pE.creationShares[0] / 100), 2)} إنجليزية · ${pct((1 - pA.creationShares[0] / 100), 2)} عربية`, 'نسبة من لديه إنشاء واحد على الأقل بدون تحويل', 'purple'),
      statCard('مستخدمون نشطون أضافوا 100 ألف بايت أو أكثر', `${pct((pE.addedShares[4] + pE.addedShares[5]) / 100, 2)} إنجليزية · ${pct((pA.addedShares[4] + pA.addedShares[5]) / 100, 2)} عربية`, 'فئتا 100 ألف–1 مليون أو >1 مليون بايت', 'green'),
      statCard('مستخدمون نشطون أنشؤوا 10 مقالات أو أكثر', `${pct((pE.creationShares[4] + pE.creationShares[5]) / 100, 2)} إنجليزية · ${pct((pA.creationShares[4] + pA.creationShares[5]) / 100, 2)} عربية`, 'فئتا 10–49 أو 50+ إنشاء', 'pink')
    ]);
    const editChart = groupedHorizontalBox('هرم المشاركة — التعديلات لكل مستخدم نشط', 'نسبة المستخدمين النشطين في كل فئة عدد تعديلات', editLabels, [
      { name: 'ويكيبيديا الإنجليزية', color: COL_EN, values: pE.editShares, fmt: (v) => f1(v) + '%' },
      { name: 'ويكيبيديا العربية', color: COL_AR, values: pA.editShares, fmt: (v) => f1(v) + '%' }
    ]);
    const creChart = groupedHorizontalBox('هرم المشاركة في إنشاء المقالات', 'نسبة المستخدمين النشطين في كل فئة عدد إنشاءات بدون تحويل', creLabels, [
      { name: 'ويكيبيديا الإنجليزية', color: COL_EN, values: pE.creationShares, fmt: (v) => f1(v) + '%' },
      { name: 'ويكيبيديا العربية', color: COL_AR, values: pA.creationShares, fmt: (v) => f1(v) + '%' }
    ]);
    const addChart = groupedHorizontalBox('هرم المشاركة في إضافة البايتات', 'نسبة المستخدمين النشطين في كل فئة بايتات مُضافة موجبة', addLabels, [
      { name: 'ويكيبيديا الإنجليزية', color: COL_EN, values: pE.addedShares, fmt: (v) => f1(v) + '%' },
      { name: 'ويكيبيديا العربية', color: COL_AR, values: pA.addedShares, fmt: (v) => f1(v) + '%' }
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
    return section('هرم كثافة التحرير — كم مستخدمًا يفعل كم؟',
      'تُسحب متوسطات التعديلات لكل مستخدم نشط إلى الأعلى بفعل المستخدمين ذوي الذيل الثقيل. يحوّل هذا القسم هيستوغرامات المستخدمين إلى هرم مشاركة: ما نسبة الحسابات النشطة التي قامت بتعديل واحد فقط، وما نسبة من تدخل فئات 10+ أو 50+ أو 1,000+ تعديل؟ ويُطبَّق المنطق نفسه على إنشاء المقالات وإضافة البايتات.',
      `${cards}
      <div class="mt14">${editChart}</div>
      <div class="mt14">${chartGrid([chartCard('فئات عدد التعديلات', 'أعداد ونسب المستخدمين في كل فئة', tableBox(['التعديلات لكل مستخدم نشط', { label: 'مستخدمو الإنجليزية', num: true }, { label: 'حصة الإنجليزية', num: true }, { label: 'مستخدمو العربية', num: true }, { label: 'حصة العربية', num: true }], editRows)), chartCard('فئات إنشاء المقالات', 'أعداد ونسب المستخدمين في كل فئة', tableBox(['إنشاءات بدون تحويل', { label: 'مستخدمو الإنجليزية', num: true }, { label: 'حصة الإنجليزية', num: true }, { label: 'مستخدمو العربية', num: true }, { label: 'حصة العربية', num: true }], creRows))], 2)}</div>
      <div class="mt14">${creChart}</div>
      <div class="mt14">${chartGrid([chartCard('فئات البايتات المُضافة', 'أعداد ونسب المستخدمين في كل فئة', tableBox(['البايتات المُضافة', { label: 'مستخدمو الإنجليزية', num: true }, { label: 'حصة الإنجليزية', num: true }, { label: 'مستخدمو العربية', num: true }, { label: 'حصة العربية', num: true }], addRows))], 1)}</div>
      <div class="mt14">${addChart}</div>
      <div class="panel cs-note mt14"><p><b>قراءة المشاركة.</b> في قاعدة الهرم، <b>${pct(pE.editShares[0] / 100, 1)}</b> من المستخدمين النشطين في ويكيبيديا الإنجليزية و<b>${pct(pA.editShares[0] / 100, 1)}</b> في ويكيبيديا العربية عدّلوا مرة واحدة فقط خلال 2026؛ ووصل <b>${pct(pctSum(pE.editShares, 3) / 100, 1)}</b> (الإنجليزية) و<b>${pct(pctSum(pA.editShares, 3) / 100, 1)}</b> (العربية) إلى 10 تعديلات على الأقل، و<b>${pct(pctSum(pE.editShares, 4) / 100, 1)}</b> مقابل <b>${pct(pctSum(pA.editShares, 4) / 100, 1)}</b> إلى 50 تعديلًا. يفسر هذا الانحراف لماذا يمكن أن يكون وسيط المستخدم النشط تعديلًا واحدًا بينما المتوسط أعلى بكثير — ولماذا يجب قراءة المتوسطات دائمًا مع التوزيعات في الأقسام المجاورة.</p></div>`,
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
      const side = opts.raw ? (ev >= av ? 'أعلى إنجليزيًا' : 'أعلى عربيًا') : (ratio > 1.02 ? 'أعلى عربيًا' : ratio < 0.98 ? 'أعلى إنجليزيًا' : 'متقارب');
      if (!opts.raw) sides.push(side);
      rows.push([`<b>${esc(label)}</b>`, h(fmt(num(ev))), h(fmt(num(av))), h(opts.raw ? ratioFmt(ratio) + ' إنجليزية÷عربية' : ratioCell(ratio)), `<span class="${side === 'أعلى عربيًا' ? 'pos' : side === 'أعلى إنجليزيًا' ? 'neg' : 'muted'}">${esc(side)}</span>`]);
    }
    add('المستخدمون النشطون (عدد خام)', e.active, a.active, f0, { raw: true });
    add('التعديلات لكل مستخدم نشط', e.editsPerUser, a.editsPerUser, f2);
    add('المقالات المُحرَّرة لكل مستخدم نشط', e.pagesPerUser, a.pagesPerUser, f2);
    add('المقالات الجديدة لكل مستخدم نشط', e.creationsPerUser, a.creationsPerUser, f3);
    add('الصفحات الجديدة مع التحويلات لكل مستخدم نشط', e.allCreationsPerUser, a.allCreationsPerUser, f3);
    add('البايتات المُضافة لكل مستخدم نشط', e.addedPerUser, a.addedPerUser, (v) => bytes(v));
    add('صافي البايتات لكل مستخدم نشط', e.netPerUser, a.netPerUser, (v) => bytes(v));
    add('نسبة المنشئين إلى المستخدمين النشطين', e.creatorsShare, a.creatorsShare, (v) => pct(v, 2));
    add('المقالات الجديدة بدون تحويل لكل منشئ', e.creationsPerCreator, a.creationsPerCreator, f2);
    add('متوسط حجم المقالة الجديدة', e.avgCre, a.avgCre, (v) => f1(v) + ' بايت');
    add('متوسط البايتات المُضافة لكل تعديل', e.bytesPerEdit, a.bytesPerEdit, (v) => f1(v) + ' بايت');
    add('متوسط طول المقالة بعد التعديلات', e.avgRev, a.avgRev, (v) => f1(v) + ' بايت');
    add('التعديلات لكل مقالة مُحرَّرة', e.editsPerPage, a.editsPerPage, f2);
    add('نسبة التحويلات من الصفحات الجديدة', e.redirectShare, a.redirectShare, (v) => pct(v, 2));
    add('متوسط فجوة الإنشاء (دقيقة)', e.gapAvg, a.gapAvg, (v) => f1(v) + ' د');
    add('وسيط فجوة الإنشاء (دقيقة)', e.gapMedian, a.gapMedian, (v) => f1(v) + ' د');
    add('حصة أفضل 10 محررين من تعديلات السنة', ctx.topStats.en[0].top10Share, ctx.topStats.ar[0].top10Share, (v) => pct(v, 2));
    add('متوسط الحصة الشهرية لأفضل 20 مقالة من التعديلات', taE.avgTop20Share, taA.avgTop20Share, (v) => pct(v, 2));
    add('حصة البوتات من جميع التعديلات (بيانات جميع الحسابات)', ctx.botShareAll.en.edits, ctx.botShareAll.ar.edits, (v) => pct(v, 2));
    add('حصة المقالات (النطاق 0) من جميع مراجعات النطاقات', (nsE.map.articles || {}).share || 0, (nsA.map.articles || {}).share || 0, (v) => pct(v, 2));
    const arabHigher = sides.filter((s) => s === 'أعلى عربيًا').length;
    const engHigher = sides.filter((s) => s === 'أعلى إنجليزيًا').length;
    const table = tableBox(['المقياس', { label: 'ويكيبيديا الإنجليزية', num: true }, { label: 'ويكيبيديا العربية', num: true }, { label: 'النسبة المُعدَّلة بالحجم (العربية ÷ الإنجليزية)', num: true }, 'القيمة الأعلى'], rows);
    return section('بطاقة المقارنة — جميع المقاييس الرئيسية في جدول واحد',
      'بطاقة مرجعية مختصرة لأهم المقارنات المستقلة عن الحجم. «الأعلى» ليس «الأفضل»: فجوة إنشاء أقل قد تعني إنشاء أسرع، والمعدلات المختلفة تعكس حجم المجتمع واللغة والأعراف وسياسة البوتات لا مجرد نجاح أو فشل. تقارن النسب العربية ÷ الإنجليزية باستثناء صف المستخدمين النشطين الخام الذي يقارن الإنجليزية ÷ العربية ويُذكر ذلك صراحةً.',
      `${statGrid([
        statCard('مقاييس تكون فيها ويكيبيديا العربية أعلى', `${arabHigher} / ${sides.length}`, 'من المقاييس المستقلة عن الحجم في البطاقة', 'teal'),
        statCard('مقاييس تكون فيها ويكيبيديا الإنجليزية أعلى', `${engHigher} / ${sides.length}`, 'من المقاييس المستقلة عن الحجم في البطاقة', 'gold'),
        statCard('نسبة المستخدمين النشطين الخام', ratioFmt(ctx.activeRatio) + ' إنجليزية', `${f0(e.active)} مقابل ${f0(a.active)} مستخدمًا نشطًا`, 'blue'),
        statCard('نسبة متوسط طول المقالة', ratioFmt(div(e.avgRev, a.avgRev)) + ' إنجليزية', `${f1(e.avgRev)} مقابل ${f1(a.avgRev)} بايت`, 'pink')
      ])}
      <div class="mt14">${table}</div>
      <div class="panel cs-note mt14"><p><b>كيف تستخدم البطاقة.</b> اختر السؤال الذي يهمك، وانظر هل المقياس حجم أم معدل لكل مستخدم أم معدل لكل مقالة أم حصة، ثم اقرأ عمود النسبة. مقياس مثل «المقالات الجديدة لكل مستخدم نشط» يجيب عمّا تنتجه مجموعة ثابتة الحجم من المحررين النشطين؛ و«متوسط طول المقالة» يجيب عن شكل المقالة المُحرَّرة النمطية؛ و«حصة أفضل 10» تجيب عن مدى تركز التحرير. لا يوجد صف واحد يمثل حكمًا على صحة المجتمع.</p></div>`,
      'scorecard');
  }

  function renderFaq(ctx) {
    const e = ctx.dE, a = ctx.dA, scale = ctx.activeRatio;
    const taE = topArticlesData(ctx.en), taA = topArticlesData(ctx.ar);
    const teE = topEditorsData(ctx.en, e), teA = topEditorsData(ctx.ar, a);
    const qa = [
      ['هل تمتلك ويكيبيديا الإنجليزية تعديلات أكثر لمجرد أن لديها محررين أكثر؟',
        `نعم للإجماليات الخام، ولا للكثافة لكل محرر. لدى ويكيبيديا الإنجليزية <b>${ratioFmt(scale)}</b> مستخدمين نشطين أكثر و<b>${ratioFmt(div(e.edits, a.edits))}</b> تعديلات خام أكثر، لذا يهيمن الحجم على عدد التعديلات الخام. وعندما يكون المستخدمون النشطون هو المقام، تحقق ويكيبيديا العربية في المتوسط <b>${f2(a.editsPerUser)}</b> تعديلًا لكل مستخدم نشط مقابل <b>${f2(e.editsPerUser)}</b> في الإنجليزية — أعلى بـ <b>${ratioFmt(div(a.editsPerUser, e.editsPerUser))}</b>. الحقيقتان تنتميان إلى الإجابة؛ انظر <a href="#normalization">التطبيع</a> و<a href="#intensity">الكثافة</a>.`],
      ['أي مشروع ينشئ مقالات جديدة أكثر؟',
        `بالأرقام الخام تنشئ ويكيبيديا الإنجليزية مقالات جديدة بدون تحويل أكثر (<b>${f0(e.n)}</b> مقابل <b>${f0(a.n)}</b>، بنسبة <b>${ratioFmt(div(e.n, a.n))}</b>). لكن لكل مستخدم نشط ينقلب الترتيب بقوة: تنشئ ويكيبيديا العربية <b>${f2(a.creationsPerUser)}</b> مقالة جديدة لكل مستخدم نشط مقابل <b>${f3(e.creationsPerUser)}</b> في الإنجليزية (<b>${ratioFmt(div(a.creationsPerUser, e.creationsPerUser))}</b>). ولكل منشئ، ينتج المنشئ العربي في المتوسط <b>${f2(a.creationsPerCreator)}</b> مقالة جديدة مقابل <b>${f2(e.creationsPerCreator)}</b> في الإنجليزية (<b>${ratioFmt(div(a.creationsPerCreator, e.creationsPerCreator))}</b>). والتحويلات قصة منفصلة: <b>${pct(e.redirectShare, 2)}</b> من الصفحات الجديدة في الإنجليزية تحويلات مقابل <b>${pct(a.redirectShare, 2)}</b> في العربية.`],
      ['لماذا تُعرض المقالات الإنجليزية كأطول؟',
        `متوسط طول المقالة بعد التعديلات هو <b>${f1(e.avgRev)} بايت</b> في ويكيبيديا الإنجليزية مقابل <b>${f1(a.avgRev)} بايت</b> في العربية — الإنجليزية أطول بـ <b>${ratioFmt(div(e.avgRev, a.avgRev))}</b> في هذا المقياس. هذا إحصاء لطول المراجعة وليس درجة جودة؛ قد يعكس نضج المقالات وتركيبة المواضيع والترجمة وأعراف المجتمع. والمقالات العربية الجديدة أكبر في المتوسط (<b>${f1(a.avgCre)} بايت</b> مقابل <b>${f1(e.avgCre)} بايت</b>، <b>${ratioFmt(div(a.avgCre, e.avgCre))}</b> للعربية)، وهو مقياس مختلف عن الطول بعد التعديلات.`],
      ['لماذا ينشئ منشئو ويكيبيديا العربية أسرع؟',
        `وصفيًا، متوسط الفجوة بين إنشاءات متتالية بدون تحويل هو <b>${f1(a.gapAvg)} دقيقة</b> في ويكيبيديا العربية مقابل <b>${f1(e.gapAvg)} دقيقة</b> في الإنجليزية؛ ووسيط الفجوة <b>${f1(a.gapMedian)} دقيقة</b> مقابل <b>${f1(e.gapMedian)} دقيقة</b>. هذا فرق في توقيت الإنشاء المرصود وليس دليلًا على السبب: أعراف التحرير وسير عمل الترجمة والتركيز الموضوعي واستخدام الأدوات/البوتات وحجم قائمة الانتظار وحجم المجتمع كلها تختلف. وتُظهر مخططات التوزيع وجداول الفجوات حسب المجموعة مدى تباين هذه الفجوات.`],
      ['ما مدى تركز التحرير بين أفضل المستخدمين وأكثر المقالات تعديلًا؟',
        `يستحوذ أفضل 10 محررين إنجليز على <b>${pct(ctx.topStats.en[0].top10Share, 2)}</b> من تعديلات السنة، ويستحوذ أفضل 10 عرب على <b>${pct(ctx.topStats.ar[0].top10Share, 2)}</b>. ويعادل متوسط فريقهم <b>${ratioFmt(teE.multipleOfOverallAvg)}</b> (الإنجليزية) و<b>${ratioFmt(teA.multipleOfOverallAvg)}</b> (العربية) ضعف متوسط جميع المستخدمين النشطين. وعلى مستوى المقالات، تستحوذ أفضل 20 مقالة في المتوسط على <b>${pct(taE.avgTop20Share, 2)}</b> من تعديلات الإنجليزية الشهرية مقابل <b>${pct(taA.avgTop20Share, 2)}</b> من تعديلات العربية الشهرية. تعرض أقسام <a href="#top-editors">أفضل المحررين</a> و<a href="#monthly-top">المتصدرين الشهريين</a> و<a href="#top-articles">أكثر المقالات تحريرًا</a> الجداول الكاملة.`],
      ['ما مدى تغيير البوتات للمقارنة؟',
        `كثير على حجم التعديلات وبصمة البايتات، وأقل على أعداد المستخدمين النشطين. في بيانات جميع الحسابات تشكل البوتات <b>${pct(ctx.botShareAll.en.edits, 2)}</b> من تعديلات الإنجليزية و<b>${pct(ctx.botShareAll.ar.edits, 2)}</b> من تعديلات العربية؛ وتضمين البوتات يزيد التعديلات بـ <b>${signed(ctx.botEffect.en.editsPct * 100, 1)}%</b> في الإنجليزية و<b>${signed(ctx.botEffect.ar.editsPct * 100, 1)}%</b> في العربية. لهذا يستبعد العرض الافتراضي البوتات، ولهذا يعرض <a href="#bots">قسم حساسية البوتات</a> مجموعتي البيانات ويتيح مفتاح الهيدر تبديل كل الصفحات.`],
      ['هل غيّر استبعاد شهر ديسمبر الجزئي الاستنتاجات؟',
        `لا تغيير جوهري. يعيد فحص المتانة حساب النسب المستقلة عن الحجم بعد إزالة ديسمبر لمقاييس التعديلات لكل مستخدم-شهر، والإنشاءات لكل مستخدم-شهر، والبايتات المُضافة لكل مستخدم-شهر، ومتوسط طول المقالة، والإنشاءات لكل 1,000 تعديل. أكبر إزاحة في نسبة العربية ÷ الإنجليزية محدودة، وتبقى إشارة واتجاه كل مقياس كما هي؛ انظر <a href="#correlations">الارتباطات الشهرية والمتانة</a>. يبقى ديسمبر ضمن إجماليات 2026 الرئيسية لأن الموقع لقطة سنة حتى تاريخها عبر ${esc(ctx.en.meta.latest_date || '')}.`],
      ['هل الارتباطات الشهرية سببية؟',
        `لا. يستخدم جدول الارتباط 12 مشاهدة شهرية، وهي عينة صغيرة، وقد تشترك السلاسل الزمنية في الاتجاهات أو الموسمية. تصف قيم r ارتباطًا مشتركًا في هذه السنة الواحدة وليس أثر تغيير متغير. مثلًا، ترتبط تعديلات الإنجليزية الشهرية ومتوسط طول المقالة ارتباطًا سلبيًا، لكن هذا لا يعني أن زيادة التعديلات تصغّر المقالات؛ قد يعكس أنواع المقالات التي حُرِّرت في أشهر مختلفة. استخدم الارتباطات كإرشادات وصفية لا كنتائج سببية.`],
      ['هل الرقم الأعلى أفضل دائمًا؟',
        `لا. قد يعكس ارتفاع حجم التعديلات مجتمعًا أكبر أو صيانة أكثر أو نشاط بوتات أكثر؛ والمقالات الأكبر ليست تلقائيًا أعلى جودة؛ وفجوات الإنشاء الأقصر قد تعني سير عمل أسرع أو احتكاك مراجعة أقل. أما ارتفاع استمرارية المحررين أو درجات الجودة فيحتاج بيانات غير موجودة هنا. تقارن دراسة الحالة معدلات نشاط وصفية تحت تعريف مشترك ولا ترتب المجتمعات. انظر <a href="#limitations">القيود</a> لما لا تقيسه البيانات.`],
      ['ما المعلومات الناقصة في هذه البيانات؟',
        `تغطي البيانات تحرير النطاق 0 فقط. لا تتضمن مشاهدات الصفحات/القراء، ولا تقييمات جودة المقالات، ولا استمرارية المحررين أو أفواج بقاء الوافدين الجدد، ولا أعداد التراجعات أو الحذف، ولا بيانات المواضيع أو الديموغرافيا، ولا العدد الإجمالي لمقالات الويكي أو حجم التفريغ. «بصمة الموقع» هنا هي مقالات فريدة حُرِّرت في 2026 وليست حجم المدونة الكامل. قوائم أفضل المستخدمين محدودة بأفضل 10 لكل مقياس وأفضل 20 مقالة شهريًا، لذا فإن بعض المجاميع على مستوى الصفحة أو المستخدم هي حدود دنيا حيث ذُكر ذلك.`]
    ];
    return section('الأسئلة الشائعة التفسيرية — إجابات عن أسئلة متكررة',
      'عشرة أسئلة مباشرة يطرحها القراء عادة عند مقارنة المشروعين، مع إجابات بالأرقام المحسوبة في دراسة الحالة وروابط للأقسام التفصيلية.',
      `<div class="cs-limit-grid">${qa.map(([q, ans], i) => `<div class="panel cs-note"><h3>س${i + 1}. ${esc(q)}</h3><p>${ans}</p></div>`).join('')}</div>`,
      'faq');
  }

  function renderReconciliation(ctx) {
    const e = ctx.dE, a = ctx.dA;
    const sumMonth = (D, field) => (D.meta.months || []).reduce((acc, ym) => acc + num((D.months[ym] && D.months[ym].summary || {})[field]), 0);
    const defs = [
      ['edits', 'تعديلات النطاق 0', e.edits, a.edits, f0],
      ['creations', 'صفحات جديدة مع التحويلات', e.creations, a.creations, f0],
      ['nonredirect_creations', 'مقالات جديدة (بدون تحويل)', e.n, a.n, f0],
      ['redirect_creations', 'صفحات تحويل مُنشأة', e.redirects, a.redirects, f0],
      ['added', 'البايتات المُضافة', e.added, a.added, bytes],
      ['net', 'صافي البايتات', e.net, a.net, bytes],
      ['minor', 'التعديلات الطفيفة', num(ctx.sE.minor), num(ctx.sA.minor), f0]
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
      'مقياس جمعي', { label: 'تجميع الإنجليزية السنوي', num: true }, { label: 'مجموع أشهر الإنجليزية', num: true }, { label: 'الفرق الإنجليزي', num: true },
      { label: 'تجميع العربية السنوي', num: true }, { label: 'مجموع أشهر العربية', num: true }, { label: 'الفرق العربي', num: true }
    ], rows);
    const groupSum = (D, field) => (D.year.groups || []).reduce((acc, g) => acc + num(g[field]), 0);
    const nonAdd = [
      ['المستخدمون النشطون (سنوي فريد مقابل مجموع المستخدمين النشطين شهريًا)', f0(e.active), f0(sumMonth(ctx.en, 'active_users')), f0(a.active), f0(sumMonth(ctx.ar, 'active_users')), 'المجموع عبر الأشهر يعد المحرر العائد مرة في كل شهر؛ والمستخدم السنوي الفريد يعده مرة واحدة.'],
      ['المقالات المُحرَّرة (سنوي فريد مقابل مجموع صفحات الأشهر)', f0(e.pages), f0(sumMonth(ctx.en, 'pages')), f0(a.pages), f0(sumMonth(ctx.ar, 'pages')), 'صفحات الأشهر الفريدة تتداخل عبر الأشهر؛ جمعها يعد الصفحات المتكررة أكثر من مرة.'],
      ['التعديلات: مجموع صفوف المجموعات مقابل التجميع السنوي', f0(e.edits), f0(groupSum(ctx.en, 'edits')), f0(a.edits), f0(groupSum(ctx.ar, 'edits')), 'تُبنى تجميعات المجموعات من صفوف المستخدمين الشهرية؛ قد ينشأ انحراف طفيف من توقيت الاستعلامات المستقلة والتقريب.'],
      ['المستخدمون النشطون: مجموع صفوف المجموعات مقابل التجميع السنوي', f0(e.active), f0(groupSum(ctx.en, 'users')), f0(a.active), f0(groupSum(ctx.ar, 'users')), 'يهدف تصنيف المجموعات إلى تقسيم جميع المستخدمين النشطين مرة واحدة بالضبط؛ الفروق انحراف تقريب/لقطة.']
    ];
    const nonTable = tableBox([
      'فحص غير جمعي أو تدقيق', { label: 'سنوي إنجليزي', num: true }, { label: 'قيمة المقارنة الإنجليزية', num: true },
      { label: 'سنوي عربي', num: true }, { label: 'قيمة المقارنة العربية', num: true }, 'لماذا تختلف القيم'
    ], nonAdd.map((r) => [`<b>${esc(r[0])}</b>`, h(r[1]), h(r[2]), h(r[3]), h(r[4]), esc(r[5])]));
    return section('جودة البيانات وملاحظات المطابقة',
      'شفافية بحثية: كيف ترتبط الإجماليات الرئيسية بجداول الأشهر والمجموعات بالضبط، ومن أين تأتي الفروق الصغيرة. تساعدك هذه الفحوص على الثقة بالجداول وفهم سبب اختلاف وجهتين صحيحتين في الخانات الأخيرة.',
      `<div class="panel cs-note"><h3>1. المقاييس الجمعية: التجميع السنوي مقابل مجموع ملخصات الأشهر</h3>${table}<p class="small muted">تأتي القيم السنوية من استعلام تجميع year_stats الدقيق؛ وتُجمع القيم الشهرية من تجميعات الإحصاءات اليومية للاثني عشر شهرًا (يناير–نوفمبر أشهر كاملة زائد 27 يومًا مُحمَّلًا من ديسمبر في هذه اللقطة). الفروق الموجبة الصغيرة لبعض الوحدات أو جزء صغير من المئة تعكس توقيت تنفيذ الاستعلامات المستقلة على نسخة تحليلات حية والتقريب. لا تتأثر الاستنتاجات.</p></div>
      <div class="mt14">${chartCard('فحوص المقاييس غير الجمعية والتدقيق المتقاطع', 'المستخدمون الفريدون والصفحات الفريدة لا تُجمع عبر الأشهر؛ وتُعرض مجاميع صفوف المجموعات للتحقق من التقسيم وكشف الانحراف الطفيف.', nonTable)}</div>
      <div class="panel cs-callout mt14"><b>ملاحظات اللقطة والتقريب.</b> تغطي البيانات الفترة من 2026-01-01 حتى ${esc(ctx.en.meta.latest_date || '')} (${f0(ctx.en.meta.days_covered || 361)} يومًا)، بحدود تواريخ UTC. ديسمبر شهر جزئي. تستخدم جداول أفضل المستخدمين وأفضل المقالات حدود أفضل 10/20 الموصوفة في أقسامها، لذا فالمجاميع هناك حدود دنيا حيث ذُكر. تُقرَّب النسب المئوية للعرض؛ بينما تُحسب النسب من قيم غير مقرَّبة أولًا ثم تُنسَّق. جميع الملفات الخام وراء هذه الجداول مذكورة في <a href="#appendix">الملحق</a> وفي <a href="../DOCUMENTATION.md">توثيق الإنجليزية</a> / <a href="DOCUMENTATION.md">توثيق العربية</a>.</div>`,
      'reconciliation');
  }

  const MONTH_SHORT_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  function blockCatLabel(B, key) {
    const c = ((B.reasons && B.reasons.categories) || []).find((x) => x.key === key)
      || ((B.ai && B.ai.categories) || []).find((x) => x.key === key);
    return c ? (c.label_ar || c.label) : key;
  }
  function blockAiCatLabel(B, key) {
    const c = ((B.ai && B.ai.categories) || []).find((x) => x.key === key);
    return c ? (c.label_ar || c.label) : key;
  }
  function blockTargetLabel(B, key) {
    const c = ((B.target_types) || []).find((x) => x.key === key)
      || ((B.ai && B.ai.target_types) || []).find((x) => x.key === key)
      || ((B.ai && B.ai.target_types) || []).find((x) => x.key === key);
    return c ? (c.label_ar || c.label) : key;
  }
  function blockDurationLabel(B, key) {
    const c = ((B.durations) || []).find((x) => x.key === key);
    return c ? (c.label_ar || c.label) : key;
  }
  function renderBlocks(ctx) {
    const be = ctx.blocks.en, ba = ctx.blocks.ar;
    const se = be.summary, sa = ba.summary;
    const ae = ctx.dE.active, aa = ctx.dA.active;
    const perE = div(se.block_actions, ae) * 100000, perA = div(sa.block_actions, aa) * 100000;
    const aiE = be.ai || { count: 0, share_of_block_actions: 0, categories: [], top_raw: [], monthly: [], target_types: [] };
    const aiA = ba.ai || { count: 0, share_of_block_actions: 0, categories: [], top_raw: [], monthly: [], target_types: [] };
    const topE = (be.reasons.categories || [])[0] || { label_ar: '—', share: 0, count: 0 };
    const topA = (ba.reasons.categories || [])[0] || { label_ar: '—', share: 0, count: 0 };
    const tempE = ((be.target_types || []).find((x) => x.key === 'temporary_account') || { share: 0, count: 0 });
    const tempA = ((ba.target_types || []).find((x) => x.key === 'temporary_account') || { share: 0, count: 0 });
    const ipE = ((be.target_types || []).find((x) => x.key === 'ip_address') || { count: 0 }).count + ((be.target_types || []).find((x) => x.key === 'ip_range') || { count: 0 }).count;
    const ipA = ((ba.target_types || []).find((x) => x.key === 'ip_address') || { count: 0 }).count + ((ba.target_types || []).find((x) => x.key === 'ip_range') || { count: 0 }).count;
    const cards = statGrid([
      statCard('إجراءات المنع (خام)', `${f0(se.block_actions)} إنجليزية · ${f0(sa.block_actions)} عربية`, `منع جديد: ${f0(se.new_blocks)} إنجليزية · ${f0(sa.new_blocks)} عربية`, 'gold', 'إجراءات سجل المنع: block + reblock في 2026.'),
      statCard('إجراءات المنع لكل 100 ألف مستخدم نشط', `${f0(perE)} إنجليزية · ${f0(perA)} عربية`, `${ratioFmt(div(perA, perE))} العربية ÷ الإنجليزية · المقام: ${ctx.modeLabel}`, 'teal'),
      statCard('رفع المنع لكل منع جديد', `${pct(se.unblocks_per_new_block, 2)} إنجليزية · ${pct(sa.unblocks_per_new_block, 2)} عربية`, `${f0(se.unblocks)} مقابل ${f0(sa.unblocks)} رفع منع`, 'blue'),
      statCard('الأهداف الفريدة الممنوعة لكل 100 ألف مستخدم نشط', `${f0(div(se.unique_block_targets, ae) * 100000)} إنجليزية · ${f0(div(sa.unique_block_targets, aa) * 100000)} عربية`, `${f0(se.unique_block_targets)} مقابل ${f0(sa.unique_block_targets)} هدفًا فريدًا`, 'purple'),
      statCard('حصة الحسابات المؤقتة من إجراءات المنع', `${pct(tempE.share, 1)} إنجليزية · ${pct(tempA.share, 1)} عربية`, `${f0(tempE.count)} مقابل ${f0(tempA.count)} منعًا`, 'green'),
      statCard('حصة عناوين IP ونطاقاتها', `${pct(div(ipE, se.block_actions), 1)} إنجليزية · ${pct(div(ipA, sa.block_actions), 1)} عربية`, `${f0(ipE)} مقابل ${f0(ipA)} إجراء منع لعناوين/نطاقات`, 'pink'),
      statCard('حصة أكبر فئة سبب', `${pct(topE.share, 1)} إنجليزية · ${pct(topA.share, 1)} عربية`, `الإنجليزية: ${topE.label_ar || topE.label} · العربية: ${topA.label_ar || topA.label}`, 'orange'),
      statCard('إجراءات منع متعلقة بالذكاء الاصطناعي', `${f0(aiE.count)} إنجليزية · ${f0(aiA.count)} عربية`, `${pct(aiE.share_of_block_actions, 2)} مقابل ${pct(aiA.share_of_block_actions, 2)} من إجراءات المنع`, 'gold')
    ]);
    const metricDefs = [
      ['إجراءات المنع (block + reblock)', f0(se.block_actions), f0(sa.block_actions), 'الإنجليزية الخام ÷ العربية = ' + ratioFmt(div(se.block_actions, sa.block_actions))],
      ['منع جديد (action = block)', f0(se.new_blocks), f0(sa.new_blocks), ''],
      ['إعادة منع (action = reblock)', f0(se.reblocks), f0(sa.reblocks), ''],
      ['رفع المنع (action = unblock)', f0(se.unblocks), f0(sa.unblocks), ''],
      ['مخفية / أخرى / إجراء NULL', f0(se.other_actions), f0(sa.other_actions), ''],
      ['أهداف فريدة ممنوعة', f0(se.unique_block_targets), f0(sa.unique_block_targets), 'الإنجليزية ÷ العربية = ' + ratioFmt(div(se.unique_block_targets, sa.unique_block_targets))],
      ['إجراءات المنع لكل يوم', f2(se.block_actions_per_day), f2(sa.block_actions_per_day), ''],
      ['إجراءات المنع لكل 100 ألف مستخدم نشط', f0(perE), f0(perA), 'العربية ÷ الإنجليزية = ' + ratioFmt(div(perA, perE))],
      ['المنع الجزئي', `${f0(se.partial_blocks)} (${pct(div(se.partial_blocks, se.block_actions), 1)})`, `${f0(sa.partial_blocks)} (${pct(div(sa.partial_blocks, sa.block_actions), 1)})`, ''],
      ['المنع غير محدد المدة', `${f0(se.indefinite_blocks)} (${pct(div(se.indefinite_blocks, se.block_actions), 1)})`, `${f0(sa.indefinite_blocks)} (${pct(div(sa.indefinite_blocks, sa.block_actions), 1)})`, ''],
      ['الحسابات المؤقتة الممنوعة', `${f0(tempE.count)} (${pct(tempE.share, 1)})`, `${f0(tempA.count)} (${pct(tempA.share, 1)})`, ''],
      ['الحسابات المسجلة الممنوعة', `${f0(((be.target_types || []).find((x) => x.key === 'registered_account') || { count: 0 }).count)}`, `${f0(((ba.target_types || []).find((x) => x.key === 'registered_account') || { count: 0 }).count)}`, ''],
      ['إجراءات منع متعلقة بالذكاء الاصطناعي', `${f0(aiE.count)} (${pct(aiE.share_of_block_actions, 2)})`, `${f0(aiA.count)} (${pct(aiA.share_of_block_actions, 2)})`, `لكل 100 ألف مستخدم نشط: ${f1(div(aiE.count, ae) * 100000)} إنجليزية مقابل ${f1(div(aiA.count, aa) * 100000)} عربية`]
    ];
    const summaryTable = tableBox(['مقياس سجل المنع', { label: 'ويكيبيديا الإنجليزية', num: true }, { label: 'ويكيبيديا العربية', num: true }, 'التفسير'], metricDefs.map((r) => [`<b>${esc(r[0])}</b>`, h(r[1]), h(r[2]), esc(r[3])]));
    const monthLbls = be.monthly.map((m) => MONTH_SHORT_AR[Number(m.month.split('-')[1]) - 1] || m.month);
    const monthShareE = be.monthly.map((m) => div(m.block_actions, se.block_actions) * 100);
    const monthShareA = ba.monthly.map((m) => div(m.block_actions, sa.block_actions) * 100);
    const weekKeys = [];
    const eWmap = {}, aWmap = {};
    be.weekly.forEach((w) => { eWmap[w.iso_week] = w; weekKeys.push(w.iso_week); });
    ba.weekly.forEach((w) => { aWmap[w.iso_week] = w; if (!weekKeys.includes(w.iso_week)) weekKeys.push(w.iso_week); });
    weekKeys.sort((x, y) => x - y);
    const weekLabels = weekKeys.map((w) => 'الأسبوع ' + String(w).padStart(2, '0'));
    const weekShareE = weekKeys.map((w) => div((eWmap[w] || {}).block_actions || 0, se.block_actions) * 100);
    const weekShareA = weekKeys.map((w) => div((aWmap[w] || {}).block_actions || 0, sa.block_actions) * 100);
    const wdShort = ['الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت', 'الأحد'];
    const wdShareE = be.weekday.map((d) => div(d.block_actions, se.block_actions) * 100);
    const wdShareA = ba.weekday.map((d) => div(d.block_actions, sa.block_actions) * 100);
    const hrShareE = be.hourly.map((d) => div(d.block_actions, se.block_actions) * 100);
    const hrShareA = ba.hourly.map((d) => div(d.block_actions, sa.block_actions) * 100);
    const timeCharts = chartGrid([
      lineBox('الحصة الشهرية من إجراءات المنع السنوية', 'إجراءات كل شهر ÷ الإجمالي السنوي؛ يوضح شكل الموسمية في الإشراف', [
        { name: 'ويكيبيديا الإنجليزية', values: monthShareE, color: COL_EN, fill: true },
        { name: 'ويكيبيديا العربية', values: monthShareA, color: COL_AR, fill: true }
      ], monthLbls, { fmtY: (v) => f1(v) + '%', maxLabels: 12, aria: 'الحصة الشهرية للمنع' }),
      lineBox('الحصة الأسبوعية من إجراءات المنع السنوية', 'إجراءات كل أسبوع ISO ÷ الإجمالي السنوي؛ 52 أسبوعًا في 2026', [
        { name: 'ويكيبيديا الإنجليزية', values: weekShareE, color: COL_EN, fill: false },
        { name: 'ويكيبيديا العربية', values: weekShareA, color: COL_AR, fill: false }
      ], weekLabels, { fmtY: (v) => f1(v) + '%', maxLabels: 18, aria: 'الحصة الأسبوعية للمنع' }),
      lineBox('حصة إجراءات المنع حسب يوم الأسبوع (UTC)', 'تبدأ الأسابيع من الإثنين؛ حصة كل يوم من الإجمالي السنوي', [
        { name: 'ويكيبيديا الإنجليزية', values: wdShareE, color: COL_EN, fill: false },
        { name: 'ويكيبيديا العربية', values: wdShareA, color: COL_AR, fill: false }
      ], wdShort, { fmtY: (v) => f1(v) + '%', maxLabels: 7, aria: 'حصة أيام الأسبوع للمنع' }),
      lineBox('حصة إجراءات المنع حسب ساعة UTC', 'حصة كل ساعة من الإجمالي السنوي', [
        { name: 'ويكيبيديا الإنجليزية', values: hrShareE, color: COL_EN, fill: true },
        { name: 'ويكيبيديا العربية', values: hrShareA, color: COL_AR, fill: true }
      ], HOURS, { fmtY: (v) => f2(v) + '%', maxLabels: 24, aria: 'حصة الساعات للمنع' })
    ], 2);
    const monthRows = be.monthly.map((em, i) => {
      const am = ba.monthly[i] || {};
      return [
        `<b>${esc(monthLbls[i])} 2026</b>`,
        h(f0(em.new_blocks)), h(f0(em.reblocks)), h(f0(em.block_actions)), h(f0(div(em.block_actions, ae) * 100000)), h(f0(em.ai_blocks || 0)),
        h(f0(am.new_blocks || 0)), h(f0(am.block_actions || 0)), h(f0(div((am.block_actions || 0), aa) * 100000)), h(f0(am.ai_blocks || 0))
      ];
    });
    const monthTable = tableBox([
      'الشهر', { label: 'منع جديد إنجليزي', num: true }, { label: 'إعادة منع إنجليزية', num: true }, { label: 'إجراءات منع إنجليزية', num: true }, { label: 'إنجليزية لكل 100 ألف', num: true }, { label: 'ذكاء اصطناعي إنجليزي', num: true },
      { label: 'منع جديد عربي', num: true }, { label: 'إجراءات منع عربية', num: true }, { label: 'عربية لكل 100 ألف', num: true }, { label: 'ذكاء اصطناعي عربي', num: true }
    ], monthRows);
    const catKeys = [];
    const catMapE = {}, catMapA = {};
    (be.reasons.categories || []).forEach((c) => { catMapE[c.key] = c; if (!catKeys.includes(c.key)) catKeys.push(c.key); });
    (ba.reasons.categories || []).forEach((c) => { catMapA[c.key] = c; if (!catKeys.includes(c.key)) catKeys.push(c.key); });
    catKeys.sort((a, b) => Math.max((catMapA[b] || { share: 0 }).share, (catMapE[b] || { share: 0 }).share) - Math.max((catMapA[a] || { share: 0 }).share, (catMapE[a] || { share: 0 }).share));
    const catLabels = catKeys.map((k) => blockCatLabel(be, k));
    const reasonChart = groupedHorizontalBox('فئات أسباب المنع — الحصة من إجراءات المنع', 'فئة السبب الأساسية الآلية؛ الحصة من جميع إجراءات block + reblock', catLabels.slice(0, 12), [
      { name: 'ويكيبيديا الإنجليزية', color: COL_EN, values: catKeys.slice(0, 12).map((k) => ((catMapE[k] || { share: 0 }).share) * 100), fmt: (v) => f1(v) + '%' },
      { name: 'ويكيبيديا العربية', color: COL_AR, values: catKeys.slice(0, 12).map((k) => ((catMapA[k] || { share: 0 }).share) * 100), fmt: (v) => f1(v) + '%' }
    ]);
    const reasonRows = catKeys.map((k) => {
      const e = catMapE[k] || { count: 0, share: 0 }, a = catMapA[k] || { count: 0, share: 0 };
      return [`<b>${esc(blockCatLabel(be, k))}</b>`, h(f0(e.count)), h(pct(e.share, 2)), h(f0(a.count)), h(pct(a.share, 2))];
    });
    const reasonTable = tableBox(['فئة السبب', { label: 'إجراءات إنجليزية', num: true }, { label: 'حصة إنجليزية', num: true }, { label: 'إجراءات عربية', num: true }, { label: 'حصة عربية', num: true }], reasonRows);
    const rawTopTable = (B, title) => {
      const rows = (B.reasons.top_raw || []).slice(0, 8).map((x, i) => [
        c(`<span class="rank">${i + 1}</span>`),
        `<span title="${esc(x.reason)}">${esc(x.reason)}</span>`,
        c(esc(blockCatLabel(B, x.category))),
        h(f0(x.count)), h(pct(x.share, 2))
      ]);
      return chartCard(title, 'أعلى ملخصات المنع بعد التنظيف وفئتها', tableBox(['#', 'ملخص المنع (منظف)', 'الفئة', { label: 'العدد', num: true }, { label: 'الحصة', num: true }], rows));
    };
    const reasonRawGrid = chartGrid([rawTopTable(be, 'أعلى أسباب المنع — ويكيبيديا الإنجليزية'), rawTopTable(ba, 'أعلى أسباب المنع — ويكيبيديا العربية')], 1);
    const targetKeys = ['registered_account', 'temporary_account', 'ip_address', 'ip_range', 'unknown'];
    const targetMapE = {}, targetMapA = {};
    (be.target_types || []).forEach((t) => { targetMapE[t.key] = t; });
    (ba.target_types || []).forEach((t) => { targetMapA[t.key] = t; });
    const targetChart = groupedHorizontalBox('من يُمنع — حصص أنواع الأهداف', 'الحصة من إجراءات المنع حسب نوع الهدف المُستنتج', targetKeys.map((k) => blockTargetLabel(be, k)), [
      { name: 'ويكيبيديا الإنجليزية', color: COL_EN, values: targetKeys.map((k) => ((targetMapE[k] || { share: 0 }).share) * 100), fmt: (v) => f1(v) + '%' },
      { name: 'ويكيبيديا العربية', color: COL_AR, values: targetKeys.map((k) => ((targetMapA[k] || { share: 0 }).share) * 100), fmt: (v) => f1(v) + '%' }
    ]);
    const targetTable = tableBox(['نوع الهدف', { label: 'عدد إنجليزي', num: true }, { label: 'حصة إنجليزية', num: true }, { label: 'عدد عربي', num: true }, { label: 'حصة عربية', num: true }], targetKeys.map((k) => {
      const e = targetMapE[k] || { count: 0, share: 0 }, a = targetMapA[k] || { count: 0, share: 0 };
      return [`<b>${esc(blockTargetLabel(be, k))}</b>`, h(f0(e.count)), h(pct(e.share, 2)), h(f0(a.count)), h(pct(a.share, 2))];
    }));
    const durKeys = ['indefinite', 'up_to_1_day', '2_to_7_days', '8_to_31_days', '32_to_365_days', 'over_1_year', 'unknown'];
    const durMapE = {}, durMapA = {};
    (be.durations || []).forEach((t) => { durMapE[t.key] = t; });
    (ba.durations || []).forEach((t) => { durMapA[t.key] = t; });
    const durationTable = tableBox(['فئة المدة', { label: 'إجراءات إنجليزية', num: true }, { label: 'حصة إنجليزية', num: true }, { label: 'إجراءات عربية', num: true }, { label: 'حصة عربية', num: true }], durKeys.map((k) => {
      const e = durMapE[k] || { count: 0, share: 0 }, a = durMapA[k] || { count: 0, share: 0 };
      return [`<b>${esc(blockDurationLabel(be, k))}</b>`, h(f0(e.count)), h(pct(e.share, 2)), h(f0(a.count)), h(pct(a.share, 2))];
    }));
    return section('المستخدمون الممنوعون والإشراف — سجلات المنع والأسباب والتوقيت',
      `تحليل سجل منع ميدياويكي للويكيبيديين في 2026. الأعداد أحداث سجل خام (<code>block</code> + <code>reblock</code> = إجراءات منع؛ ورفع المنع والإدخالات المخفية منفصلة). تستخدم معدلات لكل 100 ألف مقام المستخدمين النشطين المحدد حاليًا (${ctx.modeLabel}: ${f0(ae)} إنجليزية، ${f0(aa)} عربية). الصفحات المخصصة الكاملة: <a href="blocks.html">سجل منع ويكيبيديا العربية</a> و<a href="../blocks.html">سجل منع ويكيبيديا الإنجليزية</a>.`,
      `${cards}
      <div class="mt14">${summaryTable}</div>
      <div class="panel cs-note mt14"><p><b>أبرز نتائج سجل المنع.</b> تسجل ويكيبيديا الإنجليزية <b>${f0(se.block_actions)}</b> إجراء منع مقابل <b>${f0(sa.block_actions)}</b> في ويكيبيديا العربية — أي <b>${ratioFmt(div(se.block_actions, sa.block_actions))}</b> إجراء خام أكثر. وبعد التطبيع حسب المستخدمين النشطين تضيق الفجوة بشدة: <b>${f0(perE)}</b> مقابل <b>${f0(perA)}</b> إجراء منع لكل 100,000 مستخدم نشط (<b>${ratioFmt(div(perA, perE))}</b> العربية ÷ الإنجليزية). وتختلف تركيبة الأسباب: أعلى فئة إنجليزية هي <b>${esc(topE.label_ar || topE.label)}</b> (${pct(topE.share, 1)})، وأعلى فئة عربية هي <b>${esc(topA.label_ar || topA.label)}</b> (${pct(topA.share, 1)}). وتركيبة الأهداف مختلفة جدًا: الحسابات المؤقتة <b>${pct(tempE.share, 1)}</b> من إجراءات المنع الإنجليزية مقابل <b>${pct(tempA.share, 1)}</b> في العربية، وعناوين IP/النطاقات <b>${pct(div(ipE, se.block_actions), 1)}</b> مقابل <b>${pct(div(ipA, sa.block_actions), 1)}</b>.</p></div>
      <div class="mt14">${timeCharts}</div>
      <div class="mt14">${monthTable}</div>
      <div class="mt14">${reasonChart}</div>
      <div class="mt14">${reasonTable}</div>
      <div class="mt14">${reasonRawGrid}</div>
      <div class="mt14">${chartGrid([targetChart, chartCard('جدول أنواع الأهداف', 'أعداد وحصص إجراءات المنع', targetTable)], 2)}</div>
      <div class="mt14">${chartCard('مقارنة فئات مدة المنع', 'فئات المدة المحللة لإجراءات block + reblock', durationTable)}</div>`,
      'blocks');
  }

  function renderAiBlocks(ctx) {
    const be = ctx.blocks.en, ba = ctx.blocks.ar;
    const ae = ctx.dE.active, aa = ctx.dA.active;
    const aiE = be.ai || { count: 0, share_of_block_actions: 0, categories: [], top_raw: [], monthly: [], target_types: [] };
    const aiA = ba.ai || { count: 0, share_of_block_actions: 0, categories: [], top_raw: [], monthly: [], target_types: [] };
    const peakE = (aiE.monthly || []).slice().sort((x, y) => y.count - x.count)[0] || { label: '—', count: 0 };
    const peakA = (aiA.monthly || []).slice().sort((x, y) => y.count - x.count)[0] || { label: '—', count: 0 };
    const topAiE = (aiE.categories || [])[0] || { label_ar: '—', share: 0, count: 0 };
    const topAiA = (aiA.categories || [])[0] || { label_ar: '—', share: 0, count: 0 };
    const cards = statGrid([
      statCard('إجراءات منع متعلقة بالذكاء الاصطناعي (خام)', `${f0(aiE.count)} إنجليزية · ${f0(aiA.count)} عربية`, `إجمالي 2026؛ الإنجليزية الخام ÷ العربية = ${ratioFmt(div(aiE.count, aiA.count))}`, 'pink'),
      statCard('الحصة من جميع إجراءات المنع', `${pct(aiE.share_of_block_actions, 2)} إنجليزية · ${pct(aiA.share_of_block_actions, 2)} عربية`, `${f0(be.summary.block_actions)} مقابل ${f0(ba.summary.block_actions)} إجمالي إجراءات المنع`, 'gold'),
      statCard('منع متعلق بالذكاء الاصطناعي لكل 100 ألف مستخدم نشط', `${f1(div(aiE.count, ae) * 100000)} إنجليزية · ${f1(div(aiA.count, aa) * 100000)} عربية`, `${ratioFmt(div(div(aiE.count, ae), div(aiA.count, aa)))} إنجليزية مقابل العربية`, 'teal'),
      statCard('شهر الذروة للمنع المتعلق بالذكاء الاصطناعي', `${esc(peakE.label)} إنجليزية · ${esc(peakA.label)} عربية`, `${f0(peakE.count)} مقابل ${f0(peakA.count)} إجراء منع`, 'purple'),
      statCard('أعلى فئة فرعية للذكاء الاصطناعي', `${pct(topAiE.share, 1)} إنجليزية · ${pct(topAiA.share, 1)} عربية`, `الإنجليزية: ${topAiE.label_ar || topAiE.label} · العربية: ${topAiA.label_ar || topAiA.label}`, 'blue'),
      statCard('مزيج أهداف المنع المتعلق بالذكاء الاصطناعي', `${f0(((aiE.target_types || []).find((x) => x.key === 'registered_account') || { share: 0 }).count)} إنجليزية · ${f0(((aiA.target_types || []).find((x) => x.key === 'registered_account') || { share: 0 }).count)} عربية`, `منع الحسابات المسجلة المتعلقة بالذكاء الاصطناعي؛ انظر الجداول للأنواع الأخرى`, 'green')
    ]);
    const monthLbls = be.monthly.map((m) => MONTH_SHORT_AR[Number(m.month.split('-')[1]) - 1] || m.month);
    const aiMonthShareE = (aiE.monthly || []).map((m, i) => div(m.count || 0, (be.monthly[i] || {}).block_actions || 1) * 100);
    const aiMonthShareA = (aiA.monthly || []).map((m, i) => div(m.count || 0, (ba.monthly[i] || {}).block_actions || 1) * 100);
    const monthChart = lineBox('المنع المتعلق بالذكاء الاصطناعي كنسبة من إجراءات المنع الشهرية', 'إجراءات المنع المتعلقة بالذكاء الاصطناعي ÷ جميع إجراءات المنع في الشهر نفسه (UTC)', [
      { name: 'ويكيبيديا الإنجليزية', values: aiMonthShareE, color: COL_EN, fill: true },
      { name: 'ويكيبيديا العربية', values: aiMonthShareA, color: COL_AR, fill: true }
    ], monthLbls, { fmtY: (v) => f2(v) + '%', maxLabels: 12, aria: 'حصة المنع المتعلق بالذكاء الاصطناعي شهريًا' });
    const catKeys = [];
    const catE = {}, catA = {};
    (aiE.categories || []).forEach((c) => { catE[c.key] = c; if (!catKeys.includes(c.key)) catKeys.push(c.key); });
    (aiA.categories || []).forEach((c) => { catA[c.key] = c; if (!catKeys.includes(c.key)) catKeys.push(c.key); });
    const aiCatLabel = (k) => { const c = (aiE.categories || []).find((x) => x.key === k) || (aiA.categories || []).find((x) => x.key === k); return c ? (c.label_ar || c.label) : k; };
    const aiCatChart = groupedHorizontalBox('الفئات الفرعية للمنع المتعلق بالذكاء الاصطناعي', 'الحصة من جميع إجراءات المنع في تلك الويكيبيديا (المقياسان على النسبة نفسها)', catKeys.map(aiCatLabel), [
      { name: 'ويكيبيديا الإنجليزية', color: COL_EN, values: catKeys.map((k) => div((catE[k] || { count: 0 }).count, be.summary.block_actions) * 100), fmt: (v) => f2(v) + '%' },
      { name: 'ويكيبيديا العربية', color: COL_AR, values: catKeys.map((k) => div((catA[k] || { count: 0 }).count, ba.summary.block_actions) * 100), fmt: (v) => f2(v) + '%' }
    ]);
    const aiCatRows = catKeys.map((k) => {
      const e = catE[k] || { count: 0, share: 0 }, a = catA[k] || { count: 0, share: 0 };
      return [`<b>${esc(aiCatLabel(k))}</b>`, h(f0(e.count)), h(pct(e.share, 2)), h(f0(a.count)), h(pct(a.share, 2))];
    });
    const aiCatTable = tableBox(['فئة الذكاء الاصطناعي الفرعية', { label: 'عدد إنجليزي', num: true }, { label: 'حصة إنجليزية من منع الذكاء', num: true }, { label: 'عدد عربي', num: true }, { label: 'حصة عربية من منع الذكاء', num: true }], aiCatRows);
    const aiRawCard = (B, title) => {
      const rows = ((B.ai && B.ai.top_raw) || []).slice(0, 8).map((x, i) => [
        c(`<span class="rank">${i + 1}</span>`),
        `<span title="${esc(x.reason)}">${esc(x.reason)}</span>`,
        c(esc(blockAiCatLabel(B, x.category))),
        h(f0(x.count)), h(pct(x.share, 2))
      ]);
      return chartCard(title, 'أعلى ملخصات المنع المتعلقة بالذكاء الاصطناعي بعد التنظيف', tableBox(['#', 'ملخص المنع (منظف)', 'الفئة الفرعية', { label: 'العدد', num: true }, { label: 'الحصة من منع الذكاء', num: true }], rows));
    };
    const aiTargetTable = tableBox(['نوع هدف الذكاء الاصطناعي', { label: 'عدد إنجليزي', num: true }, { label: 'حصة إنجليزية', num: true }, { label: 'عدد عربي', num: true }, { label: 'حصة عربية', num: true }], ['registered_account', 'temporary_account', 'ip_address', 'ip_range', 'unknown'].map((key) => {
      const e = (aiE.target_types || []).find((x) => x.key === key) || { count: 0, share: 0 };
      const a = (aiA.target_types || []).find((x) => x.key === key) || { count: 0, share: 0 };
      const label = blockTargetLabel(be, key);
      return [`<b>${esc(label)}</b>`, h(f0(e.count)), h(pct(e.share, 2)), h(f0(a.count)), h(pct(a.share, 2))];
    }));
    return section('المنع المتعلق بالذكاء الاصطناعي — إساءة استخدام النماذج والوكلاء والمحتوى المولد',
      `تحليل مخصص لإجراءات المنع التي تذكر ملخصاتها الذكاء الاصطناعي أو LLM/النماذج اللغوية الكبيرة أو ChatGPT/OpenAI أو وكلاء الذكاء الاصطناعي أو بوتات/سبام الذكاء الاصطناعي أو المحتوى المولد بالذكاء الاصطناعي، بالصياغتين الإنجليزية والعربية. مطابقة الكلمات المفتاحية تميل إلى الاستدعاء وتعتمد على ما كتبه الإداري في ملخص المنع؛ ولا تستطيع كشف استخدام الذكاء الاصطناعي غير الموثق. صفحة سجل المنع الكاملة: <a href="blocks.html#ai">سجل منع ويكيبيديا العربية — قسم الذكاء الاصطناعي</a> / <a href="../blocks.html#ai">سجل منع ويكيبيديا الإنجليزية — قسم الذكاء الاصطناعي</a>.`,
      `${cards}
      <div class="mt14">${monthChart}</div>
      <div class="mt14">${chartGrid([aiCatChart, chartCard('مقارنة الفئات الفرعية للذكاء الاصطناعي', 'أعداد وحصص كل ويكيبيديا من إجراءات المنع المتعلقة بالذكاء الاصطناعي', aiCatTable)], 1)}</div>
      <div class="mt14">${chartCard('أنواع أهداف المنع المتعلقة بالذكاء الاصطناعي', 'مزيج الأهداف لإجراءات المنع المتعلقة بالذكاء', aiTargetTable)}</div>
      <div class="mt14">${chartGrid([aiRawCard(be, 'أعلى أسباب المنع المتعلقة بالذكاء الاصطناعي — ويكيبيديا الإنجليزية'), aiRawCard(ba, 'أعلى أسباب المنع المتعلقة بالذكاء الاصطناعي — ويكيبيديا العربية')], 1)}</div>
      <div class="panel cs-note mt14"><p><b>قراءة منع الذكاء الاصطناعي.</b> في ويكيبيديا الإنجليزية يوجد <b>${f0(aiE.count)}</b> إجراء منع متعلق بالذكاء الاصطناعي (<b>${pct(aiE.share_of_block_actions, 2)}</b> من إجراءات المنع؛ <b>${f1(div(aiE.count, ae) * 100000)}</b> لكل 100 ألف مستخدم نشط)، ويبلغ الذروة في <b>${esc(peakE.label)}</b> (${f0(peakE.count)} منعًا). أعلى فئة فرعية لديها هي <b>${esc(topAiE.label_ar || topAiE.label)}</b> (${pct(topAiE.share, 1)} من منع الذكاء الاصطناعي). وفي ويكيبيديا العربية يوجد <b>${f0(aiA.count)}</b> إجراء منع متعلق بالذكاء الاصطناعي (<b>${pct(aiA.share_of_block_actions, 2)}</b>؛ <b>${f1(div(aiA.count, aa) * 100000)}</b> لكل 100 ألف مستخدم نشط)، ويبلغ الذروة في <b>${esc(peakA.label)}</b> (${f0(peakA.count)}). لأن ملخصات المنع نص حر، تعكس هذه الأعداد كلا من انتشار الإساءة المتعلقة بالذكاء الاصطناعي <i>و</i> ما إذا كان الإداريون يذكرون الذكاء الاصطناعي في أسباب المنع؛ لذا فإن العدد العربي الصغير (${f0(aiA.count)}) يجب تفسيره كمبررات منع موثقة متعلقة بالذكاء الاصطناعي في 2026، وليس دليلًا على انخفاض الإساءة الفعلية.</p></div>`,
      'ai-blocks');
  }

  function fiveWikiList(ctx) {
    const defs = [
      { key: 'en', name: 'ويكيبيديا الإنجليزية', short: 'الإنجليزية', color: COL_EN, data: ctx.datasets.en, blocks: ctx.blocks.en, site: '../index.html', blocksPage: '../blocks.html', cls: 'gold' },
      { key: 'ar', name: 'ويكيبيديا العربية', short: 'العربية', color: COL_AR, data: ctx.datasets.ar, blocks: ctx.blocks.ar, site: 'index.html', blocksPage: 'blocks.html', cls: 'teal' },
      { key: 'it', name: 'ويكيبيديا الإيطالية', short: 'الإيطالية', color: COL_IT, data: ctx.datasets.it, blocks: ctx.blocks.it, site: '../itwiki/index.html', blocksPage: '../itwiki/blocks.html', cls: 'blue' },
      { key: 'uk', name: 'ويكيبيديا الأوكرانية', short: 'الأوكرانية', color: COL_UK, data: ctx.datasets.uk, blocks: ctx.blocks.uk, site: '../ukwiki/index.html', blocksPage: '../ukwiki/blocks.html', cls: 'purple' },
      { key: 'zh', name: 'ويكيبيديا الصينية', short: 'الصينية', color: COL_ZH, data: ctx.datasets.zh, blocks: ctx.blocks.zh, site: '../zhwiki/index.html', blocksPage: '../zhwiki/blocks.html', cls: 'pink' }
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
    const monthLabels = ((en.y.months || []).map((m, i) => MONTH_SHORT_AR[i] || m.month));
    const cards = statGrid(list.map((w) => statCard(
      w.name,
      f0(w.d.active) + ' مستخدم نشط',
      `${f0(w.s.edits)} تعديل · ${f0(w.d.n)} مقالة جديدة · ${f0(w.blocksData.summary ? w.blocksData.summary.block_actions : 0)} إجراء منع`,
      w.cls,
      `لقطة ${w.name} 2026؛ عرض البوتات المحدد`
    )));
    const headlineRows = list.map((w) => [
      `<b><a href="${w.site}">${esc(w.name)}</a></b>`,
      h(f0(w.s.active_users)), h(f0(w.s.edits)), h(f0(w.s.pages)), h(f0(w.d.n)), h(f0(w.s.creations)), h(bytes(w.s.added)), h(f0(w.s.avg_revision_size) + ' بايت'),
      c(`<a href="${w.site}">الرئيسية</a> · <a href="${w.blocksPage}">سجل المنع</a> · <a href="${w.blocksPage}#ai">منع الذكاء الاصطناعي</a>`)
    ]);
    const headlineTable = tableBox([
      'الويكيبيديا', { label: 'المستخدمون النشطون', num: true }, { label: 'تعديلات النطاق 0', num: true },
      { label: 'المقالات المُحرَّرة', num: true }, { label: 'مقالات جديدة', num: true },
      { label: 'صفحات جديدة مع التحويلات', num: true }, { label: 'البايتات المضافة', num: true },
      { label: 'متوسط حجم المقالة', num: true }, 'صفحات الموقع'
    ], headlineRows);
    const normRows = list.map((w) => {
      const base = w.site.replace(/index\.html$/, '');
      return [
      `<b><a href="${w.site}">${esc(w.name)}</a></b>`,
      h(f2(w.d.editsPerUser)), h(f2(w.d.pagesPerUser)), h(f0(div(w.d.n, w.d.active) * 100000)),
      h(bytes(w.d.addedPerUser)), h(pct(w.d.creatorsShare, 2)), h(pct(w.d.minorShare, 2)),
      h(pct(w.t[0].top10Share, 2)), h(f2(w.d.gapMedian) + ' دقيقة'),
      c(`<a href="${base}all.html">العام كامل</a> · <a href="${base}groups.html">المجموعات</a>`)
      ];
    });
    const normTable = tableBox([
      'الويكيبيديا', { label: 'تعديلات / مستخدم نشط', num: true }, { label: 'مقالات مُحرَّرة / مستخدم', num: true },
      { label: 'مقالات جديدة / 100 ألف نشط', num: true }, { label: 'بايتات مضافة / مستخدم نشط', num: true },
      { label: 'حصة المنشئين من النشطين', num: true }, { label: 'حصة التعديلات الطفيفة', num: true },
      { label: 'حصة أفضل 10 من التعديلات', num: true }, { label: 'وسيط فجوة الإنشاء', num: true }, 'المزيد'
    ], normRows);
    const normCharts = chartGrid([
      horizontalBox('التعديلات لكل مستخدم نشط — الويكيبيديا الخمس', 'تعديلات النطاق 0 ÷ المستخدمون النشطون (عرض البوتات المحدد)', list.map((w) => ({ label: w.name, value: w.d.editsPerUser, display: f2(w.d.editsPerUser), color: w.color }))),
      horizontalBox('المقالات الجديدة لكل 100 ألف مستخدم نشط', 'إنشاءات النطاق 0 غير التحويلية ÷ المستخدمون النشطون × 100,000', list.map((w) => ({ label: w.name, value: div(w.d.n, w.d.active) * 100000, display: f0(div(w.d.n, w.d.active) * 100000), color: w.color }))),
      horizontalBox('متوسط طول المقالة بعد التعديل', 'متوسط طول المراجعة بالبايتات بعد تعديلات النطاق 0', list.map((w) => ({ label: w.name, value: w.d.avgRev, display: f0(w.d.avgRev) + ' بايت', color: w.color }), { fmtFn: (v) => f0(v) + ' بايت' })),
      horizontalBox('البايتات المضافة لكل مستخدم نشط', 'فروق البايتات الموجبة ÷ المستخدمون النشطون', list.map((w) => ({ label: w.name, value: w.d.addedPerUser, display: bytes(w.d.addedPerUser), color: w.color }), { fmtFn: bytes }))
    ], 2);
    const seasonSeries = list.map((w) => ({
      name: w.name,
      color: w.color,
      values: (w.y.months || []).map((m) => div(m.edits, w.s.edits) * 100),
      fill: false
    }));
    const seasonChart = lineBox('الحصة الشهرية من التعديلات السنوية — الويكيبيديا الخمس', 'تعديلات كل ويكيبيديا الشهرية في النطاق 0 ÷ تعديلاتها السنوية (%)', seasonSeries, monthLabels, { fmtY: (v) => f1(v) + '%', maxLabels: 12, aria: 'الحصة الشهرية للتعديلات للويكيبيديا الخمس' });
    const groupShares = list.map((w) => ({ w, g: fiveWikiGroupShares(w) }));
    const groupTable = tableBox([
      'الويكيبيديا', { label: 'مجهول / مؤقت', num: true }, { label: 'مسجل جديد', num: true }, { label: 'مؤكد تلقائيًا', num: true },
      { label: 'محرر / موسّع', num: true }, { label: 'صلاحيات متقدمة', num: true }, { label: 'إداري', num: true },
      { label: 'صلاحيات عليا', num: true }, { label: 'بوتات', num: true }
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
    return section('نظرة عامة على الويكيبيديا الخمس — الإنجليزية والعربية والإيطالية والأوكرانية والصينية (2026)',
      `يدمج هذا القسم المشاريع الثلاثة المضافة حديثًا في المقارنة العابرة للويكيات. تحتفظ الأقسام المعمّقة التالية بتحليل الإنجليزية مقابل العربية الأصلي؛ أما هذه النظرة الخماسية فتضع المشاريع الخمسة على أساس خام وأساس مستقل عن الحجم باستخدام عرض البوتات المحدد حاليًا (${ctx.modeLabel}). افتح موقع كل مشروع من <a href="../wikis.html">مركز نظرة الويكيبيديا الخمس</a> أو من الروابط أدناه.`,
      `${cards}
      <div class="panel cs-note mt14"><p><b>لقطة الحجم.</b> مجتمعةً تسجل الويكيبيديا الخمس <b>${f0(totalEdits)}</b> تعديل في النطاق 0 و<b>${f0(totalActive)}</b> مستخدمًا نشطًا مجموعًا لكل ويكيبيديا (قد يحرر الشخص نفسه عدة ويكيبيديا). <b>${esc(topEdits.name)}</b> تساهم بأكبر عدد خام من التعديلات (${f0(topEdits.s.edits)})، و<b>${esc(topActive.name)}</b> لديها أكبر عدد مستخدمين نشطين (${f0(topActive.d.active)})، بينما <b>${esc(topPerUser.name)}</b> لديها أعلى تعديلات لكل مستخدم نشط (${f2(topPerUser.d.editsPerUser)}) و<b>${esc(topCre.name)}</b> أعلى مقالات جديدة لكل مستخدم نشط (${f3(topCre.d.creationsPerUser)}).</p></div>
      <div class="mt14">${headlineTable}</div>
      <div class="mt14">${tableBox(['مقياس مُطبَّع (2026)', 'القيمة المستقلة عن الحجم'], [
        ['تعديلات لكل مستخدم نشط', 'تعديلات النطاق 0 ÷ المستخدمون النشطون'],
        ['مقالات جديدة لكل 100 ألف مستخدم نشط', 'إنشاءات غير التحويلية ÷ المستخدمون النشطون × 100,000'],
        ['بايتات مضافة لكل مستخدم نشط', 'فروق البايتات الموجبة ÷ المستخدمون النشطون'],
        ['حصة المنشئين', 'منشئو المقالات الجديدة ÷ المستخدمون النشطون'],
        ['حصة أفضل 10 من التعديلات', 'تعديلات أفضل 10 مستخدمين ÷ جميع تعديلات النطاق 0'],
        ['وسيط فجوة الإنشاء', 'وسيط الدقائق بين إنشاء متتالٍ للمستخدم نفسه']
      ])}</div>
      <div class="mt14">${normTable}</div>
      <div class="mt14">${normCharts}</div>
      <div class="mt14">${seasonChart}</div>
      <div class="mt14">${chartCard('تركيبة مجموعات المحررين في الويكيبيديا الخمس', 'حصة تعديلات النطاق 0 في 2026 حسب فئة المستخدم الأساسية الحصرية؛ لا توجد في الإيطالية فئة محرر/مؤكد موسّع منفصلة', groupTable)}</div>
      <div class="panel cs-note mt14"><p><b>كيف تقرأ جداول الويكيبيديا الخمس.</b> الويكيبيديا الإيطالية والأوكرانية والصينية مجتمعات لغوية مستقلة بهياكل صلاحيات خاصة بها، لذا جرى توحيد الفئات إلى فئات قابلة للمقارنة: «محرر / موسّع» تدمج مجموعة المحرر (العربية والأوكرانية) ومجموعة المؤكد الموسّع (الإنجليزية والصينية)؛ ولا توجد في الإيطالية هذه الفئة الوسطى. تختلف الإجماليات الخام بمراتب حجم، بينما تجعل القيم لكل مستخدم ولكل 100 ألف المشاريع قابلة للمقارنة. استخدم مفتاح البوتات في الأعلى لفحص أثره في كل ويكيبيديا؛ جميع المواقع الخمسة تملك المفتاح نفسه ومجموعتي البيانات نفسهما.</p></div>`,
      'five-wikis');
  }

  function renderFiveWikiBlocks(ctx) {
    const list = fiveWikiList(ctx).map((w) => {
      const B = w.blocksData || {};
      const s = B.summary || {};
      const ai = B.ai || { count: 0, share_of_block_actions: 0 };
      const per = div(s.block_actions || 0, w.d.active) * 100000;
      const aiPer = div(ai.count || 0, w.d.active) * 100000;
      const topCat = ((B.reasons && B.reasons.categories) || [])[0] || { label: '—', label_ar: '—', count: 0, share: 0 };
      const topAi = (ai.top_raw || [])[0] || { reason: '—', count: 0 };
      const topRaw = ((B.reasons && B.reasons.top_raw) || [])[0] || { reason: '—', count: 0 };
      return { ...w, B, bs: s, ai, per, aiPer, topCat, topAi, topRaw };
    });
    const totals = {
      blocks: list.reduce((a, w) => a + num(w.bs.block_actions), 0),
      ai: list.reduce((a, w) => a + num(w.ai.count), 0)
    };
    const highestRate = list.slice().sort((a, b) => b.per - a.per)[0];
    const highestAiRate = list.slice().sort((a, b) => b.aiPer - a.aiPer)[0];
    const topAiRaw = list.slice().sort((a, b) => num(b.ai.count) - num(a.ai.count))[0];
    const cards = statGrid([
      statCard('إجراءات المنع في الويكيبيديا الخمس', f0(totals.blocks), `${f0(totals.ai)} متعلقة بالذكاء الاصطناعي؛ مجموع block + reblock لكل ويكيبيديا`, 'gold'),
      statCard('أعلى معدل إجراءات منع', `${f0(highestRate.per)} / 100 ألف`, `${highestRate.name} (${f0(highestRate.bs.block_actions)} إجراء منع)`, 'teal'),
      statCard('إجراءات المنع المتعلقة بالذكاء الاصطناعي', f0(totals.ai), `الأكبر: ${topAiRaw.name} — ${f0(topAiRaw.ai.count)} (${pct(topAiRaw.ai.share_of_block_actions, 2)} من إجراءات منعها)`, 'pink'),
      statCard('أعلى معدل منع متعلق بالذكاء الاصطناعي', `${f1(highestAiRate.aiPer)} / 100 ألف`, `${highestAiRate.name} — ${f0(highestAiRate.ai.count)} إجراء منع متعلق بالذكاء`, 'purple')
    ]);
    const rows = list.map((w) => [
      `<b><a href="${w.site}">${esc(w.name)}</a></b>`,
      h(f0(w.bs.block_actions)), h(f0(w.per)), h(f0(w.bs.new_blocks)), h(f0(w.bs.unblocks)),
      h(esc(w.topCat.label_ar || w.topCat.label)), h(pct(w.topCat.share, 1)),
      c(pct(div((w.B.target_types || []).find((x) => x.key === 'temporary_account')?.count || 0, w.bs.block_actions || 1), 1)),
      h(f0(w.ai.count)), h(pct(w.ai.share_of_block_actions, 2)), h(f1(w.aiPer)),
      c(`<a href="${w.blocksPage}">سجل المنع</a> · <a href="${w.blocksPage}#ai">قسم الذكاء</a>`)
    ]);
    const table = tableBox([
      'الويكيبيديا', { label: 'إجراءات المنع', num: true }, { label: 'لكل 100 ألف نشط', num: true },
      { label: 'منع جديد', num: true }, { label: 'رفع المنع', num: true },
      'أعلى فئة سبب', { label: 'الحصة', num: true }, { label: 'حسابات مؤقتة', num: true },
      { label: 'منع الذكاء', num: true }, { label: 'حصة الذكاء', num: true }, { label: 'ذكاء / 100 ألف', num: true }, 'الصفحات'
    ], rows);
    const rateCharts = chartGrid([
      horizontalBox('إجراءات المنع لكل 100 ألف مستخدم نشط — الويكيبيديا الخمس', 'إجراءات block + reblock ÷ المستخدمون النشطون × 100,000 (عرض البوتات المحدد)', list.map((w) => ({ label: w.name, value: w.per, display: f0(w.per), color: w.color }))),
      horizontalBox('إجراءات المنع المتعلقة بالذكاء الاصطناعي لكل 100 ألف مستخدم نشط', 'المنع المكتشف بالكلمات المفتاحية ÷ المستخدمون النشطون × 100,000', list.map((w) => ({ label: w.name, value: w.aiPer, display: f1(w.aiPer), color: w.color }))),
      horizontalBox('حصة المنع المتعلق بالذكاء الاصطناعي من جميع إجراءات المنع', 'إجراءات منع الذكاء ÷ جميع إجراءات block + reblock', list.map((w) => ({ label: w.name, value: num(w.ai.share_of_block_actions) * 100, display: pct(w.ai.share_of_block_actions, 2), color: w.color }), { fmtFn: (v) => f2(v) + '%' })),
      horizontalBox('إجراءات المنع المتعلقة بالذكاء الاصطناعي — أعداد خام', 'الأعداد الخام تهيمن عليها الإنجليزية؛ قارن لكل 100 ألف أعلاه', list.map((w) => ({ label: w.name, value: num(w.ai.count), display: f0(w.ai.count), color: w.color })))
    ], 2);
    const aiMonths = ((list[0].B && list[0].B.monthly) || []).map((m, i) => MONTH_SHORT_AR[i] || m.month);
    const aiSeason = lineBox('الحصة الشهرية من إجراءات منع الذكاء الاصطناعي لكل ويكيبيديا', 'إجراءات منع الذكاء الشهرية لكل ويكيبيديا ÷ إجماليها السنوي (%)', list.map((w) => ({
      name: w.name, color: w.color, fill: false,
      values: ((w.ai.monthly || []).map((m) => div(m.count || 0, num(w.ai.count) || 1) * 100))
    })), aiMonths, { fmtY: (v) => f1(v) + '%', maxLabels: 12, aria: 'الحصة الشهرية لمنع الذكاء عبر خمس ويكيبيديات' });
    const aiKeys = [];
    list.forEach((w) => (w.ai.categories || []).forEach((c) => { if (!aiKeys.includes(c.key)) aiKeys.push(c.key); }));
    const aiCatMap = {};
    list.forEach((w) => { aiCatMap[w.key] = {}; (w.ai.categories || []).forEach((c) => { aiCatMap[w.key][c.key] = c; }); });
    const aiCatLabel = (key) => {
      for (const w of list) { const c = (w.ai.categories || []).find((x) => x.key === key); if (c) return c.label_ar || c.label; }
      return key;
    };
    const aiTableRows = aiKeys.map((key) => [
      `<b>${esc(aiCatLabel(key))}</b>`,
      ...list.map((w) => {
        const c = aiCatMap[w.key][key];
        return h(c ? `${f0(c.count)} (${pct(num(c.count) / (num(w.ai.count) || 1), 1)})` : '—');
      })
    ]);
    const aiCatTable = tableBox(['فئة الذكاء الاصطناعي الفرعية', ...list.map((w) => ({ label: `عدد ${w.short}`, num: true }))], aiTableRows);
    const rawRows = list.map((w) => [
      `<b>${esc(w.name)}</b>`,
      `<span title="${esc(w.topRaw.reason)}">${esc(w.topRaw.reason)}</span>`,
      h(f0(w.topRaw.count)),
      `<span title="${esc(w.topAi.reason)}">${esc(w.topAi.reason)}</span>`,
      h(f0(w.topAi.count))
    ]);
    const rawTable = tableBox(['الويكيبيديا', 'أعلى ملخص منع (منظف)', { label: 'العدد', num: true }, 'أعلى ملخص منع متعلق بالذكاء (منظف)', { label: 'عدد الذكاء', num: true }], rawRows);
    return section('سجلات المنع والمنع المتعلق بالذكاء الاصطناعي في الويكيبيديا الخمس',
      `مقارنة نشاط سجل منع ميدياويكي في 2026 بين ويكيبيديا الإنجليزية والعربية والإيطالية والأوكرانية والصينية، بما في ذلك مجموعة المنع المتعلقة بالذكاء الاصطناعي. تشمل فئات الأسباب وكشف الذكاء الاصطناعي الآن كلمات إيطالية وأوكرانية وصينية؛ ملخصات المنع نص حر، لذا فالكشف بالكلمات المفتاحية يميل إلى الاستدعاء ويعتمد على ما كتبه الإداريون. صفحات كل ويكيبيديا: ${list.map((w) => `<a href="${w.blocksPage}">سجل منع ${esc(w.short)}</a>`).join(' · ')}.`,
      `${cards}
      <div class="mt14">${table}</div>
      <div class="mt14">${rateCharts}</div>
      <div class="mt14">${aiSeason}</div>
      <div class="mt14">${chartCard('الفئات الفرعية لمنع الذكاء الاصطناعي عبر الويكيبيديا الخمس', 'الأعداد وبين قوسين حصة كل ويكيبيديا من إجراءات منعها المتعلقة بالذكاء', aiCatTable)}</div>
      <div class="mt14">${rawTable}</div>
      <div class="panel cs-note mt14"><p><b>قراءة سجل المنع.</b> يتبع حجم سجل المنع الخام حجم الويكيبيديا، لذا فمخطط لكل 100 ألف هو المقارنة العادلة: <b>${esc(highestRate.name)}</b> لديها أعلى معدل إجراءات منع (${f0(highestRate.per)} لكل 100 ألف مستخدم نشط). وبالنسبة للمنع المتعلق بالذكاء الاصطناعي، <b>${esc(highestAiRate.name)}</b> لديها أعلى معدل موثق (${f1(highestAiRate.aiPer)} لكل 100 ألف)؛ و<b>${esc(topAiRaw.name)}</b> تمثل ${f0(topAiRaw.ai.count)} من أصل ${f0(totals.ai)} إجراء منع متعلق بالذكاء عبر الويكيبيديا الخمس. ملخصات المنع الإيطالية والأوكرانية والصينية مكتوبة بلغاتها المحلية، لذا قد تعكس الأعداد الموثقة الأقل في تلك الويكيبيديا صياغة/ذكر المصطلح بقدر ما تعكس الانتشار الفعلي؛ تعامل مع المقارنة كمؤشر على المنع الموثق المتعلق بالذكاء من قبل الإداريين، لا كتقدير للانتشار.</p></div>`,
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
      mode, modeLabel: mode === 'all' ? 'البوتات مُضمَّنة' : 'البوتات مستبعدة (افتراضيًا)',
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
    if (brand) brand.innerHTML = '<span class="dot">📊</span> دراسة حالة · خمس ويكيبيديات 2026';
    document.title = 'دراسة حالة — خمس ويكيبيديات 2026';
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
    const mode = ctx.mode === 'all' ? 'البوتات مُضمَّنة' : 'البوتات مستبعدة (افتراضيًا)';
    el.innerHTML = `<div><b>دراسة حالة عابرة للويكيات — ويكيبيديا الإنجليزية والعربية والإيطالية والأوكرانية والصينية 2026</b> · تم التوليد ${esc(ctx.en.meta.generated_at || '')} / ${esc(ctx.ar.meta.generated_at || '')} · UTC · النطاق 0 (المقالات) · <b>${mode}</b></div>
      <div>البيانات: ${esc(ctx.en.meta.source.database || '')} و${esc(ctx.ar.meta.source.database || '')} نسخ تحليلات عبر Toolforge · HTML/JSON ساكن · يُفتح عبر HTTP وليس file://</div>`;
  }

  function renderNav() {
    const el = $('#navdays');
    if (!el) return;
    const months = (ALL && ALL.en.nobots.meta.months) || [];
    let html = `<a href="index.html">الرئيسية</a><a href="all.html">السنة كاملة</a>`;
    months.forEach((ym) => {
      const m = Number(ym.split('-')[1]);
      const short = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'][m - 1];
      html += `<a href="month-${ym}.html">${short}</a>`;
    });
    html += `<a href="groups.html">المجموعات</a><a href="top-2026.html">أفضل السنة</a>`;
    el.innerHTML = html;
  }

  function syncToggle() {
    const cb = $('#includeBotsToggle');
    if (!cb) return;
    cb.checked = INCLUDE_BOTS;
    const label = cb.closest('.bot-toggle');
    if (label) label.title = INCLUDE_BOTS
      ? 'البوتات مُضمَّنة في جميع الإحصائيات — انقر للاستبعاد'
      : 'البوتات مستبعدة من جميع الإحصائيات — انقر للتضمين';
  }

  function loadAll() {
    if (ALL) return Promise.resolve(ALL);
    const urls = {
      enAll: '../data.json', enNo: '../data-nobot.json',
      arAll: 'data.json', arNo: 'data-nobot.json',
      itAll: '../itwiki/data.json', itNo: '../itwiki/data-nobot.json',
      ukAll: '../ukwiki/data.json', ukNo: '../ukwiki/data-nobot.json',
      zhAll: '../zhwiki/data.json', zhNo: '../zhwiki/data-nobot.json',
      blocksEn: '../blocks.json', blocksAr: 'blocks.json',
      blocksIt: '../itwiki/blocks.json', blocksUk: '../ukwiki/blocks.json', blocksZh: '../zhwiki/blocks.json'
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
        if (loading) { loading.style.display = ''; loading.textContent = 'جارٍ تحديث مجموعتي بيانات دراسة الحالة ...'; }
        setTimeout(() => { try { renderCaseStudy(); } catch (err) { showError(err); } }, 0);
      });
    }
    const loading = $('#loading');
    if (loading) loading.textContent = 'جارٍ تحميل بيانات الويكيبيديا الخمس ...';
    loadAll().then(() => {
      try { renderCaseStudy(); } catch (err) { showError(err); }
    }).catch((err) => showError(err));
  });

  function showError(err) {
    const main = $('#main'), loading = $('#loading');
    if (loading) loading.style.display = 'none';
    if (main) {
      main.style.display = '';
      main.innerHTML = `<div class="callout">تعذّر بناء دراسة الحالة: ${esc(err.message || err)}. افتح الموقع عبر خادم HTTP (مثل <code>python3 -m http.server 8080</code>) وليس file://.</div>`;
    }
  }
})();

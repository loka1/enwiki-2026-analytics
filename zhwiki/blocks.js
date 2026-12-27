/* Block log analytics page renderer — works for root (enwiki) and all wiki subdirectories */
(function () {
  'use strict';

  const PREF_KEY = 'wiki2026_include_bots';
  const COL_NEW = '#f5c451';
  const COL_REB = '#60a5fa';
  const COL_UNB = '#2dd4bf';
  const COL_AI = '#f472b6';
  const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const WEEKDAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));

  let BLOCKS = null;
  let DATA_ALL = null;
  let DATA_NO = null;
  let INCLUDE_BOTS = false;
  const SUBMATCH = location.pathname.match(/\/(arwiki|itwiki|ukwiki|zhwiki)\//);
  const SUBDIR = SUBMATCH ? SUBMATCH[1] : '';
  const ROOT = SUBDIR ? '../' : '';
  const AR = ROOT + 'arwiki/';

  const $ = (s, r = document) => r.querySelector(s);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v) => Number(v) || 0;
  const div = (a, b) => (Number(b) ? num(a) / num(b) : 0);
  const f0 = (n) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(num(n));
  const f1 = (n) => new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(num(n));
  const f2 = (n) => new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(num(n));
  const pct = (x, d = 1) => (num(x) * 100).toFixed(d) + '%';
  const compact = (n) => {
    const x = num(n), a = Math.abs(x);
    if (a >= 1e12) return (x / 1e12).toFixed(2).replace(/\.00$/, '') + 'T';
    if (a >= 1e9) return (x / 1e9).toFixed(2).replace(/\.00$/, '') + 'B';
    if (a >= 1e6) return (x / 1e6).toFixed(2).replace(/\.00$/, '') + 'M';
    if (a >= 1e3) return (x / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
    return f0(x);
  };
  const bytes = (n) => {
    const x = num(n), a = Math.abs(x);
    if (a >= 1099511627776) return f2(x / 1099511627776) + ' TB';
    if (a >= 1073741824) return f2(x / 1073741824) + ' GB';
    if (a >= 1048576) return f2(x / 1048576) + ' MB';
    if (a >= 1024) return f1(x / 1024) + ' KB';
    return f0(x) + ' B';
  };
  const h = (html) => ({ num: true, html });
  const c = (html) => ({ html });
  const signed = (v, d = 0) => `${num(v) >= 0 ? '+' : ''}${d === 1 ? f1(v) : d === 2 ? f2(v) : f0(v)}`;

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
    return `<div class="chart-card"><div class="chart-title"><span>${title}</span>${sub ? `<small>${sub}</small>` : ''}</div>${content}</div>`;
  }
  function chartGrid(content, cols = 2) { return `<div class="grid grid-${cols}">${content}</div>`; }
  function tableBox(headers, rows, opts = {}) {
    if (!rows || !rows.length) return `<div class="empty">No data.</div>`;
    const th = headers.map((x) => `<th${typeof x === 'object' && x.num ? ' class="num"' : ''}>${esc(typeof x === 'object' ? x.label : x)}</th>`).join('');
    const body = rows.map((r) => `<tr>${r.map((cell) => `<td${typeof cell === 'object' && cell.num ? ' class="num"' : ''}>${typeof cell === 'object' ? cell.html : cell}</td>`).join('')}</tr>`).join('');
    return `<div class="table-wrap"><table class="${opts.cls || ''}"><thead><tr>${th}</tr></thead><tbody>${body}</tbody></table></div>`;
  }
  function chartLegend(items) {
    return `<div class="legend">${items.map((x) => `<span><span class="legend-dot" style="background:${x.color}"></span>${esc(x.name)}</span>`).join('')}</div>`;
  }

  function barChart(items, opts = {}) {
    const fmtFn = opts.fmtFn || compact;
    const max = Math.max(1, ...items.map((i) => Math.abs(num(i.value))));
    const bars = items.map((it) => {
      const val = num(it.value);
      const hgt = val > 0 ? Math.max(3, Math.round((Math.abs(val) / max) * 100)) : 0;
      return `<div class="bar-col" title="${esc(it.title || `${it.label}: ${fmtFn(val)}`)}">
        <span class="bar-val">${esc(it.display !== undefined ? it.display : fmtFn(val))}</span>
        <span class="bar-track"><span class="bar-fill ${it.cls || ''}" style="height:${hgt}%"></span></span>
        <span class="bar-name">${esc(it.label)}</span>
      </div>`;
    }).join('');
    return `<div class="chart"><div class="bars">${bars}</div></div>`;
  }
  function barBox(title, sub, items, opts = {}) { return chartCard(title, sub, barChart(items, opts)); }
  function horizontalBars(items, opts = {}) {
    const max = Math.max(1, ...items.map((i) => Math.abs(num(i.value))));
    const rows = items.map((it) => {
      const val = num(it.value);
      const w = val > 0 ? Math.max(2, Math.round((Math.abs(val) / max) * 100)) : 0;
      const color = it.color || opts.color || 'linear-gradient(90deg, var(--blue), var(--teal))';
      return `<div class="hbar-row" title="${esc(it.title || `${it.label}: ${opts.fmtFn ? opts.fmtFn(val) : f0(val)}`)}">
        <span class="hbar-label" title="${esc(it.label)}">${esc(it.label)}</span>
        <div class="hbar-track"><div class="hbar-fill" style="width:${w}%;background:${color}"></div></div>
        <div class="hbar-val">${esc(it.display !== undefined ? it.display : f0(val))}</div>
      </div>`;
    }).join('');
    return `<div class="hbar-list">${rows}</div>`;
  }
  function horizontalBox(title, sub, items, opts = {}) { return chartCard(title, sub, horizontalBars(items, opts)); }
  function lineChart(series, labels, opts = {}) {
    const W = opts.width || 760, H = opts.height || 250;
    const padL = 62, padR = 18, padT = 18, padB = 38;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const allVals = series.flatMap((s) => s.values.map((v) => num(v)));
    const rawMax = Math.max(1, ...allVals);
    const exp = Math.pow(10, Math.floor(Math.log10(rawMax)));
    const f = rawMax / exp;
    const nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
    const max = nf * exp;
    const n = labels.length;
    const x = (i) => n <= 1 ? padL + plotW / 2 : padL + (i / (n - 1)) * plotW;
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
      const color = s.color || [COL_NEW, COL_UNB, COL_REB][si % 3];
      const pts = s.values.map((v, i) => ({ x: x(i), y: y(num(v)), v: num(v) }));
      const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
      const fill = s.fill && pts.length ? `<path d="${d} L${pts[pts.length - 1].x.toFixed(1)},${padT + plotH} L${pts[0].x.toFixed(1)},${padT + plotH} Z" fill="${color}" opacity="0.08" />` : '';
      const dots = pts.map((p, i) => `<circle class="lc-dot" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="2.7" fill="${color}"><title>${esc(s.name)} — ${esc(labels[i])}: ${esc(fmtY(p.v))}</title></circle>`).join('');
      return `${fill}<path class="lc-line" d="${d}" stroke="${color}" />${dots}`;
    }).join('');
    const legend = chartLegend(series.map((s, si) => ({ name: s.name, color: s.color || [COL_NEW, COL_UNB, COL_REB][si % 3] })));
    return `<div class="line-chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.aria || opts.title || 'line chart')}">${grid}${xLabels}${paths}</svg></div>${legend}`;
  }
  function lineBox(title, sub, series, labels, opts = {}) { return chartCard(title, sub, lineChart(series, labels, Object.assign({ title }, opts))); }
  function heatmap(matrix, rowLabels, colLabels, opts = {}) {
    const all = matrix.flat().map(num);
    const max = Math.max(1, ...all);
    const cellW = opts.cellW || 18, rowH = opts.rowH || 18, labelW = opts.labelW || 54;
    let html = `<div class="heat-wrap"><div class="heatmap" style="grid-template-columns:${labelW}px repeat(${colLabels.length}, ${cellW}px);gap:2px;">`;
    html += `<div></div>` + colLabels.map((x) => `<div class="hm-axis">${esc(x)}</div>`).join('');
    matrix.forEach((row, ri) => {
      html += `<div class="hm-label" title="${esc(rowLabels[ri] || '')}">${esc(rowLabels[ri] || '')}</div>`;
      row.forEach((v, ci) => {
        const val = num(v);
        const ratio = val > 0 ? Math.min(1, Math.pow(val / max, 0.55)) : 0;
        const bg = val > 0 ? `rgba(45,212,191,${(0.10 + ratio * 0.85).toFixed(2)})` : 'rgba(148,163,184,.07)';
        const label = opts.valueFmt ? opts.valueFmt(val) : `${f0(val)} block actions`;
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

  function renderNav() {
    const el = $('#navdays');
    if (!el) return;
    const months = (BLOCKS && BLOCKS.monthly ? BLOCKS.monthly.map((m) => m.month) : []);
    let html = `<a href="index.html" title="Year at a glance">Overview</a><a href="all.html" title="Full-year analysis">Full year</a>`;
    months.forEach((ym) => {
      const m = Number(ym.split('-')[1]);
      html += `<a href="month-${ym}.html">${MONTH_SHORT[m - 1]}</a>`;
    });
    html += `<a href="groups.html" title="User groups">User groups</a><a href="top-2026.html" title="Top editors 2026">Top editors</a><a href="blocks.html" class="current" title="Block log">Block log</a>`;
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

  function renderBlocks() {
    const B = BLOCKS, S = B.summary, A = B.actions;
    const data = INCLUDE_BOTS ? DATA_ALL : DATA_NO;
    const activeUsers = num(data.year.summary.active_users);
    const modeLabel = INCLUDE_BOTS ? 'Bots included' : 'Bots excluded (default)';
    const per100k = div(S.block_actions, activeUsers) * 100000;
    const ai = B.ai || { count: 0, share_of_block_actions: 0, categories: [], target_types: [], top_raw: [], monthly: [] };
    const cats = B.reasons.categories || [];
    const topCat = cats[0] || { label: '—', count: 0, share: 0 };
    const targetTypes = B.target_types || [];
    const durations = B.durations || [];
    const totalScope = num(S.sitewide_blocks) + num(S.partial_blocks);
    const partialShare = div(S.partial_blocks, totalScope);
    const aiPeak = (ai.monthly || []).slice().sort((x, y) => y.count - x.count)[0] || { label: '—', count: 0 };
    const cards = [
      statCard('Block actions (block + reblock)', f0(S.block_actions), `${f0(S.new_blocks)} new blocks · ${f0(S.reblocks)} reblocks`, 'gold', 'All block-log block actions in 2026: action=block plus action=reblock. Unblocks and hidden/other entries are reported separately.'),
      statCard('Unblocks', f0(S.unblocks), `${pct(S.unblocks_per_new_block, 2)} of new blocks`, 'teal'),
      statCard('Unique blocked targets', f0(S.unique_block_targets), `${f0(S.unique_new_block_targets)} unique targets of new blocks`, 'blue'),
      statCard('Block actions per day', f2(S.block_actions_per_day), `${f0(S.days_covered)} loaded days (${esc(S.first_date)} → ${esc(S.last_date)})`, 'purple'),
      statCard('Block actions per 100k active users', f0(per100k), `${f0(activeUsers)} active users · ${modeLabel}`, 'green', 'Active-user denominator comes from the editing dataset selected by the header bot toggle. Block counts themselves are raw log events.'),
      statCard('Largest reason category', pct(topCat.share, 1), `${topCat.label} · ${f0(topCat.count)} blocks`, 'pink'),
      statCard('AI-related blocks', f0(ai.count), `${pct(ai.share_of_block_actions, 2)} of block actions · ${(ai.categories || []).length} subcategories`, 'orange'),
      statCard('Partial blocks share', pct(partialShare, 2), `${f0(S.partial_blocks)} partial vs ${f0(S.sitewide_blocks)} sitewide`, 'gold')
    ];
    const months = B.monthly.map((m) => m.month);
    const monthLbls = B.monthly.map((m) => MONTH_SHORT[Number(m.month.split('-')[1]) - 1]);
    const monthChart = lineBox('Monthly block-log activity', 'New blocks, reblocks and unblocks by UTC month', [
      { name: 'New blocks', values: B.monthly.map((m) => m.new_blocks), color: COL_NEW, fill: true },
      { name: 'Reblocks', values: B.monthly.map((m) => m.reblocks), color: COL_REB },
      { name: 'Unblocks', values: B.monthly.map((m) => m.unblocks), color: COL_UNB }
    ], monthLbls, { fmtY: (v) => compact(v), maxLabels: 12, aria: 'monthly block activity' });
    const weekLbls = B.weekly.map((w) => `W${String(w.iso_week).padStart(2, '0')}`);
    const weekChart = lineBox('Weekly new blocks', 'ISO weeks in 2026 UTC; labels are ISO week numbers', [
      { name: 'New blocks', values: B.weekly.map((w) => w.new_blocks), color: COL_NEW, fill: true }
    ], weekLbls, { fmtY: (v) => compact(v), maxLabels: 18, aria: 'weekly new blocks' });
    const weekdayChart = barBox('Block actions by weekday', 'UTC weekday (Monday = start of week)', B.weekday.map((d) => ({
      label: WEEKDAY_SHORT[d.weekday], value: d.block_actions, display: compact(d.block_actions), cls: d.weekday >= 5 ? 'teal' : ''
    })), { fmtFn: compact });
    const hourlyChart = lineBox('Block actions by UTC hour', 'Share of block actions across the 24 UTC hours', [
      { name: 'Block actions', values: B.hourly.map((h) => h.block_actions), color: COL_UNB, fill: true }
    ], HOURS, { fmtY: (v) => compact(v), maxLabels: 24, aria: 'hourly block activity' });
    const reasonBars = horizontalBox('Block actions by reason category', 'Primary automated category assigned from the block summary/comments; see methodology below', cats.slice(0, 12).map((x) => ({
      label: x.label, value: x.count, display: `${f0(x.count)} · ${pct(x.share, 1)}`
    })), { fmtFn: f0 });
    const topCats = cats.slice(0, 10);
    const reasonMonthHeat = heatmapBox('Reason categories by month', 'Counts of block actions per category and UTC month; rows sorted by annual count', topCats.map((c) => c.monthly || []), topCats.map((c) => c.label), MONTH_SHORT, { cellW: 34, rowH: 18, labelW: 190, valueFmt: (v) => `${f0(v)} block actions` });
    const catRows = cats.map((x) => [
      `<b>${esc(x.label)}</b>`, h(f0(x.count)), h(pct(x.share, 2))
    ]);
    const catTable = tableBox(['Reason category', { label: 'Block actions', num: true }, { label: 'Share of block actions', num: true }], catRows);
    const rawRows = (B.reasons.top_raw || []).map((x, i) => [
      c(`<span class="rank">${i + 1}</span>`),
      `<span title="${esc(x.reason)}">${esc(x.reason)}</span>`,
      c(esc((cats.find((c) => c.key === x.category) || {}).label || x.category)),
      h(f0(x.count)), h(pct(x.share, 2))
    ]);
    const rawTable = tableBox(['#', 'Block summary / reason (cleaned)', 'Category', { label: 'Count', num: true }, { label: 'Share of block actions', num: true }], rawRows);
    const unblockRows = (B.reasons.top_unblock_raw || []).map((x, i) => [
      c(`<span class="rank">${i + 1}</span>`), `<span>${esc(x.reason)}</span>`, h(f0(x.count))
    ]);
    const targetChart = horizontalBox('Blocked targets by account type', 'Derived from the block-log target title: registered account, temporary account, IP address or IP range', targetTypes.map((t) => ({
      label: t.label, value: t.count, display: `${f0(t.count)} · ${pct(t.share, 1)}`
    })), { fmtFn: f0 });
    const targetTable = tableBox(['Target type', { label: 'Block actions', num: true }, { label: 'Share', num: true }], targetTypes.map((t) => [`<b>${esc(t.label)}</b>`, h(f0(t.count)), h(pct(t.share, 2))]));
    const durChart = horizontalBox('Block duration buckets', 'Parsed from log_params duration field for block/reblock actions', durations.map((x) => ({
      label: x.label, value: x.count, display: `${f0(x.count)} · ${pct(x.share, 1)}`
    })), { fmtFn: f0 });
    const durTable = tableBox(['Duration bucket', { label: 'Block actions', num: true }, { label: 'Share', num: true }], durations.map((x) => [`<b>${esc(x.label)}</b>`, h(f0(x.count)), h(pct(x.share, 2))]));
    const scopeTable = tableBox(['Block scope', { label: 'Count', num: true }, { label: 'Share of scoped blocks', num: true }], [
      ['<b>Sitewide</b>', h(f0(S.sitewide_blocks)), h(pct(div(S.sitewide_blocks, totalScope), 2))],
      ['<b>Partial</b>', h(f0(S.partial_blocks)), h(pct(partialShare, 2))],
      ['<b>Unknown</b>', h(f0(S.unknown_scope_blocks)), h(pct(div(S.unknown_scope_blocks, totalScope), 2))]
    ]);
    const actionTable = tableBox(['Block-log action', { label: 'Events', num: true }, { label: 'Share of all events', num: true }], [
      ['<b>block</b> (new block)', h(f0(A.block)), h(pct(div(A.block, S.total_events), 2))],
      ['<b>reblock</b>', h(f0(A.reblock)), h(pct(div(A.reblock, S.total_events), 2))],
      ['<b>unblock</b>', h(f0(A.unblock)), h(pct(div(A.unblock, S.total_events), 2))],
      ['<b>hidden / other / NULL action</b>', h(f0(A.other)), h(pct(div(A.other, S.total_events), 2))]
    ]);
    const aiCats = ai.categories || [];
    const aiTargets = ai.target_types || [];
    const aiMonthlyLabels = monthLbls;
    const aiMonthlyChart = lineBox('AI-related blocks by month', 'Block actions whose reason mentions AI, LLMs, ChatGPT/agents or AI-generated content', [
      { name: 'AI-related blocks', values: (ai.monthly || []).map((m) => m.count), color: COL_AI, fill: true }
    ], aiMonthlyLabels, { fmtY: (v) => compact(v), maxLabels: 12, aria: 'monthly AI-related blocks' });
    const aiCatChart = horizontalBox('AI-related blocks by subcategory', 'Automated keyword-based categorization of AI-related block summaries', aiCats.map((x) => ({
      label: x.label, value: x.count, display: `${f0(x.count)} · ${pct(x.share, 1)}`
    })), { fmtFn: f0 });
    const aiCatTable = tableBox(['AI subcategory', { label: 'Block actions', num: true }, { label: 'Share of AI-related blocks', num: true }], aiCats.map((x) => [`<b>${esc(x.label)}</b>`, h(f0(x.count)), h(pct(x.share, 2))]));
    const aiRawTable = tableBox(['#', 'AI-related block summary (cleaned)', 'Subcategory', { label: 'Count', num: true }, { label: 'Share of AI blocks', num: true }], (ai.top_raw || []).map((x, i) => [
      c(`<span class="rank">${i + 1}</span>`), `<span title="${esc(x.reason)}">${esc(x.reason)}</span>`, c(esc((aiCats.find((c) => c.key === x.category) || {}).label || x.category)), h(f0(x.count)), h(pct(x.share, 2))
    ]));
    const aiTargetTable = tableBox(['AI-block target type', { label: 'Block actions', num: true }, { label: 'Share', num: true }], aiTargets.map((t) => [`<b>${esc(t.label)}</b>`, h(f0(t.count)), h(pct(t.share, 2))]));
    const hourly = B.hourly;
    const weekday = B.weekday;
    const main = [
      `<header class="hero" id="top">
        <div class="eyebrow">${esc(B.meta.wiki_name)} · 2026 · Block log analytics</div>
        <h1>Blocked Users &amp; Moderation — ${esc(B.meta.wiki_name)} 2026</h1>
        <p class="subtitle">Analysis of the 2026 MediaWiki block log (UTC): block volume and timing, reasons categorized by topic, blocked target types, duration/scope, unblocks, and a dedicated AI-related block analysis. Block log data are all block-log events regardless of the header bot toggle; active-user denominators follow the selected bot view. Compare with the <a href="${ROOT}case-study.html">English case study</a> / <a href="${AR}case-study.html">Arabic case study</a>, the <a href="${ROOT}wikis.html">5-wiki overview</a>, <a href="${ROOT}index.html">English Wikipedia analytics</a> and <a href="${AR}index.html">Arabic Wikipedia analytics</a>.</p>
        <div class="pills">
          <span class="pill">2026 year-to-date: ${esc(S.first_date)} → ${esc(S.last_date)} (${f0(S.days_covered)} days)</span>
          <span class="pill">UTC</span>
          <span class="pill">Block log · logging.log_type = block</span>
          <span class="pill">Editing denominator: ${esc(modeLabel)} · ${f0(activeUsers)} active users</span>
          <span class="pill">${f0(S.block_actions)} block actions · ${f0(ai.count)} AI-related</span>
        </div>
      </header>`,
      section('Block activity at a glance', `All block-log actions = new blocks + reblocks. Per-active-user rates use the ${esc(modeLabel)} editing denominator; block log counts themselves are not filtered by bot status.`, statGrid(cards), 'overview'),
      section('When blocks happen — month, week, weekday and UTC hour', 'Monthly and weekly trends show moderation tempo across the year; weekday and hour charts show within-week and within-day UTC rhythm.', chartGrid([monthChart, weekChart], 2) + `<div class="mt14">${chartGrid([weekdayChart, hourlyChart], 2)}</div>`, 'time'),
      section('Why accounts are blocked — reason categories', 'Block summaries are cleaned and assigned to one primary reason category using transparent keyword rules (details in methodology). The heatmap shows how the category mix changes month by month.', `${reasonBars}<div class="mt14">${reasonMonthHeat}</div><div class="mt14">${chartGrid([chartCard('Reason category totals', 'Annual counts and shares', catTable), chartCard('Block-log actions and hidden entries', 'Action field breakdown across all block-log events', actionTable)], 2)}</div><div class="mt14">${chartCard('Most common cleaned block summaries', 'Top 25 raw reasons after wikitext/comment cleanup; categories are the same primary classifier as above', rawTable)}</div><div class="mt14">${chartCard('Most common unblock reasons', 'Top 12 cleaned summaries on unblock log actions', tableBox(['#', 'Unblock summary', { label: 'Count', num: true }], unblockRows))}</div>`, 'reasons'),
      section('Who is blocked — target types, duration and scope', 'Target types are inferred from the block-log title; duration and sitewide/partial scope are parsed from serialized log_params. Blocks of temporary accounts, IPs and ranges are shown separately because they represent different moderation patterns.', `${chartGrid([chartCard('Target types table', 'Counts and shares of block actions', targetTable), chartCard('Duration table', 'Counts and shares of block actions', durTable)], 2)}<div class="mt14">${chartGrid([targetChart, durChart], 2)}</div><div class="mt14">${chartGrid([chartCard('Sitewide vs partial blocks', 'Scope flag in log_params', scopeTable)], 1)}</div>`, 'targets'),
      section('AI-related blocks — LLM misuse, AI agents, AI spam and AI-generated content', `Dedicated subset of block actions whose summaries mention AI, artificial intelligence, LLM / large language models, ChatGPT / OpenAI / chatbots / AI agents, or AI-generated content (including Arabic equivalents: ذكاء اصطناعي, مولد بالذكاء الاصطناعي, etc.). <b>${f0(ai.count)}</b> AI-related block actions were detected — <b>${pct(ai.share_of_block_actions, 2)}</b> of all block actions in ${esc(B.meta.wiki_name)}. ${ai.count < 20 ? 'This sample is very small in this wiki; interpret percentages and seasonality cautiously.' : `The highest AI-related month is ${esc(aiPeak.label)} with ${f0(aiPeak.count)} blocks.`}`, `${statGrid([
        statCard('AI-related block actions', f0(ai.count), `${pct(ai.share_of_block_actions, 2)} of all block actions`, 'pink'),
        statCard('AI-related per 100k active users', f0(div(ai.count, activeUsers) * 100000), `${f0(activeUsers)} active users · ${modeLabel}`, 'gold'),
        statCard('Peak AI-related month', esc(aiPeak.label), `${f0(aiPeak.count)} block actions`, 'purple'),
        statCard('AI subcategories observed', f0(aiCats.length), 'Keyword-based subcategorization', 'teal')
      ])}<div class="mt14">${chartGrid([aiMonthlyChart, aiCatChart], 2)}</div><div class="mt14">${chartGrid([chartCard('AI-related block subcategories', 'Annual counts and shares', aiCatTable), chartCard('AI-related target types', 'Target type breakdown', aiTargetTable)], 2)}</div><div class="mt14">${chartCard('Top AI-related block summaries', 'Cleaned top 20 summaries; see methodology for keyword coverage and limitations', aiRawTable)}</div>`, 'ai'),
      section('Methodology, definitions and caveats', '', `<div class="cs-method-grid">
        <div class="panel cs-note"><h3>Data source & scope</h3><p>MediaWiki logging table joined to comment, <code>log_type = 'block'</code>, timestamp from 2026-01-01 00:00:00 UTC through the latest loaded day (${esc(S.last_date)}). <b>block_actions</b> = action <code>block</code> + action <code>reblock</code>. Unblocks and hidden/other/NULL-action entries are counted separately. Some entries have hidden/suppressed fields; those are counted as hidden/other where action is not available.</p></div>
        <div class="panel cs-note"><h3>Reason categorization</h3><p>Each block summary is cleaned (wikitext links/templates/HTML comments/URLs removed for display) and matched against keyword rules for 11 broad categories: sockpuppetry/evasion/LTA, vandalism, disruptive/NOTHERE/edit warring, spam/promotion, open proxy/VPN, username policy, harassment/attacks, privacy/copyright/BLP, arbitration/sanctions, unauthorized bots/automation, safety/legal/child protection, plus no-reason and other. Rules are priority-ordered and assign one primary category; overlaps are therefore not double counted. This is an automated approximation, not a manual content analysis.</p></div>
        <div class="panel cs-note"><h3>Target, duration & scope parsing</h3><p>Target type is inferred from the log title: temporary account names match <code>~YYYY-NNNN-NN</code>; IP addresses and CIDR ranges are validated with Python's <code>ipaddress</code>; remaining titles are registered-account names. Duration buckets and sitewide/partial scope are parsed from the serialized <code>log_params</code> blob using regular expressions; unparsable or older-format entries are placed in unknown.</p></div>
        <div class="panel cs-note"><h3>AI detection</h3><p>AI-related blocks are detected by case-insensitive keyword patterns covering AI/artificial intelligence, LLM/large language model, ChatGPT/OpenAI/chatbot/gemini/copilot/claude, AI agent/generated/slop/spambot, and Arabic equivalents (ذكاء اصطناعي، مولدة بالذكاء الاصطناعي، توليد مقالات، محتوى مولد). The detector is intentionally broad and recall-oriented; it will miss AI use that was not mentioned in the block summary and may include incidental mentions. AI-related counts are a transparent subset, not an exhaustive measure of AI abuse. AI block subcategories use the same priority classification idea.</p></div>
        <div class="panel cs-note"><h3>Denominators and comparison</h3><p>Block counts are raw log events. The per-100,000-active-user card divides by active users from the editing dataset selected by the header <b>Include bots</b> switch (${esc(modeLabel)} currently: ${f0(activeUsers)} active users). For the cross-wiki comparison and long-form interpretation, see the <a href="${ROOT}case-study.html">English case study</a> / <a href="${AR}case-study.html">Arabic case study</a>. Documentation: <a href="${ROOT}DOCUMENTATION.md">English</a> / <a href="${AR}DOCUMENTATION.md">Arabic</a> / <a href="${ROOT}itwiki/DOCUMENTATION.md">Italian</a> / <a href="${ROOT}ukwiki/DOCUMENTATION.md">Ukrainian</a> / <a href="${ROOT}zhwiki/DOCUMENTATION.md">Chinese</a>.</p></div>
      </div>`, 'methodology')
    ].join('');
    $('#main').innerHTML = main;
    $('#main').style.display = '';
    $('#loading').style.display = 'none';
    renderNav();
    $('#footer').innerHTML = `<div><b>${esc(B.meta.wiki_name)} 2026 — Block log analytics</b> · generated ${esc(B.meta.generated_at || '')} · UTC · ${f0(S.block_actions)} block actions · <b>${esc(modeLabel)}</b> editing denominator</div><div>Source: ${esc(B.meta.source || '')} · static HTML/JSON · open through HTTP, not file://</div>`;
    const navLink = document.querySelector('.topnav a[data-nav="blocks"]');
    if (navLink) navLink.classList.add('active');
    if (location.hash) {
      const el = document.getElementById(location.hash.slice(1));
      if (el) el.scrollIntoView();
    }
  }

  function showError(err) {
    const main = $('#main'), loading = $('#loading');
    if (loading) loading.style.display = 'none';
    if (main) {
      main.style.display = '';
      main.innerHTML = `<div class="callout">Could not build the block analytics page: ${esc(err.message || err)}. Open the site through an HTTP server (for example <code>python3 -m http.server 8080</code>), not file://.</div>`;
    }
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
        if (!BLOCKS) return;
        try { renderBlocks(); } catch (err) { showError(err); }
      });
    }
    Promise.all([
      fetch('blocks.json').then((r) => { if (!r.ok) throw new Error('blocks.json HTTP ' + r.status); return r.json(); }),
      fetch('data.json').then((r) => { if (!r.ok) throw new Error('data.json HTTP ' + r.status); return r.json(); }),
      fetch('data-nobot.json').then((r) => { if (!r.ok) throw new Error('data-nobot.json HTTP ' + r.status); return r.json(); })
    ]).then(([blocks, all, nobots]) => {
      BLOCKS = blocks; DATA_ALL = all; DATA_NO = nobots;
      try { renderBlocks(); } catch (err) { showError(err); }
    }).catch((err) => showError(err));
  });
})();

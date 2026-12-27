/* Five-wiki 2026 overview hub. */
(function () {
  'use strict';
  const PREF_KEY = 'wiki2026_include_bots';
  let INCLUDE_BOTS = false;
  let ALL = null;
  const COLORS = { en: '#f5c451', ar: '#2dd4bf', it: '#60a5fa', uk: '#a78bfa', zh: '#fb7185' };
  const WIKIS = [
    { key: 'en', code: 'enwiki', name: 'English Wikipedia', short: 'English', home: 'index.html', all: 'all.html', groups: 'groups.html', blocks: 'blocks.html', docs: 'DOCUMENTATION.md' },
    { key: 'ar', code: 'arwiki', name: 'Arabic Wikipedia', short: 'Arabic', home: 'arwiki/index.html', all: 'arwiki/all.html', groups: 'arwiki/groups.html', blocks: 'arwiki/blocks.html', docs: 'arwiki/DOCUMENTATION.md' },
    { key: 'it', code: 'itwiki', name: 'Italian Wikipedia', short: 'Italian', home: 'itwiki/index.html', all: 'itwiki/all.html', groups: 'itwiki/groups.html', blocks: 'itwiki/blocks.html', docs: 'itwiki/DOCUMENTATION.md' },
    { key: 'uk', code: 'ukwiki', name: 'Ukrainian Wikipedia', short: 'Ukrainian', home: 'ukwiki/index.html', all: 'ukwiki/all.html', groups: 'ukwiki/groups.html', blocks: 'ukwiki/blocks.html', docs: 'ukwiki/DOCUMENTATION.md' },
    { key: 'zh', code: 'zhwiki', name: 'Chinese Wikipedia', short: 'Chinese', home: 'zhwiki/index.html', all: 'zhwiki/all.html', groups: 'zhwiki/groups.html', blocks: 'zhwiki/blocks.html', docs: 'zhwiki/DOCUMENTATION.md' }
  ];
  const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v) => Number(v) || 0;
  const div = (a, b) => (Number(b) ? num(a) / num(b) : 0);
  const f0 = (n) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(num(n));
  const f1 = (n) => new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(num(n));
  const f2 = (n) => new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(num(n));
  const f3 = (n) => new Intl.NumberFormat('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 }).format(num(n));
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
  function statCard(label, value, hint = '', cls = '', tooltip = '') {
    const tip = tooltip || hint || label;
    return `<div class="stat ${cls}" title="${esc(tip)}"><div class="label">${esc(label)} <span class="help" title="${esc(tip)}">?</span></div><div class="value">${value}</div>${hint ? `<div class="hint">${esc(hint)}</div>` : ''}</div>`;
  }
  function statGrid(cards) { return `<div class="stats">${cards.join('')}</div>`; }
  function section(title, sub, content, id = '') {
    return `<section class="section"${id ? ` id="${esc(id)}"` : ''}><div class="section-head"><div><h2 class="section-title">${title}</h2>${sub ? `<p class="section-sub">${sub}</p>` : ''}</div></div>${content}</section>`;
  }
  function chartCard(title, sub, content) { return `<div class="chart-card"><div class="chart-title"><span>${title}</span>${sub ? `<small>${sub}</small>` : ''}</div>${content}</div>`; }
  function chartGrid(content, cols = 2) { return `<div class="grid grid-${cols}">${content}</div>`; }
  function tableBox(headers, rows) {
    if (!rows || !rows.length) return '<div class="empty">No data.</div>';
    const th = headers.map((x) => `<th${typeof x === 'object' && x.num ? ' class="num"' : ''}>${esc(typeof x === 'object' ? x.label : x)}</th>`).join('');
    const body = rows.map((r) => `<tr>${r.map((cell) => `<td${typeof cell === 'object' && cell.num ? ' class="num"' : ''}>${typeof cell === 'object' ? cell.html : cell}</td>`).join('')}</tr>`).join('');
    return `<div class="table-wrap"><table><thead><tr>${th}</tr></thead><tbody>${body}</tbody></table></div>`;
  }
  function chartLegend(items) { return `<div class="legend">${items.map((x) => `<span><span class="legend-dot" style="background:${x.color}"></span>${esc(x.name)}</span>`).join('')}</div>`; }
  function horizontalBars(items, opts = {}) {
    const max = Math.max(1, ...items.map((i) => Math.abs(num(i.value))));
    const rows = items.map((it) => {
      const val = num(it.value), w = val > 0 ? Math.max(2, Math.round((Math.abs(val) / max) * 100)) : 0;
      return `<div class="hbar-row" title="${esc(it.label + ': ' + (it.display !== undefined ? it.display : f0(val)))}"><span class="hbar-label">${esc(it.label)}</span><div class="hbar-track"><div class="hbar-fill" style="width:${w}%;background:${it.color || 'var(--teal)'}"></div></div><div class="hbar-val">${esc(it.display !== undefined ? it.display : (opts.fmtFn ? opts.fmtFn(val) : compact(val)))}</div></div>`;
    }).join('');
    return `<div class="hbar-list">${rows}</div>`;
  }
  function horizontalBox(title, sub, items, opts = {}) { return chartCard(title, sub, horizontalBars(items, opts)); }
  function lineChart(series, labels, opts = {}) {
    const W = 780, H = 250, padL = 62, padR = 18, padT = 18, padB = 38;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const max = Math.max(1e-9, ...series.flatMap((s) => s.values.map((v) => num(v))));
    const x = (i) => (labels.length <= 1 ? padL + plotW / 2 : padL + (i / (labels.length - 1)) * plotW);
    const y = (v) => padT + plotH - (Math.min(max, Math.max(0, v)) / max) * plotH;
    const fmtY = opts.fmtY || compact;
    let grid = '';
    for (let i = 0; i <= 4; i++) {
      const yy = padT + (plotH / 4) * i;
      grid += `<line class="lc-grid" x1="${padL}" y1="${yy}" x2="${W - padR}" y2="${yy}"/><text class="lc-axis" x="${padL - 8}" y="${yy + 4}" text-anchor="end">${esc(fmtY(max * (1 - i / 4)))}</text>`;
    }
    const step = Math.max(1, Math.ceil(labels.length / (opts.maxLabels || 12)));
    const xLabels = labels.map((l, i) => (i % step === 0 || i === labels.length - 1) ? `<text class="lc-axis" x="${x(i)}" y="${H - 12}" text-anchor="middle">${esc(l)}</text>` : '').join('');
    const paths = series.map((s) => {
      const pts = s.values.map((v, i) => ({ x: x(i), y: y(num(v)), v: num(v) }));
      const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
      const dots = pts.map((p, i) => `<circle class="lc-dot" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="2.7" fill="${s.color}"><title>${esc(s.name + ' — ' + labels[i] + ': ' + fmtY(p.v))}</title></circle>`).join('');
      return `<path class="lc-line" d="${d}" stroke="${s.color}"/>${dots}`;
    }).join('');
    return `<div class="line-chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.aria || 'line chart')}">${grid}${xLabels}${paths}</svg></div>${chartLegend(series.map((s) => ({ name: s.name, color: s.color })))}`;
  }
  function lineBox(title, sub, series, labels, opts = {}) { return chartCard(title, sub, lineChart(series, labels, opts)); }

  function derived(d) {
    const s = d.year.summary;
    const active = num(s.active_users);
    const n = num(s.non_redirect_creations !== undefined ? s.non_redirect_creations : s.creations);
    const bot = (d.year.groups || []).find((g) => g.key === 'bot');
    return {
      s, active, n, edits: num(s.edits), pages: num(s.pages),
      creators: num(s.creators), creations: num(s.creations),
      editsPerUser: div(s.edits, active), pagesPerUser: div(s.pages, active),
      nPerUser: div(n, active), nPer100k: div(n, active) * 100000,
      addedPerUser: div(s.added, active), avgRev: num(s.avg_revision_size),
      avgCre: num(s.avg_creation_size), gapMedian: num(s.creation_gap_median_minutes),
      botShare: bot ? div(bot.edits, s.edits) : 0
    };
  }

  function wikiRows(mode) {
    return WIKIS.map((w) => {
      const d = ALL[w.key][mode];
      const b = ALL.blocks[w.key];
      const x = derived(d);
      const ai = (b && b.ai) || { count: 0, share_of_block_actions: 0 };
      const bs = (b && b.summary) || {};
      const per = div(bs.block_actions || 0, x.active) * 100000;
      const aiPer = div(ai.count || 0, x.active) * 100000;
      return { ...w, d, x, b, bs, ai, per, aiPer, color: COLORS[w.key] };
    });
  }

  function render() {
    const mode = INCLUDE_BOTS ? 'all' : 'nobots';
    const rows = wikiRows(mode);
    const monthLabels = (ALL.en.nobots.year.months || []).map((m, i) => MONTHS_SHORT[i] || m.month);
    const totalEdits = rows.reduce((a, r) => a + num(r.x.edits), 0);
    const totalActive = rows.reduce((a, r) => a + num(r.x.active), 0);
    const totalBlocks = rows.reduce((a, r) => a + num(r.bs.block_actions || 0), 0);
    const totalAI = rows.reduce((a, r) => a + num(r.ai.count || 0), 0);
    const modeLabel = INCLUDE_BOTS ? 'Bots included' : 'Bots excluded (default)';
    const cards = statGrid(rows.map((r) => statCard(
      r.name,
      f0(r.x.active) + ' active users',
      `${f0(r.x.edits)} edits · ${f0(r.x.n)} new articles · ${f0(r.bs.block_actions || 0)} block actions`,
      ['gold', 'teal', 'blue', 'purple', 'pink'][rows.indexOf(r)],
      `${r.name} 2026 · ${modeLabel}`
    )));
    const summaryTable = tableBox([
      'Wiki', { label: 'Active users', num: true }, { label: 'Edits', num: true }, { label: 'Articles edited', num: true },
      { label: 'New articles', num: true }, { label: 'Bytes added', num: true }, { label: 'Avg article size', num: true },
      { label: 'Block actions', num: true }, { label: 'AI-related blocks', num: true }, 'Site pages'
    ], rows.map((r) => [
      `<b><a href="${r.home}">${esc(r.name)}</a></b>`,
      h(f0(r.x.active)), h(f0(r.x.edits)), h(f0(r.x.pages)), h(f0(r.x.n)), h(bytes(r.x.s.added)), h(f0(r.x.avgRev) + ' B'),
      h(f0(r.bs.block_actions || 0)), h(f0(r.ai.count || 0)),
      c(`<a href="${r.home}">Home</a> · <a href="${r.all}">All year</a> · <a href="${r.groups}">Groups</a> · <a href="${r.blocks}">Blocks</a> · <a href="${r.blocks}#ai">AI blocks</a>`)
    ]));
    const normTable = tableBox([
      'Wiki', { label: 'Edits / active user', num: true }, { label: 'Articles / user', num: true },
      { label: 'New articles / 100k active', num: true }, { label: 'Bytes added / user', num: true },
      { label: 'Avg article size', num: true }, { label: 'Median creation gap', num: true },
      { label: 'Blocks / 100k active', num: true }, { label: 'AI blocks / 100k active', num: true },
      { label: 'AI share of block actions', num: true }
    ], rows.map((r) => [
      `<b><a href="${r.home}">${esc(r.name)}</a></b>`,
      h(f2(r.x.editsPerUser)), h(f2(r.x.pagesPerUser)), h(f0(r.x.nPer100k)), h(bytes(r.x.addedPerUser)),
      h(f0(r.x.avgRev) + ' B'), h(f2(r.x.gapMedian) + ' min'), h(f0(r.per)), h(f1(r.aiPer)), h(pct(r.ai.share_of_block_actions, 2))
    ]));
    const charts = chartGrid([
      horizontalBox('Edits per active user', 'Namespace 0 edits ÷ active users; selected bot view', rows.map((r) => ({ label: r.name, value: r.x.editsPerUser, display: f2(r.x.editsPerUser), color: r.color }))),
      horizontalBox('New articles per 100k active users', 'Non-redirect creations ÷ active users × 100,000', rows.map((r) => ({ label: r.name, value: r.x.nPer100k, display: f0(r.x.nPer100k), color: r.color }))),
      horizontalBox('Average article length after edit', 'Mean revision length in bytes (namespace 0)', rows.map((r) => ({ label: r.name, value: r.x.avgRev, display: f0(r.x.avgRev) + ' B', color: r.color }), { fmtFn: (v) => f0(v) + ' B' })),
      horizontalBox('Block actions per 100k active users', 'Block + reblock actions ÷ active users × 100,000', rows.map((r) => ({ label: r.name, value: r.per, display: f0(r.per), color: r.color })))
    ], 2);
    const monthChart = lineBox('Monthly share of annual namespace 0 edits', 'Each wiki’s monthly edits ÷ its annual edits (%)', rows.map((r) => ({
      name: r.name, color: r.color,
      values: ((r.d.year.months || []).map((m) => div(m.edits, r.x.edits) * 100))
    })), monthLabels, { fmtY: (v) => f1(v) + '%', maxLabels: 12, aria: 'Monthly edit share across five wikis' });
    const blocksChart = chartGrid([
      horizontalBox('AI-related blocks per 100k active users', 'Keyword-detected AI-related block actions ÷ active users × 100,000', rows.map((r) => ({ label: r.name, value: r.aiPer, display: f1(r.aiPer), color: r.color }))),
      horizontalBox('AI-related share of block actions', 'AI-related block actions ÷ all block + reblock actions', rows.map((r) => ({ label: r.name, value: num(r.ai.share_of_block_actions) * 100, display: pct(r.ai.share_of_block_actions, 2), color: r.color }), { fmtFn: (v) => f2(v) + '%' }))
    ], 2);
    const pageRows = rows.map((r) => [
      `<b>${esc(r.name)}</b>`,
      c(`<a href="${r.home}">Home</a>`), c(`<a href="${r.all}">All Year 2026</a>`), c(`<a href="${r.groups}">User Groups</a>`),
      c(`<a href="${r.blocks}">Blocks & AI blocks</a>`), c(`<a href="${r.home}" target="_blank" rel="noopener">Open site ↗</a>`)
    ]);
    const html = `<header class="hero" id="top">
      <div class="eyebrow">Wikipedia 2026 Analytics · Five-Wiki Overview</div>
      <h1>Five Wikipedia projects — 2026 analytics hub</h1>
      <p class="subtitle">One shared analytics suite for <b>English</b>, <b>Arabic</b>, <b>Italian</b>, <b>Ukrainian</b> and <b>Chinese</b> Wikipedia. Each project has its own full site (home, all-year, monthly, daily, groups, top users and block-log pages) with the same dark theme and bot toggle. This hub compares them on raw and scale-free footprints; the <a href="case-study.html">cross-wiki case study</a> goes deeper. Mode: <b>${esc(modeLabel)}</b>.</p>
      <div class="pills"><span class="pill">5 wiki projects</span><span class="pill">UTC everywhere</span><span class="pill">Namespace 0 (articles)</span><span class="pill">Normalized per active user</span><span class="pill">Shared bot toggle</span></div>
    </header>
    ${statGrid([
      statCard('Total namespace 0 edits (5 wikis)', f0(totalEdits), 'Sum of per-wiki edits; selected bot view', 'gold'),
      statCard('Summed active users (5 wikis)', f0(totalActive), 'Per-wiki active users summed; a person can edit multiple wikis', 'teal'),
      statCard('Total block actions (5 wikis)', f0(totalBlocks), `${f0(totalAI)} AI-related (${pct(div(totalAI, totalBlocks), 2)})`, 'blue'),
      statCard('Wiki sites', '5', 'English · Arabic · Italian · Ukrainian · Chinese', 'purple')
    ])}
    ${section('All five wikis — headline snapshot', `Selected view: ${esc(modeLabel)}. Raw totals differ by orders of magnitude; see normalized measures below.`, summaryTable, 'headline')}
    ${section('Scale-free comparison', 'Per-user, per-100k-active-user and per-block metrics put the five projects on a comparable base.', normTable + `<div class="mt14">${charts}</div><div class="mt14">${monthChart}</div>`, 'normalized')}
    ${section('Block logs & AI-related blocks', 'Block-log counts are raw events independent of the bot toggle; per-100k rates use the selected active-user denominator. AI detection is keyword-based and language-aware (English, Arabic, Italian, Ukrainian, Chinese); see each wiki’s block page for methodology.', blocksChart, 'blocks')}
    ${section('Explore each project site', 'Each wiki site contains all monthly, daily, group, top-user and block-log pages.', tableBox(['Wiki', 'Main', 'All year', 'Groups', 'Moderation', 'External'], pageRows), 'sites')}`;
    $('#main').innerHTML = html;
    $('#main').style.display = '';
    $('#loading').style.display = 'none';
    $('#footer').innerHTML = `<div><b>Wikipedia 2026 Analytics — five-wiki overview</b> · UTC · namespace 0 (articles) · <b>${esc(modeLabel)}</b></div><div>Static HTML/JSON · source: Toolforge analytics replicas for enwiki, arwiki, itwiki, ukwiki and zhwiki · open through HTTP, not file://</div>`;
  }

  function syncToggle() {
    const cb = $('#includeBotsToggle');
    if (!cb) return;
    cb.checked = INCLUDE_BOTS;
    const label = cb.closest('.bot-toggle');
    if (label) label.title = INCLUDE_BOTS ? 'Bots are included — click to exclude' : 'Bots are excluded — click to include';
  }

  function loadAll() {
    const urls = {
      enAll: 'data.json', enNo: 'data-nobot.json', arAll: 'arwiki/data.json', arNo: 'arwiki/data-nobot.json',
      itAll: 'itwiki/data.json', itNo: 'itwiki/data-nobot.json', ukAll: 'ukwiki/data.json', ukNo: 'ukwiki/data-nobot.json',
      zhAll: 'zhwiki/data.json', zhNo: 'zhwiki/data-nobot.json',
      blocksEn: 'blocks.json', blocksAr: 'arwiki/blocks.json', blocksIt: 'itwiki/blocks.json', blocksUk: 'ukwiki/blocks.json', blocksZh: 'zhwiki/blocks.json'
    };
    return Promise.all(Object.entries(urls).map(([key, url]) => fetch(url).then((r) => {
      if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
      return r.json();
    }).then((d) => [key, d]))).then((entries) => {
      const o = Object.fromEntries(entries);
      ALL = {
        en: { all: o.enAll, nobots: o.enNo }, ar: { all: o.arAll, nobots: o.arNo },
        it: { all: o.itAll, nobots: o.itNo }, uk: { all: o.ukAll, nobots: o.ukNo }, zh: { all: o.zhAll, nobots: o.zhNo },
        blocks: { en: o.blocksEn, ar: o.blocksAr, it: o.blocksIt, uk: o.blocksUk, zh: o.blocksZh }
      };
      return ALL;
    });
  }

  function showError(err) {
    const main = $('#main'), loading = $('#loading');
    if (loading) loading.style.display = 'none';
    if (main) {
      main.style.display = '';
      main.innerHTML = `<div class="callout">Could not build the five-wiki overview: ${esc(err.message || err)}. Open through HTTP, not file://.</div>`;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    try { INCLUDE_BOTS = localStorage.getItem(PREF_KEY) === '1'; } catch (e) { INCLUDE_BOTS = false; }
    syncToggle();
    const cb = $('#includeBotsToggle');
    if (cb) cb.addEventListener('change', () => {
      INCLUDE_BOTS = cb.checked;
      try { localStorage.setItem(PREF_KEY, INCLUDE_BOTS ? '1' : '0'); } catch (e) {}
      syncToggle();
      if (ALL) { try { render(); } catch (err) { showError(err); } }
    });
    loadAll().then(() => { try { render(); } catch (err) { showError(err); } }).catch(showError);
  });
})();

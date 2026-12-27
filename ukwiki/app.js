/* Ukrainian Wikipedia 2026 analytics — static client renderer */
(function () {
  'use strict';

  let DATA = null;
  let INCLUDE_BOTS = false;
  const BOT_PREF_KEY = 'wiki2026_include_bots';
  const DATA_URLS = { all: 'data.json', nobots: 'data-nobot.json' };
  const DATA_CACHE = {};

  const $ = (s, root = document) => root.querySelector(s);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(Number(n) || 0);
  const fmt1 = (n) => {
    const x = Number(n) || 0;
    if (Math.abs(x) >= 1000) return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(x);
    return new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(x);
  };
  const fmt2 = (n) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(Number(n) || 0);
  const compact = (n) => {
    const x = Number(n) || 0;
    const a = Math.abs(x);
    if (a >= 1e12) return (x / 1e12).toFixed(2).replace(/\.00$/, '') + 'T';
    if (a >= 1e9) return (x / 1e9).toFixed(2).replace(/\.00$/, '') + 'B';
    if (a >= 1e6) return (x / 1e6).toFixed(2).replace(/\.00$/, '') + 'M';
    if (a >= 1e3) return (x / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
    return fmt(x);
  };
  const bytes = (n) => {
    const x = Number(n) || 0;
    const a = Math.abs(x);
    if (a >= 1099511627776) return (x / 1099511627776).toFixed(2) + ' TB';
    if (a >= 1073741824) return (x / 1073741824).toFixed(2) + ' GB';
    if (a >= 1048576) return (x / 1048576).toFixed(2) + ' MB';
    if (a >= 1024) return (x / 1024).toFixed(1) + ' KB';
    return fmt(x) + ' B';
  };
  const pct = (x, d = 1) => (Number(x) * 100).toFixed(d) + '%';
  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const monthShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const weekShort = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const weekLong = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  function monthLabel(ym) {
    const [y, m] = String(ym).split('-').map(Number);
    return `${monthNames[m - 1]} ${y}`;
  }
  function monthShortLabel(ym) {
    const [y, m] = String(ym).split('-').map(Number);
    return `${monthShort[m - 1]} ${String(y).slice(2)}`;
  }
  function dateObj(date) {
    const [y, m, d] = date.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d));
  }
  function weekdayIndex(date) {
    const wd = dateObj(date).getUTCDay(); // Sun=0
    return (wd + 6) % 7; // Mon=0
  }
  function dayFormat(date) {
    const [y, m, d] = date.split('-').map(Number);
    return `${monthNames[m - 1]} ${d}, ${y}`;
  }
  function shiftDate(date, delta) {
    const x = dateObj(date);
    x.setUTCDate(x.getUTCDate() + delta);
    return x.toISOString().slice(0, 10);
  }
  function groupBadge(key) {
    const g = (DATA.meta.groups || []).find((x) => x.key === key);
    const label = g ? g.label : key;
    return `<span class="badge ${esc(key)}">${esc(label)}</span>`;
  }
  function groupColor(key) {
    const g = (DATA.meta.groups || []).find((x) => x.key === key);
    return g ? g.color : '#94a3b8';
  }
  function userLink(u) {
    if (!u) return '—';
    const name = u.username || u;
    if (u.url) return `<a href="${esc(u.url)}" target="_blank" rel="noopener">${esc(name)}</a>`;
    return `<span>${esc(name)}</span>`;
  }
  function wikiLink(title, url) {
    if (!title) return '—';
    if (url) return `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(title)}</a>`;
    return esc(title);
  }

  function statCard(label, value, hint = '', cls = '', tooltip = '') {
    const tip = tooltip || hint || label;
    return `<div class="stat ${cls}" title="${esc(tip)}">
      <div class="label">${esc(label)} <span class="help" title="${esc(tip)}">?</span></div>
      <div class="value">${value}</div>
      ${hint ? `<div class="hint">${esc(hint)}</div>` : ''}
    </div>`;
  }
  function statGrid(cards) {
    return `<div class="stats">${cards.join('')}</div>`;
  }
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
  function chartGrid(content, cols = 2) {
    return `<div class="grid grid-${cols}">${content}</div>`;
  }
  function tableBox(headers, rows, opts = {}) {
    if (!rows || !rows.length) return `<div class="empty">No data.</div>`;
    const th = headers.map((h) => `<th${typeof h === 'object' && h.num ? ' class="num"' : ''}>${esc(typeof h === 'object' ? h.label : h)}</th>`).join('');
    const body = rows.map((r) => `<tr>${r.map((c) => `<td${typeof c === 'object' && c.num ? ' class="num"' : ''}>${typeof c === 'object' ? c.html : c}</td>`).join('')}</tr>`).join('');
    return `<div class="table-wrap"><table class="${opts.cls || ''}"><thead><tr>${th}</tr></thead><tbody>${body}</tbody></table></div>`;
  }
  function h(num) { return { num: true, html: num }; }
  function c(html) { return { html }; }

  /* ---------- charts ---------- */
  function barChart(items, opts = {}) {
    const fmtFn = opts.fmtFn || compact;
    const max = Math.max(1, ...items.map((i) => Math.abs(Number(i.value) || 0)));
    const bars = items.map((it) => {
      const val = Number(it.value) || 0;
      const h = val > 0 ? Math.max(3, Math.round((Math.abs(val) / max) * 100)) : 0;
      const tag = it.link ? 'a' : 'div';
      const href = it.link ? ` href="${esc(it.link)}"` : '';
      const cls = it.cls || opts.cls || '';
      return `<${tag}${href} class="bar-col" title="${esc(it.title || `${it.label}: ${fmt2(val)}`)}">
        <span class="bar-val">${esc(it.display !== undefined ? it.display : fmtFn(val))}</span>
        <span class="bar-track"><span class="bar-fill ${cls}" style="height:${h}%"></span></span>
        <span class="bar-name">${esc(it.label)}</span>
      </${tag}>`;
    }).join('');
    return `<div class="chart ${opts.days ? 'bars-days' : ''}"><div class="bars">${bars}</div></div>`;
  }
  function barBox(title, sub, items, opts = {}) {
    return chartCard(title, sub, barChart(items, opts));
  }
  function histogramBox(title, sub, labels, counts, opts = {}) {
    const items = labels.map((label, i) => ({ label, value: counts[i] || 0 }));
    return barBox(title, sub || '', items, opts);
  }
  function horizontalBars(items, opts = {}) {
    const max = Math.max(1, ...items.map((i) => Math.abs(Number(i.value) || 0)));
    const rows = items.map((it) => {
      const val = Number(it.value) || 0;
      const w = val > 0 ? Math.max(2, Math.round((Math.abs(val) / max) * 100)) : 0;
      const color = it.color || opts.color || 'linear-gradient(90deg, var(--blue), var(--teal))';
      const label = it.link ? `<a class="hbar-label" href="${esc(it.link)}">${esc(it.label)}</a>` : `<span class="hbar-label" title="${esc(it.label)}">${esc(it.label)}</span>`;
      return `<div class="hbar-row" title="${esc(it.title || `${it.label}: ${fmt2(val)}`)}">
        ${label}
        <div class="hbar-track"><div class="hbar-fill" style="width:${w}%;background:${color}"></div></div>
        <div class="hbar-val">${esc(it.display !== undefined ? it.display : compact(val))}</div>
      </div>`;
    }).join('');
    return `<div class="hbar-list">${rows}</div>`;
  }
  function horizontalBox(title, sub, items, opts = {}) {
    return chartCard(title, sub, horizontalBars(items, opts));
  }

  function lineChart(series, labels, opts = {}) {
    const W = opts.width || 760, H = opts.height || 250;
    const padL = 54, padR = 16, padT = 16, padB = 34;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const allVals = series.flatMap((s) => s.values.map((v) => Number(v) || 0));
    const rawMax = Math.max(1, ...allVals);
    const niceMax = (() => {
      const exp = Math.pow(10, Math.floor(Math.log10(rawMax)));
      const f = rawMax / exp;
      let nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
      return nf * exp;
    })();
    const max = niceMax;
    const n = labels.length;
    const x = (i) => n <= 1 ? padL + plotW / 2 : padL + (i / (n - 1)) * plotW;
    const y = (v) => padT + plotH - (Math.min(max, Math.max(0, v)) / max) * plotH;
    const gridLines = [];
    for (let i = 0; i <= 4; i++) {
      const yy = padT + (plotH / 4) * i;
      const val = max * (1 - i / 4);
      gridLines.push(`<line class="lc-grid" x1="${padL}" y1="${yy}" x2="${W - padR}" y2="${yy}" />`);
      gridLines.push(`<text class="lc-axis" x="${padL - 8}" y="${yy + 4}" text-anchor="end">${esc(opts.fmtY ? opts.fmtY(val) : compact(val))}</text>`);
    }
    const step = Math.max(1, Math.ceil(n / (opts.maxLabels || 12)));
    const xLabels = labels.map((lbl, i) => {
      if (i % step !== 0 && i !== n - 1) return '';
      return `<text class="lc-axis" x="${x(i)}" y="${H - 10}" text-anchor="middle">${esc(lbl)}</text>`;
    }).join('');
    const paths = series.map((s, si) => {
      const color = s.color || ['#f5c451', '#2dd4bf', '#60a5fa', '#a78bfa', '#f472b6', '#fb923c', '#34d399', '#fb7185'][si % 8];
      const pts = s.values.map((v, i) => ({ x: x(i), y: y(Number(v) || 0), v: Number(v) || 0 }));
      const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
      const fill = s.fill && pts.length ? `<path d="${d} L${pts[pts.length - 1].x.toFixed(1)},${padT + plotH} L${pts[0].x.toFixed(1)},${padT + plotH} Z" fill="${color}" opacity="0.10" />` : '';
      const dots = opts.dots === false ? '' : pts.map((p, i) => `<circle class="lc-dot" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3" fill="${color}"><title>${esc(s.name)} — ${esc(labels[i])}: ${esc(fmt2(p.v))}</title></circle>`).join('');
      return `${fill}<path class="lc-line" d="${d}" stroke="${color}" />${dots}`;
    }).join('');
    const legend = series.map((s, si) => {
      const color = s.color || ['#f5c451', '#2dd4bf', '#60a5fa', '#a78bfa', '#f472b6', '#fb923c', '#34d399', '#fb7185'][si % 8];
      return `<span><span class="legend-dot" style="background:${color}"></span>${esc(s.name)}</span>`;
    }).join('');
    return `<div class="line-chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.aria || 'line chart')}">
      ${gridLines.join('')}
      ${xLabels}
      ${paths}
    </svg></div>${legend ? `<div class="legend">${legend}</div>` : ''}`;
  }
  function lineBox(title, sub, series, labels, opts = {}) {
    return chartCard(title, sub, lineChart(series, labels, opts));
  }

  function heatmap(matrix, rowLabels, colLabels, opts = {}) {
    const all = matrix.flat().map((v) => Number(v) || 0);
    const max = Math.max(1, ...all);
    const cols = colLabels.length;
    const cellW = opts.cellW || 18;
    const rowH = opts.rowH || 16;
    const labelW = opts.labelW || 54;
    const style = `grid-template-columns:${labelW}px repeat(${cols}, ${cellW}px);gap:2px;`;
    let html = `<div class="heat-wrap"><div class="heatmap" style="${style}">`;
    html += `<div></div>` + colLabels.map((c, i) => `<div class="hm-axis">${esc(c)}</div>`).join('');
    matrix.forEach((row, ri) => {
      html += `<div class="hm-label">${esc(rowLabels[ri] || '')}</div>`;
      row.forEach((v, ci) => {
        const val = Number(v) || 0;
        const ratio = val > 0 ? Math.min(1, Math.pow(val / max, 0.55)) : 0;
        const bg = val > 0 ? `rgba(45,212,191,${(0.10 + ratio * 0.85).toFixed(2)})` : 'rgba(148,163,184,.07)';
        html += `<div class="hm-cell" style="height:${rowH}px;background:${bg}" title="${esc((rowLabels[ri] || '') + ' · ' + (colLabels[ci] || '') + ': ' + fmt(val) + ' edits')}"></div>`;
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

  function glossary() {
    const defs = DATA.meta.definitions || {};
    const titles = {
      edits: 'Article edits', pages: 'Articles edited', creations: 'New pages created', added: 'Bytes added',
      net: 'Net bytes', avg_revision_size: 'Average revision size', avg_bytes_added_per_edit: 'Bytes added per edit',
      avg_edits_per_active_user: 'Edits per active user', creations_per_edit: 'New pages per edit',
      active_users: 'Active users', active_days: 'Active days', active_hours: 'Active hours',
      edits_per_active_hour: 'Edits per active hour', creation_gap: 'Creation gap', group_tiers: 'User groups / tiers',
      autoconfirmed: 'Autoconfirmed approximation', distributions: 'User distributions', timezone: 'Timezone'
    };
    const cards = Object.entries(defs).map(([k, v]) => `<div class="def-card"><b>${esc(titles[k] || k)}</b><p>${esc(v)}</p></div>`).join('');
    return section('Glossary — what each number means', 'Definitions used consistently across every page. All core metrics are namespace 0 (articles) only. The <a href="#top">back to top</a> link works too.', `<div class="glossary">${cards}</div>`, 'glossary');
  }
  function footer() {
    const m = DATA.meta;
    const botState = m.bots_included ? 'bots included' : 'bots excluded (default)';
    return `<div><b>${esc(m.wiki_name || m.wiki)} 2026 Analytics</b> · generated ${esc(m.generated_at)} · UTC · namespace 0 (articles) · <b>${botState}</b></div>
      <div>Source: ${esc(m.source.database)} analytics replica via Toolforge (${esc(m.source.tool)}) · static HTML/JSON</div>`;
  }

  function hero(title, subtitle, eyebrow, pills = []) {
    return `<header class="hero" id="top">
      <div class="eyebrow">${eyebrow || 'Ukrainian Wikipedia · 2026'}</div>
      <h1>${title}</h1>
      <p class="subtitle">${subtitle || ''}</p>
      ${pills.length ? `<div class="pills">${pills.map((p) => `<span class="pill">${p}</span>`).join('')}</div>` : ''}
    </header>`;
  }

  function groupBadgeLink(g) {
    return `<span class="badge ${esc(g.key)}" title="${esc(g.label)}">${esc(g.label)}</span>`;
  }

  /* ---------- month nav ---------- */
  function renderMonthNav(activeYm = '') {
    const el = $('#navdays');
    if (!el) return;
    const months = DATA.meta.months || [];
    let html = `<a href="index.html" title="Year at a glance">Overview</a><a href="all.html"${activeYm === 'all' ? ' class="current"' : ''} title="Full-year analysis">Full year</a>`;
    months.forEach((ym) => {
      html += `<a href="month-${ym}.html"${ym === activeYm ? ' class="current"' : ''}>${monthShortLabel(ym)}</a>`;
    });
    html += `<a href="groups.html" title="User groups">User groups</a><a href="top-2026.html" title="Top editors 2026">Top editors</a>`;
    el.innerHTML = html;
  }
  function monthPills(ym = null) {
    const m = DATA.meta;
    return [
      (ym && ym !== 'all') ? `${monthLabel(ym)}` : `Jan–Dec ${m.year} (${m.days_covered} days loaded)`,
      'UTC timezone', 'Namespace 0 (articles) only',
      m.bots_included ? 'Bots included' : 'Bots excluded (default)',
      `Scope: ${esc(m.wiki)}`, `Latest data: ${esc(m.latest_date || '')}`
    ];
  }

  /* ---------- reusable tables ---------- */
  function groupTable(groups, opts = {}) {
    const rows = groups.map((g) => [
      `<span class="badge ${esc(g.key)}">${esc(g.label)}</span>`,
      h(fmt(g.users)),
      h(fmt(g.edits)),
      h(fmt1(g.avg_edits_per_user)),
      h(fmt1(g.avg_pages_per_user)),
      h(fmt1(g.avg_articles_created_per_user)),
      h(fmt1(g.avg_added_per_user)),
      h(fmt1(g.avg_active_days_per_user)),
      h(fmt1(g.avg_active_hours_per_user)),
      h(fmt1(g.avg_bytes_added_per_edit)),
      h(fmt1(g.avg_revision_size)),
      h(pct(g.edits_share, 1)),
      h(fmt1(g.edits_per_active_day)),
      h(fmt1(g.edits_per_active_hour))
    ]);
    return tableBox([
      'Group', { label: 'Users', num: true }, { label: 'Edits', num: true },
      { label: 'Avg edits/user', num: true }, { label: 'Avg articles edited/user', num: true },
      { label: 'Avg articles created/user', num: true }, { label: 'Avg bytes added/user', num: true },
      { label: 'Avg active days/user', num: true }, { label: 'Avg active hours/user', num: true },
      { label: 'Avg bytes/edit', num: true }, { label: 'Avg article size (B)', num: true },
      { label: 'Share of edits', num: true }, { label: 'Edits/active day', num: true },
      { label: 'Edits/active hour', num: true }
    ], rows);
  }

  function groupGapTable(groups) {
    const rows = groups.map((g) => {
      const s = g.gap_stats || {};
      return [
        `<span class="badge ${esc(g.key)}">${esc(g.label)}</span>`,
        h(fmt(g.nonredirect_creations)),
        h(fmt(s.gap_count || 0)),
        h(fmt1(s.avg_gap_minutes || 0)),
        h(fmt1(s.median_gap_minutes || 0)),
        h(fmt1(s.p90_gap_minutes || 0)),
        h(fmt1(s.avg_same_day_gap_minutes || 0)),
        h(fmt1(s.median_same_day_gap_minutes || 0)),
        h(fmt1(s.avg_user_gap_minutes || 0))
      ];
    });
    return tableBox([
      'Group', { label: 'Articles created', num: true }, { label: 'Gaps counted', num: true },
      { label: 'Avg gap (min)', num: true }, { label: 'Median gap (min)', num: true },
      { label: 'P90 gap (min)', num: true }, { label: 'Avg same-day gap (min)', num: true },
      { label: 'Median same-day gap (min)', num: true }, { label: 'Avg per-user gap (min)', num: true }
    ], rows);
  }

  function topUsersTable(list, opts = {}) {
    if (!list || !list.length) return `<div class="empty">No users for this metric.</div>`;
    const rows = list.map((u) => [
      `<span class="rank">${u.rank}</span>`,
      `${userLink(u)}${u.months_active ? ` <span class="muted small">(${u.months_active} mo)</span>` : ''}`,
      groupBadge(u.group),
      h(fmt(u.edits)),
      h(fmt(u.pages)),
      h(fmt(u.creations)),
      h(fmt(u.creations_all !== undefined ? u.creations_all : u.creations)),
      h(`${fmt(u.added)} <span class="muted small">(${bytes(u.added)})</span>`),
      h(`${u.net >= 0 ? '+' : ''}${fmt(u.net)}`),
      h(fmt1(u.avg_revision_size)),
      h(fmt(u.active_days)),
      h(fmt1(u.active_hours)),
      h(u.gap_count ? `${fmt1(u.avg_gap_minutes)} <span class="muted small">(${fmt(u.gap_count)} gaps)</span>` : '—')
    ]);
    return tableBox([
      '#', 'User', 'Group', { label: 'Edits', num: true }, { label: 'Articles edited', num: true },
      { label: 'Articles created', num: true }, { label: 'New pages (incl. redirects)', num: true },
      { label: 'Bytes added', num: true }, { label: 'Net bytes', num: true },
      { label: 'Avg article size (B)', num: true }, { label: 'Active days', num: true },
      { label: 'Active hours', num: true }, { label: 'Avg creation gap (min)', num: true }
    ], rows, opts);
  }

  function topUserBarBox(title, sub, list, field = 'edits', fmtFn = compact) {
    const items = list.map((u) => ({
      label: u.username,
      value: u[field],
      display: fmtFn(u[field]),
      title: `${u.username} — ${fmt(u[field])}`
    }));
    return barBox(title, sub, items, { fmtFn });
  }

  /* ---------- INDEX ---------- */
  function renderIndex() {
    const y = DATA.year, s = y.summary;
    const nr = s.non_redirect_creations !== undefined ? s.non_redirect_creations : s.creations;
    const cards = [
      statCard('Namespace 0 edits', fmt(s.edits), `${fmt(y.summary.days)} days loaded`, 'gold', 'All revisions in article namespace 0 during 2026 UTC.'),
      statCard('Articles created', fmt(nr), 'non-redirect new articles', 'teal', 'Namespace 0 pages created with rev_parent_id=0 and page_is_redirect=0.'),
      statCard('New pages incl. redirects', fmt(s.creations), `${fmt((s.creations || 0) - nr)} redirects`, 'blue', 'All namespace 0 page creations, including redirect pages.'),
      statCard('Bytes added', bytes(s.added), `${fmt(s.added)} bytes`, 'purple', 'Sum of positive byte differences for namespace 0 edits.'),
      statCard('Net bytes', bytes(s.net), `${s.net >= 0 ? '+' : ''}${fmt(s.net)} bytes`, s.net >= 0 ? 'green' : 'red'),
      statCard('Active users', fmt(s.active_users), 'distinct editors', 'gold', 'Distinct actors with at least one namespace 0 edit in 2026.'),
      statCard('Avg edits / editor', fmt1(s.avg_edits_per_active_user), 'namespace 0', 'teal', 'Total namespace 0 edits divided by distinct active users.'),
      statCard('Avg articles created / editor', fmt2(s.active_users ? nr / s.active_users : 0), 'non-redirect', 'blue', 'Non-redirect created articles divided by active users.'),
      statCard('Avg bytes added / editor', bytes(s.avg_bytes_added_per_active_user), fmt(s.avg_bytes_added_per_active_user) + ' B', 'purple'),
      statCard('Avg article size', fmt1(s.avg_revision_size) + ' B', 'mean rev_len after edit', 'teal'),
      statCard('Avg creation gap', fmt1(s.creation_gap_avg_minutes) + ' min', 'between new articles', 'pink', 'Mean gap between consecutive non-redirect article creations by the same user.'),
      statCard('Median creation gap', fmt1(s.creation_gap_median_minutes) + ' min', 'across all gaps', 'orange')
    ];
    const months = y.months || [];
    const labels = months.map((m) => monthShortLabel(m.month));
    const lineCharts = chartGrid([
      lineBox('Monthly edits', 'namespace 0', [{ name: 'Edits', values: months.map((m) => m.edits), color: '#f5c451', fill: true }], labels, { aria: 'monthly edits' }),
      lineBox('Monthly articles created', 'non-redirect new articles', [{ name: 'Articles created', values: months.map((m) => m.nonredirect_creations || 0), color: '#2dd4bf', fill: true }], labels, { aria: 'monthly articles created' }),
      lineBox('Monthly bytes added', 'positive bytes in namespace 0', [{ name: 'Bytes added', values: months.map((m) => m.added), color: '#60a5fa', fill: true }], labels, { fmtY: (v) => bytes(v), aria: 'monthly bytes added' }),
      lineBox('Monthly active users', 'distinct actors', [{ name: 'Active users', values: months.map((m) => m.active_users), color: '#a78bfa', fill: true }], labels, { aria: 'monthly active users' })
    ], 2);
    const monthRows = months.map((m) => [
      `<a href="month-${m.month}.html">${esc(m.label)}</a>`,
      h(fmt(m.edits)),
      h(fmt(m.nonredirect_creations || 0)),
      h(fmt(m.creations)),
      h(fmt(m.added)),
      h(fmt(m.active_users)),
      h(fmt1(m.avg_edits_per_active_user)),
      h(fmt1(m.avg_bytes_added_per_edit)),
      h(fmt1(m.avg_revision_size)),
      h(fmt1(m.creation_gap_avg_minutes)),
      c(`<a href="top-${m.month}.html">Top 10 →</a>`)
    ]);
    const monthTable = tableBox([
      'Month', { label: 'Edits', num: true }, { label: 'Articles created', num: true },
      { label: 'New pages', num: true }, { label: 'Bytes added', num: true },
      { label: 'Active users', num: true }, { label: 'Avg edits/user', num: true },
      { label: 'Avg bytes/edit', num: true }, { label: 'Avg article size (B)', num: true },
      { label: 'Avg creation gap (min)', num: true }, { label: 'Top users', num: true }
    ], monthRows);
    const groupTableHtml = groupTable(y.groups);
    const groupCharts = chartGrid([
      horizontalBox('Group averages — edits per user', 'mean edits per active user in group', y.groups.map((g) => ({ label: g.label, value: g.avg_edits_per_user, display: fmt1(g.avg_edits_per_user), color: g.color }))),
      horizontalBox('Group averages — articles created per user', 'non-redirect new articles per active user', y.groups.map((g) => ({ label: g.label, value: g.avg_articles_created_per_user, display: fmt1(g.avg_articles_created_per_user), color: g.color }))),
      horizontalBox('Group averages — bytes added per user', 'positive bytes per active user', y.groups.map((g) => ({ label: g.label, value: g.avg_added_per_user, display: bytes(g.avg_added_per_user), color: g.color }))),
      horizontalBox('Share of all namespace 0 edits', 'percentage of total edits', y.groups.map((g) => ({ label: g.label, value: g.edits_share, display: pct(g.edits_share, 1), color: g.color })))
    ], 2);
    const ty = DATA.top_users['2026'] || {};
    const topEdits = topUsersTable((ty.by_edits || []).slice(0, 5));
    const topCre = topUsersTable((ty.by_creations || []).slice(0, 5));
    const monthCards = months.map((m) => `<a class="month-card" href="month-${m.month}.html">
      <div class="m-name">${esc(m.label)}</div>
      <div class="m-line"><span>Edits</span><b>${fmt(m.edits)}</b></div>
      <div class="m-line"><span>Articles created</span><b>${fmt(m.nonredirect_creations || 0)}</b></div>
      <div class="m-line"><span>Bytes added</span><b>${bytes(m.added)}</b></div>
      <div class="m-links"><span>Month page →</span><span>Top 10 →</span></div>
    </a>`).join('');
    return hero(
      'Ukrainian Wikipedia — 2026 Edit &amp; Article Analytics',
      `Full-year 2026 analysis of edits, new articles, bytes, editor groups, activity distributions and monthly top-10 users on <b>Ukrainian Wikipedia (ukwiki)</b>. All core statistics use <b>namespace 0 (articles) only</b> and <b>UTC</b>.`,
      'Ukrainian Wikipedia · 2026 Analytics',
      monthPills()
    ) + [
      section('Year at a glance', `2026 year-to-date through ${esc(s.last_date || '')} · ${fmt(s.days)} days · namespace 0 only`, statGrid(cards), 'overview'),
      section('Monthly trends', 'Hover a point for exact values. Click a month link below to open that month.', lineCharts, 'trends'),
      section('Monthly summary', 'Click a month to see its full breakdown, charts, distributions and daily pages.', monthTable, 'months'),
      section('User groups — yearly averages', 'Users are assigned to one primary tier (highest role), so averages do not double-count multi-rights accounts. <a href="groups.html">Open full groups analysis →</a>', groupTableHtml + `<div class="mt14">${groupCharts}</div>`, 'groups'),
      section('Top users of 2026 — preview', 'Full top-10 tables by edits, articles created, bytes and active days are on the <a href="top-2026.html">yearly top users page</a>.', chartGrid(`
        ${chartCard('Top 5 by edits', 'preview', topEdits)}
        ${chartCard('Top 5 by articles created', 'non-redirect', topCre)}
      `, 1), 'top'),
      section('Browse every month', 'Each month has its own page plus a separate top-10 users page and daily pages for every day.', `<div class="month-grid">${monthCards}</div>`, 'browse'),
      section('Explore', '', `<div class="link-list">
        <a href="all.html">All-year analysis →</a>
        <a href="groups.html">User groups analysis →</a>
        <a href="top-2026.html">Yearly top 10 users →</a>
        <a href="all.html#distributions">Distributions →</a>
        <a href="all.html#activity">Activity rhythm →</a>
        <a href="all.html#namespaces">Namespace breakdown →</a>
      </div>`, 'explore'),
      glossary()
    ].join('');
  }

  /* ---------- ALL YEAR ---------- */
  function renderAll() {
    const y = DATA.year, s = y.summary;
    const months = y.months || [];
    const labels = months.map((m) => monthShortLabel(m.month));
    const nr = s.non_redirect_creations !== undefined ? s.non_redirect_creations : s.creations;
    const cards = [
      statCard('Namespace 0 edits', fmt(s.edits), 'all 2026 article revisions', 'gold'),
      statCard('Articles created', fmt(nr), 'non-redirect new articles', 'teal'),
      statCard('New pages incl. redirects', fmt(s.creations), `${fmt(s.creations - nr)} redirects`, 'blue'),
      statCard('Bytes added', bytes(s.added), fmt(s.added) + ' bytes', 'purple'),
      statCard('Net bytes', bytes(s.net), (s.net >= 0 ? '+' : '') + fmt(s.net), s.net >= 0 ? 'green' : 'red'),
      statCard('Active users', fmt(s.active_users), 'distinct actors in 2026', 'gold'),
      statCard('Avg edits / editor', fmt1(s.avg_edits_per_active_user), 'namespace 0', 'teal'),
      statCard('Avg articles created / editor', fmt2(s.active_users ? nr / s.active_users : 0), 'non-redirect', 'blue'),
      statCard('Avg bytes added / editor', bytes(s.avg_bytes_added_per_active_user), fmt(s.avg_bytes_added_per_active_user) + ' B', 'purple'),
      statCard('Avg article size', fmt1(s.avg_revision_size) + ' B', 'mean rev_len after edit', 'teal'),
      statCard('Avg creation gap', fmt1(s.creation_gap_avg_minutes) + ' min', 'between consecutive new articles', 'pink'),
      statCard('Median creation gap', fmt1(s.creation_gap_median_minutes) + ' min', 'across all creation gaps', 'orange')
    ];
    const trendCharts = chartGrid([
      lineBox('Monthly edits', '', [{ name: 'Edits', values: months.map((m) => m.edits), color: '#f5c451', fill: true }], labels, { aria: 'monthly edits' }),
      lineBox('Monthly articles created', 'non-redirect', [{ name: 'Articles created', values: months.map((m) => m.nonredirect_creations || 0), color: '#2dd4bf', fill: true }], labels),
      lineBox('Monthly new pages', 'including redirects', [{ name: 'New pages', values: months.map((m) => m.creations), color: '#60a5fa', fill: true }], labels),
      lineBox('Monthly bytes added', '', [{ name: 'Bytes added', values: months.map((m) => m.added), color: '#a78bfa', fill: true }], labels, { fmtY: (v) => bytes(v) }),
      lineBox('Monthly active users', 'distinct actors', [{ name: 'Active users', values: months.map((m) => m.active_users), color: '#f472b6', fill: true }], labels),
      lineBox('Average bytes added per edit', '', [{ name: 'Bytes/edit', values: months.map((m) => m.avg_bytes_added_per_edit), color: '#fb923c', fill: true }], labels, { fmtY: (v) => fmt1(v) }),
      lineBox('Average article size after edit', 'bytes', [{ name: 'Avg article size', values: months.map((m) => m.avg_revision_size), color: '#34d399', fill: true }], labels, { fmtY: (v) => compact(v) }),
      lineBox('Average creation gap', 'minutes between articles', [{ name: 'Avg gap (min)', values: months.map((m) => m.creation_gap_avg_minutes), color: '#fb7185', fill: true }], labels, { fmtY: (v) => fmt1(v) })
    ], 2);
    // cumulative
    let ce = 0, cc = 0;
    const cumEdits = months.map((m) => (ce += m.edits));
    const cumCre = months.map((m) => (cc += (m.nonredirect_creations || 0)));
    const cumulativeCharts = chartGrid([
      lineBox('Cumulative edits through 2026', '', [{ name: 'Cumulative edits', values: cumEdits, color: '#f5c451', fill: true }], labels),
      lineBox('Cumulative articles created', 'non-redirect', [{ name: 'Cumulative articles created', values: cumCre, color: '#2dd4bf', fill: true }], labels)
    ], 2);
    const monthRows = months.map((m) => [
      `<a href="month-${m.month}.html">${esc(m.label)}</a>`,
      h(fmt(m.edits)),
      h(fmt(m.nonredirect_creations || 0)),
      h(fmt(m.creations)),
      h(fmt(m.added)),
      h(fmt(m.net)),
      h(fmt(m.active_users)),
      h(fmt1(m.avg_edits_per_active_user)),
      h(fmt1(m.avg_bytes_added_per_edit)),
      h(fmt1(m.avg_revision_size)),
      h(fmt1(m.creation_gap_avg_minutes)),
      c(`<a href="top-${m.month}.html">Top 10 →</a>`)
    ]);
    const monthTable = tableBox([
      'Month', { label: 'Edits', num: true }, { label: 'Articles created', num: true },
      { label: 'New pages', num: true }, { label: 'Bytes added', num: true },
      { label: 'Net bytes', num: true }, { label: 'Active users', num: true },
      { label: 'Avg edits/user', num: true }, { label: 'Avg bytes/edit', num: true },
      { label: 'Avg article size (B)', num: true }, { label: 'Avg creation gap (min)', num: true },
      { label: 'Top users', num: true }
    ], monthRows);
    const groupsSection = groupTable(y.groups) + `<div class="mt14">${chartGrid([
      horizontalBox('Average edits per user', 'by group', y.groups.map((g) => ({ label: g.label, value: g.avg_edits_per_user, display: fmt1(g.avg_edits_per_user), color: g.color }))),
      horizontalBox('Average articles created per user', 'non-redirect', y.groups.map((g) => ({ label: g.label, value: g.avg_articles_created_per_user, display: fmt1(g.avg_articles_created_per_user), color: g.color }))),
      horizontalBox('Average bytes added per user', '', y.groups.map((g) => ({ label: g.label, value: g.avg_added_per_user, display: bytes(g.avg_added_per_user), color: g.color }))),
      horizontalBox('Share of edits', '', y.groups.map((g) => ({ label: g.label, value: g.edits_share, display: pct(g.edits_share, 1), color: g.color }))),
      horizontalBox('Average active days per user', '', y.groups.map((g) => ({ label: g.label, value: g.avg_active_days_per_user, display: fmt1(g.avg_active_days_per_user), color: g.color }))),
      horizontalBox('Average article size after edits', 'bytes', y.groups.map((g) => ({ label: g.label, value: g.avg_revision_size, display: fmt1(g.avg_revision_size), color: g.color })))
    ], 2)}</div>` + `<div class="mt14">${chartCard('Average creation gap by group', 'non-redirect new articles', groupGapTable(y.groups))}</div>`;

    const labelsEdit = DATA.meta.labels.edit_hist;
    const labelsSize = DATA.meta.labels.size_hist;
    const labelsGap = DATA.meta.labels.gap_hist;
    const distSection = chartGrid([
      histogramBox('Edit-size distribution', 'byte delta per namespace 0 edit', labelsEdit, y.edit_hist),
      histogramBox('Article-size distribution', 'page length after namespace 0 edits', labelsSize, y.size_hist),
      histogramBox('New-article size distribution', 'non-redirect created articles', labelsSize, y.creation_stats.size_hist),
      histogramBox('Creation-gap distribution', 'minutes between non-redirect article creations', labelsGap, y.gap_hist)
    ], 2) + `<div class="mt14">${statGrid([
      statCard('Articles created (non-redirect)', fmt(y.creation_stats.nonredirect_creations), 'in 2026', 'teal'),
      statCard('New pages incl. redirects', fmt(y.creation_stats.creations), `${fmt(y.creation_stats.redirect_creations || 0)} redirects`, 'blue'),
      statCard('Creation gap gaps counted', fmt((y.creation_stats.gap_stats || {}).gap_count || 0), 'consecutive article pairs', 'pink'),
      statCard('Avg same-day gap', fmt1((y.creation_stats.gap_stats || {}).avg_same_day_gap_minutes || 0) + ' min', 'same UTC day only', 'orange'),
      statCard('P90 creation gap', fmt1((y.creation_stats.gap_stats || {}).p90_gap_minutes || 0) + ' min', '90th percentile', 'purple'),
      statCard('Creators of new articles', fmt(y.creation_stats.creators || 0), 'distinct users', 'gold')
    ])}</div>`;

    const hourlyItems = y.hourly.map((v, i) => ({ label: String(i).padStart(2, '0'), value: v }));
    const activitySection = chartGrid([
      barBox('Edits by hour of day (UTC)', 'all 2026 namespace 0 edits', hourlyItems, { fmtFn: compact }),
      heatmapBox('Weekday × hour heatmap', 'UTC; rows Mon–Sun', y.weekday_hour, weekShort, Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'))),
      heatmapBox('Hourly activity by user group', 'UTC hours; rows user groups', DATA.meta.group_order.map((g) => y.group_hourly[g] || Array(24).fill(0)), DATA.meta.group_order.map((g) => { const x = DATA.meta.groups.find((z) => z.key === g); return x ? x.label : g; }), Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'))),
      horizontalBox('Namespace breakdown', 'all namespace 0 core stats use Articles only; other namespaces informational', y.namespace.map((n) => ({ label: n.label, value: n.edits, display: compact(n.edits), color: n.key === 'articles' ? 'linear-gradient(90deg,var(--gold),#d99a25)' : undefined })))
    ], 1);

    const ty = DATA.top_users['2026'] || {};
    const topSection = chartGrid([
      chartCard(DATA.meta.bots_included ? 'Top 10 by edits — all accounts' : 'Top 10 by edits — non-bot accounts', '', topUsersTable(ty.by_edits || [])),
      chartCard('Top 10 by edits — non-bot, non-anonymous', '', topUsersTable(ty.by_edits_nonbot || [])),
      chartCard('Top 10 by articles created', 'non-redirect', topUsersTable(ty.by_creations || [])),
      chartCard('Top 10 by bytes added', '', topUsersTable(ty.by_bytes || [])),
      chartCard('Top 10 by active days', '', topUsersTable(ty.by_active_days || [])),
      chartCard('Top 10 by new pages incl. redirects', '', topUsersTable(ty.by_creations_all || []))
    ], 1) + `<div class="mt14"><a class="back-link" href="top-2026.html">Open yearly top users page →</a></div>`;

    const monthCards = months.map((m) => `<a class="month-card" href="month-${m.month}.html">
      <div class="m-name">${esc(m.label)}</div>
      <div class="m-line"><span>Edits</span><b>${fmt(m.edits)}</b></div>
      <div class="m-line"><span>Articles created</span><b>${fmt(m.nonredirect_creations || 0)}</b></div>
      <div class="m-line"><span>Bytes added</span><b>${bytes(m.added)}</b></div>
    </a>`).join('');

    return hero('2026 Full Year — All Months', 'Complete 2026 analysis of Ukrainian Wikipedia (ukwiki) article namespace: monthly trends, cumulative growth, groups, distributions, activity rhythm, namespaces and top users.', 'All Year · 2026 · UTC', monthPills('all')) + [
      section('Year overview', `${fmt(s.days)} days loaded through ${esc(s.last_date || '')}`, statGrid(cards), 'overview'),
      section('Monthly trends', 'Eight trend charts across all loaded months.', trendCharts, 'trends'),
      section('Cumulative growth', 'Running totals from January through the latest month.', cumulativeCharts, 'cumulative'),
      section('Month-by-month table', '', monthTable, 'months'),
      section('User groups', 'Yearly group table and comparison charts. <a href="groups.html">Open full group distributions →</a>', groupsSection, 'groups'),
      section('Distributions & creation statistics', 'Byte deltas, page sizes, new-article sizes and creation gaps.', distSection, 'distributions'),
      section('Activity rhythm & namespaces', 'Hourly, weekday×hour, group×hour and namespace charts.', activitySection, 'activity'),
      section('Top users of 2026', 'Individual names appear here because top-user leaderboards were requested; group pages use aggregates only.', topSection, 'top'),
      section('Month pages', '', `<div class="month-grid">${monthCards}</div>`, 'browse'),
      glossary()
    ].join('');
  }

  /* ---------- MONTH ---------- */
  function renderMonth(ym) {
    const m = DATA.months[ym];
    if (!m) return `<div class="empty">No data for ${esc(ym)}.</div>`;
    const s = m.summary;
    const days = m.days || [];
    const labels = days.map((d) => d.date.slice(8));
    const cards = [
      statCard('Namespace 0 edits', fmt(s.edits), `${fmt(s.days)} days in month`, 'gold'),
      statCard('Articles created', fmt(s.nonredirect_creations), 'non-redirect new articles', 'teal'),
      statCard('New pages incl. redirects', fmt(s.creations), `${fmt(s.redirect_creations)} redirects (${pct(s.redirect_share, 1)})`, 'blue'),
      statCard('Articles edited', fmt(s.pages), 'distinct pages, month', 'gold'),
      statCard('Bytes added', bytes(s.added), fmt(s.added) + ' bytes', 'purple'),
      statCard('Net bytes', bytes(s.net), (s.net >= 0 ? '+' : '') + fmt(s.net), s.net >= 0 ? 'green' : 'red'),
      statCard('Active users', fmt(s.active_users), 'distinct actors', 'gold'),
      statCard('Avg edits / user', fmt1(s.avg_edits_per_active_user), 'namespace 0', 'teal'),
      statCard('Avg articles edited / user', fmt1(s.pages / (s.active_users || 1)), 'distinct pages per active user', 'blue'),
      statCard('Avg articles created / user', fmt2(s.active_users ? s.nonredirect_creations / s.active_users : 0), 'non-redirect', 'teal'),
      statCard('Avg bytes added / edit', fmt1(s.avg_bytes_added_per_edit) + ' B', 'positive bytes', 'purple'),
      statCard('Avg article size', fmt1(s.avg_revision_size) + ' B', 'mean rev_len after edit', 'blue'),
      statCard('Avg creation gap', fmt1(s.creation_gap_avg_minutes) + ' min', 'between new articles', 'pink'),
      statCard('Median creation gap', fmt1(s.creation_gap_median_minutes) + ' min', 'all gaps', 'orange'),
      statCard('Avg new-article size', fmt1(s.avg_creation_size) + ' B', 'non-redirect creations', 'green'),
      statCard('Creators of new articles', fmt(m.creation_stats.creators || 0), `${fmt1(m.creation_stats.avg_creations_per_creator || 0)} articles/creator`, 'gold')
    ];
    const trendCharts = chartGrid([
      lineBox('Daily edits', '', [{ name: 'Edits', values: days.map((d) => d.edits), color: '#f5c451', fill: true }], labels, { maxLabels: 16 }),
      lineBox('Daily articles created', 'non-redirect', [{ name: 'Articles created', values: days.map((d) => d.nonredirect_creations || 0), color: '#2dd4bf', fill: true }], labels, { maxLabels: 16 }),
      lineBox('Daily bytes added', '', [{ name: 'Bytes added', values: days.map((d) => d.added), color: '#60a5fa', fill: true }], labels, { fmtY: (v) => bytes(v), maxLabels: 16 }),
      lineBox('Daily active users', 'distinct actors', [{ name: 'Active users', values: days.map((d) => d.active_users), color: '#a78bfa', fill: true }], labels, { maxLabels: 16 }),
      lineBox('Daily average bytes per edit', '', [{ name: 'Bytes/edit', values: days.map((d) => d.avg_bytes_added_per_edit), color: '#fb923c', fill: true }], labels, { maxLabels: 16 }),
      lineBox('Daily average article size', 'bytes', [{ name: 'Avg size', values: days.map((d) => d.avg_revision_size), color: '#34d399', fill: true }], labels, { fmtY: (v) => compact(v), maxLabels: 16 }),
      lineBox('Daily creations per edit', 'ratio', [{ name: 'Creations/edit', values: days.map((d) => d.creations_per_edit), color: '#f472b6', fill: true }], labels, { fmtY: (v) => fmt2(v), maxLabels: 16 }),
      lineBox('Daily avg edits per active user', '', [{ name: 'Edits/user', values: days.map((d) => d.avg_edits_per_active_user), color: '#2dd4bf', fill: true }], labels, { maxLabels: 16 })
    ], 2);
    const dailyRows = days.map((d) => [
      `<a href="day-${d.date}.html">${esc(d.date)}</a>`,
      h(fmt(d.edits)),
      h(fmt(d.nonredirect_creations || 0)),
      h(fmt(d.creations)),
      h(fmt(d.added)),
      h(fmt(d.active_users)),
      h(fmt1(d.avg_edits_per_active_user)),
      h(fmt1(d.avg_bytes_added_per_edit)),
      h(fmt1(d.avg_revision_size)),
      h(fmt1(d.avg_creation_size || 0)),
      c(`<a href="day-${d.date}.html">Day →</a>`)
    ]);
    const dailyTable = tableBox([
      'Day', { label: 'Edits', num: true }, { label: 'Articles created', num: true },
      { label: 'New pages', num: true }, { label: 'Bytes added', num: true },
      { label: 'Active users', num: true }, { label: 'Avg edits/user', num: true },
      { label: 'Avg bytes/edit', num: true }, { label: 'Avg article size (B)', num: true },
      { label: 'Avg new article (B)', num: true }, { label: 'Page', num: true }
    ], dailyRows);
    const groupsHtml = groupTable(m.groups) + `<div class="mt14">${chartGrid([
      horizontalBox('Avg edits per user by group', monthLabel(ym), m.groups.map((g) => ({ label: g.label, value: g.avg_edits_per_user, display: fmt1(g.avg_edits_per_user), color: g.color }))),
      horizontalBox('Avg articles created per user by group', 'non-redirect', m.groups.map((g) => ({ label: g.label, value: g.avg_articles_created_per_user, display: fmt1(g.avg_articles_created_per_user), color: g.color }))),
      horizontalBox('Avg bytes added per user by group', '', m.groups.map((g) => ({ label: g.label, value: g.avg_added_per_user, display: bytes(g.avg_added_per_user), color: g.color }))),
      horizontalBox('Share of edits by group', '', m.groups.map((g) => ({ label: g.label, value: g.edits_share, display: pct(g.edits_share, 1), color: g.color })))
    ], 2)}</div><div class="mt14">${chartCard('Creation gap by group', 'non-redirect articles', groupGapTable(m.groups))}</div>`;
    const labelsEdit = DATA.meta.labels.edit_hist;
    const labelsSize = DATA.meta.labels.size_hist;
    const labelsGap = DATA.meta.labels.gap_hist;
    const cs = m.creation_stats || {};
    const gs = cs.gap_stats || {};
    const distHtml = chartGrid([
      histogramBox('Edit-size distribution', 'byte delta per edit', labelsEdit, m.edit_hist),
      histogramBox('Article-size distribution', 'page length after edits', labelsSize, m.size_hist),
      histogramBox('New-article size distribution', 'non-redirect creations', labelsSize, m.creation_size_hist),
      histogramBox('Creation-gap distribution', 'minutes between creations', labelsGap, m.gap_hist)
    ], 2) + `<div class="mt14">${statGrid([
      statCard('Gaps counted', fmt(gs.gap_count || 0), 'consecutive pairs', 'pink'),
      statCard('Avg gap', fmt1(gs.avg_gap_minutes || 0) + ' min', 'all gaps', 'pink'),
      statCard('Median gap', fmt1(gs.median_gap_minutes || 0) + ' min', 'all gaps', 'orange'),
      statCard('P90 gap', fmt1(gs.p90_gap_minutes || 0) + ' min', '90th percentile', 'purple'),
      statCard('Avg same-day gap', fmt1(gs.avg_same_day_gap_minutes || 0) + ' min', 'same UTC date', 'teal'),
      statCard('Median same-day gap', fmt1(gs.median_same_day_gap_minutes || 0) + ' min', 'same UTC date', 'blue'),
      statCard('Redirect share', pct(s.redirect_share, 1), `${fmt(s.redirect_creations)} of ${fmt(s.creations)} new pages`, 'gold'),
      statCard('Avg creation size', fmt1(s.avg_creation_size) + ' B', 'non-redirect articles', 'green')
    ])}</div>`;
    const topArticlesRows = (m.top_articles || []).map((a, i) => [
      c(`<span class="rank">${i + 1}</span>`),
      wikiLink(a.title, a.url),
      h(fmt(a.edits)),
      h(fmt(a.editors)),
      h(fmt(a.added)),
      h(`${a.net >= 0 ? '+' : ''}${fmt(a.net)}`)
    ]);
    const topArticlesTable = tableBox(['#', 'Article', { label: 'Edits', num: true }, { label: 'Editors', num: true }, { label: 'Bytes added', num: true }, { label: 'Net bytes', num: true }], topArticlesRows);
    const topNewRows = (m.top_new_articles || []).map((a, i) => [
      c(`<span class="rank">${i + 1}</span>`),
      wikiLink(a.title, a.url),
      userLink({ username: a.creator, url: a.creator_url }),
      groupBadge(a.group),
      h(fmt(a.len)),
      c(esc(a.date))
    ]);
    const topNewTable = tableBox(['#', 'New article', 'Creator', 'Group', { label: 'Size (B)', num: true }, 'Created'], topNewRows);
    const dayCards = days.map((d) => `<a class="day-cell" href="day-${d.date}.html">
      <div class="dc-day">${Number(d.date.slice(8))} ${monthShort[Number(d.date.slice(5, 7)) - 1]}</div>
      <div class="dc-sub">${fmt(d.edits)} edits · ${fmt(d.nonredirect_creations || 0)} new</div>
    </a>`).join('');
    const tm = DATA.top_users[ym] || {};
    const previewTopEdits = topUsersTable((tm.by_edits || []).slice(0, 5));
    const previewTopCre = topUsersTable((tm.by_creations || []).slice(0, 5));
    const hourlyItems = (m.hourly || []).map((v, i) => ({ label: String(i).padStart(2, '0'), value: v }));
    const hourCols = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
    const monthHourMatrix = days.map((d) => (m.daily_hourly || {})[d.date] || Array(24).fill(0));
    const activityHtml = chartGrid([
      barBox('Edits by hour of day (UTC)', monthLabel(ym), hourlyItems),
      heatmapBox('Hourly activity by user group', 'rows = groups; columns = UTC hour', DATA.meta.group_order.map((g) => (m.group_hourly || {})[g] || Array(24).fill(0)), DATA.meta.group_order.map((g) => { const x = DATA.meta.groups.find((z) => z.key === g); return x ? x.label : g; }), hourCols),
      heatmapBox('Weekday × hour heatmap', 'rows Mon–Sun', m.weekday_hour, weekShort, hourCols),
      heatmapBox('Day × hour heatmap', 'rows = day of month', monthHourMatrix, days.map((d) => d.date.slice(8)), hourCols)
    ], 1);
    const nsHtml = horizontalBox('Namespace breakdown', 'namespace 0 (Articles) is the core scope; other namespaces informational only', (m.namespace || []).map((n) => ({ label: n.label, value: n.edits, display: compact(n.edits), color: n.key === 'articles' ? 'linear-gradient(90deg,var(--gold),#d99a25)' : undefined })));
    const prevMonth = (() => { const idx = DATA.meta.months.indexOf(ym); return idx > 0 ? DATA.meta.months[idx - 1] : null; })();
    const nextMonth = (() => { const idx = DATA.meta.months.indexOf(ym); return idx >= 0 && idx < DATA.meta.months.length - 1 ? DATA.meta.months[idx + 1] : null; })();
    const monthLinks = `<div class="link-list">${prevMonth ? `<a href="month-${prevMonth}.html">← ${monthLabel(prevMonth)}</a>` : ''}<a href="all.html" title="Full-year analysis">Full year</a><a href="top-${ym}.html">Top 10 users — ${monthLabel(ym)} →</a>${nextMonth ? `<a href="month-${nextMonth}.html">${monthLabel(nextMonth)} →</a>` : ''}</div>`;
    return hero(monthLabel(ym), `Month analysis for Ukrainian Wikipedia namespace 0 articles, UTC, ${esc(s.first_date)} → ${esc(s.last_date)}.`, `Month · ${monthLabel(ym)}`, monthPills(ym)) + monthLinks + [
      section('Month summary', `${fmt(s.days)} days · ${monthLabel(ym)} · UTC`, statGrid(cards), 'overview'),
      section('Daily trends', 'Click any day link in the table or calendar to open its page.', trendCharts, 'trends'),
      section('Daily summary', 'Daily rows with links to standalone day pages.', dailyTable, 'days'),
      section('User groups — monthly averages', 'Exclusive primary tiers; averages per active user in the group.', groupsHtml, 'groups'),
      section('Distributions & creation performance', 'Edit sizes, article sizes, new-article sizes and gaps between creations.', distHtml, 'distributions'),
      section('Top edited articles', 'Top 20 articles by namespace 0 edits in this month.', topArticlesTable, 'top-articles'),
      section('Largest new articles', 'Largest non-redirect articles created this month.', topNewTable, 'top-new'),
      section('Activity rhythm', 'Hourly, group-hourly, weekday and day heatmaps.', activityHtml, 'activity'),
      section('Day pages', 'Every day of the month has its own page.', `<div class="calendar-grid">${dayCards}</div>`, 'calendar'),
      section('Top users preview', `Full leaderboards: <a href="top-${ym}.html">top 10 users of ${monthLabel(ym)} →</a>`, chartGrid(`
        ${chartCard('Top 5 by edits', 'preview', previewTopEdits)}
        ${chartCard('Top 5 by articles created', 'non-redirect', previewTopCre)}
      `, 1), 'top-users'),
      section('Namespace breakdown', '', nsHtml, 'namespaces'),
      glossary()
    ].join('');
  }

  /* ---------- DAY ---------- */
  function renderDay(date) {
    const ym = date.slice(0, 7);
    const m = DATA.months[ym];
    if (!m) return `<div class="empty">No data for ${esc(date)}.</div>`;
    const d = (m.days || []).find((x) => x.date === date);
    if (!d) return `<div class="empty">No data for ${esc(date)}.</div>`;
    const s = m.summary;
    const daysInMonth = m.days.length || 1;
    const monthAvg = {
      edits: s.edits / daysInMonth,
      creations: s.nonredirect_creations / daysInMonth,
      pages: s.pages / daysInMonth,
      added: s.added / daysInMonth,
      active_users: s.active_users / daysInMonth,
      avg_revision_size: s.avg_revision_size,
      avg_bytes_added_per_edit: s.avg_bytes_added_per_edit
    };
    const deltaCard = (label, val, avg, fmtFn = compact, cls = '') => {
      const diff = val - avg;
      const pctDiff = avg ? diff / avg : 0;
      const sign = pctDiff >= 0 ? '+' : '';
      return statCard(label, fmtFn(val), `${sign}${pct(pctDiff, 1)} vs month/day avg (${fmtFn(avg)})`, pctDiff >= 0 ? (cls || 'teal') : 'red');
    };
    const cards = [
      statCard('Namespace 0 edits', fmt(d.edits), 'this UTC day', 'gold'),
      deltaCard('Edits vs month avg', d.edits, monthAvg.edits, compact, 'gold'),
      statCard('Articles created', fmt(d.nonredirect_creations || 0), 'non-redirect new articles', 'teal'),
      statCard('New pages incl. redirects', fmt(d.creations), `${fmt(d.redirect_creations || 0)} redirects`, 'blue'),
      deltaCard('Bytes added vs avg', d.added, monthAvg.added, (v) => bytes(v), 'purple'),
      statCard('Net bytes', bytes(d.net), (d.net >= 0 ? '+' : '') + fmt(d.net), d.net >= 0 ? 'green' : 'red'),
      statCard('Articles edited', fmt(d.pages), 'distinct pages', 'gold'),
      statCard('Active users', fmt(d.active_users), 'distinct actors', 'purple'),
      statCard('Avg edits / active user', fmt1(d.avg_edits_per_active_user), 'namespace 0', 'teal'),
      statCard('Avg bytes added / edit', fmt1(d.avg_bytes_added_per_edit) + ' B', 'positive bytes', 'blue'),
      statCard('Avg article size', fmt1(d.avg_revision_size) + ' B', 'mean rev_len after edit', 'green'),
      statCard('New articles / edit', fmt2(d.creations_per_edit || 0), 'non-redirect vs all creations', 'pink'),
      statCard('Avg new-article size', fmt1(d.avg_creation_size || 0) + ' B', 'non-redirect creations', 'gold'),
      statCard('Creators of new articles', fmt(d.creators || 0), 'distinct creators', 'teal'),
      statCard('Minor edit share', pct(d.minor_share || 0, 1), `${fmt(d.minor)} minor edits`, 'orange')
    ];
    const hcols = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
    const hours = (m.daily_hourly || {})[date] || Array(24).fill(0);
    const hourlyChart = barBox('Edits by UTC hour — ' + date, 'hourly activity for this day', hours.map((v, i) => ({ label: hcols[i], value: v })));
    const dg = (m.daily_groups || {})[date] || {};
    const groupRows = DATA.meta.group_order.map((key) => {
      const g = dg[key] || { edits: 0, creations: 0, added: 0, net: 0 };
      const meta = DATA.meta.groups.find((x) => x.key === key);
      return [
        `<span class="badge ${esc(key)}">${esc(meta ? meta.label : key)}</span>`,
        h(fmt(g.edits)),
        h(pct(d.edits ? g.edits / d.edits : 0, 1)),
        h(fmt(g.creations)),
        h(fmt(g.added)),
        h(`${g.net >= 0 ? '+' : ''}${fmt(g.net)}`)
      ];
    });
    const groupTableHtml = tableBox(['Group', { label: 'Edits', num: true }, { label: 'Edit share', num: true }, { label: 'New pages', num: true }, { label: 'Bytes added', num: true }, { label: 'Net bytes', num: true }], groupRows);
    const groupChartItems = DATA.meta.group_order.map((key) => {
      const g = dg[key] || { edits: 0 };
      const meta = DATA.meta.groups.find((x) => x.key === key);
      return { label: meta ? meta.label : key, value: g.edits, display: fmt(g.edits), color: meta ? meta.color : '#94a3b8' };
    });
    // month-to-date
    const mtdDays = (m.days || []).filter((x) => x.date <= date);
    const mtd = {
      days: mtdDays.length,
      edits: mtdDays.reduce((a, b) => a + b.edits, 0),
      creations: mtdDays.reduce((a, b) => a + (b.nonredirect_creations || 0), 0),
      added: mtdDays.reduce((a, b) => a + b.added, 0),
      net: mtdDays.reduce((a, b) => a + b.net, 0)
    };
    const mtdCards = [
      statCard('Month-to-date days', fmt(mtd.days), `through ${date}`, 'teal'),
      statCard('MTD edits', fmt(mtd.edits), 'month so far', 'gold'),
      statCard('MTD articles created', fmt(mtd.creations), 'non-redirect', 'teal'),
      statCard('MTD bytes added', bytes(mtd.added), fmt(mtd.added) + ' bytes', 'purple'),
      statCard('MTD net bytes', bytes(mtd.net), (mtd.net >= 0 ? '+' : '') + fmt(mtd.net), mtd.net >= 0 ? 'green' : 'red')
    ];
    const prev = shiftDate(date, -1);
    const next = shiftDate(date, 1);
    const nav = `<div class="link-list">
      ${DATA.months[prev.slice(0, 7)] ? `<a href="day-${prev}.html">← ${dayFormat(prev)}</a>` : ''}
      <a href="month-${ym}.html">${monthLabel(ym)} month page</a>
      ${DATA.months[next.slice(0, 7)] ? `<a href="day-${next}.html">${dayFormat(next)} →</a>` : ''}
    </div>`;
    const weekday = weekLong[weekdayIndex(date)];
    return hero(`${weekday}, ${dayFormat(date)}`, `Daily analysis for Ukrainian Wikipedia namespace 0 articles. All times and date boundaries are UTC.`, `Day · ${monthLabel(ym)}`, [
      `Date: ${date}`, 'UTC', 'Namespace 0 only',
      `Month page: <a href="month-${ym}.html">${monthLabel(ym)}</a>`
    ]) + nav + [
      section('Day summary', `${weekday}, ${dayFormat(date)} · UTC`, statGrid(cards), 'overview'),
      section('Hourly activity', 'Edits in namespace 0 by UTC hour.', hourlyChart, 'hourly'),
      section('User group breakdown for this day', 'Groups are primary exclusive tiers; daily group counts come from the replica by date.', groupTableHtml + `<div class="mt14">${horizontalBox('Edits by group', 'share of day edits', groupChartItems)}</div>`, 'groups'),
      section('Month-to-date context', `Cumulative from ${esc(m.summary.first_date)} through ${esc(date)}.`, `<div class="stats">${mtdCards.join('')}</div>`, 'mtd')
    ].join('');
  }

  /* ---------- GROUPS ---------- */
  function renderGroups() {
    const y = DATA.year;
    const groups = y.groups;
    const months = y.months || [];
    const monthLabels = months.map((m) => monthShortLabel(m.month));
    const series = (field) => DATA.meta.group_order.map((key) => {
      const meta = DATA.meta.groups.find((g) => g.key === key) || { color: '#94a3b8', label: key };
      return {
        name: meta.label, color: meta.color,
        values: months.map((m) => {
          const mm = DATA.months[m.month];
          const row = (mm.groups || []).find((g) => g.key === key);
          return row ? row[field] : 0;
        })
      };
    });
    const summaryCards = [
      statCard('Groups', fmt(DATA.meta.group_order.length), 'exclusive primary tiers', 'gold'),
      statCard('Total active users', fmt(y.summary.active_users), 'distinct actors in 2026', 'teal'),
      statCard('Total edits', fmt(y.summary.edits), 'namespace 0', 'blue'),
      statCard('Total articles created', fmt(y.summary.non_redirect_creations), 'non-redirect', 'green'),
      statCard('Total bytes added', bytes(y.summary.added), fmt(y.summary.added) + ' B', 'purple'),
      statCard('Total creators', fmt(y.creation_stats.creators || 0), 'created non-redirect articles', 'pink')
    ];
    const tables = groupTable(groups);
    const gapTable = groupGapTable(groups);
    const groupCharts = chartGrid([
      horizontalBox('Avg edits per user by group', 'mean namespace 0 edits per active user', groups.map((g) => ({ label: g.label, value: g.avg_edits_per_user, display: fmt1(g.avg_edits_per_user), color: g.color }))),
      horizontalBox('Median edits per user by group', 'distribution median', groups.map((g) => ({ label: g.label, value: g.dist_edits.median, display: fmt1(g.dist_edits.median), color: g.color }))),
      horizontalBox('Avg articles created per user', 'non-redirect', groups.map((g) => ({ label: g.label, value: g.avg_articles_created_per_user, display: fmt1(g.avg_articles_created_per_user), color: g.color }))),
      horizontalBox('Avg bytes added per user', '', groups.map((g) => ({ label: g.label, value: g.avg_added_per_user, display: bytes(g.avg_added_per_user), color: g.color }))),
      horizontalBox('Share of all edits', '', groups.map((g) => ({ label: g.label, value: g.edits_share, display: pct(g.edits_share, 1), color: g.color }))),
      horizontalBox('Share of all active users', '', groups.map((g) => ({ label: g.label, value: g.users_share, display: pct(g.users_share, 1), color: g.color }))),
      horizontalBox('Avg active days per user', 'UTC days', groups.map((g) => ({ label: g.label, value: g.avg_active_days_per_user, display: fmt1(g.avg_active_days_per_user), color: g.color }))),
      horizontalBox('Edits per active hour', 'intensity', groups.map((g) => ({ label: g.label, value: g.edits_per_active_hour, display: fmt1(g.edits_per_active_hour), color: g.color })))
    ], 2);
    const distDetails = DATA.meta.group_order.map((key) => {
      const g = groups.find((x) => x.key === key);
      if (!g) return '';
      const emptyDist = { mean: 0, median: 0, mode: 0, std: 0, min: 0, max: 0, p25: 0, p75: 0, p90: 0 };
      const dE = g.dist_edits || emptyDist, dC = g.dist_creations || emptyDist, dA = g.dist_added || emptyDist;
      const rows = [
        ['Edits / user', dE], ['Articles created / user', dC], ['Bytes added / user', dA]
      ].map(([name, d]) => [
        name, h(fmt2(d.mean)), h(fmt2(d.median)), h(fmt2(d.mode)), h(fmt2(d.std)), h(fmt2(d.min)), h(fmt2(d.p25)), h(fmt2(d.p75)), h(fmt2(d.p90)), h(fmt2(d.max))
      ]);
      const distTable = tableBox(['Metric', { label: 'Mean', num: true }, { label: 'Median', num: true }, { label: 'Mode', num: true }, { label: 'Std dev', num: true }, { label: 'Min', num: true }, { label: 'P25', num: true }, { label: 'P75', num: true }, { label: 'P90', num: true }, { label: 'Max', num: true }], rows);
      const charts = chartGrid([
        histogramBox('Users by edits bucket', '', ['1', '2–4', '5–9', '10–49', '50–199', '200–999', '1000+'], g.hist_edits || []),
        histogramBox('Users by articles created bucket', 'non-redirect', ['0', '1', '2–4', '5–9', '10–49', '50+'], g.hist_creations || []),
        histogramBox('Users by bytes added bucket', '', ['0', '1–999', '1K–10K', '10K–100K', '100K–1M', '>1M'], g.hist_added || [])
      ], 3);
      return `<details class="panel panel-tight" style="margin-bottom:10px" ${key === 'sysop' || key === 'autoconfirmed' ? 'open' : ''}>
        <summary style="cursor:pointer;font-weight:800;color:#dbe7f8"><span class="badge ${esc(key)}">${esc(g.label)}</span> <span class="muted small">· ${fmt(g.users)} active users · ${fmt(g.edits)} edits · median ${fmt1(dE.median)} edits/user</span></summary>
        <div class="mt14">${distTable}</div>
        <div class="mt14">${charts}</div>
      </details>`;
    }).join('');
    const trendCharts = chartGrid([
      lineBox('Average edits per user — monthly trend', 'by group', series('avg_edits_per_user'), monthLabels, { fmtY: (v) => compact(v) }),
      lineBox('Average articles created per user — monthly trend', 'non-redirect', series('avg_articles_created_per_user'), monthLabels, { fmtY: (v) => fmt1(v) }),
      lineBox('Share of monthly edits', 'by group', series('edits_share'), monthLabels, { fmtY: (v) => pct(v, 0) }),
      lineBox('Average bytes added per user', 'monthly', series('avg_added_per_user'), monthLabels, { fmtY: (v) => bytes(v) }),
      lineBox('Edits per active day', 'intensity', series('edits_per_active_day'), monthLabels, { fmtY: (v) => fmt1(v) }),
      lineBox('Average article size', 'bytes, monthly', series('avg_revision_size'), monthLabels, { fmtY: (v) => compact(v) })
    ], 2);
    const hourCols = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
    const hourlyHeat = heatmapBox('Hourly activity by group', '2026 total edits per UTC hour', DATA.meta.group_order.map((g) => y.group_hourly[g] || Array(24).fill(0)), DATA.meta.group_order.map((g) => { const x = DATA.meta.groups.find((z) => z.key === g); return x ? x.label : g; }), hourCols);
    return hero('User Groups — 2026', 'Yearly and monthly analysis of Ukrainian Wikipedia contributors by exclusive primary user tier. Group pages show aggregate averages and distributions, not individual user profiles.', 'Groups · 2026 · UTC', monthPills()) + [
      section('Group overview', 'Primary tier assignment avoids double counting accounts with multiple rights.', statGrid(summaryCards), 'overview'),
      section('Yearly group table', '', tables, 'table'),
      section('Group comparison charts', '', groupCharts, 'charts'),
      section('Creation gaps by group', 'Non-redirect new articles; gaps between consecutive creations by the same user.', gapTable, 'gaps'),
      section('User-level distributions per group', 'Mean, median, standard deviation, percentiles and bucket histograms across users in each tier.', distDetails, 'distributions'),
      section('Monthly group trends', 'Averaged per active user in each monthly group.', trendCharts, 'trends'),
      section('Group hourly heatmap', '', hourlyHeat, 'hourly'),
      glossary()
    ].join('');
  }

  /* ---------- TOP USERS ---------- */
  function topPage(ym) {
    const isYear = ym === '2026';
    const key = isYear ? '2026' : ym;
    const top = DATA.top_users[key];
    if (!top) return `<div class="empty">No top-user data for ${esc(ym)}.</div>`;
    const title = isYear ? 'Top Users of 2026' : `Top 10 Users — ${monthLabel(ym)}`;
    const m = isYear ? null : DATA.months[ym];
    const prevNext = isYear ? `<div class="link-list"><a href="index.html" title="Year at a glance">Overview</a><a href="all.html" title="Full-year analysis">Full year</a><a href="groups.html" title="User groups">User groups</a></div>` : (() => {
      const idx = DATA.meta.months.indexOf(ym);
      const prev = idx > 0 ? DATA.meta.months[idx - 1] : null;
      const next = idx >= 0 && idx < DATA.meta.months.length - 1 ? DATA.meta.months[idx + 1] : null;
      return `<div class="link-list">${prev ? `<a href="top-${prev}.html">← Top ${monthLabel(prev)}</a>` : ''}<a href="month-${ym}.html">${monthLabel(ym)} month page</a>${next ? `<a href="top-${next}.html">Top ${monthLabel(next)} →</a>` : ''}<a href="top-2026.html">Yearly top</a></div>`;
    })();
    const cards = m ? statGrid([
      statCard('Month', esc(m.summary.label), `${fmt(m.summary.days)} days`, 'gold'),
      statCard('Namespace 0 edits', fmt(m.summary.edits), 'all users', 'teal'),
      statCard('Articles created', fmt(m.summary.nonredirect_creations), 'non-redirect', 'blue'),
      statCard('Active users', fmt(m.summary.active_users), 'distinct actors', 'purple'),
      statCard('Top editor', (top.by_edits[0] ? esc(top.by_edits[0].username) : '—'), top.by_edits[0] ? `${fmt(top.by_edits[0].edits)} edits` : '', 'pink')
    ]) : statGrid([
      statCard('Year', '2026', `${fmt(DATA.meta.days_covered)} days loaded`, 'gold'),
      statCard('Namespace 0 edits', fmt(DATA.year.summary.edits), 'all users', 'teal'),
      statCard('Articles created', fmt(DATA.year.summary.non_redirect_creations), 'non-redirect', 'blue'),
      statCard('Active users', fmt(DATA.year.summary.active_users), 'distinct actors', 'purple'),
      statCard('Top editor', (top.by_edits[0] ? esc(top.by_edits[0].username) : '—'), top.by_edits[0] ? `${fmt(top.by_edits[0].edits)} edits` : '', 'pink')
    ]);
    const sections = [
      [`Top 10 by edits — ${DATA.meta.bots_included ? 'all accounts' : 'non-bot accounts'}`, 'Ranked by namespace 0 edits in the period.', top.by_edits || [], 'edits', compact],
      ['Top 10 by edits — non-bot, non-anonymous', 'Excludes bot and anonymous/temporary accounts.', top.by_edits_nonbot || [], 'edits', compact],
      ['Top 10 by articles created', 'Non-redirect namespace 0 articles created.', top.by_creations || [], 'creations', compact],
      ['Top 10 by bytes added', 'Positive bytes added in namespace 0.', top.by_bytes || [], 'added', compact],
      ['Top 10 by new pages incl. redirects', 'All namespace 0 creations, including redirect pages.', top.by_creations_all || [], 'creations_all', compact],
      ...(top.by_active_days ? [['Top 10 by active days', 'Distinct UTC days with namespace 0 edits.', top.by_active_days, 'active_days', compact]] : [])
    ];
    const html = sections.map(([stitle, sub, list, field, fmtFn]) => {
      const chart = topUserBarBox(stitle.replace('Top 10', 'Chart'), sub, list, field, fmtFn);
      return section(stitle, sub, chartGrid(`
        ${chartCard('Leaderboard table', 'user names appear here by request; group pages remain aggregate-only', topUsersTable(list))}
        ${chart}
      `, 1));
    }).join('');
    return hero(title, `Separate HTML top-user page for ${isYear ? '2026 full year' : monthLabel(ym)}. User names are listed only on these explicit leaderboard pages; all group pages show averages/distributions.`, `${isYear ? 'Yearly' : 'Monthly'} top users · UTC`, monthPills(isYear ? null : ym)) + prevNext + (m ? `<div class="section">${cards}</div>` : `<div class="section">${cards}</div>`) + html + glossary();
  }

  function renderTopMonth(ym) { return topPage(ym); }
  function renderTopYear() { return topPage('2026'); }

  /* ---------- ROUTER ---------- */
  function renderRoute() {
    const body = document.body;
    const page = body.dataset.page || 'index';
    const ym = body.dataset.month || '';
    const date = body.dataset.date || '';
    let html = '';
    if (page === 'index') html = renderIndex();
    else if (page === 'all') html = renderAll();
    else if (page === 'month') html = renderMonth(ym);
    else if (page === 'day') html = renderDay(date);
    else if (page === 'groups') html = renderGroups();
    else if (page === 'top-month') html = renderTopMonth(ym);
    else if (page === 'top-year') html = renderTopYear();
    else html = `<div class="empty">Unknown page.</div>`;
    $('#main').innerHTML = html;
    $('#main').style.display = '';
    $('#loading').style.display = 'none';
    $('#footer').innerHTML = footer();
    // active nav
    document.querySelectorAll('.topnav a').forEach((a) => {
      if (a.dataset.nav === page || (page === 'top-month' && a.dataset.nav === 'top-year') || (page === 'day' && a.dataset.nav === 'index')) a.classList.add('active');
    });
    if (page !== 'day') renderMonthNav(page === 'all' ? 'all' : (page === 'month' ? ym : ''));
    else renderMonthNav(ym);
    // smooth anchor after render
    if (location.hash) {
      const target = document.getElementById(location.hash.slice(1));
      if (target) target.scrollIntoView();
    }
  }

  function syncBotToggle() {
    const cb = $('#includeBotsToggle');
    if (!cb) return;
    cb.checked = INCLUDE_BOTS;
    const label = cb.closest('.bot-toggle');
    if (label) label.title = INCLUDE_BOTS
      ? 'Bots are included in all statistics — click to exclude'
      : 'Bots are excluded from all statistics — click to include';
  }

  function showLoadError(err, asset = 'data.json') {
    $('#main').style.display = 'none';
    $('#loading').style.display = '';
    $('#loading').innerHTML = `<div class="callout">Could not load ${esc(asset)}: ${esc(err.message)}. Open the site through an HTTP server (for example <code>python3 -m http.server 8080</code>), not file://.</div>`;
  }

  function loadDataset(key) {
    if (DATA_CACHE[key]) return Promise.resolve(DATA_CACHE[key]);
    const url = DATA_URLS[key];
    return fetch(url).then((r) => {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then((d) => {
      DATA_CACHE[key] = d;
      return d;
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    try { INCLUDE_BOTS = localStorage.getItem(BOT_PREF_KEY) === '1'; } catch (e) { INCLUDE_BOTS = false; }
    const cb = $('#includeBotsToggle');
    syncBotToggle();
    if (cb) {
      cb.addEventListener('change', () => {
        INCLUDE_BOTS = cb.checked;
        try { localStorage.setItem(BOT_PREF_KEY, INCLUDE_BOTS ? '1' : '0'); } catch (e) {}
        syncBotToggle();
        const key = INCLUDE_BOTS ? 'all' : 'nobots';
        $('#loading').style.display = '';
        $('#loading').innerHTML = 'Loading ' + esc(DATA_URLS[key]) + ' ...';
        loadDataset(key).then((d) => {
          DATA = d;
          renderRoute();
        }).catch((err) => showLoadError(err, DATA_URLS[key]));
      });
    }
    const initialKey = INCLUDE_BOTS ? 'all' : 'nobots';
    loadDataset(initialKey).then((d) => {
      DATA = d;
      renderRoute();
    }).catch((err) => showLoadError(err, DATA_URLS[initialKey]));
  });
})();

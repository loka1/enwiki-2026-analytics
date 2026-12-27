/* Five-wiki comparative case-study module (English + Arabic).
   Exposes window.FiveWikiCase with the redesigned Part 1:
   all five wikis compared against Arabic Wikipedia as baseline (1.00x). */
(function () {
  'use strict';

  const C = { en: '#f5c451', ar: '#2dd4bf', it: '#60a5fa', uk: '#a78bfa', zh: '#fb7185' };
  const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  const WEEK_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const WEEK_AR = ['الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت', 'الأحد'];

  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const num = (v) => Number(v) || 0;
  const div = (a, b) => (Number(b) ? num(a) / num(b) : 0);
  const f0 = (n) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(num(n));
  const f1 = (n) => new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(num(n));
  const f2 = (n) => new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(num(n));
  const f3 = (n) => new Intl.NumberFormat('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 }).format(num(n));
  const pct = (x, d = 1) => (num(x) * 100).toFixed(d) + '%';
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
  const h = (html) => ({ num: true, html });
  const c = (html) => ({ html });
  const T = (lang, en, ar) => (lang === 'ar' ? ar : en);

  function pagePath(lang, key, page) {
    if (lang === 'ar' && key === 'ar') return page;
    const sub = key === 'en' ? '' : key + 'wiki/';
    return (lang === 'ar' ? '../' : '') + sub + page;
  }

  /* ---------- view helpers ---------- */
  function statCard(label, value, hint = '', cls = '', tooltip = '') {
    const tip = tooltip || hint || label;
    return `<div class="stat ${cls}" title="${esc(tip)}"><div class="label">${esc(label)} <span class="help" title="${esc(tip)}">?</span></div><div class="value">${value}</div>${hint ? `<div class="hint">${esc(hint)}</div>` : ''}</div>`;
  }
  function statGrid(cards) { return `<div class="stats">${cards.join('')}</div>`; }
  function section(title, sub, content, id = '') {
    return `<section class="section"${id ? ` id="${esc(id)}"` : ''}><div class="section-head"><div><h2 class="section-title">${title}</h2>${sub ? `<p class="section-sub">${sub}</p>` : ''}</div></div>${content}</section>`;
  }
  function chartCard(title, sub, content) {
    return `<div class="chart-card"><div class="chart-title"><span>${title}</span>${sub ? `<small>${sub}</small>` : ''}</div>${content}</div>`;
  }
  function chartGrid(content, cols = 2) { return `<div class="grid grid-${cols}">${content}</div>`; }
  function tableBox(headers, rows, opts = {}) {
    if (!rows || !rows.length) return `<div class="empty">No data.</div>`;
    const th = headers.map((x) => {
      const isObj = x && typeof x === 'object';
      const rawLabel = isObj ? x.label : x;
      const str = String(rawLabel == null ? '' : rawLabel);
      const renderHtml = (isObj && x.html) || /^\s*</.test(str);
      const label = renderHtml ? str : esc(str);
      return `<th${isObj && x.num ? ' class="num"' : ''}>${label}</th>`;
    }).join('');
    const body = rows.map((r) => `<tr${r.cls ? ` class="${r.cls}"` : ''}>${(r.cells || r).map((cell) => `<td${typeof cell === 'object' && cell.num ? ' class="num"' : ''}>${typeof cell === 'object' ? cell.html : cell}</td>`).join('')}</tr>`).join('');
    return `<div class="table-wrap"><table class="${opts.cls || ''}"><thead><tr>${th}</tr></thead><tbody>${body}</tbody></table></div>`;
  }
  function chartLegend(items) {
    return `<div class="legend">${items.map((x) => `<span><span class="legend-dot" style="background:${x.color}"></span>${esc(x.name)}</span>`).join('')}</div>`;
  }
  function horizontalBox(title, sub, items, opts = {}) {
    const max = Math.max(1, ...items.map((i) => Math.abs(num(i.value))));
    const rows = items.map((it) => {
      const val = num(it.value);
      const w = val > 0 ? Math.max(2, Math.round((Math.abs(val) / max) * 100)) : 0;
      const color = it.color || opts.color || 'linear-gradient(90deg, var(--blue), var(--teal))';
      return `<div class="hbar-row" title="${esc(it.title || `${it.label}: ${it.display !== undefined ? it.display : num(it.value)}`)}"><span class="hbar-label" title="${esc(it.label)}">${esc(it.label)}</span><div class="hbar-track"><div class="hbar-fill" style="width:${w}%;background:${color}"></div></div><div class="hbar-val">${esc(it.display !== undefined ? it.display : (opts.fmtFn ? opts.fmtFn(val) : compact(val)))}</div></div>`;
    }).join('');
    return chartCard(title, sub, `<div class="hbar-list">${rows}</div>`);
  }
  function lineBox(title, sub, series, labels, opts = {}) {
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
      grid += `<line class="lc-grid" x1="${padL}" y1="${yy}" x2="${W - padR}" y2="${yy}" /><text class="lc-axis" x="${padL - 8}" y="${yy + 4}" text-anchor="end">${esc(fmtY(val))}</text>`;
    }
    const step = Math.max(1, Math.ceil(n / (opts.maxLabels || 14)));
    const xLabels = labels.map((lbl, i) => (i % step !== 0 && i !== n - 1) ? '' : `<text class="lc-axis" x="${x(i)}" y="${H - 12}" text-anchor="middle">${esc(lbl)}</text>`).join('');
    const paths = series.map((s, si) => {
      const color = s.color || [C.en, C.ar, C.it, C.uk, C.zh][si % 5];
      const pts = s.values.map((v, i) => ({ x: x(i), y: y(num(v)), v: num(v) }));
      const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
      const fill = s.fill && pts.length ? `<path d="${d} L${pts[pts.length - 1].x.toFixed(1)},${padT + plotH} L${pts[0].x.toFixed(1)},${padT + plotH} Z" fill="${color}" opacity="0.09" />` : '';
      const dots = pts.map((p, i) => `<circle class="lc-dot" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3" fill="${color}"><title>${esc(s.name)} — ${esc(labels[i])}: ${esc(fmtY(p.v))}</title></circle>`).join('');
      return `${fill}<path class="lc-line" d="${d}" stroke="${color}" />${dots}`;
    }).join('');
    return chartCard(title, sub, `<div class="line-chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">${grid}${xLabels}${paths}</svg></div>${chartLegend(series.map((s, si) => ({ name: s.name, color: s.color || [C.en, C.ar, C.it, C.uk, C.zh][si % 5] })))}`);
  }

  /* ---------- data helpers ---------- */
  function summary(d) { return d.year.summary; }
  function nr(s) { return num(s.non_redirect_creations !== undefined ? s.non_redirect_creations : s.creations); }
  function derived(d) {
    const s = summary(d), y = d.year;
    const active = num(s.active_users);
    const n = nr(s);
    const pages = num(s.pages);
    const creators = num(s.creators);
    const creations = num(s.creations);
    const redirects = num(s.redirect_creations !== undefined ? s.redirect_creations : creations - n);
    return {
      s, y, active, n, pages, creators, creations, redirects,
      edits: num(s.edits), added: num(s.added), net: num(s.net),
      editsPerUser: div(s.edits, active), pagesPerUser: div(pages, active),
      creationsPerUser: div(n, active), allCreationsPerUser: div(creations, active),
      addedPerUser: div(s.added, active), netPerUser: div(s.net, active),
      creatorsShare: div(creators, active), creatorsPer100k: div(creators, active) * 100000,
      creationsPerCreator: div(n, creators), bytesPerEdit: num(s.avg_bytes_added_per_edit),
      netPerEdit: div(s.net, s.edits), avgRev: num(s.avg_revision_size), avgCre: num(s.avg_creation_size),
      gapAvg: num(s.creation_gap_avg_minutes), gapMedian: num(s.creation_gap_median_minutes),
      gapSameAvg: num(s.creation_gap_same_day_avg_minutes),
      redirectShare: div(redirects, creations),
      minorShare: s.minor_share !== undefined ? num(s.minor_share) : div(s.minor, s.edits),
      editsPerPage: div(s.edits, pages), addedPerPage: div(s.added, pages), netPerPage: div(s.net, pages),
      creationsPer1kPages: div(n, pages) * 1000
    };
  }
  function groupProfile(data) {
    const groups = (data.year.groups || []);
    const totalEdits = num(summary(data).edits) || 1;
    const edits = {};
    groups.forEach((g) => { edits[g.key] = num(g.edits); });
    const mid = num(edits.extended_confirmed) + num(edits.editor);
    const shares = {
      anonymous: div(edits.anonymous, totalEdits), new_registered: div(edits.new_registered, totalEdits),
      autoconfirmed: div(edits.autoconfirmed, totalEdits), mid: div(mid, totalEdits),
      advanced_editor: div(edits.advanced_editor, totalEdits), sysop: div(edits.sysop, totalEdits),
      high_privilege: div(edits.high_privilege, totalEdits), bot: div(edits.bot, totalEdits)
    };
    const hist = Array(7).fill(0);
    let users = 0;
    groups.forEach((g) => { users += num(g.users); (g.hist_edits || []).forEach((v, i) => { hist[i] += num(v); }); });
    const activeHist = hist.slice(2).reduce((a, b) => a + b, 0) || num(summary(data).active_users);
    const established = shares.autoconfirmed + shares.mid + shares.advanced_editor + shares.sysop + shares.high_privilege;
    return { shares, hist, users, activeHist, established, heavy100: div(hist.slice(3).reduce((a, b) => a + b, 0), activeHist), heavy500: div(hist.slice(4).reduce((a, b) => a + b, 0), activeHist) };
  }
  function topMetrics(data) {
    const s = summary(data);
    const ty = (data.top_users && data.top_users['2026']) || {};
    const ed = ty.by_edits || [];
    const cr = ty.by_creations || [];
    const top10 = ed.slice(0, 10).reduce((a, u) => a + num(u.edits), 0);
    const top1 = ed.length ? num(ed[0].edits) : 0;
    const top10c = cr.slice(0, 10).reduce((a, u) => a + num(u.creations), 0);
    const months = data.meta.months || [];
    let top20Sum = 0, top20N = 0;
    months.forEach((ym) => {
      const m = data.months[ym];
      if (!m) return;
      const editsM = num((m.summary || {}).edits);
      if (!editsM) return;
      const sumTop = (m.top_articles || []).slice(0, 20).reduce((a, x) => a + num(x.edits), 0);
      top20Sum += div(sumTop, editsM); top20N += 1;
    });
    return {
      top10Share: div(top10, s.edits), top1Share: div(top1, s.edits),
      top10CreationsShare: div(top10c, nr(s)), avgTop20ArticleShare: top20N ? top20Sum / top20N : 0,
      top1User: ed[0] || null, topCreator: cr[0] || null
    };
  }
  function activityProfile(data) {
    const y = data.year;
    const hourly = y.hourly || Array(24).fill(0);
    const totalHour = hourly.reduce((a, b) => a + num(b), 0);
    const hourlyShare = hourly.map((v) => div(v, totalHour) * 100);
    const peakHour = hourlyShare.indexOf(Math.max(...hourlyShare));
    const sortedHours = hourlyShare.slice().sort((a, b) => b - a);
    const top4Share = sortedHours.slice(0, 4).reduce((a, b) => a + b, 0);
    const wh = y.weekday_hour || WEEK_EN.map(() => Array(24).fill(0));
    const dayTotals = wh.map((row) => row.reduce((a, b) => a + num(b), 0));
    const dayTotal = dayTotals.reduce((a, b) => a + b, 0);
    const weekdayShare = dayTotals.map((v) => div(v, dayTotal) * 100);
    const peakDay = weekdayShare.indexOf(Math.max(...weekdayShare));
    const weekendShare = weekdayShare[5] + weekdayShare[6];
    const months = data.meta.months || [];
    const monthEdits = months.map((ym) => num(((data.months[ym] || {}).summary || {}).edits));
    const monthTotal = monthEdits.reduce((a, b) => a + b, 0) || 1;
    const mean = monthTotal / (months.length || 1);
    const sd = Math.sqrt(monthEdits.reduce((a, v) => a + Math.pow(v - mean, 2), 0) / (months.length || 1));
    const peakMonthIdx = monthEdits.indexOf(Math.max(...monthEdits));
    const quietMonthIdx = monthEdits.indexOf(Math.min(...monthEdits));
    const monthPerUser = months.map((ym) => {
      const m = (data.months[ym] || {}).summary || {};
      return div(m.edits, m.active_users);
    });
    return { hourlyShare, peakHour, top4Share, weekdayShare, peakDay, weekendShare, monthEdits, monthShares: monthEdits.map((v) => div(v, monthTotal) * 100), monthCV: div(sd, mean), peakMonthIdx, quietMonthIdx, monthPerUser };
  }

  function buildList(ctx, lang) {
    const defs = [
      { key: 'en', color: C.en, cls: 'gold', name: T(lang, 'English Wikipedia', 'ويكيبيديا الإنجليزية'), short: T(lang, 'English', 'الإنجليزية') },
      { key: 'ar', color: C.ar, cls: 'teal', name: T(lang, 'Arabic Wikipedia', 'ويكيبيديا العربية'), short: T(lang, 'Arabic', 'العربية') },
      { key: 'it', color: C.it, cls: 'blue', name: T(lang, 'Italian Wikipedia', 'ويكيبيديا الإيطالية'), short: T(lang, 'Italian', 'الإيطالية') },
      { key: 'uk', color: C.uk, cls: 'purple', name: T(lang, 'Ukrainian Wikipedia', 'ويكيبيديا الأوكرانية'), short: T(lang, 'Ukrainian', 'الأوكرانية') },
      { key: 'zh', color: C.zh, cls: 'pink', name: T(lang, 'Chinese Wikipedia', 'ويكيبيديا الصينية'), short: T(lang, 'Chinese', 'الصينية') }
    ];
    return defs.map((def) => {
      const data = ctx.datasets[def.key];
      const blocksData = (ctx.blocks && ctx.blocks[def.key]) || {};
      const d = derived(data);
      const bs = blocksData.summary || {};
      const ai = blocksData.ai || { count: 0, share_of_block_actions: 0, categories: [], monthly: [], top_raw: [], target_types: [] };
      return {
        ...def, data, blocksData, d, s: summary(data), y: data.year,
        g: groupProfile(data), top: topMetrics(data), act: activityProfile(data),
        bs, ai,
        blockRate: div(bs.block_actions || 0, d.active) * 100000,
        aiRate: div(ai.count || 0, d.active) * 100000,
        site: pagePath(lang, def.key, 'index.html'),
        allPage: pagePath(lang, def.key, 'all.html'),
        groupsPage: pagePath(lang, def.key, 'groups.html'),
        blocksPage: pagePath(lang, def.key, 'blocks.html'),
        docsPage: pagePath(lang, def.key, 'DOCUMENTATION.md')
      };
    });
  }
  function baseline(list) { return list.find((w) => w.key === 'ar'); }
  const maxBy = (list, fn) => list.slice().sort((a, b) => num(fn(b)) - num(fn(a)))[0];
  const minBy = (list, fn) => list.slice().sort((a, b) => num(fn(a)) - num(fn(b)))[0];
  const rankOf = (list, key, fn) => {
    const sorted = list.slice().sort((a, b) => num(fn(b)) - num(fn(a)));
    return sorted.findIndex((w) => w.key === key) + 1;
  };
  function nameLink(w, lang) { return `<b><a href="${w.site}">${esc(w.name)}</a></b>${w.key === 'ar' ? ' <span class="cs-baseline-tag">' + T(lang, 'baseline', 'المرجع') + '</span>' : ''}`; }
  function ratioTag(value, base, lang) {
    if (!base) return '';
    return `<span class="cs-ratio" title="${esc(T(lang, 'Ratio to Arabic baseline', 'النسبة إلى المرجع العربي'))}">${ratioFmt(div(value, base))}</span>`;
  }
  function monthName(lang, idx) { return (lang === 'ar' ? MONTHS_AR : MONTHS_EN)[idx] || String(idx + 1); }
  function weekName(lang, idx) { return (lang === 'ar' ? WEEK_AR : WEEK_EN)[idx] || ''; }
  function aiCatLabel(cat, lang) { if (!cat) return ''; return (lang === 'ar' && cat.label_ar) ? cat.label_ar : cat.label; }
  function reasonLabel(cat, lang) { if (!cat) return '—'; if (lang === 'ar' && cat.label_ar) return cat.label_ar; return cat.label || cat.key || '—'; }

  /* ---------- hero / toc / part dividers ---------- */
  function hero(ctx, lang) {
    const L = (en, ar) => T(lang, en, ar);
    const list = buildList(ctx, lang);
    const ar = baseline(list);
    const totalEdits = list.reduce((a, w) => a + w.d.edits, 0);
    const totalActive = list.reduce((a, w) => a + w.d.active, 0);
    const totalNew = list.reduce((a, w) => a + w.d.n, 0);
    const modeLabel = ctx.mode === 'all' ? L('Bots included (all accounts)', 'البوتات مضمنة (جميع الحسابات)') : L('Bots excluded (default view)', 'البوتات مستبعدة (العرض الافتراضي)');
    const pills = [
      L(`Snapshot: 2026 YTD through ${ctx.en.meta.latest_date || ''}`, `لقطة: 2026 حتى ${ctx.en.meta.latest_date || ''}`),
      L('UTC everywhere', 'توقيت UTC في كل الصفحات'),
      L('Namespace 0 (articles) only', 'النطاق 0 (المقالات) فقط'),
      modeLabel,
      L('Arabic Wikipedia = baseline (1.00×)', 'ويكيبيديا العربية = المرجع (1.00×)'),
      L('Five projects side by side', 'خمسة مشاريع جنبًا إلى جنب')
    ];
    const cards = list.map((w) => `<a class="cs-hero-wiki${w.key === 'ar' ? ' is-baseline' : ''}" href="${w.site}">
      <span class="cs-hero-dot" style="background:${w.color}"></span>
      <span class="cs-hero-name">${esc(w.name)}</span>
      <span class="cs-hero-num">${f0(w.d.active)}</span>
      <span class="cs-hero-meta">${L('active users', 'مستخدمًا نشطًا')} · ${compact(w.d.edits)} ${L('edits', 'تعديل')}</span>
      ${w.key === 'ar' ? `<span class="cs-baseline-tag">${L('Arabic baseline', 'المرجع العربي')}</span>` : `<span class="cs-hero-meta">${ratioFmt(div(w.d.editsPerUser, ar.d.editsPerUser))} ${L('edits/user vs Arabic', 'تعديل/مستخدم مقابل العربية')}</span>`}
    </a>`).join('');
    return `<header class="hero cs-hero" id="top">
      <div class="eyebrow">${L('Cross-wiki research case study · 2026 · Five Wikipedias · Arabic baseline', 'دراسة حالة بحثية عابرة للويكيات · 2026 · خمس ويكيبيديات · المرجعية العربية')}</div>
      <h1>${L('Five Wikipedias in 2026 — Compared with Arabic Wikipedia as the Baseline', 'خمس ويكيبيديات في 2026 — مقارنةً بويكيبيديا العربية كمرجع')}</h1>
      <p class="subtitle">${L(
        `A redesigned five-project comparison of article-namespace editing, new-article creation, content growth, contributor composition, temporal rhythms, moderation and AI-related blocks on <b>English</b>, <b>Arabic</b>, <b>Italian</b>, <b>Ukrainian</b> and <b>Chinese</b> Wikipedia. <b>Arabic Wikipedia is the common baseline</b>: its scale-free values are the reference <b>1.00×</b>, and every other project is shown both on its own scale and as a ratio to Arabic. <b>Part 1</b> compares all five projects across six thematic sections; <b>Part 2</b> adds detailed five-wiki tables and side-by-side lists for every theme, with a column for each wiki. Totals across the five wikis: <b>${f0(totalActive)}</b> active users, <b>${compact(totalEdits)}</b> namespace 0 edits and <b>${f0(totalNew)}</b> new articles.`,
        `مقارنة مُعاد تصميمها لخمسة مشاريع في تعديل نطاق المقالات، وإنشاء المقالات الجديدة، ونمو المحتوى، وتركيب المساهمين، والإيقاع الزمني، والإشراف، والمنع المرتبط بالذكاء الاصطناعي في ويكيبيديا <b>الإنجليزية</b> و<b>العربية</b> و<b>الإيطالية</b> و<b>الأوكرانية</b> و<b>الصينية</b>. <b>ويكيبيديا العربية هي المرجع المشترك</b>: قيمها المستقلة عن الحجم تمثل <b>1.00×</b>، ويُعرض كل مشروع آخر بمقياسه الخاص وكنسبة إلى العربية. <b>الجزء 1</b> يقارن المشاريع الخمسة عبر ستة أقسام موضوعية؛ و<b>الجزء 2</b> يضيف جداول تفصيلية وقوائم جنبًا إلى جنب للويكيبيديات الخمس في كل موضوع، بعمود لكل ويكي. الإجمالي عبر الويكيبيديات الخمس: <b>${f0(totalActive)}</b> مستخدمًا نشطًا، و<b>${compact(totalEdits)}</b> تعديلًا في نطاق المقالات، و<b>${f0(totalNew)}</b> مقالًا جديدًا.`
      )}</p>
      <div class="cs-hero-grid">${cards}</div>
      <div class="pills">${pills.map((p) => `<span class="pill">${p}</span>`).join('')}</div>
    </header>`;
  }

  const TOC_PART1_EN = [
    ['abstract', 'Abstract & executive summary — all five wikis'],
    ['guide', 'How to read this case study — plain-language guide'],
    ['methodology', 'Data, scope & methodology'],
    ['five-wikis', 'Arabic-baseline master comparison — all five wikis'],
    ['five-wiki-content', 'Content footprint, article size & creation dynamics — five wikis'],
    ['five-wiki-groups', 'Community composition & participation — five wikis'],
    ['five-wiki-time', 'Time, seasonality & activity rhythm — five wikis'],
    ['five-wiki-scorecard', 'Arabic-baseline scorecard & rankings — five wikis'],
    ['five-wiki-blocks', 'Moderation, block logs & AI-related blocks — five wikis']
  ];
  const TOC_PART1_AR = [
    ['abstract', 'الملخص والخلاصة التنفيذية — الويكيبيديات الخمس'],
    ['guide', 'كيف تقرأ دراسة الحالة — دليل مبسط'],
    ['methodology', 'البيانات والنطاق والمنهجية'],
    ['five-wikis', 'المقارنة الرئيسية مقابل المرجع العربي — الويكيبيديا الخمس'],
    ['five-wiki-content', 'البصمة المحتوائية وحجم المقالات وديناميكية الإنشاء — خمس ويكيبيديات'],
    ['five-wiki-groups', 'تركيب المجتمع والمشاركة — خمس ويكيبيديات'],
    ['five-wiki-time', 'الزمن والموسمية وإيقاع النشاط — خمس ويكيبيديات'],
    ['five-wiki-scorecard', 'بطاقة التقييم والترتيب مقابل المرجع العربي — خمس ويكيبيديات'],
    ['five-wiki-blocks', 'الإشراف وسجل المنع والمنع المرتبط بالذكاء الاصطناعي — خمس ويكيبيديات']
  ];
  const TOC_PART2_EN = [
    ['headline', 'Raw totals — all five wikis'],
    ['normalization', 'What each wiki’s numbers would be at Arabic Wikipedia’s user base'],
    ['intensity', 'Edits, creations and growth per active user — all five wikis'],
    ['content-size', 'Article length, bytes added and content footprint — all five wikis'],
    ['creations', 'How new articles are created — all five wikis'],
    ['groups', 'Who does the editing — contributor groups in all five wikis'],
    ['monthly', 'Month-by-month activity — all five wikis'],
    ['activity', 'Time of day and day of week — all five wikis'],
    ['concentration', 'How concentrated editing is — never users and top articles in all five wikis'],
    ['top-editors', 'Top 10 editors in each wiki — side by side'],
    ['top-creators', 'Top 10 article creators in each wiki — side by side'],
    ['monthly-top', 'Top editor each month in each wiki'],
    ['top-articles', 'Most-edited articles in each wiki — side by side'],
    ['group-dist', 'Edits per user by contributor group — all five wikis'],
    ['productivity', 'How many edits users make — participation levels in all five wikis'],
    ['correlations', 'Monthly relationships and consistency checks — all five wikis'],
    ['namespaces', 'Where edits happen outside articles — all five wikis'],
    ['scorecard', 'Full 22-measure scorecard — all five wikis with Arabic Wikipedia rank'],
    ['bots', 'How much bots change the numbers — all five wikis'],
    ['blocks', 'Block logs, reasons, timing and targets — all five wikis'],
    ['ai-blocks', 'AI-related blocks — all five wikis'],
    ['faq', 'Common questions answered'],
    ['reconciliation', 'Data checks and reconciliation — all five wikis'],
    ['limitations', 'What these numbers can and cannot tell you'],
    ['conclusion', 'Conclusion — what the five-wiki comparison shows'],
    ['pages', 'Open every wiki’s pages and monthly lists'],
    ['appendix', 'Formulas and definitions']
  ];
  const TOC_PART2_AR = [
    ['headline', 'الأعداد الخام — الويكيبيديات الخمس'],
    ['normalization', 'ماذا ستكون أرقام كل ويكي عند تعداد مستخدمي ويكيبيديا العربية؟'],
    ['intensity', 'التعديلات والإنتاجات والنمو لكل مستخدم نشط — الويكيبيديات الخمس'],
    ['content-size', 'طول المقالة والبايتات والبصمة المحتوائية — الويكيبيديات الخمس'],
    ['creations', 'كيف تُنشأ المقالات الجديدة — الويكيبيديات الخمس'],
    ['groups', 'من يقوم بالتحرير؟ مجموعات المساهمين في الويكيبيديات الخمس'],
    ['monthly', 'النشاط شهرًا بشهر — الويكيبيديات الخمس'],
    ['activity', 'ساعة اليوم ويوم الأسبوع — الويكيبيديات الخمس'],
    ['concentration', 'ما مدى تركّز التحرير؟ كبار المستخدمين والمقالات في الويكيبيديات الخمس'],
    ['top-editors', 'أفضل 10 محررين في كل ويكي — جنبًا إلى جنب'],
    ['top-creators', 'أفضل 10 منشئي مقالات في كل ويكي — جنبًا إلى جنب'],
    ['monthly-top', 'أفضل محرر في كل شهر لكل ويكي'],
    ['top-articles', 'أكثر المقالات تعديلًا في كل ويكي — جنبًا إلى جنب'],
    ['group-dist', 'التعديلات لكل مستخدم حسب مجموعة المساهمين — الويكيبيديات الخمس'],
    ['productivity', 'كم تعديلًا يقوم به المستخدمون؟ مستويات المشاركة في الويكيبيديات الخمس'],
    ['correlations', 'العلاقات الشهرية وفحوص الاتساق — الويكيبيديات الخمس'],
    ['namespaces', 'أين تحدث التعديلات خارج المقالات — الويكيبيديات الخمس'],
    ['scorecard', 'بطاقة كاملة بـ22 مقياسًا — الويكيبيديات الخمس مع ترتيب ويكيبيديا العربية'],
    ['bots', 'كم تغيّر البوتات الأرقام؟ — الويكيبيديات الخمس'],
    ['blocks', 'سجلات المنع والأسباب والتوقيت والأهداف — الويكيبيديات الخمس'],
    ['ai-blocks', 'المنع المرتبط بالذكاء الاصطناعي — الويكيبيديات الخمس'],
    ['faq', 'أسئلة شائعة بإجابات مباشرة'],
    ['reconciliation', 'فحوص البيانات والمطابقة — الويكيبيديات الخمس'],
    ['limitations', 'ما الذي تستطيع هذه الأرقام قوله وما لا تستطيع'],
    ['conclusion', 'الخلاصة — ما تُظهره المقارنة بين الويكيبيديات الخمس'],
    ['pages', 'افتح صفحات كل ويكي وقوائم الأشهر'],
    ['appendix', 'الصيغ والتعريفات']
  ];
  function toc(lang) {
    const L = (en, ar) => T(lang, en, ar);
    const p1 = lang === 'ar' ? TOC_PART1_AR : TOC_PART1_EN;
    const p2 = lang === 'ar' ? TOC_PART2_AR : TOC_PART2_EN;
    return `<nav class="cs-toc panel" aria-label="${L('Case study contents', 'محتويات دراسة الحالة')}">
      <div class="cs-toc-title">${L('Contents — five-wiki comparative study', 'المحتويات — دراسة مقارنة للويكيبيديا الخمس')}</div>
      <div class="cs-toc-parts">
        <div class="cs-toc-part">
          <div class="cs-toc-part-title">${L('Part 1 · Five-wiki comparison against the Arabic baseline', 'الجزء 1 · مقارنة الويكيبيديات الخمس مقابل المرجع العربي')}</div>
          <ol class="cs-toc-list">${p1.map(([id, label]) => `<li><a href="#${id}">${esc(label)}</a></li>`).join('')}</ol>
        </div>
        <div class="cs-toc-part">
          <div class="cs-toc-part-title">${L('Part 2 · Detailed five-wiki tables & lists', 'الجزء 2 · جداول وقوائم تفصيلية للويكيبيديات الخمس')}</div>
          <ol class="cs-toc-list">${p2.map(([id, label]) => `<li><a href="#${id}">${esc(label)}</a></li>`).join('')}</ol>
        </div>
      </div>
    </nav>`;
  }
  function partDivider(lang, part) {
    const L = (en, ar) => T(lang, en, ar);
    if (part === 1) {
      return `<div class="cs-part" id="part-1"><span class="cs-part-num">${L('PART 1 · FIVE-WIKI COMPARISON', 'الجزء 1 · مقارنة الويكيبيديات الخمس')}</span><h2>${L('All five wikis, measured against Arabic Wikipedia', 'الويكيبيديات الخمس كافةً، مقيسةً مقابل ويكيبيديا العربية')}</h2><p>${L('This part puts English, Arabic, Italian, Ukrainian and Chinese Wikipedia on the same footing. Arabic Wikipedia is the reference baseline (1.00×); every section marks the Arabic values and shows how each other project compares with them.', 'يعرض هذا الجزء ويكيبيديا الإنجليزية والعربية والإيطالية والأوكرانية والصينية على قدم المساواة. ويكيبيديا العربية هي المرجع (1.00×)؛ وتُبرز كل الأقسام القيم العربية وتُظهر كيف تقارن بها بقية المشاريع.')}</p></div>`;
    }
    return `<div class="cs-part" id="part-2"><span class="cs-part-num">${L('PART 2 · DETAILED FIVE-WIKI TABLES & LISTS', 'الجزء 2 · جداول وقوائم تفصيلية للويكيبيديات الخمس')}</span><h2>${L('Every theme in detail — one column per wiki', 'كل موضوع بالتفصيل — عمود لكل ويكي')}</h2><p>${L('Every table below has one column for each of the five wikis, with Arabic Wikipedia marked as the 1.00× baseline. This part also includes side-by-side top-10 editors, top-10 creators, monthly leaders, most-edited articles, block reasons and timing, bot effects, data checks and a full 22-measure scorecard.', 'كل جدول أدناه فيه عمود لكل ويكي من الويكيبيديات الخمس، مع تمييز ويكيبيديا العربية كمرجع 1.00×. ويتضمن هذا الجزء أيضًا أفضل 10 محررين وأفضل 10 منشئين والمتصدرين شهريًا وأكثر المقالات تعديلًا وأسباب المنع وتوقيته وآثار البوتات وفحوص البيانات وبطاقة كاملة بـ22 مقياسًا.')}</p></div>`;
  }

  /* ---------- abstract ---------- */
  function abstract(ctx, lang) {
    const L = (en, ar) => T(lang, en, ar);
    const list = buildList(ctx, lang);
    const ar = baseline(list);
    const en = list.find((w) => w.key === 'en');
    const totalActive = list.reduce((a, w) => a + w.d.active, 0);
    const totalEdits = list.reduce((a, w) => a + w.d.edits, 0);
    const maxEpu = maxBy(list, (w) => w.d.editsPerUser);
    const maxCre = maxBy(list, (w) => w.d.creationsPerUser * 100000);
    const maxAdd = maxBy(list, (w) => w.d.addedPerUser);
    const maxSize = maxBy(list, (w) => w.d.avgRev);
    const minGap = minBy(list, (w) => w.d.gapMedian);
    const maxBlock = maxBy(list, (w) => w.blockRate);
    const maxAi = maxBy(list, (w) => w.aiRate);
    const maxAnon = maxBy(list, (w) => w.g.shares.anonymous);
    const maxConc = maxBy(list, (w) => w.top.top10Share);
    const arRankActive = rankOf(list, 'ar', (w) => w.d.active);
    const zh = list.find((w) => w.key === 'zh');
    const arLead = [maxEpu, maxCre, maxAdd, maxSize, maxBlock].filter((w) => w.key === 'ar').length;
    const cards = statGrid([
      statCard(L('Arabic baseline — active users', 'المرجع العربي — المستخدمون النشطون'), f0(ar.d.active), `${L('Rank', 'الترتيب')} ${arRankActive}/5 · ${pct(div(ar.d.active, totalActive), 1)} ${L('of summed five-wiki active users', 'من مجموع المستخدمين النشطين للويكيبيديات الخمس')}`, 'teal'),
      statCard(L('Five-wiki namespace 0 edits', 'تعديلات النطاق 0 للويكيبيديات الخمس'), compact(totalEdits), `${L('Arabic share', 'نصيب العربية')} ${pct(div(ar.d.edits, totalEdits), 2)} · ${f0(ar.d.edits)} ${L('edits on Arabic Wikipedia', 'تعديلًا على ويكيبيديا العربية')}`, 'gold'),
      statCard(L('Highest edits per active user', 'أعلى تعديلات لكل مستخدم نشط'), `${f2(maxEpu.d.editsPerUser)} · ${maxEpu.short}`, `${ratioFmt(div(maxEpu.d.editsPerUser, ar.d.editsPerUser))} ${L('Arabic baseline', 'المرجع العربي')}`, 'blue'),
      statCard(L('Largest mean article length', 'أكبر متوسط لطول المقالة'), `${f0(maxSize.d.avgRev)} B · ${maxSize.short}`, `${ratioFmt(div(maxSize.d.avgRev, ar.d.avgRev))} ${L('Arabic baseline', 'المرجع العربي')} (${f0(ar.d.avgRev)} B)`, 'pink'),
      statCard(L('Highest block-action rate', 'أعلى معدل إجراءات منع'), `${f0(maxBlock.blockRate)} /100k · ${maxBlock.short}`, `${L('Arabic', 'العربية')} ${f0(ar.blockRate)} /100k (${ratioFmt(div(maxBlock.blockRate, ar.blockRate))})`, 'purple'),
      statCard(L('Highest AI-related block rate', 'أعلى معدل منع مرتبط بالذكاء الاصطناعي'), `${f1(maxAi.aiRate)} /100k · ${maxAi.short}`, `${L('Arabic', 'العربية')} ${f1(ar.aiRate)} /100k (${ratioFmt(div(maxAi.aiRate, ar.aiRate))})`, 'teal')
    ]);
    const activeList = list.map((w) => `${esc(w.short)} ${f0(w.d.active)}`).join(' · ');
    const findings = [
      L(`<b>Arabic Wikipedia is the fixed yardstick.</b> Its scale-free values equal <b>1.00×</b>; every other wiki’s ratio in Part 1 is “this wiki ÷ Arabic”. A ratio above 1.00× means higher than Arabic on that measure, below 1.00× means lower. The baseline makes the comparison symmetrical across all five projects instead of treating English Wikipedia as the default centre.`,
        `<b>ويكيبيديا العربية هي مقياس المرجع الثابت.</b> قيمها المستقلة عن الحجم تساوي <b>1.00×</b>؛ وكل نسبة لمشروع آخر في الجزء 1 تعني «هذا المشروع ÷ العربية». النسبة فوق 1.00× أعلى من العربية في ذلك المقياس، وتحت 1.00× أدنى منها. يجعل المرجع المقارنة متناظرة بين المشاريع الخمسة بدلًا من جعل الإنجليزية المركز الافتراضي.`),
      L(`<b>Scale still spans orders of magnitude.</b> Active users across the five wikis: ${activeList}. Arabic Wikipedia ranks <b>#${arRankActive}</b> by active users, so raw totals are never a fair intensity comparison; the five-wiki sections always pair raw counts with per-active-user, per-100k-active-user or share measures.`,
        `<b>الحجم ما زال يمتد عبر مراتب مختلفة.</b> المستخدمون النشطون في الويكيبيديات الخمس: ${activeList}. تحتل ويكيبيديا العربية المرتبة <b>#${arRankActive}</b> بعدد المستخدمين النشطين، لذا لا تكون الإجماليات الخام مقارنة كثافة عادلة؛ وتقرن أقسام الويكيبيديات الخمس دائمًا الأعداد الخام بمقاييس لكل مستخدم نشط أو لكل 100 ألف مستخدم أو بالحصص.`),
      L(`<b>Editing intensity has a different leader.</b> <b>${esc(maxEpu.name)}</b> leads on edits per active user (<b>${f2(maxEpu.d.editsPerUser)}</b>, ${ratioFmt(div(maxEpu.d.editsPerUser, ar.d.editsPerUser))} vs Arabic). Arabic Wikipedia records <b>${f2(ar.d.editsPerUser)}</b> edits per active user, versus <b>${f2(en.d.editsPerUser)}</b> on English Wikipedia.`,
        `<b>كثافة التحرير لها متصدر مختلف.</b> تتصدر <b>${esc(maxEpu.name)}</b> عدد التعديلات لكل مستخدم نشط (<b>${f2(maxEpu.d.editsPerUser)}</b>، ${ratioFmt(div(maxEpu.d.editsPerUser, ar.d.editsPerUser))} مقابل العربية). وتسجل ويكيبيديا العربية <b>${f2(ar.d.editsPerUser)}</b> تعديلًا لكل مستخدم نشط، مقابل <b>${f2(en.d.editsPerUser)}</b> في ويكيبيديا الإنجليزية.`),
      L(`<b>Article creation separates the projects sharply.</b> <b>${esc(maxCre.name)}</b> has the highest new-article rate at <b>${f0(maxCre.d.creationsPerUser * 100000)}</b> non-redirect new articles per 100,000 active users; Arabic Wikipedia is at <b>${f0(ar.d.creationsPerUser * 100000)}</b> (<b>${pct(ar.d.creatorsShare, 2)}</b> of active users are creators). On Arabic Wikipedia the median gap between creations is <b>${f1(ar.d.gapMedian)} minutes</b>; the fastest median is <b>${esc(minGap.name)}</b> at <b>${f1(minGap.d.gapMedian)} min</b>.`,
        `<b>إنشاء المقالات يفصل بين المشاريع بحدة.</b> تملك <b>${esc(maxCre.name)}</b> أعلى معدل مقالات جديدة عند <b>${f0(maxCre.d.creationsPerUser * 100000)}</b> مقال جديد غير تحويلة لكل 100 ألف مستخدم نشط؛ بينما تسجل ويكيبيديا العربية <b>${f0(ar.d.creationsPerUser * 100000)}</b> (<b>${pct(ar.d.creatorsShare, 2)}</b> من المستخدمين النشطين منشئون). وفي ويكيبيديا العربية يكون وسيط الفارق بين الإنشاءات <b>${f1(ar.d.gapMedian)} دقيقة</b>؛ وأسرع وسيط لدى <b>${esc(minGap.name)}</b> عند <b>${f1(minGap.d.gapMedian)} دقيقة</b>.`),
      L(`<b>Content growth and article size diverge from creation.</b> <b>${esc(maxAdd.name)}</b> adds the most bytes per active user (<b>${bytes(maxAdd.d.addedPerUser)}</b>, ${ratioFmt(div(maxAdd.d.addedPerUser, ar.d.addedPerUser))} vs Arabic’s ${bytes(ar.d.addedPerUser)}), while <b>${esc(maxSize.name)}</b> has the longest mean article after edits (<b>${f0(maxSize.d.avgRev)} B</b> vs Arabic’s <b>${f0(ar.d.avgRev)} B</b>). Arabic new articles average <b>${f0(ar.d.avgCre)} B</b>, which differs from the length after repeated editing.`,
        `<b>نمو المحتوى وحجم المقالة يختلفان عن الإنشاء.</b> تضيف <b>${esc(maxAdd.name)}</b> أكبر عدد من البايتات لكل مستخدم نشط (<b>${bytes(maxAdd.d.addedPerUser)}</b>، ${ratioFmt(div(maxAdd.d.addedPerUser, ar.d.addedPerUser))} مقابل ${bytes(ar.d.addedPerUser)} للعربية)، بينما تملك <b>${esc(maxSize.name)}</b> أطول متوسط مقالة بعد التعديلات (<b>${f0(maxSize.d.avgRev)} B</b> مقابل <b>${f0(ar.d.avgRev)} B</b> للعربية). ويبلغ متوسط المقالات الجديدة العربية <b>${f0(ar.d.avgCre)} B</b>، وهو يختلف عن الطول بعد تعديلات متكررة.`),
      L(`<b>Community structure differs, not just output.</b> <b>${esc(maxAnon.name)}</b> has the highest anonymous/temporary share of edits (<b>${pct(maxAnon.g.shares.anonymous, 1)}</b> vs Arabic’s <b>${pct(ar.g.shares.anonymous, 1)}</b>); <b>${esc(maxConc.name)}</b> has the most concentrated editing (top-10 users = <b>${pct(maxConc.top.top10Share, 1)}</b> of edits vs Arabic’s <b>${pct(ar.top.top10Share, 1)}</b>). Harmonized group tiers and participation shares are compared in the community section.`,
        `<b>بنية المجتمع تختلف، وليس الإنتاج فقط.</b> تملك <b>${esc(maxAnon.name)}</b> أعلى حصة تعديلات من المجهولين/الحسابات المؤقتة (<b>${pct(maxAnon.g.shares.anonymous, 1)}</b> مقابل <b>${pct(ar.g.shares.anonymous, 1)}</b> للعربية)؛ وتملك <b>${esc(maxConc.name)}</b> أعلى تركّز في التحرير (أفضل 10 مستخدمين = <b>${pct(maxConc.top.top10Share, 1)}</b> من التعديلات مقابل <b>${pct(ar.top.top10Share, 1)}</b> للعربية). وتُقارن فئات المجموعات المنسّقة وحصص المشاركة في قسم المجتمع.`),
      L(`<b>UTC clocks shape the rhythm.</b> Arabic Wikipedia peaks at <b>${String(ar.act.peakHour).padStart(2, '0')}:00 UTC</b> with <b>${f1(ar.act.top4Share)}%</b> of edits in its top four UTC hours; Chinese Wikipedia peaks at <b>${String(zh.act.peakHour).padStart(2, '0')}:00 UTC</b> with weekend share <b>${f1(zh.act.weekendShare)}%</b>. These are UTC activity profiles, not local-time claims.`,
        `<b>ساعات UTC تصوغ الإيقاع.</b> تبلغ ذروة ويكيبيديا العربية عند <b>${String(ar.act.peakHour).padStart(2, '0')}:00 UTC</b> مع <b>${f1(ar.act.top4Share)}%</b> من التعديلات في أعلى أربع ساعات UTC؛ وذروة الصينية عند <b>${String(zh.act.peakHour).padStart(2, '0')}:00 UTC</b> بحصة نهاية أسبوع <b>${f1(zh.act.weekendShare)}%</b>. هذه ملفات نشاط بتوقيت UTC وليست أحكامًا على التوقيت المحلي.`),
      L(`<b>Moderation and AI-related blocks vary widely.</b> <b>${esc(maxBlock.name)}</b> has the highest block-action rate (<b>${f0(maxBlock.blockRate)}</b> per 100k active users vs Arabic’s <b>${f0(ar.blockRate)}</b>), and <b>${esc(maxAi.name)}</b> has the highest documented AI-related block rate (<b>${f1(maxAi.aiRate)}</b> per 100k vs Arabic’s <b>${f1(ar.aiRate)}</b>). AI counts are keyword-based on free-text block summaries and reflect documented rationales, not true AI abuse incidence.`,
        `<b>الإشراف والمنع المرتبط بالذكاء الاصطناعي يتفاوتان كثيرًا.</b> تملك <b>${esc(maxBlock.name)}</b> أعلى معدل إجراءات منع (<b>${f0(maxBlock.blockRate)}</b> لكل 100 ألف مستخدم نشط مقابل <b>${f0(ar.blockRate)}</b> للعربية)، وتملك <b>${esc(maxAi.name)}</b> أعلى معدل موثّق لمنع مرتبط بالذكاء الاصطناعي (<b>${f1(maxAi.aiRate)}</b> لكل 100 ألف مقابل <b>${f1(ar.aiRate)}</b> للعربية). أعداد الذكاء الاصطناعي مبنية على كلمات مفتاحية في ملخصات المنع الحرة وتعكس أسبابًا موثقة لا معدل انتشار فعليًا.`)
    ];
    return section(L('Abstract & executive summary — five Wikipedias against the Arabic baseline', 'الملخص والخلاصة التنفيذية — خمس ويكيبيديات مقابل المرجع العربي'),
      L(`Research question: how do English, Arabic, Italian, Ukrainian and Chinese Wikipedia compare on identical definitions once active-user scale is removed — and what changes when Arabic Wikipedia is the baseline? Snapshot: 2026 year-to-date, ${ctx.mode === 'all' ? 'bots included' : 'bots excluded (default)'}.`,
        `سؤال البحث: كيف تقارن ويكيبيديا الإنجليزية والعربية والإيطالية والأوكرانية والصينية وفق تعريفات موحدة بعد إزالة أثر حجم المستخدمين النشطين — وما الذي يتغير عندما تكون ويكيبيديا العربية هي المرجع؟ اللقطة: 2026 حتى تاريخه، ${ctx.mode === 'all' ? 'البوتات مضمنة' : 'البوتات مستبعدة (افتراضيًا)'}.`),
      `<div class="cs-abstract panel">
        <p>${L(`<b>Objective.</b> Compare five Wikimedia projects of very different scale using identical definitions and transparent normalization. Each site contributes namespace-0 2026 aggregates: edits, distinct articles edited, creations, bytes added/net, user groups, monthly and hourly activity, block logs and top-user leaderboards. All figures are UTC and cover 2026-01-01 through the latest available replica day (${esc(ctx.en.meta.latest_date || '')}).`,
        `<b>الهدف.</b> مقارنة خمسة مشاريع ويكيميديا مختلفة الحجم كثيرًا باستخدام تعريفات موحدة وتطبيع شفاف. يسهم كل موقع ببيانات نطاق المقالات لعام 2026: التعديلات، والمقالات المتميزة المعدلة، والإنشاءات، والبايتات المضافة والصافية، ومجموعات المستخدمين، والنشاط الشهري والساعي، وسجلات المنع، وقوائم أفضل المستخدمين. جميع الأرقام بتوقيت UTC وتغطي من 2026-01-01 حتى آخر يوم متاح في النسخة المتماثلة (${esc(ctx.en.meta.latest_date || '')}).`)}</p>
        <p>${L(`<b>Method in one sentence.</b> Arabic Wikipedia is fixed as the reference baseline (1.00×); for every scale-free metric we show each wiki’s own value and its ratio to Arabic, while raw volumes are read alongside per-active-user and per-100k-active-user rates. The five-wiki comparison uses harmonized group tiers (merging <code>editor</code> and <code>extendedconfirmed</code> where present; Italian Wikipedia has neither) and a multilingual bot definition.`,
        `<b>المنهج في جملة واحدة.</b> تُثبَّت ويكيبيديا العربية مرجعًا (1.00×)؛ ولكل مقياس مستقل عن الحجم نعرض قيمة كل ويكيبيديا ونسبتها إلى العربية، بينما تُقرأ الأحجام الخام جنبًا إلى جنب مع المعدلات لكل مستخدم نشط ولكل 100 ألف مستخدم. تستخدم مقارنة الويكيبيديات الخمس فئات مجموعات منسّقة (دمج <code>editor</code> و<code>extendedconfirmed</code> حيث توجد؛ ولا توجد أي منهما في الإيطالية) وتعريفًا متعدد اللغات للبوتات.`)}</p>
        <p>${L(`<b>Headline result.</b> Raw totals follow project size (English Wikipedia dominates volume), but the scale-free picture is plural: <b>${esc(maxEpu.name)}</b> leads edits per active user, <b>${esc(maxCre.name)}</b> leads new-article production per 100k active users, and <b>${esc(maxSize.name)}</b> has the longest articles. Arabic Wikipedia sits at <b>${f2(ar.d.editsPerUser)}</b> edits/user and <b>${f0(ar.d.creationsPerUser * 100000)}</b> new articles per 100k active users, leading on <b>${arLead}</b> of 5 headline scale-free measures. This is a descriptive comparison, not a quality ranking.`,
        `<b>النتيجة الرئيسية.</b> تتبع الإجماليات الخام حجم المشروع (الإنجليزية تهيمن على الحجم)، لكن الصورة المستقلة عن الحجم متعددة الأوجه: <b>${esc(maxEpu.name)}</b> تتصدر التعديلات لكل مستخدم نشط، و<b>${esc(maxCre.name)}</b> تتصدر إنتاج المقالات الجديدة لكل 100 ألف مستخدم نشط، و<b>${esc(maxSize.name)}</b> تملك أطول المقالات. وتقع ويكيبيديا العربية عند <b>${f2(ar.d.editsPerUser)}</b> تعديلًا/مستخدم و<b>${f0(ar.d.creationsPerUser * 100000)}</b> مقالًا جديدًا لكل 100 ألف مستخدم نشط، وتتصدر في <b>${arLead}</b> من 5 مقاييس رئيسية مستقلة عن الحجم. هذه مقارنة وصفية وليست ترتيبًا للجودة.`)}</p>
      </div>
      ${cards}
      <div class="cs-finding-grid">${findings.map((x, i) => `<div class="cs-finding"><span class="cs-finding-num">F${i + 1}</span><div>${x}</div></div>`).join('')}</div>`,
      'abstract');
  }

  /* ---------- plain-language guide ---------- */
  function guide(ctx, lang) {
    const L = (en, ar) => T(lang, en, ar);
    const list = buildList(ctx, lang);
    const ar = baseline(list);
    const en = list.find((w) => w.key === 'en');
    const cards = [
      [L('What is being compared?', 'ما الذي يُقارن؟'), L(`Five Wikipedia projects in 2026: English, Arabic, Italian, Ukrainian and Chinese. Core metrics count only <b>namespace 0 (articles)</b>: edits, distinct articles edited, new articles created, and bytes added or removed in article edits. The year runs from 2026-01-01 through ${esc(ctx.en.meta.latest_date || '')} UTC, the latest available replica day.`, `خمسة مشاريع ويكيبيديا في 2026: الإنجليزية والعربية والإيطالية والأوكرانية والصينية. تقيس المقاييس الأساسية <b>النطاق 0 (المقالات)</b> فقط: التعديلات، والمقالات المتميزة المعدلة، والمقالات الجديدة المنشأة، والبايتات المضافة أو المحذوفة في تعديلات المقالات. تمتد السنة من 2026-01-01 حتى ${esc(ctx.en.meta.latest_date || '')} بتوقيت UTC، وهو آخر يوم متاح في النسخة المتماثلة.`)],
      [L('What “Arabic baseline” means', 'معنى «المرجع العربي»'), L(`Arabic Wikipedia is shown as <b>1.00×</b>. For any metric, another wiki’s ratio is <b>its value ÷ Arabic’s value</b>. A ratio of 1.50× means that wiki is 50% higher than Arabic on that measure; 0.80× means 20% lower. The baseline is a reading aid, not a verdict: some measures are “higher is more activity” and others are simply descriptive.`, `تُعرض ويكيبيديا العربية عند <b>1.00×</b>. ولأي مقياس، نسبة أي ويكيبيديا أخرى هي <b>قيمتها ÷ قيمة العربية</b>. نسبة 1.50× تعني أن تلك الويكيبيديا أعلى بنسبة 50% من العربية في ذلك المقياس؛ و0.80× تعني أقل بنسبة 20%. المرجع أداة قراءة لا حكم: بعض المقاييس «الأعلى = نشاط أكثر» وبعضها وصفي فقط.`)],
      [L('Raw totals vs per-active-user rates', 'الإجماليات الخام مقابل المعدلات لكل مستخدم نشط'), L(`The five wikis have very different active-user counts: ${list.map((w) => `${w.short} <b>${f0(w.d.active)}</b>`).join(' · ')}. Dividing by active users puts every project on one scale: Arabic Wikipedia records <b>${f2(ar.d.editsPerUser)}</b> edits per active user, English Wikipedia <b>${f2(en.d.editsPerUser)}</b>, and the other three are shown in the tables. Parts of this study use per-100,000-active-user rates for counts such as new articles or block actions.`, `تملك ويكيبيديا الإنجليزية <b>${f0(en.d.active)}</b> مستخدم نشط مقابل <b>${f0(ar.d.active)}</b> للعربية، لذا تكون إجماليات الإنجليزية الخام أكبر بكثير بطبيعة الحال. القسمة على المستخدمين النشطين تضع كل المشاريع على مقياس واحد: تسجل العربية <b>${f2(ar.d.editsPerUser)}</b> تعديلًا لكل مستخدم نشط مقابل <b>${f2(en.d.editsPerUser)}</b> للإنجليزية. وتستخدم أجزاء من الدراسة معدلات لكل 100 ألف مستخدم نشط لأعداد مثل المقالات الجديدة أو إجراءات المنع.`)],
      [L('Content footprint and article size', 'البصمة المحتوائية وحجم المقالة'), L(`Distinct articles edited in 2026 is our <b>observed content footprint</b> (not total wiki size). We also compare bytes added per active user, average new-article size, mean article length after edits, redirect share and creation gaps. For example, Arabic Wikipedia adds <b>${bytes(ar.d.addedPerUser)}</b> per active user and its mean article length after edits is <b>${f0(ar.d.avgRev)} B</b>.`, `المقالات المتميزة المعدلة في 2026 هي <b>بصمتنا المحتوائية المرصودة</b> (وليست الحجم الكلي للويكي). ونقارن أيضًا البايتات المضافة لكل مستخدم نشط، ومتوسط حجم المقالة الجديدة، ومتوسط طول المقالة بعد التعديلات، وحصة التحويلات، وفجوات الإنشاء. مثلًا تضيف العربية <b>${bytes(ar.d.addedPerUser)}</b> لكل مستخدم نشط ومتوسط طول مقالتها بعد التعديلات <b>${f0(ar.d.avgRev)} B</b>.`)],
      [L('Groups, concentration and participation', 'المجموعات والتركّز والمشاركة'), L(`Every account is placed in one exclusive primary tier (highest role): anonymous/temp, new registered, autoconfirmed, editor/extended-confirmed, advanced rights, sysop, high privilege, bot. Tiers are harmonized across wikis: English and Chinese have <code>extendedconfirmed</code>; Arabic and Ukrainian have <code>editor</code>; Italian has no middle tier. We compare edit shares by tier, top-10 user concentration and the share of users with 101+ or 501+ edits.`, `يُوضع كل حساب في فئة أساسية واحدة حصرية (أعلى دور): مجهول/مؤقت، مسجل جديد، مؤكد تلقائيًا، محرر/مؤكد موسّع، صلاحيات متقدمة، إداري، صلاحيات عليا، بوت. تُنسّق الفئات عبر الويكيبيديات: الإنجليزية والصينية لديها <code>extendedconfirmed</code>؛ والعربية والأوكرانية لديها <code>editor</code>؛ والإيطالية بلا فئة وسطى. ونقارن حصص التعديلات حسب الفئة، وتركّز أفضل 10 مستخدمين، وحصة المستخدمين بـ101+ أو 501+ تعديل.`)],
      [L('Time, seasonality and UTC', 'الزمن والموسمية وتوقيت UTC'), L(`Monthly shares show each wiki’s own seasonality; weekday and hour charts show when edits occur in <b>UTC</b>. Because communities span different local time zones, UTC charts compare observed timing on a common clock, not local working hours. The section reports peak UTC hour, top-four-hour concentration, weekend share and monthly coefficient of variation.`, `تُظهر الحصص الشهرية موسمية كل ويكي؛ وتُظهر مخططات أيام الأسبوع والساعات متى تحدث التعديلات بتوقيت <b>UTC</b>. ولأن المجتمعات تمتد عبر مناطق زمنية محلية مختلفة، تقارن مخططات UTC التوقيت المرصود على ساعة موحدة لا ساعات العمل المحلية. ويعرض القسم ذروة الساعة بتوقيت UTC، وتركّز أعلى أربع ساعات، وحصة نهاية الأسبوع، ومعامل اختلاف التعديلات الشهرية.`)],
      [L('Moderation and AI-related blocks', 'الإشراف والمنع المرتبط بالذكاء الاصطناعي'), L(`Block statistics come from the 2026 MediaWiki block log: <code>block</code> + <code>reblock</code> are block actions; unblocks and other events are reported separately. Rates are normalized per 100,000 active users. AI-related blocks are detected by keyword/regex patterns over free-text summaries in five languages; this is recall-oriented and cannot detect undocumented AI use.`, `تأتي إحصاءات المنع من سجل منع ميدياويكي لعام 2026: <code>block</code> + <code>reblock</code> هما إجراءات المنع؛ وتُعرض حالات رفع المنع والأحداث الأخرى منفصلة. وتُطبَّع المعدلات لكل 100 ألف مستخدم نشط. تُكتشف حالات المنع المرتبطة بالذكاء الاصطناعي عبر أنماط كلمات مفتاحية وتعبيرات نمطية في ملخصات حرة بخمس لغات؛ وهذا موجّه للاستدعاء ولا يستطيع كشف استخدام غير موثّق للذكاء الاصطناعي.`)],
      [L('Bots and what is not measured', 'البوتات وما لا يُقاس'), L(`Bots are excluded by default; a bot is an account in <code>bot</code>/<code>flow-bot</code> or a username containing <code>bot</code>, <code>بوت</code>, <code>бот</code>, <code>机器人</code>, <code>機器人</code> or <code>機械人</code> (case-insensitive). The header switch flips every page and this case study between bot-excluded and all-accounts datasets. This study does not measure readership, article quality, editor retention or reversion rates; higher is not automatically better.`, `تُستبعد البوتات افتراضيًا؛ والبوت هو حساب في <code>bot</code>/<code>flow-bot</code> أو اسم مستخدم يحتوي <code>bot</code> أو <code>بوت</code> أو <code>бот</code> أو <code>机器人</code> أو <code>機器人</code> أو <code>機械人</code> (غير حساس لحالة الأحرف). يبدّل مفتاح الترويسة كل الصفحات ودراسة الحالة بين مجموعة استبعاد البوتات ومجموعة جميع الحسابات. لا تقيس هذه الدراسة القراءات أو جودة المقالات أو استمرار المحررين أو معدلات الاسترجاع؛ والأعلى ليس أفضل تلقائيًا.`)]
    ];
    const map = [
      [L('Master comparison vs Arabic baseline', 'المقارنة الرئيسية مقابل المرجع العربي'), '#five-wikis'],
      [L('Content & creation', 'المحتوى والإنشاء'), '#five-wiki-content'],
      [L('Community & groups', 'المجتمع والمجموعات'), '#five-wiki-groups'],
      [L('Time & rhythm', 'الزمن والإيقاع'), '#five-wiki-time'],
      [L('Scorecard & rankings', 'بطاقة التقييم والترتيب'), '#five-wiki-scorecard'],
      [L('Moderation & AI blocks', 'الإشراف ومنع الذكاء الاصطناعي'), '#five-wiki-blocks'],
      [L('Detailed five-wiki tables & lists', 'جداول وقوائم تفصيلية للويكيبيديات الخمس'), '#part-2']
    ];
    return section(L('How to read this case study — plain-language guide', 'كيف تقرأ دراسة الحالة — دليل مبسّط'),
      L('A short orientation for readers who want the logic before the tables. Part 1 compares all five wikis with Arabic as the baseline; Part 2 adds detailed five-wiki tables and side-by-side lists, always with one column per wiki.', 'توجيه مختصر لمن يريد المنطق قبل الجداول. يقارن الجزء 1 الويكيبيديات الخمس مع العربية كمرجع؛ ويضيف الجزء 2 جداول تفصيلية وقوائم جنبًا إلى جنب للويكيبيديات الخمس، بعمود لكل ويكي دائمًا.'),
      `<div class="cs-method-grid">${cards.map(([h, p]) => `<div class="panel cs-note"><h3>${esc(h)}</h3><p>${p}</p></div>`).join('')}</div>
      <div class="panel cs-callout mt14"><b>${L('Quick reading map.', 'خريطة قراءة سريعة.')}</b> ${map.map(([label, href]) => `<a href="${href}">${esc(label)}</a>`).join(' · ')}</div>`,
      'guide');
  }

  /* ---------- methodology ---------- */
  function methodology(ctx, lang) {
    const L = (en, ar) => T(lang, en, ar);
    const list = buildList(ctx, lang);
    const modeLabel = ctx.mode === 'all' ? L('Bots included', 'البوتات مضمنة') : L('Bots excluded (default)', 'البوتات مستبعدة (افتراضيًا)');
    const cols = list;
    const row = (label, fn) => [esc(label), ...cols.map((w) => esc(fn(w)))];
    const snapshotRows = [
      row(L('Database', 'قاعدة البيانات'), (w) => w.data.meta.source.database),
      row(L('Latest revision day', 'آخر يوم في النسخة'), (w) => w.data.meta.latest_date || ''),
      row(L('Days loaded', 'الأيام المحمّلة'), (w) => f0(w.data.meta.days_covered || w.d.y.days)),
      row(L('Active users (selected view)', 'المستخدمون النشطون (العرض المحدد)'), (w) => f0(w.d.active)),
      row(L('Middle editorial tier', 'الفئة التحريرية الوسطى'), (w) => w.key === 'en' || w.key === 'zh' ? 'extendedconfirmed' : (w.key === 'ar' || w.key === 'uk' ? 'editor' : L('none', 'لا توجد'))),
      row(L('Namespace / timezone', 'النطاق / المنطقة الزمنية'), () => '0 / UTC'),
      row(L('Account filter in this view', 'مرشّح الحسابات في هذا العرض'), () => modeLabel),
      row(L('Source access', 'الوصول للمصدر'), (w) => w.data.meta.source.tool || 'Toolforge')
    ];
    const snapshot = tableBox([L('Dimension', 'البُعد'), ...cols.map((w) => w.name)], snapshotRows);
    const formulas = [
      [L('Per active user', 'لكل مستخدم نشط'), 'M / active_users', L('Normalizes counts by the contributing population.', 'تطبيع الأعداد حسب السكان المساهمين.')],
      [L('Per 100,000 active users', 'لكل 100 ألف مستخدم نشط'), 'M / active_users × 100,000', L('Used for counts such as new articles, block actions and AI-related blocks.', 'تُستخدم لأعداد مثل المقالات الجديدة وإجراءات المنع والمنع المرتبط بالذكاء الاصطناعي.')],
      [L('Ratio to Arabic baseline', 'النسبة إلى المرجع العربي'), 'value_wiki / value_Arabic', L('1.00× = equal to Arabic Wikipedia; >1.00× = higher, <1.00× = lower on scale-free metrics.', '1.00× = مساوٍ لويكيبيديا العربية؛ >1.00× = أعلى، <1.00× = أدنى في المقاييس المستقلة عن الحجم.')],
      [L('Per 1,000 articles edited', 'لكل 1000 مقالة معدلة'), 'M / pages × 1,000', L('Content-footprint normalization using distinct namespace 0 pages edited in 2026.', 'تطبيع بالبصمة المحتوائية باستخدام صفحات النطاق 0 المتميزة المعدلة في 2026.')],
      [L('Bot definition', 'تعريف البوت'), 'bot / flow-bot OR name contains bot · بوت · бот · 机器人 · 機器人 · 機械人', L('Applied per wiki; multilingual username matches catch unflagged bots.', 'يُطبَّق لكل ويكي؛ ومطابقة أسماء المستخدمين متعددة اللغات تلتقط البوتات غير المعلّمة.')],
      [L('Group tier mapping', 'تصنيف فئات المجموعات'), 'extendedconfirmed + editor → Editor / extended; missing tier = ' + L('none', 'لا توجد'), L('Harmonized so the five groups remain comparable; Italian Wikipedia has no middle tier.', 'تُنسّق لتبقى المجموعات الخمس قابلة للمقارنة؛ ولا توجد فئة وسطى في الإيطالية.')]
    ];
    const formulaTable = tableBox([L('Normalization', 'التطبيع'), L('Formula / rule', 'الصيغة / القاعدة'), L('Interpretation', 'التفسير')], formulas.map((r) => [`<b>${esc(r[0])}</b>`, `<code class="cs-code">${esc(r[1])}</code>`, r[2]]));
    const links = list.map((w) => `<a href="${w.docsPage}">${esc(w.short)} ${L('documentation', 'توثيق')}</a>`).join(' · ');
    return section(L('Data, scope & methodology', 'البيانات والنطاق والمنهجية'),
      L('Same definitions across five projects; Arabic Wikipedia fixed as the baseline. The methodology separates raw scale, per-user intensity and content-footprint normalization so no single denominator silently drives the conclusion.',
        'التعريفات نفسها عبر خمسة مشاريع؛ وويكيبيديا العربية مرجع ثابت. تفصل المنهجية بين الحجم الخام والكثافة لكل مستخدم والتطبيع بالبصمة المحتوائية كي لا يفرض مقسوم واحد الاستنتاج خفية.'),
      `${snapshot}
      <div class="mt14">${formulaTable}</div>
      <div class="cs-method-grid mt14">
        <div class="panel cs-note"><h3>${L('Why Arabic Wikipedia is the baseline', 'لماذا ويكيبيديا العربية هي المرجع؟')}</h3><p>${L(`The brief asks for a five-wiki comparison anchored to the Arabic site. Setting Arabic scale-free values to <b>1.00×</b> makes that anchor explicit in every table and chart: each other project’s ratio is read directly against Arabic, and Arabic’s own rank among the five is always visible. It does not imply that Arabic Wikipedia is “normal” or a standard for quality; it is simply the common reference denominator for this comparison.`,
        `يطلب التكليف مقارنة بين خمسة مشاريع ترتكز إلى الموقع العربي. تحديد القيم العربية المستقلة عن الحجم عند <b>1.00×</b> يجعل هذا الارتكاز صريحًا في كل جدول ومخطط: تُقرأ نسبة كل مشروع آخر مباشرة مقابل العربية، ويظهر دائمًا ترتيب العربية بين الخمسة. ولا يعني ذلك أن ويكيبيديا العربية «طبيعية» أو معيار للجودة؛ بل هي ببساطة المقام المرجعي المشترك لهذه المقارنة.`)}</p></div>
        <div class="panel cs-note"><h3>${L('Why active users and footprint are both used', 'لماذا يُستخدم المستخدمون النشطون والبصمة معًا؟')}</h3><p>${L('Active users are distinct actors with at least one namespace-0 edit in 2026. Dividing by active users answers how much a fixed contributing population produces. Because the dataset has no total article count or dump size, distinct namespace-0 pages edited in 2026 serves as the observed content footprint; per-1,000-pages-edited metrics alongside per-user metrics avoid pretending that active pages equal total wiki size.',
        'المستخدمون النشطون هم الفاعلون المتميزون الذين قاموا بتعديل واحد على الأقل في نطاق المقالات في 2026. القسمة على المستخدمين النشطين تجيب كم ينتج سكان مساهمون بحجم ثابت. ولأن البيانات لا تتضمن إجمالي عدد المقالات أو حجم النسخة الكاملة، تُستخدم صفحات النطاق 0 المتميزة المعدلة في 2026 كبصمة محتوائية مرصودة؛ ومقاييس لكل 1000 صفحة معدلة إلى جانب مقاييس لكل مستخدم تتجنب افتراض أن الصفحات النشطة تساوي حجم الويكي الكلي.')}</p></div>
        <div class="panel cs-note"><h3>${L('Harmonized user groups and bot rule', 'المجموعات المنسّقة وقاعدة البوتات')}</h3><p>${L('Each account gets one primary tier (highest role) to prevent double counting: anonymous/temp, new registered, autoconfirmed, editor/extended-confirmed, advanced rights, sysop, high privilege, bot. English and Chinese Wikipedia have an <code>extendedconfirmed</code> group; Arabic and Ukrainian have <code>editor</code>; Italian Wikipedia has neither, so its “Editor / extended” share is zero. Bots = <code>bot</code>/<code>flow-bot</code> group or username containing <code>bot</code>, <code>بوت</code>, <code>бот</code>, <code>机器人</code>, <code>機器人</code> or <code>機械人</code> (case-insensitive). The header switch flips all five sites and this case study.',
        'يحصل كل حساب على فئة أساسية واحدة (أعلى دور) لمنع العد المزدوج: مجهول/مؤقت، مسجل جديد، مؤكد تلقائيًا، محرر/مؤكد موسّع، صلاحيات متقدمة، إداري، صلاحيات عليا، بوت. تملك الإنجليزية والصينية مجموعة <code>extendedconfirmed</code>؛ والعربية والأوكرانية <code>editor</code>؛ ولا تملك الإيطالية أيًا منهما لذا تكون حصة «محرر/مؤكد موسّع» فيها صفرًا. البوت = مجموعة <code>bot</code>/<code>flow-bot</code> أو اسم مستخدم يحتوي <code>bot</code> أو <code>بوت</code> أو <code>бот</code> أو <code>机器人</code> أو <code>機器人</code> أو <code>機械人</code> (غير حساس لحالة الأحرف). يبدّل مفتاح الترويسة المواقع الخمسة ودراسة الحالة.')}</p></div>
        <div class="panel cs-note"><h3>${L('Block logs and AI-related detection', 'سجلات المنع والكشف المرتبط بالذكاء الاصطناعي')}</h3><p>${L('Block-log totals count <code>block</code> + <code>reblock</code> as block actions; <code>unblock</code> and other actions are shown separately. AI-related blocks are keyword/regex matches over free-text block summaries in English, Arabic, Italian, Ukrainian and Chinese; detection is recall-oriented and reflects documented rationales, not the true prevalence of AI misuse.',
        'تعد سجلات المنع <code>block</code> + <code>reblock</code> إجراءات منع؛ وتُعرض <code>unblock</code> والإجراءات الأخرى منفصلة. حالات المنع المرتبطة بالذكاء الاصطناعي هي مطابقات كلمات مفتاحية/تعبيرات نمطية في ملخصات المنع الحرة بالإنجليزية والعربية والإيطالية والأوكرانية والصينية؛ والكشف موجّه للاستدعاء ويعكس أسبابًا موثقة لا الانتشار الفعلي لإساءة استخدام الذكاء الاصطناعي.')}</p></div>
      </div>
      <div class="panel cs-callout mt14"><b>${L('Reproducibility.', 'إمكانية إعادة الإنتاج.')}</b> ${L('The underlying datasets are <code>data.json</code> (all accounts) and <code>data-nobot.json</code> (bots excluded) in the root and in <code>arwiki/</code>, <code>itwiki/</code>, <code>ukwiki/</code>, <code>zhwiki/</code>, plus five <code>blocks.json</code> files. See', 'البيانات الأساسية هي <code>data.json</code> (جميع الحسابات) و<code>data-nobot.json</code> (البوتات مستبعدة) في الجذر وفي <code>arwiki/</code> و<code>itwiki/</code> و<code>ukwiki/</code> و<code>zhwiki/</code>، إضافة إلى خمسة ملفات <code>blocks.json</code>. انظر')} ${links}.</div>`,
      'methodology');
  }

  /* ---------- Part 1 section 1: master comparison ---------- */
  function renderMaster(ctx, lang) {
    const L = (en, ar) => T(lang, en, ar);
    const list = buildList(ctx, lang);
    const ar = baseline(list);
    const rawTable = tableBox([
      L('Wiki', 'الويكيبيديا'),
      { label: L('Active users', 'المستخدمون النشطون'), num: true },
      { label: L('Namespace 0 edits', 'تعديلات النطاق 0'), num: true },
      { label: L('Articles edited', 'المقالات المعدلة'), num: true },
      { label: L('New articles', 'المقالات الجديدة'), num: true },
      { label: L('Block actions', 'إجراءات المنع'), num: true },
      { label: L('Site pages', 'صفحات الموقع'), num: true }
    ], list.map((w) => [
      nameLink(w, lang),
      h(f0(w.d.active)), h(f0(w.d.edits)), h(f0(w.d.pages)), h(f0(w.d.n)), h(f0(w.bs.block_actions || 0)),
      c(`<a href="${w.site}">${L('Home', 'الرئيسية')}</a> · <a href="${w.blocksPage}">${L('Blocks', 'سجل المنع')}</a>`)
    ]));
    const metrics = [
      { label: L('Edits / active user', 'تعديلات/مستخدم نشط'), get: (w) => w.d.editsPerUser, fmt: f2 },
      { label: L('New articles / 100k active', 'مقالات جديدة/100 ألف نشط'), get: (w) => w.d.creationsPerUser * 100000, fmt: f0 },
      { label: L('Bytes added / active user', 'بايتات مضافة/مستخدم نشط'), get: (w) => w.d.addedPerUser, fmt: bytes },
      { label: L('Mean article length', 'متوسط طول المقالة'), get: (w) => w.d.avgRev, fmt: (v) => f0(v) + ' B' },
      { label: L('Creators / 100k active', 'منشئون/100 ألف نشط'), get: (w) => w.d.creatorsPer100k, fmt: f0 },
      { label: L('Top-10 edit share', 'حصة أفضل 10 من التعديلات'), get: (w) => w.top.top10Share, fmt: (v) => pct(v, 1) },
      { label: L('Block actions / 100k active', 'إجراءات منع/100 ألف نشط'), get: (w) => w.blockRate, fmt: f0 },
      { label: L('AI blocks / 100k active', 'منع ذكاء اصطناعي/100 ألف نشط'), get: (w) => w.aiRate, fmt: f1 }
    ];
    const cell = (w, met) => {
      const v = met.get(w);
      return c(`<b>${esc(met.fmt(v))}</b>${w.key === 'ar' ? `<br><span class="cs-baseline-tag">${L('1.00× baseline', '1.00× المرجع')}</span>` : `<br>${ratioTag(v, met.get(ar), lang)}`}`);
    };
    const masterTable = tableBox([L('Wiki', 'الويكيبيديا'), ...metrics.map((m) => m.label)], list.map((w) => [nameLink(w, lang), ...metrics.map((m) => cell(w, m))]));
    const barsFor = (metric, label, sub, fmtDisplay) => horizontalBox(label, sub, list.map((w) => ({
      label: w.name, value: metric(w), color: w.color,
      display: `${fmtDisplay(metric(w))}${w.key === 'ar' ? L(' · baseline', ' · المرجع') : ` · ${ratioFmt(div(metric(w), metric(ar)))}`}`,
      title: `${w.name}: ${fmtDisplay(metric(w))}`
    })));
    const charts = chartGrid([
      barsFor((w) => w.d.editsPerUser, L('Edits per active user — five wikis', 'التعديلات لكل مستخدم نشط — خمس ويكيبيديات'), L('Actual value shown; ratio to Arabic baseline appended', 'القيمة الفعلية معروضة؛ والنسبة إلى المرجع العربي ملحقة'), f2),
      barsFor((w) => w.d.creationsPerUser * 100000, L('New articles per 100,000 active users', 'المقالات الجديدة لكل 100 ألف مستخدم نشط'), L('Non-redirect namespace 0 creations ÷ active users × 100,000', 'إنشاءات النطاق 0 غير التحويلية ÷ المستخدمون النشطون × 100,000'), f0),
      barsFor((w) => w.d.addedPerUser, L('Bytes added per active user', 'البايتات المضافة لكل مستخدم نشط'), L('Positive byte deltas ÷ active users', 'فروق البايتات الموجبة ÷ المستخدمون النشطون'), bytes),
      barsFor((w) => w.d.avgRev, L('Mean article length after edits', 'متوسط طول المقالة بعد التعديلات'), L('Sum of revision lengths ÷ edits (bytes)', 'مجموع أطوال المراجعات ÷ التعديلات (بايت)'), (v) => f0(v) + ' B'),
      barsFor((w) => w.blockRate, L('Block actions per 100,000 active users', 'إجراءات المنع لكل 100 ألف مستخدم نشط'), L('Block + reblock actions ÷ active users × 100,000', 'إجراءات block + reblock ÷ المستخدمون النشطون × 100,000'), f0),
      barsFor((w) => w.aiRate, L('AI-related blocks per 100,000 active users', 'المنع المرتبط بالذكاء الاصطناعي لكل 100 ألف مستخدم نشط'), L('Keyword-detected AI-related block + reblock actions per 100k active', 'إجراءات المنع المرتبطة بالذكاء المكتشفة بالكلمات المفتاحية لكل 100 ألف نشط'), f1)
    ], 2);
    const leaders = [
      [L('Edits / active user', 'تعديلات/مستخدم نشط'), maxBy(list, (w) => w.d.editsPerUser), ar.d.editsPerUser, (w) => w.d.editsPerUser, f2],
      [L('New articles / 100k active', 'مقالات جديدة/100 ألف نشط'), maxBy(list, (w) => w.d.creationsPerUser * 100000), ar.d.creationsPerUser * 100000, (w) => w.d.creationsPerUser * 100000, f0],
      [L('Bytes added / active user', 'بايتات مضافة/مستخدم نشط'), maxBy(list, (w) => w.d.addedPerUser), ar.d.addedPerUser, (w) => w.d.addedPerUser, bytes],
      [L('Mean article length', 'متوسط طول المقالة'), maxBy(list, (w) => w.d.avgRev), ar.d.avgRev, (w) => w.d.avgRev, (v) => f0(v) + ' B'],
      [L('Block actions / 100k active', 'إجراءات منع/100 ألف نشط'), maxBy(list, (w) => w.blockRate), ar.blockRate, (w) => w.blockRate, f0],
      [L('AI blocks / 100k active', 'منع ذكاء اصطناعي/100 ألف نشط'), maxBy(list, (w) => w.aiRate), ar.aiRate, (w) => w.aiRate, f1]
    ];
    const leadLines = leaders.map(([label, w, base, get, fmt]) => `${label}: <b>${esc(w.name)}</b> (${esc(fmt(get(w)))}, ${w.key === 'ar' ? L('Arabic baseline itself, 1.00×', 'المرجع العربي نفسه، 1.00×') : `${ratioFmt(div(get(w), base))} ${L('Arabic baseline', 'المرجع العربي')}`})`).join(' · ');
    return section(L('Arabic-baseline master comparison — all five wikis', 'المقارنة الرئيسية مقابل المرجع العربي — الويكيبيديات الخمس'),
      L(`All five projects on raw and scale-free scales, with <b>Arabic Wikipedia fixed at 1.00×</b>. Each scale-free cell shows the wiki’s value and its ratio to Arabic; ratios are computed on the selected view (${ctx.mode === 'all' ? 'bots included' : 'bots excluded'}) and are not a quality ranking.`,
        `المشاريع الخمسة على مقاييس خام ومستقلة عن الحجم، مع <b>تثبيت ويكيبيديا العربية عند 1.00×</b>. تعرض كل خلية مستقلة عن الحجم قيمة الويكيبيديا ونسبتها إلى العربية؛ وتُحتسب النسب وفق العرض المحدد (${ctx.mode === 'all' ? 'البوتات مضمنة' : 'البوتات مستبعدة'}) وليست ترتيبًا للجودة.`),
      `<div class="panel cs-callout"><p>${L(`<b>Reading against the Arabic baseline.</b> Arabic Wikipedia has <b>${f0(ar.d.active)}</b> active users, <b>${f0(ar.d.edits)}</b> namespace 0 edits and <b>${f0(ar.d.n)}</b> new non-redirect articles in 2026. Its scale-free reference values: <b>${f2(ar.d.editsPerUser)}</b> edits/active user, <b>${f0(ar.d.creationsPerUser * 100000)}</b> new articles/100k active, <b>${bytes(ar.d.addedPerUser)}</b> added/active and <b>${f0(ar.d.avgRev)} B</b> mean article length. A ratio above 1.00× is above Arabic on that measure.`,
      `<b>القراءة مقابل المرجع العربي.</b> تملك ويكيبيديا العربية <b>${f0(ar.d.active)}</b> مستخدم نشط، و<b>${f0(ar.d.edits)}</b> تعديلًا في نطاق المقالات، و<b>${f0(ar.d.n)}</b> مقالًا جديدًا غير تحويلية في 2026. قيمها المرجعية المستقلة عن الحجم: <b>${f2(ar.d.editsPerUser)}</b> تعديلًا/مستخدم نشط، و<b>${f0(ar.d.creationsPerUser * 100000)}</b> مقالًا جديدًا/100 ألف نشط، و<b>${bytes(ar.d.addedPerUser)}</b> مضافًا/نشط، و<b>${f0(ar.d.avgRev)} B</b> متوسط طول المقالة. النسبة فوق 1.00× أعلى من العربية في ذلك المقياس.`)}</p></div>
      <div class="mt14">${chartCard(L('Raw 2026 volumes — selected bot view', 'الأحجام الخام لعام 2026 — عرض البوتات المحدد'), L('Raw counts follow project size; compare scale-free metrics below', 'الأعداد الخام تتبع حجم المشروع؛ قارن المقاييس المستقلة عن الحجم أدناه'), rawTable)}</div>
      <div class="mt14">${chartCard(L('Scale-free master table — Arabic Wikipedia = 1.00× baseline', 'جدول المقاييس المستقلة عن الحجم — ويكيبيديا العربية = 1.00×'), L('Each cell: value and ratio to Arabic (selected view).', 'كل خلية: القيمة والنسبة إلى العربية (العرض المحدد).'), masterTable)}</div>
      <div class="mt14">${charts}</div>
      <div class="panel cs-note mt14"><p><b>${L('Leaders on each scale-free measure', 'المتصدرون في كل مقياس مستقل عن الحجم')}</b> ${leadLines}.</p><p>${L('Because Arabic is the baseline, an Arabic value of 1.00× on every ratio column is expected by construction, not an achievement. Use the ratios to see which wikis are above or below Arabic on each specific measure, and the scorecard section for Arabic’s rank across all measures.', 'لأن العربية هي المرجع، فإن قيمة 1.00× في كل عمود نسبة متوقعة بحكم البناء وليست إنجازًا. استخدم النسب لمعرفة الويكيبيديات الأعلى أو الأدنى من العربية في كل مقياس محدد، واستخدم قسم بطاقة التقييم لترتيب العربية عبر جميع المقاييس.')}</p></div>`,
      'five-wikis');
  }

  /* ---------- Part 1 section 2: content & creation ---------- */
  function renderContent(ctx, lang) {
    const L = (en, ar) => T(lang, en, ar);
    const list = buildList(ctx, lang);
    const ar = baseline(list);
    const maxSize = maxBy(list, (w) => w.d.avgRev);
    const maxCreSize = maxBy(list, (w) => w.d.avgCre);
    const maxRedirect = maxBy(list, (w) => w.d.redirectShare);
    const maxCreatorRate = maxBy(list, (w) => w.d.creatorsPer100k);
    const minGap = minBy(list, (w) => w.d.gapMedian);
    const rows = list.map((w) => [
      nameLink(w, lang),
      c(`<b>${f0(w.d.pages)}</b>`),
      c(`<b>${bytes(w.d.addedPerUser)}</b><br>${ratioTag(w.d.addedPerUser, ar.d.addedPerUser, lang)}`),
      h(bytes(w.d.netPerUser)),
      c(`<b>${f0(w.d.avgCre)} B</b><br>${ratioTag(w.d.avgCre, ar.d.avgCre, lang)}`),
      c(`<b>${f0(w.d.avgRev)} B</b><br>${ratioTag(w.d.avgRev, ar.d.avgRev, lang)}`),
      c(`<b>${pct(w.d.redirectShare, 1)}</b><br>${ratioTag(w.d.redirectShare, ar.d.redirectShare, lang)}`),
      c(`<b>${f0(w.d.creatorsPer100k)}</b><br>${ratioTag(w.d.creatorsPer100k, ar.d.creatorsPer100k, lang)}`),
      h(f2(w.d.creationsPerCreator)),
      c(`<b>${f1(w.d.gapMedian)} min</b><br>${ratioTag(w.d.gapMedian, ar.d.gapMedian, lang)}`)
    ]);
    const table = tableBox([
      L('Wiki', 'الويكيبيديا'),
      { label: L('Articles edited', 'المقالات المعدلة'), num: true },
      { label: L('Bytes added / active', 'بايتات مضافة/نشط'), num: true },
      { label: L('Net bytes / active', 'صافي البايتات/نشط'), num: true },
      { label: L('Avg new article', 'متوسط المقالة الجديدة'), num: true },
      { label: L('Mean article length', 'متوسط طول المقالة'), num: true },
      { label: L('Redirect share', 'حصة التحويلات'), num: true },
      { label: L('Creators / 100k active', 'منشئون/100 ألف نشط'), num: true },
      { label: L('Articles / creator', 'مقالات/منشئ'), num: true },
      { label: L('Median creation gap', 'وسيط فجوة الإنشاء'), num: true }
    ], rows);
    const bars = (get, label, sub, fmt) => horizontalBox(label, sub, list.map((w) => {
      const v = get(w);
      return { label: w.name, value: v, color: w.color, display: `${fmt(v)}${w.key === 'ar' ? L(' · baseline', ' · المرجع') : ` · ${ratioFmt(div(v, get(ar)))}`}` };
    }));
    const charts = chartGrid([
      bars((w) => w.d.avgRev, L('Mean article length after edits (bytes)', 'متوسط طول المقالة بعد التعديلات (بايت)'), L('Arabic baseline shown at 1.00×', 'المرجع العربي عند 1.00×'), (v) => f0(v) + ' B'),
      bars((w) => w.d.avgCre, L('Average new-article size (bytes)', 'متوسط حجم المقالة الجديدة (بايت)'), L('Non-redirect creations, mean byte length', 'إنشاءات غير تحويلية، متوسط الطول بالبايت'), (v) => f0(v) + ' B'),
      bars((w) => w.d.addedPerUser, L('Bytes added per active user', 'البايتات المضافة لكل مستخدم نشط'), L('Positive byte deltas ÷ active users', 'فروق البايتات الموجبة ÷ المستخدمون النشطون'), bytes),
      bars((w) => w.d.redirectShare, L('Redirect share of new pages', 'حصة التحويلات من الصفحات الجديدة'), L('Redirect creations ÷ all namespace 0 creations', 'إنشاءات التحويلات ÷ جميع إنشاءات النطاق 0'), (v) => pct(v, 1)),
      bars((w) => w.d.creatorsPer100k, L('Creators per 100,000 active users', 'المنشئون لكل 100 ألف مستخدم نشط'), L('Creators of non-redirect new articles ÷ active users', 'منشئو المقالات الجديدة غير التحويلية ÷ المستخدمون النشطون'), f0),
      bars((w) => w.d.gapMedian, L('Median minutes between consecutive creations', 'وسيط الدقائق بين الإنشاءات المتتالية'), L('Lower = faster creation rhythm (descriptive only)', 'الأقل = إيقاع إنشاء أسرع (وصفي فقط)'), (v) => f1(v) + ' min')
    ], 2);
    return section(L('Content footprint, article size & creation dynamics — five wikis', 'البصمة المحتوائية وحجم المقالات وديناميكية الإنشاء — خمس ويكيبيديات'),
      L('How much content each project edits and creates, measured in bytes and pages rather than only edit counts. Arabic Wikipedia is the baseline; ratios compare each wiki with Arabic on the selected view.',
        'كم من المحتوى يعدّله ويُنشئه كل مشروع، مقيسًا بالبايتات والصفحات وليس بعدد التعديلات فقط. ويكيبيديا العربية هي المرجع؛ وتقارن النسب كل ويكي بالعربية في العرض المحدد.'),
      `${statGrid([
        statCard(L('Largest mean article length', 'أكبر متوسط لطول المقالة'), `${f0(maxSize.d.avgRev)} B · ${maxSize.short}`, `${ratioFmt(div(maxSize.d.avgRev, ar.d.avgRev))} ${L('Arabic baseline', 'المرجع العربي')}`, 'pink'),
        statCard(L('Largest average new article', 'أكبر متوسط مقالة جديدة'), `${f0(maxCreSize.d.avgCre)} B · ${maxCreSize.short}`, `${ratioFmt(div(maxCreSize.d.avgCre, ar.d.avgCre))} ${L('Arabic baseline', 'المرجع العربي')}`, 'blue'),
        statCard(L('Highest redirect share', 'أعلى حصة تحويلات'), `${pct(maxRedirect.d.redirectShare, 1)} · ${maxRedirect.short}`, `${ratioFmt(div(maxRedirect.d.redirectShare, ar.d.redirectShare))} ${L('Arabic baseline', 'المرجع العربي')}`, 'purple'),
        statCard(L('Highest creator rate', 'أعلى معدل منشئين'), `${f0(maxCreatorRate.d.creatorsPer100k)}/100k · ${maxCreatorRate.short}`, `${ratioFmt(div(maxCreatorRate.d.creatorsPer100k, ar.d.creatorsPer100k))} ${L('Arabic baseline', 'المرجع العربي')}`, 'teal'),
        statCard(L('Fastest median creation gap', 'أسرع وسيط فجوة إنشاء'), `${f1(minGap.d.gapMedian)} min · ${minGap.short}`, `${ratioFmt(div(minGap.d.gapMedian, ar.d.gapMedian))} ${L('Arabic baseline', 'المرجع العربي')} (${f1(ar.d.gapMedian)} min)`, 'gold')
      ])}
      <div class="mt14">${table}</div>
      <div class="mt14">${charts}</div>
      <div class="panel cs-note mt14"><p><b>${L('Reading content against Arabic.', 'قراءة المحتوى مقابل العربية.')}</b> ${L(`Arabic Wikipedia’s mean article length after edits is <b>${f0(ar.d.avgRev)} B</b> and its average new article is <b>${f0(ar.d.avgCre)} B</b>. English Wikipedia articles are <b>${ratioFmt(div(maxSize.d.avgRev, ar.d.avgRev))}</b> as long on the mean-revision measure, while <b>${esc(maxCreSize.name)}</b> creates the largest new articles on average (<b>${f0(maxCreSize.d.avgCre)} B</b>). Redirect share is <b>${pct(ar.d.redirectShare, 1)}</b> on Arabic Wikipedia versus <b>${pct(maxRedirect.d.redirectShare, 1)}</b> max (${esc(maxRedirect.name)}). A larger article or faster creation is not automatically better: these are descriptive size and timing measures, not quality.`,
        `متوسط طول المقالة العربية بعد التعديلات هو <b>${f0(ar.d.avgRev)} B</b> ومتوسط المقالة الجديدة العربية <b>${f0(ar.d.avgCre)} B</b>. متوسط طول مقالات ويكيبيديا الإنجليزية <b>${ratioFmt(div(maxSize.d.avgRev, ar.d.avgRev))}</b> بالنسبة للعربية على مقياس متوسط المراجعة، بينما تنشئ <b>${esc(maxCreSize.name)}</b> أكبر المقالات الجديدة في المتوسط (<b>${f0(maxCreSize.d.avgCre)} B</b>). حصة التحويلات في العربية <b>${pct(ar.d.redirectShare, 1)}</b> مقابل حد أقصى <b>${pct(maxRedirect.d.redirectShare, 1)}</b> (${esc(maxRedirect.name)}). المقالة الأكبر أو الإنشاء الأسرع ليس أفضل تلقائيًا: هذه مقاييس حجم وتوقيت وصفية لا جودة.`)}</p></div>`,
      'five-wiki-content');
  }

  /* ---------- Part 1 section 3: community & groups ---------- */
  function renderGroups(ctx, lang) {
    const L = (en, ar) => T(lang, en, ar);
    const list = buildList(ctx, lang);
    const ar = baseline(list);
    const maxAnon = maxBy(list, (w) => w.g.shares.anonymous);
    const maxEst = maxBy(list, (w) => w.g.established);
    const maxConc = maxBy(list, (w) => w.top.top10Share);
    const maxHeavy = maxBy(list, (w) => w.g.heavy100);
    const maxTopCreator = maxBy(list, (w) => w.top.top10CreationsShare);
    const groupTable = tableBox([
      L('Wiki', 'الويكيبيديا'),
      { label: L('Anonymous / temp', 'مجهول / مؤقت'), num: true },
      { label: L('New registered', 'مسجل جديد'), num: true },
      { label: L('Autoconfirmed', 'مؤكد تلقائيًا'), num: true },
      { label: L('Editor / extended', 'محرر / مؤكد موسّع'), num: true },
      { label: L('Advanced rights', 'صلاحيات متقدمة'), num: true },
      { label: L('Sysop', 'إداري'), num: true },
      { label: L('High privilege', 'صلاحيات عليا'), num: true },
      { label: L('Bots', 'بوتات'), num: true }
    ], list.map((w) => [
      nameLink(w, lang),
      h(pct(w.g.shares.anonymous, 1)), h(pct(w.g.shares.new_registered, 1)), h(pct(w.g.shares.autoconfirmed, 1)),
      h(pct(w.g.shares.mid, 1)), h(pct(w.g.shares.advanced_editor, 1)), h(pct(w.g.shares.sysop, 1)),
      h(pct(w.g.shares.high_privilege, 1)), h(pct(w.g.shares.bot, 1))
    ]));
    const communityTable = tableBox([
      L('Wiki', 'الويكيبيديا'),
      { label: L('Active users', 'المستخدمون النشطون'), num: true },
      { label: L('Creators share', 'حصة المنشئين'), num: true },
      { label: L('Top-10 edit share', 'حصة أفضل 10 تعديلات'), num: true },
      { label: L('Top-1 edit share', 'حصة المستخدم الأول'), num: true },
      { label: L('101+ edit users', 'مستخدمو 101+ تعديل'), num: true },
      { label: L('501+ edit users', 'مستخدمو 501+ تعديل'), num: true },
      { label: L('Top-10 creators share', 'حصة أفضل 10 منشئين'), num: true },
      { label: L('Average top-20 articles share', 'متوسط حصة أفضل 20 مقالة'), num: true }
    ], list.map((w) => [
      nameLink(w, lang),
      h(f0(w.d.active)),
      c(`<b>${pct(w.d.creatorsShare, 2)}</b><br>${ratioTag(w.d.creatorsShare, ar.d.creatorsShare, lang)}`),
      c(`<b>${pct(w.top.top10Share, 2)}</b><br>${ratioTag(w.top.top10Share, ar.top.top10Share, lang)}`),
      h(pct(w.top.top1Share, 2)),
      c(`<b>${pct(w.g.heavy100, 1)}</b><br>${ratioTag(w.g.heavy100, ar.g.heavy100, lang)}`),
      h(pct(w.g.heavy500, 1)),
      h(pct(w.top.top10CreationsShare, 1)),
      h(pct(w.top.avgTop20ArticleShare, 2))
    ]));
    const bars = (get, label, sub, fmt) => horizontalBox(label, sub, list.map((w) => {
      const v = get(w);
      return { label: w.name, value: v, color: w.color, display: `${fmt(v)}${w.key === 'ar' ? L(' · baseline', ' · المرجع') : ` · ${ratioFmt(div(v, get(ar)))}`}` };
    }));
    const charts = chartGrid([
      bars((w) => w.g.shares.anonymous * 100, L('Anonymous / temporary share of edits', 'حصة المجهولين/المؤقتين من التعديلات'), L('Higher = more editing from non-account actors', 'الأعلى = تعديل أكثر من فاعلين بلا حسابات'), (v) => f1(v) + '%'),
      bars((w) => w.g.established * 100, L('Established registered share of edits', 'حصة المسجلين المؤسسين من التعديلات'), L('Autoconfirmed + editor/extended + advanced + sysop + high privilege', 'مؤكد تلقائيًا + محرر/موسّع + متقدم + إداري + صلاحيات عليا'), (v) => f1(v) + '%'),
      bars((w) => w.top.top10Share * 100, L('Top-10 users’ share of namespace 0 edits', 'حصة أفضل 10 مستخدمين من تعديلات النطاق 0'), L('Top 10 by annual edits ÷ all annual edits', 'أفضل 10 حسب التعديلات السنوية ÷ جميع التعديلات السنوية'), (v) => f2(v) + '%'),
      bars((w) => w.g.heavy100 * 100, L('Share of active users with 101+ edits', 'حصة المستخدمين النشطين بـ101+ تعديل'), L('From group edit-count histograms', 'من مدرجات عدد التعديلات في المجموعات'), (v) => f1(v) + '%'),
      bars((w) => w.top.top10CreationsShare * 100, L('Top-10 creators’ share of new articles', 'حصة أفضل 10 منشئين من المقالات الجديدة'), L('Top 10 creators’ non-redirect creations ÷ all creations', 'إنشاءات أفضل 10 منشئين غير التحويلية ÷ جميع الإنشاءات'), (v) => f1(v) + '%'),
      bars((w) => w.g.shares.bot * 100, L('Bot share of edits', 'حصة البوتات من التعديلات'), L('Selected bot view — bots are excluded by default', 'عرض البوتات المحدد — البوتات مستبعدة افتراضيًا'), (v) => f1(v) + '%')
    ], 2);
    return section(L('Community composition & participation — five wikis', 'تركيب المجتمع والمشاركة — خمس ويكيبيديات'),
      L('Group edit shares, concentration and participation across the five communities, with Arabic Wikipedia as the reference. Group tiers are harmonized: English and Chinese use <code>extendedconfirmed</code>; Arabic and Ukrainian use <code>editor</code>; Italian Wikipedia has no middle tier.',
        'حصص تعديلات المجموعات والتركّز والمشاركة في المجتمعات الخمسة، مع ويكيبيديا العربية مرجعًا. فئات المجموعات منسّقة: الإنجليزية والصينية تستخدمان <code>extendedconfirmed</code>؛ والعربية والأوكرانية <code>editor</code>؛ ولا توجد فئة وسطى في الإيطالية.'),
      `${statGrid([
        statCard(L('Highest anonymous / temp share', 'أعلى حصة مجهولين/مؤقتين'), `${pct(maxAnon.g.shares.anonymous, 1)} · ${maxAnon.short}`, `${ratioFmt(div(maxAnon.g.shares.anonymous, ar.g.shares.anonymous))} ${L('Arabic baseline', 'المرجع العربي')} (${pct(ar.g.shares.anonymous, 1)})`, 'gold'),
        statCard(L('Highest established registered share', 'أعلى حصة مسجلين مؤسسين'), `${pct(maxEst.g.established, 1)} · ${maxEst.short}`, `${ratioFmt(div(maxEst.g.established, ar.g.established))} ${L('Arabic baseline', 'المرجع العربي')} (${pct(ar.g.established, 1)})`, 'teal'),
        statCard(L('Highest top-10 concentration', 'أعلى تركّز أفضل 10'), `${pct(maxConc.top.top10Share, 2)} · ${maxConc.short}`, `${ratioFmt(div(maxConc.top.top10Share, ar.top.top10Share))} ${L('Arabic baseline', 'المرجع العربي')}`, 'pink'),
        statCard(L('Highest share with 101+ edits', 'أعلى حصة بـ101+ تعديل'), `${pct(maxHeavy.g.heavy100, 1)} · ${maxHeavy.short}`, `${ratioFmt(div(maxHeavy.g.heavy100, ar.g.heavy100))} ${L('Arabic baseline', 'المرجع العربي')}`, 'purple'),
        statCard(L('Highest top-10 creator share', 'أعلى حصة أفضل 10 منشئين'), `${pct(maxTopCreator.top.top10CreationsShare, 1)} · ${maxTopCreator.short}`, `${ratioFmt(div(maxTopCreator.top.top10CreationsShare, ar.top.top10CreationsShare))} ${L('Arabic baseline', 'المرجع العربي')} (${pct(ar.top.top10CreationsShare, 1)})`, 'blue')
      ])}
      <div class="mt14">${chartCard(L('Edit share by harmonized primary user tier', 'حصة التعديلات حسب فئة المستخدم الأساسية المنسّقة'), L('Exclusive highest-role tiers; shares sum to ~100% per wiki', 'فئات حصرية بأعلى دور؛ المجموع ~100% لكل ويكي'), groupTable)}</div>
      <div class="mt14">${chartCard(L('Concentration and participation metrics', 'مقاييس التركّز والمشاركة'), L('Top-10 shares, participation depth and creator concentration', 'حصص أفضل 10، وعمق المشاركة، وتركّز المنشئين'), communityTable)}</div>
      <div class="mt14">${charts}</div>
      <div class="panel cs-note mt14"><p><b>${L('Reading community structure against Arabic.', 'قراءة بنية المجتمع مقابل العربية.')}</b> ${L(`Arabic Wikipedia’s anonymous/temporary edit share is <b>${pct(ar.g.shares.anonymous, 1)}</b> and its top-10 users produce <b>${pct(ar.top.top10Share, 2)}</b> of edits. The most anonymous-heavy community is <b>${esc(maxAnon.name)}</b> (${pct(maxAnon.g.shares.anonymous, 1)}), the most top-10-concentrated is <b>${esc(maxConc.name)}</b> (${pct(maxConc.top.top10Share, 2)}), and <b>${esc(maxHeavy.name)}</b> has the largest share of active users with 101+ edits (${pct(maxHeavy.g.heavy100, 1)}). Because group systems and community norms differ, read these as structural descriptions, not measures of community “health”.`,
        `حصة تعديلات المجهولين/المؤقتين في ويكيبيديا العربية <b>${pct(ar.g.shares.anonymous, 1)}</b> وينتج أفضل 10 مستخدمين فيها <b>${pct(ar.top.top10Share, 2)}</b> من التعديلات. وأكثر مجتمع يعتمد على المجهولين هو <b>${esc(maxAnon.name)}</b> (${pct(maxAnon.g.shares.anonymous, 1)})، وأكثرها تركّزًا في أفضل 10 هو <b>${esc(maxConc.name)}</b> (${pct(maxConc.top.top10Share, 2)})، و<b>${esc(maxHeavy.name)}</b> لديها أكبر حصة من المستخدمين النشطين بـ101+ تعديل (${pct(maxHeavy.g.heavy100, 1)}). ولأن أنظمة المجموعات وأعراف المجتمعات تختلف، اقرأ هذه كأوصاف بنيوية لا مقاييس لـ«صحة» المجتمع.`)}</p></div>`,
      'five-wiki-groups');
  }

  /* ---------- Part 1 section 4: time & rhythm ---------- */
  function renderTime(ctx, lang) {
    const L = (en, ar) => T(lang, en, ar);
    const list = buildList(ctx, lang);
    const ar = baseline(list);
    const labels = (lang === 'ar' ? MONTHS_AR : MONTHS_EN);
    const wlabels = lang === 'ar' ? WEEK_AR : WEEK_EN;
    const maxTop4 = maxBy(list, (w) => w.act.top4Share);
    const maxWeekend = maxBy(list, (w) => w.act.weekendShare);
    const maxCV = maxBy(list, (w) => w.act.monthCV);
    const minCV = minBy(list, (w) => w.act.monthCV);
    const earliest = minBy(list, (w) => w.act.peakHour);
    const latest = maxBy(list, (w) => w.act.peakHour);
    const table = tableBox([
      L('Wiki', 'الويكيبيديا'),
      { label: L('Peak UTC hour', 'ذروة الساعة UTC'), num: true },
      { label: L('Top-4 hours share', 'حصة أعلى 4 ساعات'), num: true },
      { label: L('Peak weekday', 'ذروة اليوم'), num: true },
      { label: L('Weekend share', 'حصة نهاية الأسبوع'), num: true },
      L('Peak month', 'شهر الذروة'),
      L('Quietest month', 'أهدأ شهر'),
      { label: L('Monthly CV', 'معامل الاختلاف الشهري'), num: true }
    ], list.map((w) => [
      nameLink(w, lang),
      h(String(w.act.peakHour).padStart(2, '0') + ':00'),
      c(`<b>${f1(w.act.top4Share)}%</b><br>${w.key === 'ar' ? `<span class="cs-baseline-tag">${L('baseline', 'المرجع')}</span>` : `<span class="cs-ratio">${ratioFmt(div(w.act.top4Share, ar.act.top4Share))}</span>`}`),
      h(weekName(lang, w.act.peakDay)),
      c(`<b>${f1(w.act.weekendShare)}%</b><br>${w.key === 'ar' ? `<span class="cs-baseline-tag">${L('baseline', 'المرجع')}</span>` : `<span class="cs-ratio">${ratioFmt(div(w.act.weekendShare, ar.act.weekendShare))}</span>`}`),
      h(monthName(lang, w.act.peakMonthIdx) + ` (${f1(w.act.monthShares[w.act.peakMonthIdx])}%)`),
      h(monthName(lang, w.act.quietMonthIdx) + ` (${f1(w.act.monthShares[w.act.quietMonthIdx])}%)`),
      h(f2(w.act.monthCV))
    ]));
    const seasonChart = lineBox(L('Monthly share of annual edits — five wikis', 'الحصة الشهرية من التعديلات السنوية — خمس ويكيبيديات'), L('Each wiki’s monthly edits ÷ its own annual edits (%)', 'تعديلات كل ويكي الشهرية ÷ تعديلاتها السنوية (%)'), list.map((w) => ({ name: w.name, color: w.color, values: w.act.monthShares, fill: false })), labels, { fmtY: (v) => f1(v) + '%', maxLabels: 12, aria: L('Monthly edit seasonality across five wikis', 'الموسمية الشهرية للتعديلات عبر خمس ويكيبيديات') });
    const perUserChart = lineBox(L('Monthly edits per active user — five wikis', 'التعديلات الشهرية لكل مستخدم نشط — خمس ويكيبيديات'), L('Month edits ÷ that month’s active users', 'تعديلات الشهر ÷ المستخدمون النشطون في ذلك الشهر'), list.map((w) => ({ name: w.name, color: w.color, values: w.act.monthPerUser, fill: false })), labels, { fmtY: (v) => f1(v), maxLabels: 12, aria: L('Monthly edits per active user by wiki', 'التعديلات الشهرية لكل مستخدم نشط حسب الويكي') });
    const weekdayChart = lineBox(L('Weekday share of edits — five wikis', 'حصة أيام الأسبوع من التعديلات — خمس ويكيبيديات'), L('Mon–Sun shares of each wiki’s annual edits (UTC)', 'حصص الاثنين–الأحد من التعديلات السنوية لكل ويكي (UTC)'), list.map((w) => ({ name: w.name, color: w.color, values: w.act.weekdayShare, fill: false })), wlabels, { fmtY: (v) => f1(v) + '%', maxLabels: 7, aria: L('Weekday edit share across five wikis', 'حصة أيام الأسبوع من التعديلات عبر خمس ويكيبيديات') });
    const bars = (get, label, sub, fmt) => horizontalBox(label, sub, list.map((w) => {
      const v = get(w);
      return { label: w.name, value: v, color: w.color, display: `${fmt(v)}${w.key === 'ar' ? L(' · baseline', ' · المرجع') : ` · ${ratioFmt(div(v, get(ar)))}`}` };
    }));
    const charts = chartGrid([
      bars((w) => w.act.top4Share, L('Share of edits in the top four UTC hours', 'حصة التعديلات في أعلى أربع ساعات UTC'), L('Concentration of activity by UTC clock hour', 'تركّز النشاط حسب ساعة UTC'), (v) => f1(v) + '%'),
      bars((w) => w.act.weekendShare, L('Weekend (Sat+Sun UTC) share of edits', 'حصة نهاية الأسبوع (السبت+الأحد UTC) من التعديلات'), L('Combined Saturday and Sunday share', 'مجموع حصتي السبت والأحد'), (v) => f1(v) + '%'),
      bars((w) => w.act.monthCV, L('Monthly coefficient of variation of edits', 'معامل الاختلاف الشهري للتعديلات'), L('Higher = more uneven across the 12 months', 'الأعلى = توزيع أقل انتظامًا عبر 12 شهرًا'), f2),
      horizontalBox(L('Peak UTC hour of editing', 'ذروة ساعة التحرير بتوقيت UTC'), L('Hour of day with the largest edit share (UTC)', 'ساعة اليوم ذات أكبر حصة تعديلات (UTC)'), list.map((w) => ({ label: w.name, value: w.act.peakHour + 1, color: w.color, display: `${String(w.act.peakHour).padStart(2, '0')}:00` })))
    ], 2);
    return section(L('Time, seasonality & activity rhythm — five wikis', 'الزمن والموسمية وإيقاع النشاط — خمس ويكيبيديات'),
      L('Monthly, weekday and UTC-hour activity profiles for the five projects. Arabic Wikipedia is the reference; monthly shares are each wiki’s own distribution, while edit volumes are normalized by monthly active users where shown. All times are UTC.',
        'ملفات النشاط الشهرية وأيام الأسبوع والساعات بتوقيت UTC للمشاريع الخمسة. ويكيبيديا العربية هي المرجع؛ والحصص الشهرية هي توزيع كل ويكي الخاص، بينما تُطبَّع أحجام التعديلات على المستخدمين النشطين شهريًا حيث يظهر ذلك. جميع الأوقات بتوقيت UTC.'),
      `${statGrid([
        statCard(L('Earliest / latest peak UTC hour', 'أبكر/أحدث ذروة ساعة UTC'), `${String(earliest.act.peakHour).padStart(2, '0')}:00 · ${String(latest.act.peakHour).padStart(2, '0')}:00`, `${earliest.short} / ${latest.short}`, 'blue'),
        statCard(L('Arabic baseline peak hour', 'ذروة المرجع العربي'), `${String(ar.act.peakHour).padStart(2, '0')}:00 UTC`, `Top-4 ${f1(ar.act.top4Share)}% · weekend ${f1(ar.act.weekendShare)}%`, 'teal'),
        statCard(L('Most concentrated top-4 hours', 'أعلى تركّز في 4 ساعات'), `${f1(maxTop4.act.top4Share)}% · ${maxTop4.short}`, `${ratioFmt(div(maxTop4.act.top4Share, ar.act.top4Share))} ${L('Arabic baseline', 'المرجع العربي')}`, 'purple'),
        statCard(L('Highest weekend share', 'أعلى حصة نهاية أسبوع'), `${f1(maxWeekend.act.weekendShare)}% · ${maxWeekend.short}`, `${ratioFmt(div(maxWeekend.act.weekendShare, ar.act.weekendShare))} ${L('Arabic baseline', 'المرجع العربي')}`, 'gold'),
        statCard(L('Most seasonal monthly profile', 'أكثر الملفات الشهرية موسمية'), `${f2(maxCV.act.monthCV)} CV · ${maxCV.short}`, `${ratioFmt(div(maxCV.act.monthCV, ar.act.monthCV))} ${L('Arabic baseline', 'المرجع العربي')} · ${L('least', 'الأقل')}: ${esc(minCV.short)}`, 'pink')
      ])}
      <div class="mt14">${chartCard(L('Activity rhythm summary', 'ملخص إيقاع النشاط'), L('Peak hour, weekday concentration, weekend share and monthly seasonality', 'ذروة الساعة وتركّز أيام الأسبوع وحصة نهاية الأسبوع وموسمية الأشهر'), table)}</div>
      <div class="mt14">${seasonChart}</div>
      <div class="mt14">${perUserChart}</div>
      <div class="mt14">${weekdayChart}</div>
      <div class="mt14">${charts}</div>
      <div class="panel cs-note mt14"><p><b>${L('Reading rhythm against Arabic.', 'قراءة الإيقاع مقابل العربية.')}</b> ${L(`Arabic Wikipedia peaks at <b>${String(ar.act.peakHour).padStart(2, '0')}:00 UTC</b>; its top four UTC hours hold <b>${f1(ar.act.top4Share)}%</b> of annual edits and Sat+Sun account for <b>${f1(ar.act.weekendShare)}%</b>. The most UTC-concentrated community is <b>${esc(maxTop4.name)}</b> (${f1(maxTop4.act.top4Share)}%) and the most weekend-weighted is <b>${esc(maxWeekend.name)}</b> (${f1(maxWeekend.act.weekendShare)}%). The most seasonal monthly profile is <b>${esc(maxCV.name)}</b> (CV ${f2(maxCV.act.monthCV)}) and the most even is <b>${esc(minCV.name)}</b> (CV ${f2(minCV.act.monthCV)}). These are UTC profiles: a single UTC peak can reflect the geography of each language community, not local working hours.`,
        `تبلغ ذروة ويكيبيديا العربية عند <b>${String(ar.act.peakHour).padStart(2, '0')}:00 UTC</b>؛ وتحمل أعلى أربع ساعات UTC فيها <b>${f1(ar.act.top4Share)}%</b> من التعديلات السنوية، ويستحوذ السبت والأحد على <b>${f1(ar.act.weekendShare)}%</b>. وأكثر مجتمع تركّزًا في ساعات UTC هو <b>${esc(maxTop4.name)}</b> (${f1(maxTop4.act.top4Share)}%)، وأكثرها ثقلًا في نهاية الأسبوع هو <b>${esc(maxWeekend.name)}</b> (${f1(maxWeekend.act.weekendShare)}%). وأكثر الملفات الشهرية موسمية هو <b>${esc(maxCV.name)}</b> (CV ${f2(maxCV.act.monthCV)}) وأكثرها انتظامًا <b>${esc(minCV.name)}</b> (CV ${f2(minCV.act.monthCV)}). هذه ملفات بتوقيت UTC: قد تعكس الذروة الواحدة جغرافية كل مجتمع لغوي لا ساعات العمل المحلية.`)}</p></div>`,
      'five-wiki-time');
  }

  /* ---------- Part 1 section 5: scorecard ---------- */
  function renderScorecard(ctx, lang) {
    const L = (en, ar) => T(lang, en, ar);
    const list = buildList(ctx, lang);
    const ar = baseline(list);
    const metrics = [
      { label: L('Edits per active user', 'تعديلات/مستخدم نشط'), get: (w) => w.d.editsPerUser, fmt: f2 },
      { label: L('New articles per 100k active', 'مقالات جديدة/100 ألف نشط'), get: (w) => w.d.creationsPerUser * 100000, fmt: f0 },
      { label: L('Bytes added per active user', 'بايتات مضافة/مستخدم نشط'), get: (w) => w.d.addedPerUser, fmt: bytes },
      { label: L('Creators per 100k active', 'منشئون/100 ألف نشط'), get: (w) => w.d.creatorsPer100k, fmt: f0 },
      { label: L('Articles per creator', 'مقالات/منشئ'), get: (w) => w.d.creationsPerCreator, fmt: f2 },
      { label: L('Mean article length', 'متوسط طول المقالة'), get: (w) => w.d.avgRev, fmt: (v) => f0(v) + ' B' },
      { label: L('Average new-article size', 'متوسط حجم المقالة الجديدة'), get: (w) => w.d.avgCre, fmt: (v) => f0(v) + ' B' },
      { label: L('Bytes added per edit', 'بايتات مضافة/تعديل'), get: (w) => w.d.bytesPerEdit, fmt: (v) => f1(v) + ' B' },
      { label: L('Redirect share of new pages', 'حصة التحويلات من الصفحات الجديدة'), get: (w) => w.d.redirectShare, fmt: (v) => pct(v, 1) },
      { label: L('Minor edit share', 'حصة التعديلات الطفيفة'), get: (w) => w.d.minorShare, fmt: (v) => pct(v, 1) },
      { label: L('Median creation gap', 'وسيط فجوة الإنشاء'), get: (w) => w.d.gapMedian, fmt: (v) => f1(v) + ' min' },
      { label: L('Top-10 edit share', 'حصة أفضل 10 من التعديلات'), get: (w) => w.top.top10Share, fmt: (v) => pct(v, 2) },
      { label: L('Edits per article edited', 'تعديلات/مقالة معدلة'), get: (w) => w.d.editsPerPage, fmt: f2 },
      { label: L('Anonymous share of edits', 'حصة المجهولين من التعديلات'), get: (w) => w.g.shares.anonymous, fmt: (v) => pct(v, 1) },
      { label: L('Block actions per 100k active', 'إجراءات منع/100 ألف نشط'), get: (w) => w.blockRate, fmt: f0 },
      { label: L('AI-related blocks per 100k active', 'منع ذكاء اصطناعي/100 ألف نشط'), get: (w) => w.aiRate, fmt: f1 }
    ];
    const ranks = metrics.map((m) => ({ label: m.label, arRank: rankOf(list, 'ar', m.get), arValue: m.get(ar) }));
    const arAvgRank = ranks.reduce((a, r) => a + r.arRank, 0) / ranks.length;
    const arFirst = ranks.filter((r) => r.arRank === 1).length;
    const arLast = ranks.filter((r) => r.arRank === ranks.length).length;
    const leadCounts = list.filter((w) => w.key !== 'ar').map((w) => ({ w, n: metrics.filter((m) => div(m.get(w), m.get(ar)) > 1.02).length }));
    const maxLead = leadCounts.slice().sort((a, b) => b.n - a.n)[0];
    const minLead = leadCounts.slice().sort((a, b) => a.n - b.n)[0];
    const header = [L('Scale-free metric', 'المقياس المستقل عن الحجم'), ...list.map((w) => ({ label: w.name, num: true })), { label: L('Arabic rank (1 = highest)', 'ترتيب العربية (1 = الأعلى)'), num: true }];
    const rows = metrics.map((m) => {
      const arRank = rankOf(list, 'ar', m.get);
      return [
        `<b>${esc(m.label)}</b>`,
        ...list.map((w) => {
          const v = m.get(w);
          const tag = w.key === 'ar'
            ? `<span class="cs-baseline-tag">${L('1.00× baseline', '1.00× المرجع')}</span>`
            : `<span class="cs-ratio">${ratioFmt(div(v, m.get(ar)))}</span>`;
          return c(`<b>${esc(m.fmt(v))}</b><br>${tag}`);
        }),
        c(`<b>#${arRank}</b>`)
      ];
    });
    const table = tableBox(header, rows);
    const bar = horizontalBox(L('How many metrics exceed the Arabic baseline (>1.02×)', 'كم مقياسًا يتجاوز المرجع العربي (>1.02×)'), L('Count out of 16 scale-free metrics; Arabic itself is the baseline and excluded', 'العدد من 16 مقياسًا مستقلًا عن الحجم؛ العربية هي المرجع ومستبعدة'), leadCounts.map(({ w, n }) => ({ label: w.name, value: n, color: w.color, display: `${n} / ${metrics.length}` })));
    return section(L('Arabic-baseline scorecard & rankings — five wikis', 'بطاقة التقييم والترتيب مقابل المرجع العربي — خمس ويكيبيديات'),
      L(`One-page scorecard of 16 scale-free indicators across all five wikis. Each non-Arabic cell shows the wiki’s value and ratio to the Arabic baseline; the last column shows Arabic Wikipedia’s rank among the five (1 = highest value). Rank is positional, not a quality verdict: some measures (e.g. creation gap) are simply descriptive and lower is not “better”.`,
        `بطاقة تقييم من صفحة واحدة تضم 16 مؤشرًا مستقلًا عن الحجم عبر الويكيبيديات الخمس. تعرض كل خلية غير عربية قيمة الويكيبيديا ونسبتها إلى المرجع العربي؛ ويعرض العمود الأخير ترتيب ويكيبيديا العربية بين الخمسة (1 = أعلى قيمة). الترتيب موضعي وليس حكمًا على الجودة: بعض المقاييس (مثل فجوة الإنشاء) وصفية فقط والأقل ليس «أفضل».`),
      `${statGrid([
        statCard(L('Arabic average rank across 16 metrics', 'متوسط ترتيب العربية عبر 16 مقياسًا'), `#${f1(arAvgRank)}`, L('Among the five wikis; 1 = highest value', 'بين الويكيبيديات الخمس؛ 1 = أعلى قيمة'), 'teal'),
        statCard(L('Metrics where Arabic ranks #1', 'مقاييس تحتل فيها العربية المرتبة #1'), `${arFirst} / ${metrics.length}`, L('Highest value among the five', 'أعلى قيمة بين الخمسة'), 'gold'),
        statCard(L('Metrics where Arabic ranks #5', 'مقاييس تحتل فيها العربية المرتبة #5'), `${arLast} / ${metrics.length}`, L('Lowest value among the five', 'أدنى قيمة بين الخمسة'), 'purple'),
        statCard(L('Most metrics above Arabic baseline', 'أكثر المقاييس فوق المرجع العربي'), `${maxLead.n} / ${metrics.length} · ${maxLead.w.short}`, `>1.02× vs Arabic · ${L('fewest', 'الأقل')}: ${minLead.w.short} (${minLead.n})`, 'blue')
      ])}
      <div class="mt14">${table}</div>
      <div class="mt14">${chartGrid([bar], 1)}</div>
      <div class="panel cs-note mt14"><p><b>${L('Reading the scorecard.', 'قراءة بطاقة التقييم.')}</b> ${L(`Arabic Wikipedia holds the top value on <b>${arFirst}</b> of ${metrics.length} indicators and the lowest value on <b>${arLast}</b>. Averaged across ranks it sits at <b>#${f1(arAvgRank)}</b> of five. <b>${esc(maxLead.w.name)}</b> exceeds the Arabic baseline (>1.02×) on <b>${maxLead.n}</b> indicators, the most among the four non-Arabic projects. These counts are a compact map of where each community differs from Arabic, not a composite quality score; use the thematic sections above and the detailed Part 2 sections for context.`,
        `تحتفظ ويكيبيديا العربية بأعلى قيمة في <b>${arFirst}</b> من ${metrics.length} مؤشرًا وأدنى قيمة في <b>${arLast}</b>. وبمتوسط الترتيب تقع عند <b>#${f1(arAvgRank)}</b> من خمسة. وتتجاوز <b>${esc(maxLead.w.name)}</b> المرجع العربي (>1.02×) في <b>${maxLead.n}</b> مؤشرًا، وهو الأكثر بين المشاريع الأربعة غير العربية. هذه الأعداد خريطة مختصرة لمواضع اختلاف كل مجتمع عن العربية لا درجة جودة مركبة؛ استخدم الأقسام الموضوعية أعلاه وأقسام الجزء 2 التفصيلية للسياق.`)}</p></div>`,
      'five-wiki-scorecard');
  }

  /* ---------- Part 1 section 6: blocks & AI ---------- */
  function renderBlocks(ctx, lang) {
    const L = (en, ar) => T(lang, en, ar);
    const list = buildList(ctx, lang);
    const ar = baseline(list);
    const enriched = list.map((w) => {
      const B = w.blocksData || {};
      const cats = ((B.reasons && B.reasons.categories) || []);
      const topCat = cats[0] || { label: '—', label_ar: '—', count: 0, share: 0 };
      const ai = B.ai || { count: 0, share_of_block_actions: 0, categories: [], top_raw: [], monthly: [], target_types: [] };
      const temp = ((B.target_types || []).find((x) => x.key === 'temporary_account') || { count: 0, share: 0 });
      return { ...w, B, bs: B.summary || {}, ai, topCat, temp };
    });
    const arE = enriched.find((w) => w.key === 'ar');
    const totalBlocks = enriched.reduce((a, w) => a + num(w.bs.block_actions), 0);
    const totalAi = enriched.reduce((a, w) => a + num(w.ai.count), 0);
    const maxRate = maxBy(enriched, (w) => w.blockRate);
    const maxAiRate = maxBy(enriched, (w) => w.aiRate);
    const maxAiRaw = maxBy(enriched, (w) => num(w.ai.count));
    const rows = enriched.map((w) => [
      nameLink(w, lang),
      c(`<b>${f0(w.bs.block_actions || 0)}</b>`),
      c(`<b>${f0(w.blockRate)}</b><br>${w.key === 'ar' ? `<span class="cs-baseline-tag">${L('baseline', 'المرجع')}</span>` : `<span class="cs-ratio">${ratioFmt(div(w.blockRate, ar.blockRate))}</span>`}`),
      h(f0(w.bs.new_blocks || 0)),
      h(f0(w.bs.unblocks || 0)),
      esc(reasonLabel(w.topCat, lang)),
      h(pct(w.topCat.share || 0, 1)),
      h(pct(w.temp.share || 0, 1)),
      c(`<b>${f0(w.ai.count || 0)}</b>`),
      h(pct(w.ai.share_of_block_actions || 0, 2)),
      c(`<b>${f1(w.aiRate)}</b><br>${w.key === 'ar' ? `<span class="cs-baseline-tag">${L('baseline', 'المرجع')}</span>` : `<span class="cs-ratio">${ratioFmt(div(w.aiRate, ar.aiRate))}</span>`}`),
      c(`<a href="${w.blocksPage}">${L('Blocks', 'سجل المنع')}</a> · <a href="${w.blocksPage}#ai">${L('AI section', 'قسم الذكاء')}</a>`)
    ]);
    const table = tableBox([
      L('Wiki', 'الويكيبيديا'),
      { label: L('Block actions', 'إجراءات المنع'), num: true },
      { label: L('Per 100k active', 'لكل 100 ألف نشط'), num: true },
      { label: L('New blocks', 'منع جديد'), num: true },
      { label: L('Unblocks', 'رفع المنع'), num: true },
      L('Top reason category', 'أعلى فئة أسباب'),
      { label: L('Share', 'الحصة'), num: true },
      { label: L('Temp accounts', 'حسابات مؤقتة'), num: true },
      { label: L('AI blocks', 'منع الذكاء'), num: true },
      { label: L('AI share', 'حصة الذكاء'), num: true },
      { label: L('AI / 100k', 'الذكاء/100 ألف'), num: true },
      L('Pages', 'الصفحات')
    ], rows);
    const bars = (get, label, sub, fmt) => horizontalBox(label, sub, enriched.map((w) => {
      const v = get(w);
      return { label: w.name, value: v, color: w.color, display: `${fmt(v)}${w.key === 'ar' ? L(' · baseline', ' · المرجع') : ` · ${ratioFmt(div(v, get(arE)))}`}` };
    }));
    const rateCharts = chartGrid([
      bars((w) => w.blockRate, L('Block actions per 100,000 active users', 'إجراءات المنع لكل 100 ألف مستخدم نشط'), L('Block + reblock ÷ active users × 100,000', 'block + reblock ÷ المستخدمون النشطون × 100,000'), (v) => f0(v)),
      bars((w) => w.aiRate, L('AI-related block actions per 100,000 active users', 'المنع المرتبط بالذكاء الاصطناعي لكل 100 ألف مستخدم نشط'), L('Keyword-detected documented AI-related blocks ÷ active users × 100,000', 'المنع الموثق المرتبط بالذكاء المكتشف بالكلمات ÷ المستخدمون النشطون × 100,000'), (v) => f1(v)),
      bars((w) => num(w.ai.share_of_block_actions) * 100, L('AI-related share of all block actions', 'حصة المنع المرتبط بالذكاء من جميع إجراءات المنع'), L('AI blocks ÷ all block + reblock actions', 'منع الذكاء ÷ جميع إجراءات المنع'), (v) => f2(v) + '%'),
      horizontalBox(L('AI-related block actions — raw counts', 'المنع المرتبط بالذكاء الاصطناعي — الأعداد الخام'), L('Raw counts follow wiki size; compare per-100k above', 'الأعداد الخام تتبع حجم الويكي؛ قارن لكل 100 ألف أعلاه'), enriched.map((w) => ({ label: w.name, value: num(w.ai.count), color: w.color, display: f0(w.ai.count) })))
    ], 2);
    const aiSeason = lineBox(L('Monthly share of each wiki’s AI-related block actions', 'الحصة الشهرية من منع كل ويكي المرتبط بالذكاء الاصطناعي'), L('Each wiki’s monthly AI blocks ÷ its annual AI blocks (%)', 'منع الذكاء الشهري لكل ويكي ÷ السنوي (%)'), enriched.map((w) => ({ name: w.name, color: w.color, values: (w.ai.monthly || []).map((m) => div(m.count || 0, num(w.ai.count) || 1) * 100), fill: false })), (lang === 'ar' ? MONTHS_AR : MONTHS_EN), { fmtY: (v) => f1(v) + '%', maxLabels: 12, aria: L('Monthly AI-related block share', 'حصة المنع الشهري المرتبط بالذكاء') });
    const aiKeys = [];
    enriched.forEach((w) => (w.ai.categories || []).forEach((cc) => { if (!aiKeys.includes(cc.key)) aiKeys.push(cc.key); }));
    const aiCatMap = {};
    enriched.forEach((w) => { aiCatMap[w.key] = {}; (w.ai.categories || []).forEach((cc) => { aiCatMap[w.key][cc.key] = cc; }); });
    const catLabel = (key) => {
      for (const w of enriched) { const cc = (w.ai.categories || []).find((x) => x.key === key); if (cc) return aiCatLabel(cc, lang); }
      return key;
    };
    const aiTable = tableBox([L('AI subcategory', 'الفئة الفرعية للذكاء الاصطناعي'), ...enriched.map((w) => ({ label: w.short, num: true }))], aiKeys.map((key) => [
      `<b>${esc(catLabel(key))}</b>`,
      ...enriched.map((w) => {
        const cc = aiCatMap[w.key][key];
        return h(cc ? `${f0(cc.count)} (${pct(num(cc.count) / (num(w.ai.count) || 1), 1)})` : '—');
      })
    ]));
    const rawRows = enriched.map((w) => {
      const topRaw = ((w.B.reasons && w.B.reasons.top_raw) || [])[0] || { reason: '—', count: 0 };
      const topAi = (w.ai.top_raw || [])[0] || { reason: '—', count: 0 };
      return [
        `<b>${esc(w.name)}</b>`,
        `<span title="${esc(topRaw.reason)}">${esc(topRaw.reason)}</span>`,
        h(f0(topRaw.count)),
        `<span title="${esc(topAi.reason)}">${esc(topAi.reason)}</span>`,
        h(f0(topAi.count))
      ];
    });
    const rawTable = tableBox([L('Wiki', 'الويكيبيديا'), L('Top block summary (cleaned)', 'أعلى ملخص منع (منقّح)'), { label: L('Count', 'العدد'), num: true }, L('Top AI-related block summary (cleaned)', 'أعلى ملخص منع مرتبط بالذكاء (منقّح)'), { label: L('AI count', 'عدد الذكاء'), num: true }], rawRows);
    return section(L('Moderation, block logs & AI-related blocks — five wikis', 'الإشراف وسجل المنع والمنع المرتبط بالذكاء الاصطناعي — خمس ويكيبيديات'),
      L('2026 MediaWiki block-log activity across all five wikis with Arabic Wikipedia as the baseline. Block actions = <code>block</code> + <code>reblock</code>; unblocks are shown separately. AI-related blocks are keyword/regex matches on free-text block summaries in English, Arabic, Italian, Ukrainian and Chinese, so they measure documented rationales rather than true prevalence.',
        'نشاط سجل منع ميدياويكي لعام 2026 عبر الويكيبيديات الخمس مع ويكيبيديا العربية مرجعًا. إجراءات المنع = <code>block</code> + <code>reblock</code>؛ وتُعرض حالات رفع المنع منفصلة. حالات المنع المرتبطة بالذكاء الاصطناعي مطابقات كلمات مفتاحية/تعبيرات نمطية في ملخصات المنع الحرة بالإنجليزية والعربية والإيطالية والأوكرانية والصينية، لذا تقيس أسبابًا موثقة لا الانتشار الفعلي.'),
      `${statGrid([
        statCard(L('Block actions across five wikis', 'إجراءات المنع عبر الويكيبيديات الخمس'), f0(totalBlocks), `${L('Arabic baseline share', 'نصيب المرجع العربي')} ${pct(div(arE.bs.block_actions || 0, totalBlocks), 2)}`, 'gold'),
        statCard(L('Arabic baseline block rate', 'معدل منع المرجع العربي'), `${f0(ar.blockRate)} /100k`, `${f0(arE.bs.block_actions || 0)} ${L('block actions', 'إجراء منع')}`, 'teal'),
        statCard(L('Highest block-action rate', 'أعلى معدل إجراءات منع'), `${f0(maxRate.blockRate)} /100k · ${maxRate.short}`, `${ratioFmt(div(maxRate.blockRate, ar.blockRate))} ${L('Arabic baseline', 'المرجع العربي')}`, 'purple'),
        statCard(L('AI-related block actions across five wikis', 'المنع المرتبط بالذكاء عبر الويكيبيديات الخمس'), f0(totalAi), `${L('Arabic baseline', 'المرجع العربي')} ${f0(ar.ai.count || 0)} · ${L('largest', 'الأكبر')} ${maxAiRaw.short} ${f0(maxAiRaw.ai.count || 0)}`, 'pink'),
        statCard(L('Highest AI-related block rate', 'أعلى معدل منع مرتبط بالذكاء'), `${f1(maxAiRate.aiRate)} /100k · ${maxAiRate.short}`, `${ratioFmt(div(maxAiRate.aiRate, ar.aiRate))} ${L('Arabic baseline', 'المرجع العربي')} (${f1(ar.aiRate)} /100k)`, 'teal')
      ])}
      <div class="mt14">${table}</div>
      <div class="mt14">${rateCharts}</div>
      <div class="mt14">${aiSeason}</div>
      <div class="mt14">${chartCard(L('AI-related block subcategories across five wikis', 'الفئات الفرعية للمنع المرتبط بالذكاء عبر الويكيبيديات الخمس'), L('Counts and (in parentheses) share of that wiki’s AI-related block actions', 'الأعداد وبين قوسين حصة تلك الويكيبيديا من إجراءات منعها المرتبطة بالذكاء'), aiTable)}</div>
      <div class="mt14">${rawTable}</div>
      <div class="panel cs-note mt14"><p><b>${L('Reading moderation against Arabic.', 'قراءة الإشراف مقابل العربية.')}</b> ${L(`Arabic Wikipedia recorded <b>${f0(arE.bs.block_actions || 0)}</b> block actions (<b>${f0(ar.blockRate)}</b> per 100k active) and <b>${f0(ar.ai.count || 0)}</b> documented AI-related block actions (<b>${f1(ar.aiRate)}</b> per 100k). The highest block-action rate is <b>${esc(maxRate.name)}</b> (<b>${f0(maxRate.blockRate)}</b> per 100k, ${ratioFmt(div(maxRate.blockRate, ar.blockRate))} Arabic), driven in large part by its top reason category <b>${esc(reasonLabel(maxRate.topCat, lang))}</b> (<b>${pct(maxRate.topCat.share || 0, 1)}</b> of its block actions). The highest documented AI-related block rate is <b>${esc(maxAiRate.name)}</b> (<b>${f1(maxAiRate.aiRate)}</b> per 100k, ${ratioFmt(div(maxAiRate.aiRate, ar.aiRate))} Arabic), while raw AI block counts are dominated by <b>${esc(maxAiRaw.name)}</b> (${f0(maxAiRaw.ai.count || 0)} of ${f0(totalAi)} across the five). Because summaries are free text in five languages, lower non-English AI counts may reflect wording or documentation practice as much as underlying incidence; treat the AI comparison as documented-rationale indicators, not prevalence.`,
        `سجلت ويكيبيديا العربية <b>${f0(arE.bs.block_actions || 0)}</b> إجراء منع (<b>${f0(ar.blockRate)}</b> لكل 100 ألف نشط) و<b>${f0(ar.ai.count || 0)}</b> إجراء منع موثقًا مرتبطًا بالذكاء الاصطناعي (<b>${f1(ar.aiRate)}</b> لكل 100 ألف). وأعلى معدل إجراءات منع لدى <b>${esc(maxRate.name)}</b> (<b>${f0(maxRate.blockRate)}</b> لكل 100 ألف، ${ratioFmt(div(maxRate.blockRate, ar.blockRate))} العربية)، مدفوعًا بدرجة كبيرة بفئة سببه الأعلى <b>${esc(reasonLabel(maxRate.topCat, lang))}</b> (<b>${pct(maxRate.topCat.share || 0, 1)}</b> من إجراءات منعها). وأعلى معدل موثق للمنع المرتبط بالذكاء لدى <b>${esc(maxAiRate.name)}</b> (<b>${f1(maxAiRate.aiRate)}</b> لكل 100 ألف، ${ratioFmt(div(maxAiRate.aiRate, ar.aiRate))} العربية)، بينما تهيمن <b>${esc(maxAiRaw.name)}</b> على الأعداد الخام (${f0(maxAiRaw.ai.count || 0)} من ${f0(totalAi)} عبر الخمسة). ولأن الملخصات نصوص حرة بخمس لغات، قد تعكس أعداد الذكاء الأقل في غير الإنجليزية صياغة أو ممارسة توثيق بقدر ما تعكس الانتشار؛ اقرأ مقارنة الذكاء كمؤشرات أسباب موثقة لا انتشار.`)}</p></div>`,
      'five-wiki-blocks');
  }

  function part1(ctx, lang) {
    return [
      partDivider(lang, 1),
      renderMaster(ctx, lang),
      renderContent(ctx, lang),
      renderGroups(ctx, lang),
      renderTime(ctx, lang),
      renderScorecard(ctx, lang),
      renderBlocks(ctx, lang)
    ].join('');
  }

  window.FiveWikiCase = {
    hero, toc, partDivider, part1, abstract, guide, methodology, part2Divider: (lang) => partDivider(lang, 2),
    _u: {
      C, MONTHS_EN, MONTHS_AR, WEEK_EN, WEEK_AR, esc, num, div, f0, f1, f2, f3, pct, compact, bytes,
      ratioFmt, h, c, T, pagePath, statCard, statGrid, section, chartCard, chartGrid, tableBox,
      chartLegend, horizontalBox, lineBox, summary, nr, derived, groupProfile, topMetrics,
      activityProfile, buildList, baseline, maxBy, minBy, rankOf, nameLink, ratioTag,
      monthName, weekName, aiCatLabel, reasonLabel
    }
  };
})();

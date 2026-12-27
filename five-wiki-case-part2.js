/* Five-wiki case study — Part 2: detailed tables and lists for all five wikis.
   Every data table has one column per wiki; Arabic Wikipedia is always the baseline (1.00x). */
(function () {
  'use strict';
  const FW = window.FiveWikiCase;
  const U = FW._u;
  const {
    C, MONTHS_EN, MONTHS_AR, WEEK_EN, WEEK_AR, esc, num, div, f0, f1, f2, f3, pct, compact, bytes,
    ratioFmt, h, c, statCard, statGrid, section, chartCard, chartGrid, tableBox, chartLegend,
    horizontalBox, lineBox, derived, buildList, baseline, maxBy, minBy, rankOf,
    nameLink, aiCatLabel, reasonLabel
  } = U;

  const L = (lang, en, ar) => (lang === 'ar' ? ar : en);
  const fmtHour = (v) => String(v).padStart(2, '0') + ':00';
  const safeArr = (v) => Array.isArray(v) ? v : [];

  function mlabel(lang, i) { return (lang === 'ar' ? MONTHS_AR : MONTHS_EN)[i] || String(i + 1); }
  function wlabel(lang, i) { return (lang === 'ar' ? WEEK_AR : WEEK_EN)[i] || ''; }
  function monthIdx(ym) { return Math.max(0, Math.min(11, Number(String(ym).split('-')[1]) - 1)); }
  function monthsOf(ctx) { return (ctx.en.meta.months || Object.keys(ctx.en.months || {})).slice(); }
  function monthSum(w, ym) { return ((w.data.months || {})[ym] || {}).summary || {}; }
  function baseOf(list) { return baseline(list); }

  function wikiHeader(w, lang) {
    return `<a href="${w.site}">${esc(w.name)}</a>${w.key === 'ar' ? ` <span class="cs-baseline-tag">${L(lang, 'baseline', 'المرجع')}</span>` : ''}`;
  }
  function metricTable(list, lang, metrics, opts = {}) {
    const ar = baseOf(list);
    const headers = [opts.first || L(lang, 'Measure', 'المقياس'), ...list.map((w) => wikiHeader(w, lang))];
    const rows = metrics.map((m) => [
      `<b>${esc(m.label)}</b>`,
      ...list.map((w) => {
        const v = m.get(w);
        const f = m.fmt || f0;
        let html = `<b>${esc(f(v))}</b>`;
        if (w.key === 'ar') {
          if (!m.noRatio) html += `<br><span class="cs-baseline-tag">${L(lang, 'reference', 'المرجع')}</span>`;
        } else if (!m.noRatio) {
          html += `<br><span class="cs-ratio">${ratioFmt(div(v, m.get(ar)))}</span>`;
        }
        return c(html);
      })
    ]);
    return tableBox(headers, rows);
  }

  function shareTable(list, lang, rowDefs, getter, opts = {}) {
    const ar = baseOf(list);
    const headers = [opts.first || L(lang, 'Category', 'الفئة'), ...list.map((w) => wikiHeader(w, lang))];
    const rows = rowDefs.map((r) => {
      const label = typeof r === 'string' ? r : r.label;
      const key = typeof r === 'string' ? r : r.key;
      return [
        `<b>${esc(label)}</b>`,
        ...list.map((w) => {
          const v = num(getter(w, key));
          let html = `<b>${esc(opts.fmt ? opts.fmt(v) : pct(v, 1))}</b>`;
          if (w.key !== 'ar' && opts.ratio !== false) {
            const av = num(getter(ar, key));
            if (av) html += `<br><span class="cs-ratio">${ratioFmt(div(v, av))}</span>`;
          }
          return c(html);
        })
      ];
    });
    return tableBox(headers, rows);
  }

  function topUserList(w, listName, field) {
    return safeArr(((w.data.top_users || {})['2026'] || {})[listName]).slice(0, 10).map((u) => ({ name: u.username || '—', value: num(u[field]), url: u.url }));
  }
  function userCell(u) {
    if (!u) return '—';
    return `<span title="${esc(u.name)}">${u.url ? `<a href="${esc(u.url)}" target="_blank" rel="noopener">${esc(u.name)}</a>` : esc(u.name)}</span> <span class="cs-ratio">${f0(u.value)}</span>`;
  }
  function articleCell(a) {
    if (!a) return '—';
    return `<span title="${esc(a.title)}">${a.url ? `<a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.title)}</a>` : esc(a.title)}</span> <span class="cs-ratio">${f0(a.edits)}</span>`;
  }
  function topArticles(w) {
    const map = new Map();
    monthsOf({ en: w.data }).forEach((ym) => {
      safeArr(((w.data.months || {})[ym] || {}).top_articles).forEach((a) => {
        const key = a.page_id || a.title;
        if (!map.has(key)) map.set(key, { title: a.title, url: a.url, edits: 0, months: 0 });
        const p = map.get(key);
        p.edits += num(a.edits); p.months += 1;
        if (!p.url && a.url) p.url = a.url;
      });
    });
    return Array.from(map.values()).sort((a, b) => b.edits - a.edits || b.months - a.months).slice(0, 10);
  }
  function topMonthlyUser(w, ym, listName, field) {
    const list = safeArr((((w.data.top_users || {})[ym] || {})[listName])).slice();
    list.sort((a, b) => num(b[field]) - num(a[field]));
    return list[0] || null;
  }

  function tierStats(w) {
    const groups = safeArr(w.data.year.groups);
    const defs = [
      ['anonymous', ['anonymous'], L('en', 'Anonymous / temporary', 'مجهول / مؤقت')],
      ['new_registered', ['new_registered'], L('en', 'New registered', 'مسجل جديد')],
      ['autoconfirmed', ['autoconfirmed'], L('en', 'Autoconfirmed', 'مؤكد تلقائيًا')],
      ['mid', ['editor', 'extended_confirmed'], L('en', 'Editor / extended-confirmed', 'محرر / مؤكد موسّع')],
      ['advanced_editor', ['advanced_editor'], L('en', 'Advanced rights', 'صلاحيات متقدمة')],
      ['sysop', ['sysop'], L('en', 'Administrators', 'إداريون')],
      ['high_privilege', ['high_privilege'], L('en', 'High privilege', 'صلاحيات عليا')],
      ['bot', ['bot'], L('en', 'Bots', 'بوتات')]
    ];
    const out = {};
    defs.forEach(([key, keys, label]) => {
      const picked = groups.filter((g) => keys.includes(g.key));
      let users = 0, edits = 0, added = 0, medianW = 0, p90W = 0, hist = Array(7).fill(0);
      picked.forEach((g) => {
        const u = num(g.users);
        users += u; edits += num(g.edits); added += num(g.added);
        const de = g.dist_edits || {};
        medianW += num(de.median) * u; p90W += num(de.p90) * u;
        safeArr(g.hist_edits).forEach((v, i) => { hist[i] += num(v); });
      });
      out[key] = {
        key, label, users, edits, added, hist, shareUsers: div(users, w.d.active),
        avgEdits: div(edits, users), medianEdits: div(medianW, users), p90Edits: div(p90W, users),
        editsShare: div(edits, w.d.edits)
      };
    });
    return out;
  }

  function pearson(xs, ys) {
    const pairs = xs.map((x, i) => [num(x), num(ys[i])]).filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
    const n = pairs.length;
    if (n < 2) return 0;
    const mx = pairs.reduce((a, p) => a + p[0], 0) / n;
    const my = pairs.reduce((a, p) => a + p[1], 0) / n;
    let numr = 0, dx = 0, dy = 0;
    pairs.forEach(([x, y]) => { numr += (x - mx) * (y - my); dx += Math.pow(x - mx, 2); dy += Math.pow(y - my, 2); });
    return (dx && dy) ? numr / Math.sqrt(dx * dy) : 0;
  }

  function heatBarMini(v) {
    const r = Math.max(-1, Math.min(1, num(v)));
    return `<b>${f2(r)}</b><br><span class="cs-ratio">${r >= 0 ? '+' : ''}${f2(r)}</span>`;
  }

  /* 1. Raw totals — all five wikis */
  function renderHeadline(ctx, lang) {
    const list = buildList(ctx, lang);
    const raw = [
      { label: L(lang, 'Active users', 'المستخدمون النشطون'), get: (w) => w.d.active, fmt: f0 },
      { label: L(lang, 'Namespace 0 (article) edits', 'تعديلات نطاق المقالات'), get: (w) => w.d.edits, fmt: f0 },
      { label: L(lang, 'Articles edited (distinct pages)', 'المقالات المعدلة (صفحات متميزة)'), get: (w) => w.d.pages, fmt: f0 },
      { label: L(lang, 'New articles (non-redirect)', 'مقالات جديدة (غير تحويلية)'), get: (w) => w.d.n, fmt: f0 },
      { label: L(lang, 'New pages incl. redirects', 'صفحات جديدة مع التحويلات'), get: (w) => w.d.creations, fmt: f0 },
      { label: L(lang, 'Redirect pages created', 'صفحات التحويل المنشأة'), get: (w) => w.d.redirects, fmt: f0 },
      { label: L(lang, 'Creators of new articles', 'منشئو المقالات الجديدة'), get: (w) => w.d.creators, fmt: f0 },
      { label: L(lang, 'Bytes added (positive deltas)', 'البايتات المضافة (الفروق الموجبة)'), get: (w) => w.d.added, fmt: bytes },
      { label: L(lang, 'Net bytes', 'صافي البايتات'), get: (w) => w.d.net, fmt: bytes },
      { label: L(lang, 'Block actions', 'إجراءات المنع'), get: (w) => num(w.bs.block_actions), fmt: f0 }
    ];
    const per100k = [
      { label: L(lang, 'Edits per active user', 'تعديلات لكل مستخدم نشط'), get: (w) => w.d.editsPerUser, fmt: f2 },
      { label: L(lang, 'Articles edited per active user', 'مقالات معدلة لكل مستخدم نشط'), get: (w) => w.d.pagesPerUser, fmt: f2 },
      { label: L(lang, 'New articles per 100,000 active users', 'مقالات جديدة لكل 100 ألف مستخدم نشط'), get: (w) => w.d.creationsPerUser * 100000, fmt: f0 },
      { label: L(lang, 'Creators per 100,000 active users', 'منشئون لكل 100 ألف مستخدم نشط'), get: (w) => w.d.creatorsPer100k, fmt: f0 },
      { label: L(lang, 'Bytes added per active user', 'بايتات مضافة لكل مستخدم نشط'), get: (w) => w.d.addedPerUser, fmt: bytes },
      { label: L(lang, 'Net bytes per active user', 'صافي البايتات لكل مستخدم نشط'), get: (w) => w.d.netPerUser, fmt: bytes },
      { label: L(lang, 'Block actions per 100,000 active users', 'إجراءات منع لكل 100 ألف مستخدم نشط'), get: (w) => w.blockRate, fmt: f0 }
    ];
    const ar = baseOf(list);
    const bars = chartGrid([
      horizontalBox(L(lang, 'Active users — all five wikis', 'المستخدمون النشطون — الويكيبيديات الخمس'), L(lang, 'Raw count; Arabic column is the baseline', 'عدد خام؛ العربية هي المرجع'), list.map((w) => ({ label: w.name, value: w.d.active, color: w.color, display: f0(w.d.active) }))),
      horizontalBox(L(lang, 'Namespace 0 edits — all five wikis', 'تعديلات نطاق المقالات — الويكيبيديات الخمس'), L(lang, 'Raw count', 'عدد خام'), list.map((w) => ({ label: w.name, value: w.d.edits, color: w.color, display: compact(w.d.edits) }))),
      horizontalBox(L(lang, 'New articles — all five wikis', 'المقالات الجديدة — الويكيبيديات الخمس'), L(lang, 'Non-redirect creations', 'إنشاءات غير تحويلية'), list.map((w) => ({ label: w.name, value: w.d.n, color: w.color, display: f0(w.d.n) }))),
      horizontalBox(L(lang, 'Edits per active user — all five wikis', 'تعديلات لكل مستخدم نشط — الويكيبيديات الخمس'), L(lang, 'Arabic baseline = 1.00×', 'المرجع العربي = 1.00×'), list.map((w) => ({ label: w.name, value: w.d.editsPerUser, color: w.color, display: `${f2(w.d.editsPerUser)}${w.key === 'ar' ? L(lang, ' · baseline', ' · المرجع') : ` · ${ratioFmt(div(w.d.editsPerUser, ar.d.editsPerUser))}`}` })))
    ], 2);
    return section(L(lang, 'Raw totals — all five wikis', 'الأعداد الخام — الويكيبيديات الخمس'),
      L(lang, 'Total output in 2026 for every wiki. Large wikis naturally have larger raw totals; the next tables divide by active users so size no longer decides the result. Each non-Arabic value shows its ratio to Arabic Wikipedia.',
        'إجمالي الإنتاج في 2026 لكل ويكي. بطبيعة الحال تملك الويكيبيديات الكبيرة أعدادًا خامًا أكبر؛ وتقسم الجداول التالية على المستخدمين النشطين كي لا يحدد الحجم النتيجة. وتعرض كل قيمة غير عربية نسبتها إلى ويكيبيديا العربية.'),
      `${metricTable(list, lang, raw, { first: L(lang, 'Raw measure', 'المقياس الخام') })}
      <div class="mt14">${metricTable(list, lang, per100k, { first: L(lang, 'Scale-free measure', 'المقياس المستقل عن الحجم') })}</div>
      <div class="mt14">${bars}</div>
      <div class="panel cs-note mt14"><p>${L(lang, `Raw edits are ${ratioFmt(div(list.find((w) => w.key === 'en').d.edits, ar.d.edits))} higher on English Wikipedia than on Arabic Wikipedia, but per active user the ranking changes. Always check which denominator a table uses: raw totals, “per active user”, “per 100,000 active users” or “ratio to Arabic”.`,
        `التعديلات الخام في ويكيبيديا الإنجليزية أعلى بـ${ratioFmt(div(list.find((w) => w.key === 'en').d.edits, ar.d.edits))} من ويكيبيديا العربية، لكن الترتيب يتغير لكل مستخدم نشط. تحقق دائمًا من المقام المستخدم في الجدول: إجمالي خام، أم «لكل مستخدم نشط»، أم «لكل 100 ألف مستخدم نشط»، أم «النسبة إلى العربية».`)}</p></div>`,
      'headline');
  }

  /* 2. Normalization / counterfactual at Arabic user base */
  function renderNormalization(ctx, lang) {
    const list = buildList(ctx, lang);
    const ar = baseOf(list);
    const rows = [
      { label: L(lang, 'Active users', 'المستخدمون النشطون'), get: (w) => w.d.active, fmt: f0 },
      { label: L(lang, 'Edits at Arabic user base', 'التعديلات عند تعداد المستخدمين العربي'), get: (w) => w.d.edits * div(ar.d.active, w.d.active), fmt: f0 },
      { label: L(lang, 'Articles edited at Arabic user base', 'المقالات المعدلة عند تعداد المستخدمين العربي'), get: (w) => w.d.pages * div(ar.d.active, w.d.active), fmt: f0 },
      { label: L(lang, 'New articles at Arabic user base', 'المقالات الجديدة عند تعداد المستخدمين العربي'), get: (w) => w.d.n * div(ar.d.active, w.d.active), fmt: f0 },
      { label: L(lang, 'Creators at Arabic user base', 'المنشئون عند تعداد المستخدمين العربي'), get: (w) => w.d.creators * div(ar.d.active, w.d.active), fmt: f0 },
      { label: L(lang, 'Bytes added at Arabic user base', 'البايتات المضافة عند تعداد المستخدمين العربي'), get: (w) => w.d.added * div(ar.d.active, w.d.active), fmt: bytes },
      { label: L(lang, 'Net bytes at Arabic user base', 'صافي البايتات عند تعداد المستخدمين العربي'), get: (w) => w.d.net * div(ar.d.active, w.d.active), fmt: bytes }
    ];
    const multipliers = [
      { label: L(lang, 'Multiplier to scale this wiki to Arabic active users', 'معامل التحويل لتساوي تعداد المستخدمين العربي'), get: (w) => div(ar.d.active, w.d.active), fmt: (v) => f2(v) + '×', noRatio: true }
    ];
    return section(L(lang, 'What each wiki’s output would be at Arabic Wikipedia’s user base', 'ماذا سيكون إنتاج كل ويكي عند تعداد مستخدمي ويكيبيديا العربية؟'),
      L(lang, 'A thought experiment: multiply each wiki’s raw 2026 counts by (Arabic active users ÷ its own active users). Now every column describes the same number of active editors — Arabic Wikipedia’s <b>'
        + f0(ar.d.active) + '</b> — so raw comparisons become fair. Arabic’s own column is unchanged because its multiplier is 1.00×.',
        'تجربة فكرية: اضرب أعداد كل ويكي الخام لعام 2026 في (المستخدمون النشطون في العربية ÷ مستخدموها النشطون). الآن يصف كل عمود العدد نفسه من المحررين النشطين — <b>'
        + f0(ar.d.active) + '</b> في ويكيبيديا العربية — فتصبح المقارنة الخام عادلة. ويبقى عمود العربية كما هو لأن معامل تحويله 1.00×.'),
      `${metricTable(list, lang, multipliers, { first: L(lang, 'Scaling factor', 'معامل التحويل') })}
      <div class="mt14">${metricTable(list, lang, rows, { first: L(lang, 'Scaled output', 'الإنتاج بعد التحويل') })}</div>
      <div class="panel cs-note mt14"><p>${L(lang, `Example: English Wikipedia has <b>${f0(list.find((w) => w.key === 'en').d.active)}</b> active users, so its counts are multiplied by <b>${f2(div(ar.d.active, list.find((w) => w.key === 'en').d.active))}</b> to fit Arabic Wikipedia’s user base. Conversely, smaller communities are scaled up. This uses the same arithmetic as “per active user” rates, just written in total counts.`,
        `مثال: تملك ويكيبيديا الإنجليزية <b>${f0(list.find((w) => w.key === 'en').d.active)}</b> مستخدم نشط، لذا تُضرب أعدادها في <b>${f2(div(ar.d.active, list.find((w) => w.key === 'en').d.active))}</b> لتلائم تعداد المستخدمين في ويكيبيديا العربية. وبالعكس تُرفع المجتمعات الأصغر. هذه هي الحسابات نفسها لمعدلات «لكل مستخدم نشط» لكن مكتوبة كأعداد كلية.`)}</p></div>`,
      'normalization');
  }

  /* 3. Intensity */
  function renderIntensity(ctx, lang) {
    const list = buildList(ctx, lang);
    const metrics = [
      { label: L(lang, 'Edits per active user', 'تعديلات لكل مستخدم نشط'), get: (w) => w.d.editsPerUser, fmt: f2 },
      { label: L(lang, 'Articles edited per active user', 'مقالات معدلة لكل مستخدم نشط'), get: (w) => w.d.pagesPerUser, fmt: f2 },
      { label: L(lang, 'New articles per active user', 'مقالات جديدة لكل مستخدم نشط'), get: (w) => w.d.creationsPerUser, fmt: f3 },
      { label: L(lang, 'New pages incl. redirects per active user', 'صفحات جديدة مع التحويلات لكل مستخدم نشط'), get: (w) => w.d.allCreationsPerUser, fmt: f3 },
      { label: L(lang, 'Bytes added per active user', 'بايتات مضافة لكل مستخدم نشط'), get: (w) => w.d.addedPerUser, fmt: bytes },
      { label: L(lang, 'Net bytes per active user', 'صافي البايتات لكل مستخدم نشط'), get: (w) => w.d.netPerUser, fmt: bytes },
      { label: L(lang, 'Creators as share of active users', 'المنشئون كنسبة من المستخدمين النشطين'), get: (w) => w.d.creatorsShare, fmt: (v) => pct(v, 2) },
      { label: L(lang, 'New articles per creator', 'مقالات جديدة لكل منشئ'), get: (w) => w.d.creationsPerCreator, fmt: f2 },
      { label: L(lang, 'Bytes added per edit', 'بايتات مضافة لكل تعديل'), get: (w) => w.d.bytesPerEdit, fmt: (v) => f1(v) + ' B' },
      { label: L(lang, 'Edits per article edited', 'تعديلات لكل مقالة معدلة'), get: (w) => w.d.editsPerPage, fmt: f2 },
      { label: L(lang, 'Minor edit share', 'حصة التعديلات الطفيفة'), get: (w) => w.d.minorShare, fmt: (v) => pct(v, 2) }
    ];
    const ar = baseOf(list);
    const chart = chartGrid([
      horizontalBox(L(lang, 'Edits per active user', 'تعديلات لكل مستخدم نشط'), L(lang, 'Arabic Wikipedia is the reference column', 'ويكيبيديا العربية هي عمود المرجع'), list.map((w) => ({ label: w.name, value: w.d.editsPerUser, color: w.color, display: `${f2(w.d.editsPerUser)}${w.key === 'ar' ? ' · baseline' : ' · ' + ratioFmt(div(w.d.editsPerUser, ar.d.editsPerUser))}` }))),
      horizontalBox(L(lang, 'New articles per 100,000 active users', 'مقالات جديدة لكل 100 ألف مستخدم نشط'), L(lang, 'Non-redirect creations', 'إنشاءات غير تحويلية'), list.map((w) => ({ label: w.name, value: w.d.creationsPerUser * 100000, color: w.color, display: `${f0(w.d.creationsPerUser * 100000)}${w.key === 'ar' ? ' · baseline' : ' · ' + ratioFmt(div(w.d.creationsPerUser, ar.d.creationsPerUser))}` }))),
      horizontalBox(L(lang, 'Bytes added per active user', 'بايتات مضافة لكل مستخدم نشط'), L(lang, 'Positive byte changes ÷ active users', 'تغيّرات البايتات الموجبة ÷ المستخدمون النشطون'), list.map((w) => ({ label: w.name, value: w.d.addedPerUser, color: w.color, display: `${bytes(w.d.addedPerUser)}${w.key === 'ar' ? ' · baseline' : ' · ' + ratioFmt(div(w.d.addedPerUser, ar.d.addedPerUser))}` }))),
      horizontalBox(L(lang, 'Creators per 100,000 active users', 'منشئون لكل 100 ألف مستخدم نشط'), L(lang, 'Share of active users who start a new article', 'نسبة المستخدمين النشطين الذين يبدأون مقالة جديدة'), list.map((w) => ({ label: w.name, value: w.d.creatorsPer100k, color: w.color, display: `${f0(w.d.creatorsPer100k)}${w.key === 'ar' ? ' · baseline' : ' · ' + ratioFmt(div(w.d.creatorsPer100k, ar.d.creatorsPer100k))}` })))
    ], 2);
    return section(L(lang, 'Edits, creations and growth per active user — all five wikis', 'التعديلات والإنشاءات والنمو لكل مستخدم نشط — الويكيبيديات الخمس'),
      L(lang, 'These measures remove the effect of wiki size by dividing by the number of active users. Each cell shows the wiki’s own value and, below it, the ratio to Arabic Wikipedia (the Arabic column is the reference 1.00×).',
        'تزيل هذه المقاييس أثر حجم الويكي عبر القسمة على عدد المستخدمين النشطين. تعرض كل خلية قيمة الويكي وتحت النسبة إلى ويكيبيديا العربية (وعمود العربية هو المرجع 1.00×).'),
      `${metricTable(list, lang, metrics)}
      <div class="mt14">${chart}</div>`,
      'intensity');
  }

  /* 4. Content size / footprint */
  function renderContentSize(ctx, lang) {
    const list = buildList(ctx, lang);
    const metrics = [
      { label: L(lang, 'Articles edited (2026 content footprint)', 'المقالات المعدلة (بصمة 2026)'), get: (w) => w.d.pages, fmt: f0 },
      { label: L(lang, 'Edits per article edited', 'تعديلات لكل مقالة معدلة'), get: (w) => w.d.editsPerPage, fmt: f2 },
      { label: L(lang, 'Bytes added per article edited', 'بايتات مضافة لكل مقالة معدلة'), get: (w) => w.d.addedPerPage, fmt: bytes },
      { label: L(lang, 'Net bytes per article edited', 'صافي البايتات لكل مقالة معدلة'), get: (w) => w.d.netPerPage, fmt: bytes },
      { label: L(lang, 'Mean article length after edits', 'متوسط طول المقالة بعد التعديلات'), get: (w) => w.d.avgRev, fmt: (v) => f0(v) + ' B' },
      { label: L(lang, 'Average new-article size', 'متوسط حجم المقالة الجديدة'), get: (w) => w.d.avgCre, fmt: (v) => f0(v) + ' B' },
      { label: L(lang, 'New articles per 1,000 articles edited', 'مقالات جديدة لكل 1000 مقالة معدلة'), get: (w) => w.d.creationsPer1kPages, fmt: f2 },
      { label: L(lang, 'Redirect share of new pages', 'حصة التحويلات من الصفحات الجديدة'), get: (w) => w.d.redirectShare, fmt: (v) => pct(v, 1) },
      { label: L(lang, 'Bytes added per active user', 'بايتات مضافة لكل مستخدم نشط'), get: (w) => w.d.addedPerUser, fmt: bytes },
      { label: L(lang, 'Net bytes per active user', 'صافي البايتات لكل مستخدم نشط'), get: (w) => w.d.netPerUser, fmt: bytes }
    ];
    const ar = baseOf(list);
    const chart = chartGrid([
      horizontalBox(L(lang, 'Mean article length (bytes)', 'متوسط طول المقالة (بايت)'), L(lang, 'Sum of revision lengths ÷ edits', 'مجموع أطوال المراجعات ÷ التعديلات'), list.map((w) => ({ label: w.name, value: w.d.avgRev, color: w.color, display: `${f0(w.d.avgRev)} B${w.key === 'ar' ? ' · baseline' : ' · ' + ratioFmt(div(w.d.avgRev, ar.d.avgRev))}` }))),
      horizontalBox(L(lang, 'Average new-article size (bytes)', 'متوسط حجم المقالة الجديدة (بايت)'), L(lang, 'Non-redirect creations', 'إنشاءات غير تحويلية'), list.map((w) => ({ label: w.name, value: w.d.avgCre, color: w.color, display: `${f0(w.d.avgCre)} B${w.key === 'ar' ? ' · baseline' : ' · ' + ratioFmt(div(w.d.avgCre, ar.d.avgCre))}` }))),
      horizontalBox(L(lang, 'Articles edited — 2026 footprint', 'المقالات المعدلة — بصمة 2026'), L(lang, 'Distinct namespace 0 pages edited', 'صفحات نطاق 0 متميزة معدلة'), list.map((w) => ({ label: w.name, value: w.d.pages, color: w.color, display: f0(w.d.pages) }))),
      horizontalBox(L(lang, 'Redirect share of new pages', 'حصة التحويلات من الصفحات الجديدة'), L(lang, 'Redirect pages ÷ all new pages', 'صفحات التحويل ÷ جميع الصفحات الجديدة'), list.map((w) => ({ label: w.name, value: w.d.redirectShare * 100, color: w.color, display: `${pct(w.d.redirectShare, 1)}${w.key === 'ar' ? ' · baseline' : ' · ' + ratioFmt(div(w.d.redirectShare, ar.d.redirectShare))}` })))
    ], 2);
    return section(L(lang, 'Article length, bytes added and content footprint — all five wikis', 'طول المقالة والبايتات والبصمة المحتوائية — الويكيبيديات الخمس'),
      L(lang, '“Content footprint” here means the distinct articles edited during 2026 — not the total size of each wiki. Longer articles or more bytes are descriptive differences, not quality scores.',
        '«البصمة المحتوائية» هنا تعني المقالات المتميزة التي عُدّلت خلال 2026 — وليست الحجم الكلي لكل ويكي. المقالات الأطول أو البايتات الأكثر فروق وصفية لا درجات جودة.'),
      `${metricTable(list, lang, metrics)}
      <div class="mt14">${chart}</div>`,
      'content-size');
  }

  /* 5. Creations */
  function renderCreations(ctx, lang) {
    const list = buildList(ctx, lang);
    const metrics = [
      { label: L(lang, 'New articles (non-redirect)', 'مقالات جديدة (غير تحويلية)'), get: (w) => w.d.n, fmt: f0 },
      { label: L(lang, 'Redirect pages created', 'صفحات التحويل المنشأة'), get: (w) => w.d.redirects, fmt: f0 },
      { label: L(lang, 'Redirect share of new pages', 'حصة التحويلات من الصفحات الجديدة'), get: (w) => w.d.redirectShare, fmt: (v) => pct(v, 1) },
      { label: L(lang, 'Creators of new articles', 'منشئو المقالات الجديدة'), get: (w) => w.d.creators, fmt: f0 },
      { label: L(lang, 'Creators per 100,000 active users', 'منشئون لكل 100 ألف مستخدم نشط'), get: (w) => w.d.creatorsPer100k, fmt: f0 },
      { label: L(lang, 'New articles per 100,000 active users', 'مقالات جديدة لكل 100 ألف مستخدم نشط'), get: (w) => w.d.creationsPerUser * 100000, fmt: f0 },
      { label: L(lang, 'New articles per creator', 'مقالات جديدة لكل منشئ'), get: (w) => w.d.creationsPerCreator, fmt: f2 },
      { label: L(lang, 'Average creation size', 'متوسط حجم المقالة الجديدة'), get: (w) => w.d.avgCre, fmt: (v) => f0(v) + ' B' },
      { label: L(lang, 'Average creation gap (minutes)', 'متوسط الفجوة بين الإنشاءات (دقائق)'), get: (w) => w.d.gapAvg, fmt: (v) => f1(v) + ' min' },
      { label: L(lang, 'Median creation gap (minutes)', 'وسيط الفجوة بين الإنشاءات (دقائق)'), get: (w) => w.d.gapMedian, fmt: (v) => f1(v) + ' min' },
      { label: L(lang, 'Average same-day creation gap (minutes)', 'متوسط فجوة الإنشاء في اليوم نفسه (دقائق)'), get: (w) => w.d.gapSameAvg, fmt: (v) => f1(v) + ' min' }
    ];
    const months = monthsOf(ctx);
    const chart = lineBox(L(lang, 'New non-redirect articles per 100,000 active users, by month — all five wikis', 'المقالات الجديدة غير التحويلية لكل 100 ألف مستخدم نشط شهريًا — الويكيبيديات الخمس'),
      L(lang, 'Monthly creations ÷ monthly active users × 100,000', 'الإنشاءات الشهرية ÷ المستخدمون النشطون شهريًا × 100,000'),
      list.map((w) => ({ name: w.name, color: w.color, fill: false, values: months.map((ym) => { const m = monthSum(w, ym); const n = m.nonredirect_creations !== undefined ? num(m.nonredirect_creations) : Math.max(0, num(m.creations) - num(m.redirect_creations)); return div(n, m.active_users) * 100000; }) })),
      months.map((ym) => mlabel(lang, monthIdx(ym))), { fmtY: (v) => f0(v), maxLabels: 12, aria: L(lang, 'Monthly new articles per 100k active users across five wikis', 'المقالات الجديدة الشهرية لكل 100 ألف مستخدم نشط عبر خمس ويكيبيديات') });
    return section(L(lang, 'How new articles are created — all five wikis', 'كيف تُنشأ المقالات الجديدة — الويكيبيديات الخمس'),
      L(lang, 'Article creation is measured separately from editing because a new page requires a different workflow. “Creation gap” is the time between consecutive new articles by the same creator; lower numbers mean faster creation, not better articles.',
        'يُقاس إنشاء المقالات منفصلًا عن التحرير لأن الصفحة الجديدة تتطلب مسار عمل مختلفًا. «فجوة الإنشاء» هي الوقت بين مقالتين جديدتين متتاليتين للمنشئ نفسه؛ والأرقام الأقل تعني إنشاءً أسرع لا مقالات أفضل.'),
      `${metricTable(list, lang, metrics)}
      <div class="mt14">${chart}</div>`,
      'creations');
  }

  /* 6. Groups */
  function renderGroups(ctx, lang) {
    const list = buildList(ctx, lang);
    const tiersOf = {};
    list.forEach((w) => { tiersOf[w.key] = tierStats(w); });
    const tierKeys = ['anonymous', 'new_registered', 'autoconfirmed', 'mid', 'advanced_editor', 'sysop', 'high_privilege', 'bot'];
    const tierLabels = {
      anonymous: L(lang, 'Anonymous / temporary', 'مجهول / مؤقت'),
      new_registered: L(lang, 'New registered', 'مسجل جديد'),
      autoconfirmed: L(lang, 'Autoconfirmed', 'مؤكد تلقائيًا'),
      mid: L(lang, 'Editor / extended-confirmed', 'محرر / مؤكد موسّع'),
      advanced_editor: L(lang, 'Advanced rights', 'صلاحيات متقدمة'),
      sysop: L(lang, 'Administrators', 'إداريون'),
      high_privilege: L(lang, 'High privilege', 'صلاحيات عليا'),
      bot: L(lang, 'Bots', 'بوتات')
    };
    const shareTableEl = shareTable(list, lang, tierKeys.map((k) => ({ key: k, label: tierLabels[k] })), (w, k) => tiersOf[w.key][k].editsShare, { first: L(lang, 'Contributor group (primary tier)', 'مجموعة المساهمين (الفئة الأساسية)') });
    const userTable = tableBox([L(lang, 'Contributor group', 'مجموعة المساهمين'), ...list.map((w) => wikiHeader(w, lang))], tierKeys.map((k) => [
      `<b>${esc(tierLabels[k])}</b>`,
      ...list.map((w) => h(f0(tiersOf[w.key][k].users)))
    ]));
    const metrics = [
      { label: L(lang, 'Anonymous / temporary share of edits', 'حصة المجهولين/المؤقتين من التعديلات'), get: (w) => tiersOf[w.key].anonymous.editsShare, fmt: (v) => pct(v, 1) },
      { label: L(lang, 'Established registered share of edits', 'حصة المسجلين المؤسسين من التعديلات'), get: (w) => tiersOf[w.key].mid.editsShare + tiersOf[w.key].advanced_editor.editsShare + tiersOf[w.key].sysop.editsShare + tiersOf[w.key].high_privilege.editsShare, fmt: (v) => pct(v, 1) },
      { label: L(lang, 'Bot share of edits', 'حصة البوتات من التعديلات'), get: (w) => tiersOf[w.key].bot.editsShare, fmt: (v) => pct(v, 1) },
      { label: L(lang, 'Average edits per anonymous user', 'متوسط التعديلات لكل مستخدم مجهول'), get: (w) => tiersOf[w.key].anonymous.avgEdits, fmt: f2 },
      { label: L(lang, 'Average edits per autoconfirmed user', 'متوسط التعديلات لكل مستخدم مؤكد تلقائيًا'), get: (w) => tiersOf[w.key].autoconfirmed.avgEdits, fmt: f2 },
      { label: L(lang, 'Average edits per administrator', 'متوسط التعديلات لكل إداري'), get: (w) => tiersOf[w.key].sysop.avgEdits, fmt: f1 }
    ];
    return section(L(lang, 'Who does the editing — contributor groups in all five wikis', 'من يقوم بالتحرير؟ مجموعات المساهمين في الويكيبيديات الخمس'),
      L(lang, 'Each account belongs to one group only (its highest role), so shares add up to about 100% and nobody is counted twice. English and Chinese Wikipedia have an <code>extendedconfirmed</code> group; Arabic and Ukrainian have <code>editor</code>; Italian Wikipedia has no middle group — those are merged as “Editor / extended-confirmed”.',
        'ينتمي كل حساب إلى مجموعة واحدة فقط (أعلى دور له)، لذا تجمع الحصص إلى نحو 100% ولا يُحسب أحد مرتين. تملك الإنجليزية والصينية مجموعة <code>extendedconfirmed</code>؛ والعربية والأوكرانية <code>editor</code>؛ ولا تملك الإيطالية مجموعة وسطى — وتُدمج هذه الفئات تحت «محرر / مؤكد موسّع».'),
      `<div class="mt14">${chartCard(L(lang, 'Share of each wiki’s edits by contributor group', 'حصة كل ويكي من التعديلات حسب مجموعة المساهمين'), L(lang, 'Rows are groups; columns are the five wikis. Arabic is the reference column.', 'الصفوف مجموعات؛ والأعمدة الويكيبيديات الخمس. العربية هي عمود المرجع.'), shareTableEl)}</div>
      <div class="mt14">${chartCard(L(lang, 'Number of active users in each group', 'عدد المستخدمين النشطين في كل مجموعة'), L(lang, 'Active users whose highest role is that group', 'المستخدمون النشطون الذين أعلى دور لهم هو تلك المجموعة'), userTable)}</div>
      <div class="mt14">${metricTable(list, lang, metrics)}</div>`,
      'groups');
  }

  /* 7. Monthly */
  function renderMonthly(ctx, lang) {
    const list = buildList(ctx, lang);
    const months = monthsOf(ctx);
    const rows = months.map((ym) => [
      `<b>${esc(mlabel(lang, monthIdx(ym)))} 2026</b>`,
      ...list.map((w) => {
        const e = num(monthSum(w, ym).edits);
        return c(`<b>${f0(e)}</b><br><span class="cs-ratio">${pct(div(e, w.d.edits), 1)}</span>`);
      })
    ]);
    const monthTable = tableBox([L(lang, 'Month', 'الشهر'), ...list.map((w) => wikiHeader(w, lang))], rows);
    const metrics = [
      { label: L(lang, 'Peak month (share of annual edits)', 'شهر الذروة (حصة التعديلات السنوية)'), get: (w) => w.act.monthShares[w.act.peakMonthIdx], fmt: (v) => pct(v, 1), noRatio: true },
      { label: L(lang, 'Quietest month (share of annual edits)', 'أهدأ شهر (حصة التعديلات السنوية)'), get: (w) => w.act.monthShares[w.act.quietMonthIdx], fmt: (v) => pct(v, 1), noRatio: true },
      { label: L(lang, 'Peak month edits', 'تعديلات شهر الذروة'), get: (w) => w.act.monthEdits[w.act.peakMonthIdx], fmt: f0 },
      { label: L(lang, 'Monthly variation (coefficient of variation)', 'التغيّر الشهري (معامل الاختلاف)'), get: (w) => w.act.monthCV, fmt: f2 },
      { label: L(lang, 'Edits per active user (full year)', 'تعديلات لكل مستخدم نشط (السنة كاملة)'), get: (w) => w.d.editsPerUser, fmt: f2 }
    ];
    const chart = lineBox(L(lang, 'Each wiki’s monthly share of its own annual edits', 'الحصة الشهرية لكل ويكي من تعديلاتها السنوية'), L(lang, 'Every wiki sums to 100% across the year; lines compare seasonal shape, not size', 'كل ويكي يجمع إلى 100% خلال السنة؛ تقارن الخطوط شكل الموسمية لا الحجم'),
      list.map((w) => ({ name: w.name, color: w.color, fill: false, values: w.act.monthShares })),
      months.map((ym) => mlabel(lang, monthIdx(ym))), { fmtY: (v) => f1(v) + '%', maxLabels: 12, aria: L(lang, 'Monthly edit share across five wikis', 'الحصة الشهرية من التعديلات عبر خمس ويكيبيديات') });
    return section(L(lang, 'Month-by-month activity — all five wikis', 'النشاط شهرًا بشهر — الويكيبيديات الخمس'),
      L(lang, 'Each column shows the wiki’s number of edits in that month and, below it, the share of that wiki’s whole 2026 total. December is partial (through the latest replica day), so December shares are naturally lower.',
        'يعرض كل عمود عدد تعديلات الويكي في ذلك الشهر وتحت الحصة من إجمالي 2026 لذلك الويكي. ديسمبر جزئي (حتى آخر يوم في النسخة المتماثلة)، لذا تكون حصته أقل بطبيعة الحال.'),
      `${chartCard(L(lang, 'Edits by month — one column per wiki', 'التعديلات حسب الشهر — عمود لكل ويكي'), L(lang, 'Bold = edits that month; small text = share of that wiki’s annual edits', 'العريض = تعديلات الشهر؛ النص الصغير = الحصة من تعديلات الويكي السنوية'), monthTable)}
      <div class="mt14">${metricTable(list, lang, metrics, { first: L(lang, 'Seasonality measure', 'مقياس الموسمية') })}</div>
      <div class="mt14">${chart}</div>`,
      'monthly');
  }

  /* 8. Activity rhythm */
  function renderActivity(ctx, lang) {
    const list = buildList(ctx, lang);
    const metrics = [
      { label: L(lang, 'Busiest UTC hour', 'أكثر ساعة نشاطًا بتوقيت UTC'), get: (w) => w.act.peakHour, fmt: fmtHour, noRatio: true },
      { label: L(lang, 'Share of edits in the top four UTC hours', 'حصة التعديلات في أعلى أربع ساعات UTC'), get: (w) => w.act.top4Share, fmt: (v) => f1(v) + '%' },
      { label: L(lang, 'Busiest weekday', 'أكثر يوم نشاطًا'), get: (w) => w.act.peakDay, fmt: (v) => wlabel(lang, v), noRatio: true },
      { label: L(lang, 'Weekend (Saturday + Sunday) share of edits', 'حصة نهاية الأسبوع (السبت + الأحد) من التعديلات'), get: (w) => w.act.weekendShare, fmt: (v) => f1(v) + '%' },
      { label: L(lang, 'Weekday (Mon–Fri) share of edits', 'حصة أيام العمل (الاثنين–الجمعة) من التعديلات'), get: (w) => 100 - w.act.weekendShare, fmt: (v) => f1(v) + '%' }
    ];
    const wkTable = shareTable(list, lang, WEEK_EN.map((x, i) => ({ key: i, label: wlabel(lang, i) })), (w, i) => div((w.act.weekdayShare || [])[i] || 0, 100), { first: L(lang, 'Day of week (UTC)', 'يوم الأسبوع (UTC)') });
    const chart = lineBox(L(lang, 'Share of weekly edits by day — all five wikis', 'حصة التعديلات الأسبوعية حسب اليوم — الويكيبيديات الخمس'), L(lang, 'UTC day boundaries; Mon–Sun each sums to 100% per wiki', 'حدود اليوم بتوقيت UTC؛ الاثنين–الأحد مجموعها 100% لكل ويكي'),
      list.map((w) => ({ name: w.name, color: w.color, fill: false, values: w.act.weekdayShare })),
      WEEK_EN.map((_, i) => wlabel(lang, i)), { fmtY: (v) => f1(v) + '%', maxLabels: 7, aria: L(lang, 'Weekday edit share across five wikis', 'حصة أيام الأسبوع من التعديلات عبر خمس ويكيبيديات') });
    return section(L(lang, 'Time of day and day of week — all five wikis', 'ساعة اليوم ويوم الأسبوع — الويكيبيديات الخمس'),
      L(lang, 'All times are UTC. Different language communities live in different time zones, so a wiki’s “busiest hour” describes its global editing clock, not local office hours. The table below shows every weekday’s share of edits for each wiki.',
        'جميع الأوقات بتوقيت UTC. تعيش المجتمعات اللغوية المختلفة في مناطق زمنية مختلفة، لذا تصف «أكثر ساعة نشاطًا» ساعة التحرير العالمية لذلك الويكي لا ساعات العمل المحلية. ويعرض الجدول التالي حصة كل يوم من أيام الأسبوع في التعديلات لكل ويكي.'),
      `${metricTable(list, lang, metrics, { first: L(lang, 'Activity rhythm measure', 'مقياس إيقاع النشاط') })}
      <div class="mt14">${chartCard(L(lang, 'Weekday edit shares by wiki', 'حصص أيام الأسبوع في التعديلات حسب الويكي'), L(lang, 'Rows = days of week; columns = five wikis; Arabic is the baseline', 'الصفوف = أيام الأسبوع؛ الأعمدة = الويكيبيديات الخمس؛ العربية هي المرجع'), wkTable)}</div>
      <div class="mt14">${chart}</div>`,
      'activity');
  }

  /* 9. Concentration */
  function renderConcentration(ctx, lang) {
    const list = buildList(ctx, lang);
    const metrics = [
      { label: L(lang, 'Top editor’s share of all edits', 'حصة المحرر الأول من جميع التعديلات'), get: (w) => w.top.top1Share, fmt: (v) => pct(v, 2) },
      { label: L(lang, 'Top 10 editors’ share of all edits', 'حصة أفضل 10 محررين من جميع التعديلات'), get: (w) => w.top.top10Share, fmt: (v) => pct(v, 2) },
      { label: L(lang, 'Top creator’s share of new articles', 'حصة المنشئ الأول من المقالات الجديدة'), get: (w) => { const c0 = w.top.topCreator; return div(c0 ? c0.creations : 0, w.d.n); }, fmt: (v) => pct(v, 2) },
      { label: L(lang, 'Top 10 creators’ share of new articles', 'حصة أفضل 10 منشئين من المقالات الجديدة'), get: (w) => w.top.top10CreationsShare, fmt: (v) => pct(v, 2) },
      { label: L(lang, 'Average share of monthly edits on the top 20 articles', 'متوسط حصة التعديلات الشهرية على أفضل 20 مقالة'), get: (w) => w.top.avgTop20ArticleShare, fmt: (v) => pct(v, 2) }
    ];
    const ar = baseOf(list);
    const chart = chartGrid([
      horizontalBox(L(lang, 'Top 10 editors’ share of edits', 'حصة أفضل 10 محررين من التعديلات'), L(lang, 'Higher = editing is more concentrated among a few accounts', 'الأعلى = تحرير أكثر تركّزًا لدى حسابات قليلة'), list.map((w) => ({ label: w.name, value: w.top.top10Share * 100, color: w.color, display: `${pct(w.top.top10Share, 2)}${w.key === 'ar' ? ' · baseline' : ' · ' + ratioFmt(div(w.top.top10Share, ar.top.top10Share))}` }))),
      horizontalBox(L(lang, 'Top 10 creators’ share of new articles', 'حصة أفضل 10 منشئين من المقالات الجديدة'), L(lang, 'Higher = fewer people produce more new articles', 'الأعلى = عدد أقل من الناس ينتج مقالات جديدة أكثر'), list.map((w) => ({ label: w.name, value: w.top.top10CreationsShare * 100, color: w.color, display: `${pct(w.top.top10CreationsShare, 1)}${w.key === 'ar' ? ' · baseline' : ' · ' + ratioFmt(div(w.top.top10CreationsShare, ar.top.top10CreationsShare))}` })))
    ], 2);
    return section(L(lang, 'How concentrated editing is — top users and top articles in all five wikis', 'ما مدى تركّز التحرير؟ كبار المستخدمين والمقالات في الويكيبيديات الخمس'),
      L(lang, 'Concentration measures ask how much of the work comes from a small group of accounts or a small set of articles. They describe the distribution of activity; they do not say whether concentration is good or bad.',
        'تقيس مؤشرات التركّز مقدار العمل القادم من مجموعة صغيرة من الحسابات أو مجموعة صغيرة من المقالات. وهي تصف توزيع النشاط ولا تقول إن التركّز جيد أو سيئ.'),
      `${metricTable(list, lang, metrics)}
      <div class="mt14">${chart}</div>`,
      'concentration');
  }

  /* 10. Top editors side by side */
  function renderTopEditors(ctx, lang) {
    const list = buildList(ctx, lang);
    const tops = {};
    list.forEach((w) => { tops[w.key] = topUserList(w, 'by_edits', 'edits'); });
    const rows = Array.from({ length: 10 }, (_, i) => [
      `<span class="rank">${i + 1}</span>`,
      ...list.map((w) => c(userCell(tops[w.key][i])))
    ]);
    const table = tableBox([L(lang, 'Rank', 'الترتيب'), ...list.map((w) => wikiHeader(w, lang))], rows);
    const metrics = [
      { label: L(lang, 'Top editor’s edits', 'تعديلات المحرر الأول'), get: (w) => { const u = tops[w.key][0]; return u ? u.value : 0; }, fmt: f0 },
      { label: L(lang, 'Top 10 editors’ total edits', 'إجمالي تعديلات أفضل 10 محررين'), get: (w) => tops[w.key].reduce((a, u) => a + u.value, 0), fmt: f0 },
      { label: L(lang, 'Top 10 editors’ share of all edits', 'حصة أفضل 10 محررين من جميع التعديلات'), get: (w) => w.top.top10Share, fmt: (v) => pct(v, 2) }
    ];
    return section(L(lang, 'Top 10 editors in each wiki — side by side', 'أفضل 10 محررين في كل ويكي — جنبًا إلى جنب'),
      L(lang, 'Each column is that wiki’s own top 10 by number of namespace 0 edits in 2026 (names are shown because this is a leaderboard). Values update when the header bot switch is changed: with bots excluded, bot accounts are not in the lists.',
        'كل عمود هو أفضل 10 محررين في ذلك الويكي حسب عدد تعديلات نطاق المقالات في 2026 (تظهر الأسماء لأنها قائمة متصدرين). تتحدث القيم عند تغيير مفتاح البوتات في الترويسة: عند استبعاد البوتات لا تظهر حسابات البوتات في القوائم.'),
      `${chartCard(L(lang, 'Top 10 editors by namespace 0 edits — one column per wiki', 'أفضل 10 محررين حسب تعديلات نطاق المقالات — عمود لكل ويكي'), L(lang, 'Name link with edit count; rank 1–10 down the rows', 'رابط الاسم مع عدد التعديلات؛ الترتيب 1–10 عبر الصفوف'), table)}
      <div class="mt14">${metricTable(list, lang, metrics)}</div>`,
      'top-editors');
  }

  /* 11. Top creators side by side */
  function renderTopCreators(ctx, lang) {
    const list = buildList(ctx, lang);
    const tops = {};
    list.forEach((w) => { tops[w.key] = topUserList(w, 'by_creations', 'creations'); });
    const rows = Array.from({ length: 10 }, (_, i) => [
      `<span class="rank">${i + 1}</span>`,
      ...list.map((w) => c(userCell(tops[w.key][i])))
    ]);
    const table = tableBox([L(lang, 'Rank', 'الترتيب'), ...list.map((w) => wikiHeader(w, lang))], rows);
    const metrics = [
      { label: L(lang, 'Top creator’s non-redirect articles', 'مقالات المنشئ الأول غير التحويلية'), get: (w) => { const u = tops[w.key][0]; return u ? u.value : 0; }, fmt: f0 },
      { label: L(lang, 'Top 10 creators’ new articles', 'مقالات أفضل 10 منشئين'), get: (w) => tops[w.key].reduce((a, u) => a + u.value, 0), fmt: f0 },
      { label: L(lang, 'Top 10 creators’ share of new articles', 'حصة أفضل 10 منشئين من المقالات الجديدة'), get: (w) => w.top.top10CreationsShare, fmt: (v) => pct(v, 1) }
    ];
    return section(L(lang, 'Top 10 article creators in each wiki — side by side', 'أفضل 10 منشئي مقالات في كل ويكي — جنبًا إلى جنب'),
      L(lang, 'Each column is that wiki’s own top 10 creators of non-redirect articles in 2026. These are leaderboards of new-article output, not a quality judgment.',
        'كل عمود هو أفضل 10 منشئي مقالات غير تحويلية في ذلك الويكي في 2026. هذه قوائم متصدرين لإنتاج المقالات الجديدة وليست حكمًا على الجودة.'),
      `${chartCard(L(lang, 'Top 10 creators by non-redirect articles — one column per wiki', 'أفضل 10 منشئين حسب المقالات غير التحويلية — عمود لكل ويكي'), L(lang, 'Name link with article count; rank 1–10 down the rows', 'رابط الاسم مع عدد المقالات؛ الترتيب 1–10 عبر الصفوف'), table)}
      <div class="mt14">${metricTable(list, lang, metrics)}</div>`,
      'top-creators');
  }

  /* 12. Monthly leaders */
  function renderMonthlyTop(ctx, lang) {
    const list = buildList(ctx, lang);
    const months = monthsOf(ctx);
    const rows = months.map((ym) => [
      `<b>${esc(mlabel(lang, monthIdx(ym)))}</b>`,
      ...list.map((w) => {
        const u = topMonthlyUser(w, ym, 'by_edits', 'edits');
        return c(u ? `${esc(u.username)} <span class="cs-ratio">${f0(u.edits)}</span>` : '—');
      })
    ]);
    const table = tableBox([L(lang, 'Month (2026)', 'الشهر (2026)'), ...list.map((w) => wikiHeader(w, lang))], rows);
    const creatorRows = months.map((ym) => [
      `<b>${esc(mlabel(lang, monthIdx(ym)))}</b>`,
      ...list.map((w) => {
        const u = topMonthlyUser(w, ym, 'by_creations', 'creations');
        return c(u ? `${esc(u.username)} <span class="cs-ratio">${f0(u.creations)}</span>` : '—');
      })
    ]);
    const creatorTable = tableBox([L(lang, 'Month (2026)', 'الشهر (2026)'), ...list.map((w) => wikiHeader(w, lang))], creatorRows);
    return section(L(lang, 'Top editor each month in each wiki', 'أفضل محرر في كل شهر لكل ويكي'),
      L(lang, 'Whoever made the most namespace 0 edits in each calendar month, for all five wikis. The second table repeats this for new-article creations. Monthly leaders may repeat across months; the tables are descriptive snapshots, not awards.',
        'من قام بأكثر تعديلات نطاق المقالات في كل شهر ميلادي، للويكيبيديات الخمس. ويكرر الجدول الثاني ذلك للمقالات الجديدة المنشأة. قد يتكرر المتصدرون عبر الأشهر؛ والجداول لقطات وصفية لا جوائز.'),
      `${chartCard(L(lang, 'Monthly top editor by namespace 0 edits', 'أفضل محرر شهري حسب تعديلات نطاق المقالات'), L(lang, 'Name with monthly edit count; one column per wiki', 'الاسم مع عدد التعديلات الشهرية؛ عمود لكل ويكي'), table)}
      <div class="mt14">${chartCard(L(lang, 'Monthly top creator by new articles', 'أفضل منشئ شهري حسب المقالات الجديدة'), L(lang, 'Name with monthly non-redirect creations; one column per wiki', 'الاسم مع الإنشاءات الشهرية غير التحويلية؛ عمود لكل ويكي'), creatorTable)}</div>`,
      'monthly-top');
  }

  /* 13. Top articles side by side */
  function renderTopArticles(ctx, lang) {
    const list = buildList(ctx, lang);
    const tops = {};
    list.forEach((w) => { tops[w.key] = topArticles(w); });
    const rows = Array.from({ length: 10 }, (_, i) => [
      `<span class="rank">${i + 1}</span>`,
      ...list.map((w) => c(articleCell(tops[w.key][i])))
    ]);
    const table = tableBox([L(lang, 'Rank', 'الترتيب'), ...list.map((w) => wikiHeader(w, lang))], rows);
    const metrics = [
      { label: L(lang, 'Top article’s monthly-list edit sum', 'مجموع تعديلات المقالة الأولى في القوائم الشهرية'), get: (w) => { const a = tops[w.key][0]; return a ? a.edits : 0; }, fmt: f0 },
      { label: L(lang, 'Average top-20 monthly share of edits', 'متوسط حصة أفضل 20 مقالة الشهرية من التعديلات'), get: (w) => w.top.avgTop20ArticleShare, fmt: (v) => pct(v, 2) }
    ];
    return section(L(lang, 'Most-edited articles in each wiki — side by side', 'أكثر المقالات تعديلًا في كل ويكي — جنبًا إلى جنب'),
      L(lang, 'Built from each wiki’s monthly top-20 article lists: titles are ranked by the sum of their edits across the months in which they appeared in a monthly top 20. This is a lower bound — an article edited heavily outside those lists is not counted fully here.',
        'مبنية من قوائم أفضل 20 مقالة الشهرية في كل ويكي: تُرتّب العناوين حسب مجموع تعديلاتها في الأشهر التي ظهرت فيها ضمن أفضل 20 شهريًا. هذه قيمة دنيا — المقالة التي عُدّلت كثيرًا خارج تلك القوائم لا تُحسب هنا بالكامل.'),
      `${chartCard(L(lang, 'Top 10 most-edited articles — one column per wiki', 'أكثر 10 مقالات تعديلًا — عمود لكل ويكي'), L(lang, 'Article link with monthly-list edit sum; rank 1–10 down the rows', 'رابط المقالة مع مجموع تعديلات القوائم الشهرية؛ الترتيب 1–10 عبر الصفوف'), table)}
      <div class="mt14">${metricTable(list, lang, metrics)}</div>`,
      'top-articles');
  }

  /* 14. Group distributions */
  function renderGroupDist(ctx, lang) {
    const list = buildList(ctx, lang);
    const stats = {};
    list.forEach((w) => { stats[w.key] = tierStats(w); });
    const keys = ['anonymous', 'new_registered', 'autoconfirmed', 'mid', 'advanced_editor', 'sysop', 'high_privilege', 'bot'];
    const labelFor = (w, k) => stats[w.key][k].label;
    const rowDefs = keys.map((k) => ({ key: k, label: stats['en'] ? stats['en'][k].label : k }));
    const avgTable = shareTable(list, lang, rowDefs, (w, k) => stats[w.key][k].avgEdits, { fmt: (v) => f2(v), first: L(lang, 'Group: average edits per active user', 'المجموعة: متوسط التعديلات لكل مستخدم نشط') });
    const medTable = shareTable(list, lang, rowDefs, (w, k) => stats[w.key][k].medianEdits, { fmt: (v) => f1(v), first: L(lang, 'Group: median edits per user', 'المجموعة: وسيط التعديلات لكل مستخدم') });
    const p90Table = shareTable(list, lang, rowDefs, (w, k) => stats[w.key][k].p90Edits, { fmt: (v) => f0(v), first: L(lang, 'Group: 90th percentile edits per user', 'المجموعة: الشريحة المئوية 90 للتعديلات لكل مستخدم') });
    return section(L(lang, 'Edits per user by contributor group — all five wikis', 'التعديلات لكل مستخدم حسب مجموعة المساهمين — الويكيبيديات الخمس'),
      L(lang, 'Averages can be pulled up by a few very active accounts, so median and 90th-percentile values are shown too. Rows are contributor groups; columns are the five wikis; small numbers below each value compare it with Arabic Wikipedia.',
        'قد ترفع المتوسطاتَ قلةٌ من الحسابات النشطة جدًا، لذا يُعرض الوسيط والشريحة المئوية 90 أيضًا. الصفوف مجموعات المساهمين؛ والأعمدة الويكيبيديات الخمس؛ والأرقام الصغيرة تحت كل قيمة تقارنها بويكيبيديا العربية.'),
      `<div class="mt14">${chartCard(L(lang, 'Average edits per user by group', 'متوسط التعديلات لكل مستخدم حسب المجموعة'), L(lang, 'Group total edits ÷ group active users', 'إجمالي تعديلات المجموعة ÷ المستخدمون النشطون فيها'), avgTable)}</div>
      <div class="mt14">${chartCard(L(lang, 'Median edits per user by group', 'وسيط التعديلات لكل مستخدم حسب المجموعة'), L(lang, 'Half of active users in the group edited at or below this value (weighted when the middle tier merges two groups)', 'نصف المستخدمين النشطين في المجموعة عدّلوا عند هذه القيمة أو أقل (مرجّح عند دمج فئتين في الفئة الوسطى)'), medTable)}</div>
      <div class="mt14">${chartCard(L(lang, '90th-percentile edits per user by group', 'الشريحة المئوية 90 للتعديلات لكل مستخدم حسب المجموعة'), L(lang, '90% of active users in the group edited at or below this value; pulled by heavy contributors', '90% من المستخدمين النشطين في المجموعة عدّلوا عند هذه القيمة أو أقل؛ تتأثر بالمحررين الكثيرين'), p90Table)}</div>`,
      'group-dist');
  }

  /* 15. Productivity */
  function renderProductivity(ctx, lang) {
    const list = buildList(ctx, lang);
    const histLabels = [L(lang, '1–100 edits', '1–100 تعديل'), L(lang, '101–500 edits', '101–500 تعديل'), L(lang, '501–2,000 edits', '501–2000 تعديل'), L(lang, '2,001–10,000 edits', '2001–10000 تعديل'), L(lang, 'More than 10,000 edits', 'أكثر من 10000 تعديل')];
    const histIdx = [2, 3, 4, 5, 6];
    const shares = {};
    list.forEach((w) => {
      const hst = w.g.hist || [];
      const total = hst.slice(2).reduce((a, b) => a + num(b), 0) || 1;
      shares[w.key] = histIdx.map((i) => div(hst[i], total));
    });
    const rowDefs = histLabels.map((label, i) => ({ key: i, label }));
    const table = shareTable(list, lang, rowDefs, (w, i) => shares[w.key][i], { first: L(lang, 'Edits made by a user in 2026', 'عدد تعديلات المستخدم في 2026') });
    const metrics = [
      { label: L(lang, 'Share of active users with 101+ edits', 'حصة المستخدمين النشطين بـ101+ تعديل'), get: (w) => w.g.heavy100, fmt: (v) => pct(v, 1) },
      { label: L(lang, 'Share of active users with 501+ edits', 'حصة المستخدمين النشطين بـ501+ تعديل'), get: (w) => w.g.heavy500, fmt: (v) => pct(v, 1) }
    ];
    return section(L(lang, 'How many edits users make — participation levels in all five wikis', 'كم تعديلًا يقوم به المستخدمون؟ مستويات المشاركة في الويكيبيديات الخمس'),
      L(lang, 'This table groups active users by how many article edits they made during 2026. Most contributors in every wiki are in the 1–100 edit group; the next rows show how many go beyond that. Shares are of active users in each wiki.',
        'يجمع هذا الجدول المستخدمين النشطين حسب عدد تعديلات المقالات التي قاموا بها خلال 2026. معظم المساهمين في كل ويكي ضمن فئة 1–100 تعديل؛ وتعرض الصفوف التالية كم يتجاوزون ذلك. الحصص من المستخدمين النشطين في كل ويكي.'),
      `${chartCard(L(lang, 'Share of active users by edit-count band — one column per wiki', 'حصة المستخدمين النشطين حسب فئة عدد التعديلات — عمود لكل ويكي'), L(lang, 'Each column sums to 100% of active users; Arabic is the baseline', 'كل عمود يجمع إلى 100% من المستخدمين النشطين؛ العربية هي المرجع'), table)}
      <div class="mt14">${metricTable(list, lang, metrics)}</div>`,
      'productivity');
  }

  /* 16. Correlations & robustness */
  function renderCorrelations(ctx, lang) {
    const list = buildList(ctx, lang);
    const months = monthsOf(ctx);
    const corrDefs = [
      { label: 'Edits ↔ active users', key: 'edits_active' },
      { label: 'Edits ↔ new articles', key: 'edits_creations' },
      { label: 'Edits ↔ bytes added', key: 'edits_added' },
      { label: 'Edits ↔ mean article length', key: 'edits_size' },
      { label: 'Active users ↔ new articles', key: 'active_creations' }
    ];
    const labelDef = [
      { key: 'edits_active', en: 'Edits ↔ active users', ar: 'التعديلات ↔ المستخدمون النشطون' },
      { key: 'edits_creations', en: 'Edits ↔ new articles', ar: 'التعديلات ↔ المقالات الجديدة' },
      { key: 'edits_added', en: 'Edits ↔ bytes added', ar: 'التعديلات ↔ البايتات المضافة' },
      { key: 'edits_size', en: 'Edits ↔ mean article length', ar: 'التعديلات ↔ متوسط طول المقالة' },
      { key: 'active_creations', en: 'Active users ↔ new articles', ar: 'المستخدمون النشطون ↔ المقالات الجديدة' }
    ];
    const corrFor = (w, key) => {
      const m = months.map((ym) => monthSum(w, ym));
      const arr = (f) => m.map((x) => num(f(x)));
      if (key === 'edits_active') return pearson(arr((x) => x.edits), arr((x) => x.active_users));
      if (key === 'edits_creations') return pearson(arr((x) => x.edits), arr((x) => x.creations));
      if (key === 'edits_added') return pearson(arr((x) => x.edits), arr((x) => x.added));
      if (key === 'edits_size') return pearson(arr((x) => x.edits), arr((x) => x.avg_revision_size));
      return pearson(arr((x) => x.active_users), arr((x) => x.creations));
    };
    const corrTable = tableBox([L(lang, 'Monthly relationship (Pearson r)', 'العلاقة الشهرية (بيرسون r)'), ...list.map((w) => wikiHeader(w, lang))], labelDef.map((d) => [
      `<b>${esc(L(lang, d.en, d.ar))}</b>`,
      ...list.map((w) => c(heatBarMini(corrFor(w, d.key))))
    ]));
    const robust = [
      { label: L(lang, 'Edits per active user (full year)', 'تعديلات لكل مستخدم نشط (السنة كاملة)'), get: (w) => w.d.editsPerUser, fmt: f2 },
      { label: L(lang, 'Average monthly edits per monthly active user', 'متوسط التعديلات الشهرية لكل مستخدم نشط شهريًا'), get: (w) => w.act.monthPerUser.reduce((a, b) => a + b, 0) / (w.act.monthPerUser.length || 1), fmt: f2 },
      { label: L(lang, 'December share of annual edits', 'حصة ديسمبر من التعديلات السنوية'), get: (w) => w.act.monthShares[11], fmt: (v) => pct(v, 1) },
      { label: L(lang, 'Monthly variation of edits (CV)', 'التغير الشهري في التعديلات (CV)'), get: (w) => w.act.monthCV, fmt: f2 }
    ];
    return section(L(lang, 'Monthly relationships and consistency checks — all five wikis', 'العلاقات الشهرية وفحوص الاتساق — الويكيبيديات الخمس'),
      L(lang, 'Pearson r measures how closely two monthly series move together within one wiki (+1 = perfectly together, −1 = opposite, 0 = no linear relationship). With only 12 months these are descriptive, not causal. The second table checks whether yearly rates match the average monthly picture.',
        'يقيس بيرسون r مدى تحرك سلسلتين شهريتين معًا داخل الويكي نفسه (+1 = معًا تمامًا، −1 = بالعكس، 0 = لا علاقة خطية). مع 12 شهرًا فقط هذه قيم وصفية لا سببية. ويتحقق الجدول الثاني مما إذا كانت المعدلات السنوية تطابق متوسط الصورة الشهرية.'),
      `<div class="mt14">${chartCard(L(lang, 'Relationship between monthly series (Pearson r, 12 months)', 'العلاقة بين السلاسل الشهرية (بيرسون r، 12 شهرًا)'), L(lang, 'Each cell: correlation coefficient within that wiki; compare how similar or different it is from Arabic', 'كل خلية: معامل الارتباط داخل ذلك الويكي؛ قارن مدى تشابهه أو اختلافه عن العربية'), corrTable)}</div>
      <div class="mt14">${metricTable(list, lang, robust, { first: L(lang, 'Consistency measure', 'مقياس الاتساق') })}</div>`,
      'correlations');
  }

  /* 17. Namespaces */
  function renderNamespaces(ctx, lang) {
    const list = buildList(ctx, lang);
    const nsKeys = ['articles', 'talk', 'user', 'user_talk', 'project', 'file', 'template', 'help', 'category', 'portal', 'draft', 'module', 'other'];
    const nsLabels = {
      articles: L(lang, 'Articles (namespace 0)', 'المقالات (النطاق 0)'), talk: L(lang, 'Article talk', 'نقاش المقالات'),
      user: L(lang, 'User', 'مستخدم'), user_talk: L(lang, 'User talk', 'نقاش المستخدم'), project: L(lang, 'Project / Wikipedia', 'المشروع / ويكيبيديا'),
      file: L(lang, 'File', 'ملف'), template: L(lang, 'Template', 'قالب'), help: L(lang, 'Help', 'مساعدة'),
      category: L(lang, 'Category', 'تصنيف'), portal: L(lang, 'Portal', 'بوابة'), draft: L(lang, 'Draft', 'مسودة'),
      module: L(lang, 'Module', 'وحدة'), other: L(lang, 'Other', 'أخرى')
    };
    const nsShare = (w) => {
      const arr = safeArr(w.data.year.namespace);
      const total = arr.reduce((a, x) => a + num(x.edits), 0) || 1;
      const m = {};
      arr.forEach((x) => { m[x.key] = div(num(x.edits), total); });
      return { m, total };
    };
    const shares = {};
    list.forEach((w) => { shares[w.key] = nsShare(w); });
    const rowDefs = nsKeys.map((k) => ({ key: k, label: nsLabels[k] }));
    const table = shareTable(list, lang, rowDefs, (w, k) => (shares[w.key].m[k] || 0), { first: L(lang, 'Namespace', 'النطاق') });
    const metrics = [
      { label: L(lang, 'Articles (namespace 0) share of all revisions', 'حصة المقالات (النطاق 0) من جميع المراجعات'), get: (w) => shares[w.key].m.articles || 0, fmt: (v) => pct(v, 1) },
      { label: L(lang, 'Non-article namespace share', 'حصة النطاقات غير المقالات'), get: (w) => 1 - (shares[w.key].m.articles || 0), fmt: (v) => pct(v, 1) },
      { label: L(lang, 'All-namespace revisions', 'جميع المراجعات في كل النطاقات'), get: (w) => shares[w.key].total, fmt: f0 }
    ];
    return section(L(lang, 'Where edits happen outside articles — all five wikis', 'أين تحدث التعديلات خارج المقالات — الويكيبيديات الخمس'),
      L(lang, 'The rest of the case study counts article (namespace 0) edits only. This table adds context: what share of all revisions in each wiki happens in talk pages, user pages, templates, categories and other namespaces.',
        'تحسب بقية دراسة الحالة تعديلات المقالات (النطاق 0) فقط. يضيف هذا الجدول سياقًا: ما حصة جميع المراجعات في كل ويكي التي تحدث في صفحات النقاش وصفحات المستخدمين والقوالب والتصنيفات وغيرها من النطاقات.'),
      `${chartCard(L(lang, 'Share of all revisions by namespace', 'حصة جميع المراجعات حسب النطاق'), L(lang, 'Rows are namespaces; columns are the five wikis; cell values are shares of each wiki’s total revisions', 'الصفوف النطاقات؛ الأعمدة الويكيبيديات الخمس؛ القيم حصص من إجمالي مراجعات كل ويكي'), table)}
      <div class="mt14">${metricTable(list, lang, metrics)}</div>`,
      'namespaces');
  }

  /* 18. Extended scorecard */
  function renderScorecard(ctx, lang) {
    const list = buildList(ctx, lang);
    const ar = baseOf(list);
    const metrics = [
      { label: L(lang, 'Active users (raw)', 'المستخدمون النشطون (خام)'), get: (w) => w.d.active, fmt: f0 },
      { label: L(lang, 'Namespace 0 edits (raw)', 'تعديلات نطاق المقالات (خام)'), get: (w) => w.d.edits, fmt: f0 },
      { label: L(lang, 'New articles (raw)', 'المقالات الجديدة (خام)'), get: (w) => w.d.n, fmt: f0 },
      { label: L(lang, 'Edits per active user', 'تعديلات لكل مستخدم نشط'), get: (w) => w.d.editsPerUser, fmt: f2 },
      { label: L(lang, 'Articles edited per active user', 'مقالات معدلة لكل مستخدم نشط'), get: (w) => w.d.pagesPerUser, fmt: f2 },
      { label: L(lang, 'New articles per 100,000 active users', 'مقالات جديدة لكل 100 ألف مستخدم نشط'), get: (w) => w.d.creationsPerUser * 100000, fmt: f0 },
      { label: L(lang, 'Creators per 100,000 active users', 'منشئون لكل 100 ألف مستخدم نشط'), get: (w) => w.d.creatorsPer100k, fmt: f0 },
      { label: L(lang, 'New articles per creator', 'مقالات جديدة لكل منشئ'), get: (w) => w.d.creationsPerCreator, fmt: f2 },
      { label: L(lang, 'Bytes added per active user', 'بايتات مضافة لكل مستخدم نشط'), get: (w) => w.d.addedPerUser, fmt: bytes },
      { label: L(lang, 'Net bytes per active user', 'صافي البايتات لكل مستخدم نشط'), get: (w) => w.d.netPerUser, fmt: bytes },
      { label: L(lang, 'Bytes added per edit', 'بايتات مضافة لكل تعديل'), get: (w) => w.d.bytesPerEdit, fmt: (v) => f1(v) + ' B' },
      { label: L(lang, 'Mean article length', 'متوسط طول المقالة'), get: (w) => w.d.avgRev, fmt: (v) => f0(v) + ' B' },
      { label: L(lang, 'Average new-article size', 'متوسط حجم المقالة الجديدة'), get: (w) => w.d.avgCre, fmt: (v) => f0(v) + ' B' },
      { label: L(lang, 'Edits per article edited', 'تعديلات لكل مقالة معدلة'), get: (w) => w.d.editsPerPage, fmt: f2 },
      { label: L(lang, 'Redirect share of new pages', 'حصة التحويلات من الصفحات الجديدة'), get: (w) => w.d.redirectShare, fmt: (v) => pct(v, 1) },
      { label: L(lang, 'Minor edit share', 'حصة التعديلات الطفيفة'), get: (w) => w.d.minorShare, fmt: (v) => pct(v, 1) },
      { label: L(lang, 'Median creation gap', 'وسيط فجوة الإنشاء'), get: (w) => w.d.gapMedian, fmt: (v) => f1(v) + ' min' },
      { label: L(lang, 'Top 10 editors’ share of edits', 'حصة أفضل 10 محررين من التعديلات'), get: (w) => w.top.top10Share, fmt: (v) => pct(v, 2) },
      { label: L(lang, 'Anonymous share of edits', 'حصة المجهولين من التعديلات'), get: (w) => w.g.shares.anonymous, fmt: (v) => pct(v, 1) },
      { label: L(lang, 'Bot share of edits', 'حصة البوتات من التعديلات'), get: (w) => w.g.shares.bot, fmt: (v) => pct(v, 1) },
      { label: L(lang, 'Block actions per 100,000 active users', 'إجراءات منع لكل 100 ألف مستخدم نشط'), get: (w) => w.blockRate, fmt: f0 },
      { label: L(lang, 'AI-related blocks per 100,000 active users', 'منع مرتبط بالذكاء الاصطناعي لكل 100 ألف مستخدم نشط'), get: (w) => w.aiRate, fmt: f1 }
    ];
    const headers = [L(lang, 'Measure', 'المقياس'), ...list.map((w) => wikiHeader(w, lang)), { label: L(lang, 'Arabic rank (1 = highest)', 'ترتيب العربية (1 = الأعلى)'), num: true }];
    const rows = metrics.map((m) => {
      const arVal = m.get(ar);
      const rank = rankOf(list, 'ar', m.get);
      return [
        `<b>${esc(m.label)}</b>`,
        ...list.map((w) => {
          const v = m.get(w);
          const tag = w.key === 'ar' ? `<span class="cs-baseline-tag">${L(lang, 'baseline', 'المرجع')}</span>` : `<span class="cs-ratio">${ratioFmt(div(v, arVal))}</span>`;
          return c(`<b>${esc(m.fmt(v))}</b><br>${tag}`);
        }),
        c(`<b>#${rank}</b>`)
      ];
    });
    const table = tableBox(headers, rows);
    const arRanks = metrics.map((m) => rankOf(list, 'ar', m.get));
    const arAvg = arRanks.reduce((a, b) => a + b, 0) / arRanks.length;
    return section(L(lang, 'Full 22-measure scorecard — all five wikis with Arabic Wikipedia rank', 'بطاقة كاملة بـ22 مقياسًا — الويكيبيديات الخمس مع ترتيب ويكيبيديا العربية'),
      L(lang, 'All 22 measures in one table. Each non-Arabic cell shows that wiki’s value and its ratio to Arabic Wikipedia; the last column shows Arabic Wikipedia’s rank among the five wikis for that measure (1 = highest value, 5 = lowest). Rank is positional, not a quality score.',
        'جميع المقاييس الـ22 في جدول واحد. تعرض كل خلية غير عربية قيمة الويكي ونسبتها إلى ويكيبيديا العربية؛ ويعرض العمود الأخير ترتيب ويكيبيديا العربية بين الويكيبيديات الخمس في ذلك المقياس (1 = أعلى قيمة، 5 = الأدنى). الترتيب موضعي وليس درجة جودة.'),
      `${statGrid([
        statCard(L(lang, 'Arabic average rank across 22 measures', 'متوسط ترتيب العربية عبر 22 مقياسًا'), `#${f1(arAvg)}`, L(lang, '1 = highest value among the five', '1 = أعلى قيمة بين الخمسة'), 'teal'),
        statCard(L(lang, 'Measures where Arabic ranks #1', 'مقاييس تحتل فيها العربية #1'), `${arRanks.filter((x) => x === 1).length} / ${metrics.length}`, L(lang, 'Highest value among the five wikis', 'أعلى قيمة بين الويكيبيديات الخمس'), 'gold'),
        statCard(L(lang, 'Measures where Arabic ranks #5', 'مقاييس تحتل فيها العربية #5'), `${arRanks.filter((x) => x === 5).length} / ${metrics.length}`, L(lang, 'Lowest value among the five wikis', 'أدنى قيمة بين الويكيبيديات الخمس'), 'purple')
      ])}
      <div class="mt14">${table}</div>
      <div class="panel cs-note mt14"><p>${L(lang, 'A ratio above 1.00× means the other wiki’s value is higher than Arabic Wikipedia’s on that measure; below 1.00× means lower. “Higher” is not always better — e.g. a lower creation gap means faster article creation.',
        'النسبة فوق 1.00× تعني أن قيمة الويكي الآخر أعلى من قيمة ويكيبيديا العربية في ذلك المقياس؛ وتحت 1.00× تعني أقل. و«الأعلى» ليس دائمًا أفضل — مثلًا فجوة الإنشاء الأقل تعني إنشاء مقالات أسرع.')}</p></div>`,
      'scorecard');
  }

  /* 19. Bots sensitivity all five */
  function renderBots(ctx, lang) {
    const list = buildList(ctx, lang);
    const allD = ctx.datasetsAll || ctx.datasets;
    const noD = ctx.datasetsNobot || ctx.datasets;
    const dataFor = {};
    ['en', 'ar', 'it', 'uk', 'zh'].forEach((k) => {
      const a = allD[k], n = noD[k];
      const sa = a.year.summary, sn = n.year.summary;
      const groups = safeArr(a.year.groups);
      const bot = groups.find((g) => g.key === 'bot') || { users: 0, edits: 0, added: 0 };
      dataFor[k] = {
        allEdits: num(sa.edits), noEdits: num(sn.edits),
        allActive: num(sa.active_users), noActive: num(sn.active_users),
        allN: num(sa.non_redirect_creations !== undefined ? sa.non_redirect_creations : sa.creations),
        noN: num(sn.non_redirect_creations !== undefined ? sn.non_redirect_creations : sn.creations),
        allAdded: num(sa.added), noAdded: num(sn.added),
        botUsers: num(bot.users), botEdits: num(bot.edits), botAdded: num(bot.added),
        botCre: bot.nonredirect_creations !== undefined ? num(bot.nonredirect_creations) : 0
      };
    });
    const metrics = [
      { label: L(lang, 'Bot share of active users (all-accounts view)', 'حصة البوتات من المستخدمين النشطين (عرض جميع الحسابات)'), get: (w) => div(dataFor[w.key].botUsers, dataFor[w.key].allActive), fmt: (v) => pct(v, 2) },
      { label: L(lang, 'Bot share of namespace 0 edits', 'حصة البوتات من تعديلات نطاق المقالات'), get: (w) => div(dataFor[w.key].botEdits, dataFor[w.key].allEdits), fmt: (v) => pct(v, 2) },
      { label: L(lang, 'Bot share of bytes added', 'حصة البوتات من البايتات المضافة'), get: (w) => div(dataFor[w.key].botAdded, dataFor[w.key].allAdded), fmt: (v) => pct(v, 2) },
      { label: L(lang, 'Change in edits when bots are included', 'التغير في التعديلات عند تضمين البوتات'), get: (w) => div(dataFor[w.key].allEdits - dataFor[w.key].noEdits, dataFor[w.key].noEdits) * 100, fmt: (v) => (v >= 0 ? '+' : '') + f1(v) + '%', noRatio: true },
      { label: L(lang, 'Change in active users when bots are included', 'التغير في المستخدمين النشطين عند تضمين البوتات'), get: (w) => div(dataFor[w.key].allActive - dataFor[w.key].noActive, dataFor[w.key].noActive) * 100, fmt: (v) => (v >= 0 ? '+' : '') + f2(v) + '%', noRatio: true },
      { label: L(lang, 'Change in new articles when bots are included', 'التغير في المقالات الجديدة عند تضمين البوتات'), get: (w) => div(dataFor[w.key].allN - dataFor[w.key].noN, dataFor[w.key].noN || 1) * 100, fmt: (v) => (v >= 0 ? '+' : '') + f1(v) + '%', noRatio: true },
      { label: L(lang, 'Change in bytes added when bots are included', 'التغير في البايتات المضافة عند تضمين البوتات'), get: (w) => div(dataFor[w.key].allAdded - dataFor[w.key].noAdded, dataFor[w.key].noAdded || 1) * 100, fmt: (v) => (v >= 0 ? '+' : '') + f1(v) + '%', noRatio: true }
    ];
    const ar = baseOf(list);
    const arData = dataFor.ar;
    const charts = chartGrid([
      horizontalBox(L(lang, 'Bot share of edits — all five wikis', 'حصة البوتات من التعديلات — الويكيبيديات الخمس'), L(lang, 'From all-accounts dataset; bots are excluded from the default site view', 'من بيانات جميع الحسابات؛ البوتات مستبعدة من العرض الافتراضي للموقع'), list.map((w) => ({ label: w.name, value: div(dataFor[w.key].botEdits, dataFor[w.key].allEdits) * 100, color: w.color, display: pct(div(dataFor[w.key].botEdits, dataFor[w.key].allEdits), 2) }))),
      horizontalBox(L(lang, 'Change in edits when bots are included', 'التغير في التعديلات عند تضمين البوتات'), L(lang, 'Percentage increase over the bots-excluded dataset', 'النسبة المئوية للزيادة فوق بيانات استبعاد البوتات'), list.map((w) => ({ label: w.name, value: div(dataFor[w.key].allEdits - dataFor[w.key].noEdits, dataFor[w.key].noEdits) * 100, color: w.color, display: (div(dataFor[w.key].allEdits - dataFor[w.key].noEdits, dataFor[w.key].noEdits) >= 0 ? '+' : '') + f1(div(dataFor[w.key].allEdits - dataFor[w.key].noEdits, dataFor[w.key].noEdits) * 100) + '%' })))
    ], 2);
    return section(L(lang, 'How much bots change the numbers — all five wikis', 'كم تغيّر البوتات الأرقام؟ — الويكيبيديات الخمس'),
      L(lang, 'The site excludes bots by default; the switch in the header adds them. A bot is an account in the <code>bot</code>/<code>flow-bot</code> group or a username containing bot/بوت/бот/机器人/機器人/機械人. This table compares the all-accounts and bots-excluded datasets for every wiki; Arabic Wikipedia is the reference column.',
        'يستبعد الموقع البوتات افتراضيًا؛ ويضيفها المفتاح في الترويسة. البوت هو حساب في مجموعة <code>bot</code>/<code>flow-bot</code> أو اسم مستخدم يحتوي bot/بوت/бот/机器人/機器人/機械人. يقارن هذا الجدول بيانات جميع الحسابات وبيانات استبعاد البوتات لكل ويكي؛ وويكيبيديا العربية هي عمود المرجع.'),
      `${metricTable(list, lang, metrics)}
      <div class="mt14">${charts}</div>
      <div class="panel cs-note mt14"><p>${L(lang, `On Arabic Wikipedia bots account for <b>${pct(div(arData.botEdits, arData.allEdits), 2)}</b> of all-accounts edits and <b>${pct(div(arData.botUsers, arData.allActive), 2)}</b> of active accounts. Because bot use differs sharply between wikis, compare bot-excluded and all-accounts numbers before interpreting any ranking; the header switch recomputes every table and chart in this case study.`,
        `في ويكيبيديا العربية تشكل البوتات <b>${pct(div(arData.botEdits, arData.allEdits), 2)}</b> من تعديلات جميع الحسابات و<b>${pct(div(arData.botUsers, arData.allActive), 2)}</b> من الحسابات النشطة. ولأن استخدام البوتات يختلف بحدة بين الويكيبيديات، قارن أرقام استبعاد البوتات وأرقام جميع الحسابات قبل تفسير أي ترتيب؛ ويعيد مفتاح الترويسة حساب كل جدول ومخطط في دراسة الحالة.`)}</p></div>`,
      'bots');
  }

  /* 20. Blocks detailed all five */
  function renderBlocks(ctx, lang) {
    const list = buildList(ctx, lang);
    const ar = baseOf(list);
    const bd = {};
    list.forEach((w) => {
      const B = w.blocksData || {};
      const m = {};
      ['registered_account', 'temporary_account', 'ip_address', 'ip_range', 'unknown'].forEach((k) => {
        m[k] = (safeArr(B.target_types).find((x) => x.key === k) || { share: 0, count: 0 }).share;
      });
      const dur = {};
      safeArr(B.durations).forEach((x) => { dur[x.key] = x.share; });
      const cats = {};
      safeArr((B.reasons || {}).categories).forEach((x) => { cats[x.key] = x; });
      bd[w.key] = { B, m, dur, cats, s: B.summary || {} };
    });
    const summaryMetrics = [
      { label: L(lang, 'Block actions (block + reblock)', 'إجراءات المنع (block + reblock)'), get: (w) => num(bd[w.key].s.block_actions), fmt: f0 },
      { label: L(lang, 'Block actions per day', 'إجراءات المنع يوميًا'), get: (w) => num(bd[w.key].s.block_actions_per_day), fmt: f1 },
      { label: L(lang, 'New block actions', 'إجراءات منع جديدة'), get: (w) => num(bd[w.key].s.new_blocks), fmt: f0 },
      { label: L(lang, 'Unblocks', 'رفع المنع'), get: (w) => num(bd[w.key].s.unblocks), fmt: f0 },
      { label: L(lang, 'Unique blocked targets', 'الأهداف الممنوعة المتميزة'), get: (w) => num(bd[w.key].s.unique_block_targets), fmt: f0 },
      { label: L(lang, 'Block actions per 100,000 active users', 'إجراءات منع لكل 100 ألف مستخدم نشط'), get: (w) => w.blockRate, fmt: f0 },
      { label: L(lang, 'Temporary accounts share of targets', 'حصة الحسابات المؤقتة من الأهداف'), get: (w) => bd[w.key].m.temporary_account || 0, fmt: (v) => pct(v, 1) },
      { label: L(lang, 'IP addresses and IP ranges share of targets', 'حصة عناوين IP ونطاقاتها من الأهداف'), get: (w) => (bd[w.key].m.ip_address || 0) + (bd[w.key].m.ip_range || 0), fmt: (v) => pct(v, 1) }
    ];
    const catKeys = [];
    list.forEach((w) => Object.keys(bd[w.key].cats).forEach((k) => { if (!catKeys.includes(k)) catKeys.push(k); }));
    const catLabel = (key) => {
      for (const w of list) { const x = bd[w.key].cats[key]; if (x) return reasonLabel(x, lang); }
      return key;
    };
    const catTable = tableBox([L(lang, 'Block reason category', 'فئة سبب المنع'), ...list.map((w) => wikiHeader(w, lang))], catKeys.map((k) => [
      `<b>${esc(catLabel(k))}</b>`,
      ...list.map((w) => { const x = bd[w.key].cats[k]; return h(x ? `${pct(x.share, 1)}\n(${f0(x.count)})` : '—'); })
    ]));
    const targetTable = shareTable(list, lang, [
      { key: 'registered_account', label: L(lang, 'Registered accounts', 'حسابات مسجلة') },
      { key: 'temporary_account', label: L(lang, 'Temporary accounts', 'حسابات مؤقتة') },
      { key: 'ip_address', label: L(lang, 'IP addresses', 'عناوين IP') },
      { key: 'ip_range', label: L(lang, 'IP ranges', 'نطاقات IP') },
      { key: 'unknown', label: L(lang, 'Unknown / hidden', 'غير معروف / مخفي') }
    ], (w, k) => bd[w.key].m[k] || 0, { first: L(lang, 'Target type', 'نوع الهدف') });
    const durKeys = [];
    list.forEach((w) => Object.keys(bd[w.key].dur).forEach((k) => { if (!durKeys.includes(k)) durKeys.push(k); }));
    const durLabel = (key) => {
      for (const w of list) { const x = safeArr(bd[w.key].B.durations).find((y) => y.key === key); if (x) return L(lang, x.label, x.label_ar || x.label); }
      return key;
    };
    const durTable = shareTable(list, lang, durKeys.map((k) => ({ key: k, label: durLabel(k) })), (w, k) => bd[w.key].dur[k] || 0, { first: L(lang, 'Block duration bucket', 'فئة مدة المنع') });
    const months = monthsOf(ctx);
    const monthlyTable = tableBox([L(lang, 'Month', 'الشهر'), ...list.map((w) => wikiHeader(w, lang))], months.map((ym) => {
      const mi = monthIdx(ym);
      return [
        `<b>${esc(mlabel(lang, mi))}</b>`,
        ...list.map((w) => {
          const m = safeArr(bd[w.key].B.monthly)[mi] || {};
          return c(`<b>${f0(m.block_actions)}</b><br><span class="cs-ratio">${f1(div(num(m.block_actions), w.d.active) * 100000)} /100k</span>`);
        })
      ];
    }));
    const weekdayTable = tableBox([L(lang, 'Weekday (UTC)', 'يوم الأسبوع (UTC)'), ...list.map((w) => wikiHeader(w, lang))], WEEK_EN.map((_, i) => [
      `<b>${esc(wlabel(lang, i))}</b>`,
      ...list.map((w) => {
        const row = safeArr(bd[w.key].B.weekday)[i] || {};
        const total = safeArr(bd[w.key].B.weekday).reduce((a, x) => a + num(x.block_actions), 0) || 1;
        return c(`<b>${pct(div(num(row.block_actions), total), 1)}</b>`);
      })
    ]));
    return section(L(lang, 'Block logs, reasons, timing and targets — all five wikis', 'سجلات المنع والأسباب والتوقيت والأهداف — الويكيبيديات الخمس'),
      L(lang, 'Block-log data for 2026 from each wiki’s MediaWiki block log. A “block action” is a new block plus a re-block; unblocks are reported separately. Every table has one column for each wiki, with Arabic Wikipedia as the reference. Reason labels come from the same shared categories across all five languages.',
        'بيانات سجل المنع لعام 2026 من سجل منع ميدياويكي لكل ويكي. «إجراء المنع» هو منع جديد أو إعادة منع؛ وتُعرض حالات رفع المنع منفصلة. كل جدول فيه عمود لكل ويكي، وويكيبيديا العربية هي المرجع. وتأتي تسميات الأسباب من الفئات المشتركة نفسها عبر اللغات الخمس.'),
      `${metricTable(list, lang, summaryMetrics, { first: L(lang, 'Block-log measure', 'مقياس سجل المنع') })}
      <div class="mt14">${chartCard(L(lang, 'Why accounts are blocked — share of block actions by category', 'لماذا تُمنع الحسابات؟ — حصة إجراءات المنع حسب الفئة'), L(lang, 'Each cell: share of that wiki’s block actions, with raw count in parentheses', 'كل خلية: حصة من إجراءات منع ذلك الويكي، وبين قوسين العدد الخام'), catTable)}</div>
      <div class="mt14">${chartGrid([chartCard(L(lang, 'Who is blocked — target types', 'من يُمنع؟ — أنواع الأهداف'), L(lang, 'Share of block actions in each wiki', 'حصة إجراءات المنع في كل ويكي'), targetTable), chartCard(L(lang, 'How long blocks last — duration buckets', 'كم تدوم المنوعات؟ — فئات المدة'), L(lang, 'Share of block actions in each wiki', 'حصة إجراءات المنع في كل ويكي'), durTable)], 2)}</div>
      <div class="mt14">${chartCard(L(lang, 'Block actions by month — all five wikis', 'إجراءات المنع حسب الشهر — الويكيبيديات الخمس'), L(lang, 'Bold = block actions that month; small text = per 100,000 active users', 'العريض = إجراءات المنع في الشهر؛ النص الصغير = لكل 100 ألف مستخدم نشط'), monthlyTable)}</div>
      <div class="mt14">${chartCard(L(lang, 'Block actions by weekday — all five wikis', 'إجراءات المنع حسب يوم الأسبوع — الويكيبيديات الخمس'), L(lang, 'Share of each wiki’s annual block actions', 'حصة كل ويكي من إجراءات منعها السنوية'), weekdayTable)}</div>`,
      'blocks');
  }

  /* 21. AI-related blocks detailed all five */
  function renderAiBlocks(ctx, lang) {
    const list = buildList(ctx, lang);
    const ar = baseOf(list);
    const aiOf = {};
    list.forEach((w) => { aiOf[w.key] = (w.blocksData || {}).ai || { count: 0, share_of_block_actions: 0, categories: [], monthly: [], target_types: [], top_raw: [] }; });
    const metrics = [
      { label: L(lang, 'AI-related block actions (raw count)', 'إجراءات المنع المرتبطة بالذكاء (عدد خام)'), get: (w) => num(aiOf[w.key].count), fmt: f0 },
      { label: L(lang, 'AI-related blocks as share of all block actions', 'المنع المرتبط بالذكاء كنسبة من جميع إجراءات المنع'), get: (w) => num(aiOf[w.key].share_of_block_actions), fmt: (v) => pct(v, 2) },
      { label: L(lang, 'AI-related blocks per 100,000 active users', 'المنع المرتبط بالذكاء لكل 100 ألف مستخدم نشط'), get: (w) => w.aiRate, fmt: f1 }
    ];
    const catKeys = [];
    list.forEach((w) => safeArr(aiOf[w.key].categories).forEach((x) => { if (!catKeys.includes(x.key)) catKeys.push(x.key); }));
    const catLabel = (key) => {
      for (const w of list) { const x = safeArr(aiOf[w.key].categories).find((y) => y.key === key); if (x) return aiCatLabel(x, lang); }
      return key;
    };
    const catTable = tableBox([L(lang, 'AI-related block subcategory', 'الفئة الفرعية للمنع المرتبط بالذكاء'), ...list.map((w) => wikiHeader(w, lang))], catKeys.map((k) => [
      `<b>${esc(catLabel(k))}</b>`,
      ...list.map((w) => {
        const x = safeArr(aiOf[w.key].categories).find((y) => y.key === k);
        return c(x ? `<b>${f0(x.count)}</b><br><span class="cs-ratio">${pct(x.share, 1)}</span>` : '—');
      })
    ]));
    const months = monthsOf(ctx);
    const monthTable = tableBox([L(lang, 'Month', 'الشهر'), ...list.map((w) => wikiHeader(w, lang))], months.map((ym) => {
      const mi = monthIdx(ym);
      return [`<b>${esc(mlabel(lang, mi))}</b>`, ...list.map((w) => {
        const m = safeArr(aiOf[w.key].monthly)[mi] || {};
        return c(`<b>${f0(m.count || 0)}</b><br><span class="cs-ratio">${f1(div(num(m.count), w.d.active) * 100000)} /100k</span>`);
      })];
    }));
    const targetKeys = ['registered_account', 'temporary_account', 'ip_address', 'ip_range', 'unknown'];
    const targetTable = tableBox([L(lang, 'Target type', 'نوع الهدف'), ...list.map((w) => wikiHeader(w, lang))], targetKeys.map((k) => [
      `<b>${esc(L(lang, k.replace(/_/g, ' '), k.replace(/_/g, ' ')))}</b>`,
      ...list.map((w) => {
        const x = safeArr(aiOf[w.key].target_types).find((y) => y.key === k);
        return c(x ? `<b>${pct(x.share || 0, 1)}</b><br><span class="cs-ratio">${f0(x.count || 0)}</span>` : '—');
      })
    ]));
    const rawTable = tableBox([L(lang, 'Wiki', 'الويكيبيديا'), L(lang, 'Top documented AI-related block summary', 'أعلى ملخص منع موثق مرتبط بالذكاء'), { label: L(lang, 'Count', 'العدد'), num: true }], list.map((w) => {
      const top = safeArr(aiOf[w.key].top_raw)[0] || { reason: '—', count: 0 };
      return [nameLink(w, lang), `<span title="${esc(top.reason)}">${esc(top.reason)}</span>`, h(f0(top.count || 0))];
    }));
    return section(L(lang, 'AI-related blocks — all five wikis', 'المنع المرتبط بالذكاء الاصطناعي — الويكيبيديات الخمس'),
      L(lang, 'Counts block actions whose free-text summary mentions AI, ChatGPT/OpenAI, LLM/large language model, AI agents, AI slop/spam or AI-generated content in English, Arabic, Italian, Ukrainian or Chinese. This is keyword-based: it records administrator-documented AI rationales, not the true level of AI misuse. Every column is one wiki; Arabic is the baseline.',
        'تحسب إجراءات المنع التي يذكر ملخصها الحر الذكاء الاصطناعي أو ChatGPT/OpenAI أو النماذج اللغوية الكبيرة أو وكلاء الذكاء أو سبام الذكاء أو المحتوى المولّد بالذكاء بالإنجليزية أو العربية أو الإيطالية أو الأوكرانية أو الصينية. هذا مبني على الكلمات المفتاحية: يسجل أسباب الإداريين الموثقة لا المستوى الحقيقي لإساءة استخدام الذكاء. وكل عمود ويكي؛ والعربية هي المرجع.'),
      `${metricTable(list, lang, metrics, { first: L(lang, 'AI-related measure', 'مقياس الذكاء الاصطناعي') })}
      <div class="mt14">${chartCard(L(lang, 'AI-related block subcategories — all five wikis', 'الفئات الفرعية للمنع المرتبط بالذكاء — الويكيبيديات الخمس'), L(lang, 'Count with share of that wiki’s AI-related blocks below it', 'العدد وتحته حصة من منع ذلك الويكي المرتبط بالذكاء'), catTable)}</div>
      <div class="mt14">${chartGrid([chartCard(L(lang, 'AI-related blocks by month — all five wikis', 'المنع المرتبط بالذكاء حسب الشهر — الويكيبيديات الخمس'), L(lang, 'Count and per-100,000 active users rate by month', 'العدد والمعدل لكل 100 ألف مستخدم نشط شهريًا'), monthTable), chartCard(L(lang, 'Targets of AI-related blocks', 'أهداف المنع المرتبط بالذكاء'), L(lang, 'Share of AI blocks with count below', 'حصة من منع الذكاء مع العدد أدناه'), targetTable)], 1)}</div>
      <div class="mt14">${chartCard(L(lang, 'Top documented AI-related summary in each wiki', 'أعلى ملخص موثق مرتبط بالذكاء في كل ويكي'), L(lang, 'Cleaned free-text block summary; translations are not applied', 'ملخص منع حر منقّح؛ لا تُطبق ترجمات'), rawTable)}</div>
      <div class="panel cs-note mt14"><p>${L(lang, `Arabic Wikipedia has <b>${f0(aiOf.ar.count)}</b> documented AI-related block actions (<b>${f1(ar.aiRate)}</b> per 100,000 active users). The highest documented AI-related block rate is on <b>${esc(maxBy(list, (w) => w.aiRate).name)}</b> (<b>${f1(maxBy(list, (w) => w.aiRate).aiRate)}</b> per 100k). Wording and documentation habits differ by language, so lower counts in some wikis may reflect how summaries are written, not only how much AI-related abuse occurs.`,
        `سجلت ويكيبيديا العربية <b>${f0(aiOf.ar.count)}</b> إجراء منع موثقًا مرتبطًا بالذكاء الاصطناعي (<b>${f1(ar.aiRate)}</b> لكل 100 ألف مستخدم نشط). وأعلى معدل موثق للمنع المرتبط بالذكاء في <b>${esc(maxBy(list, (w) => w.aiRate).name)}</b> (<b>${f1(maxBy(list, (w) => w.aiRate).aiRate)}</b> لكل 100 ألف). تختلف الصياغة وعادات التوثيق حسب اللغة، لذا قد تعكس الأعداد الأقل في بعض الويكيبيديات طريقة كتابة الملخصات لا مقدار إساءة استخدام الذكاء فقط.`)}</p></div>`,
      'ai-blocks');
  }

  /* 22. FAQ */
  function renderFaq(ctx, lang) {
    const list = buildList(ctx, lang);
    const ar = baseOf(list);
    const en = list.find((w) => w.key === 'en');
    const maxEpu = maxBy(list, (w) => w.d.editsPerUser);
    const maxCre = maxBy(list, (w) => w.d.creationsPerUser * 100000);
    const maxSize = maxBy(list, (w) => w.d.avgRev);
    const maxBlock = maxBy(list, (w) => w.blockRate);
    const maxAi = maxBy(list, (w) => w.aiRate);
    const qa = [
      [L(lang, 'Why compare every wiki with Arabic Wikipedia?', 'لماذا نقارن كل ويكي بويكيبيديا العربية؟'), L(lang, `Arabic Wikipedia is the reference for this study, so its value is fixed at 1.00× and every other wiki shows “this wiki ÷ Arabic”. For example, English edits per active user are <b>${f2(en.d.editsPerUser)}</b> versus Arabic’s <b>${f2(ar.d.editsPerUser)}</b> — a ratio of <b>${ratioFmt(div(en.d.editsPerUser, ar.d.editsPerUser))}</b>.`,
        `ويكيبيديا العربية هي مرجع هذه الدراسة، لذا تُثبّت قيمتها عند 1.00× ويعرض كل ويكي آخر «هذا الويكي ÷ العربية». مثلًا التعديلات لكل مستخدم نشط في الإنجليزية <b>${f2(en.d.editsPerUser)}</b> مقابل <b>${f2(ar.d.editsPerUser)}</b> في العربية — بنسبة <b>${ratioFmt(div(en.d.editsPerUser, ar.d.editsPerUser))}</b>.`)],
      [L(lang, 'Which wiki is the largest?', 'أي ويكي الأكبر؟'), L(lang, `By raw active users, the five wikis are: ${list.map((w) => `${esc(w.name)} <b>${f0(w.d.active)}</b>`).join(' · ')}. English Wikipedia is first and Arabic Wikipedia has <b>${f0(ar.d.active)}</b>. Raw totals describe size, while per-user tables describe how much each active contributor does.`,
        `بعدد المستخدمين النشطين الخام، الويكيبيديات الخمس هي: ${list.map((w) => `${esc(w.name)} <b>${f0(w.d.active)}</b>`).join(' · ')}. ويكيبيديا الإنجليزية الأولى وويكيبيديا العربية لديها <b>${f0(ar.d.active)}</b>. تصف الإجماليات الخام الحجم، بينما تصف جداول لكل مستخدم مقدار عمل كل مساهم نشط.`)],
      [L(lang, 'Who edits most per active user?', 'من يعدّل أكثر لكل مستخدم نشط؟'), L(lang, `<b>${esc(maxEpu.name)}</b> leads at <b>${f2(maxEpu.d.editsPerUser)}</b> edits per active user, which is <b>${ratioFmt(div(maxEpu.d.editsPerUser, ar.d.editsPerUser))}</b> the Arabic baseline. Arabic Wikipedia records <b>${f2(ar.d.editsPerUser)}</b> edits per active user.`,
        `تتصدر <b>${esc(maxEpu.name)}</b> بـ<b>${f2(maxEpu.d.editsPerUser)}</b> تعديلًا لكل مستخدم نشط، أي <b>${ratioFmt(div(maxEpu.d.editsPerUser, ar.d.editsPerUser))}</b> المرجع العربي. وتسجل ويكيبيديا العربية <b>${f2(ar.d.editsPerUser)}</b> تعديلًا لكل مستخدم نشط.`)],
      [L(lang, 'Which wiki creates the most new articles?', 'أي ويكي ينشئ أكثر المقالات الجديدة؟'), L(lang, `Per 100,000 active users, <b>${esc(maxCre.name)}</b> leads with <b>${f0(maxCre.d.creationsPerUser * 100000)}</b> new articles; Arabic Wikipedia has <b>${f0(ar.d.creationsPerUser * 100000)}</b>. In raw counts, English Wikipedia creates the most because it has far more active users.`,
        `لكل 100 ألف مستخدم نشط، تتصدر <b>${esc(maxCre.name)}</b> بـ<b>${f0(maxCre.d.creationsPerUser * 100000)}</b> مقالًا جديدًا؛ وويكيبيديا العربية لديها <b>${f0(ar.d.creationsPerUser * 100000)}</b>. بالأعداد الخام تنشئ ويكيبيديا الإنجليزية الأكثر لأن مستخدميها النشطين أكثر بكثير.`)],
      [L(lang, 'Why do article sizes differ?', 'لماذا تختلف أحجام المقالات؟'), L(lang, `Mean article length is highest on <b>${esc(maxSize.name)}</b> (<b>${f0(maxSize.d.avgRev)} B</b>), compared with Arabic Wikipedia’s <b>${f0(ar.d.avgRev)} B</b> (<b>${ratioFmt(div(maxSize.d.avgRev, ar.d.avgRev))}</b>). Average new-article size is a separate measure and can follow a different order.`,
        `متوسط طول المقالة الأعلى في <b>${esc(maxSize.name)}</b> (<b>${f0(maxSize.d.avgRev)} B</b>)، مقابل <b>${f0(ar.d.avgRev)} B</b> في ويكيبيديا العربية (<b>${ratioFmt(div(maxSize.d.avgRev, ar.d.avgRev))}</b>). متوسط حجم المقالة الجديدة مقياس منفصل وقد يتبع ترتيبًا مختلفًا.`)],
      [L(lang, 'Why do block counts look so different?', 'لماذا تختلف أعداد المنع كثيرًا؟'), L(lang, `Block actions per 100,000 active users are highest on <b>${esc(maxBlock.name)}</b> (<b>${f0(maxBlock.blockRate)}</b>), versus <b>${f0(ar.blockRate)}</b> on Arabic Wikipedia. A large part of that can come from one dominant reason category (for example open-proxy blocks); check the block tables for the reason mix rather than comparing totals alone.`,
        `إجراءات المنع لكل 100 ألف مستخدم نشط أعلى في <b>${esc(maxBlock.name)}</b> (<b>${f0(maxBlock.blockRate)}</b>)، مقابل <b>${f0(ar.blockRate)}</b> في ويكيبيديا العربية. وقد يأتي جزء كبير من ذلك من فئة سبب واحدة مهيمنة (مثل منع البروكسي المفتوح)؛ راجع جداول المنع لمزيج الأسباب بدل مقارنة الإجماليات فقط.`)],
      [L(lang, 'What about AI-related blocks?', 'وماذا عن المنع المرتبط بالذكاء الاصطناعي؟'), L(lang, `Documented AI-related blocks are highest per 100,000 active users on <b>${esc(maxAi.name)}</b> (<b>${f1(maxAi.aiRate)}</b>), while Arabic Wikipedia has <b>${f1(ar.aiRate)}</b> per 100k (<b>${f0(ar.ai.count)}</b> blocks). These figures come from keyword matching over free-text explanations written by administrators, so they depend on documentation wording as much as on actual misuse.`,
        `المنع الموثق المرتبط بالذكاء الاصطناعي أعلى لكل 100 ألف مستخدم نشط في <b>${esc(maxAi.name)}</b> (<b>${f1(maxAi.aiRate)}</b>)، بينما ويكيبيديا العربية لديها <b>${f1(ar.aiRate)}</b> لكل 100 ألف (<b>${f0(ar.ai.count)}</b> منعًا). تأتي هذه الأرقام من مطابقة كلمات مفتاحية في تفسيرات حرة كتبها الإداريون، لذا تعتمد على صياغة التوثيق بقدر اعتمادها على الإساءة الفعلية.`)],
      [L(lang, 'Do bots change the comparison?', 'هل تغيّر البوتات المقارنة؟'), L(lang, 'Yes — especially for edit counts. The site excludes bots by default; the switch in the header adds them back and recalculates every table and chart. See the “How much bots change the numbers” section for each wiki’s bot share and percentage change.', 'نعم — خاصة لأعداد التعديلات. يستبعد الموقع البوتات افتراضيًا؛ ويضيفها مفتاح الترويسة ويعيد حساب كل جدول ومخطط. راجع قسم «كم تغيّر البوتات الأرقام؟» لمعرفة حصة البوتات ونسبة التغير في كل ويكي.')],
      [L(lang, 'Is a higher number always better?', 'هل الرقم الأعلى أفضل دائمًا؟'), L(lang, 'No. More edits can mean more maintenance or more bot activity; longer articles are not automatically better quality; shorter creation gaps mean faster creation, not better articles. These tables describe activity, not quality or community value.', 'لا. التعديلات الأكثر قد تعني صيانة أكثر أو نشاط بوتات أكثر؛ والمقالات الأطول ليست أفضل جودة تلقائيًا؛ وفجوات الإنشاء الأقصر تعني إنشاءً أسرع لا مقالات أفضل. تصف هذه الجداول النشاط لا الجودة أو قيمة المجتمع.')],
      [L(lang, 'What data is not included?', 'ما البيانات غير المشمولة؟'), L(lang, 'Counts cover namespace 0 (articles) for 2026 through the latest replica day. There are no pageviews, quality ratings, retention or revert rates, and “articles edited” is not the total number of articles on each wiki. See the limitations section.', 'تغطي الأعداد النطاق 0 (المقالات) لعام 2026 حتى آخر يوم في النسخة المتماثلة. لا توجد مشاهدات صفحات أو تقييمات جودة أو استمرار محررين أو معدلات استرجاع، و«المقالات المعدلة» ليست العدد الكلي للمقالات في كل ويكي. راجع قسم القيود.')]
    ];
    return section(L(lang, 'Common questions answered', 'أسئلة شائعة بإجابات مباشرة'),
      L(lang, 'Short answers to the questions readers ask most often when comparing all five wikis against Arabic Wikipedia.',
        'إجابات مختصرة عن أكثر الأسئلة التي يطرحها القراء عند مقارنة الويكيبيديات الخمس بويكيبيديا العربية.'),
      `<div class="cs-limit-grid">${qa.map(([q, a], i) => `<div class="panel cs-note"><h3>Q${i + 1}. ${esc(q)}</h3><p>${a}</p></div>`).join('')}</div>`,
      'faq');
  }

  /* 23. Reconciliation */
  function renderReconciliation(ctx, lang) {
    const list = buildList(ctx, lang);
    const checks = [
      {
        label: L(lang, 'Annual namespace 0 edits', 'تعديلات نطاق المقالات السنوية'),
        get: (w) => w.d.edits, fmt: f0, type: 'value'
      },
      {
        label: L(lang, 'Sum of 12 monthly edits', 'مجموع التعديلات الشهرية الـ12'),
        get: (w) => monthsOf(ctx).reduce((a, ym) => a + num(monthSum(w, ym).edits), 0), fmt: f0, type: 'value'
      },
      {
        label: L(lang, 'Difference: monthly sum − annual edits', 'الفرق: مجموع الأشهر − التعديلات السنوية'),
        get: (w) => monthsOf(ctx).reduce((a, ym) => a + num(monthSum(w, ym).edits), 0) - w.d.edits, fmt: (v) => (v >= 0 ? '+' : '') + f0(v), type: 'diff'
      },
      {
        label: L(lang, 'Annual non-redirect creations', 'إنشاءات غير تحويلية سنوية'),
        get: (w) => w.d.n, fmt: f0, type: 'value'
      },
      {
        label: L(lang, 'Sum of monthly non-redirect creations', 'مجموع الإنشاءات الشهرية غير التحويلية'),
        get: (w) => monthsOf(ctx).reduce((a, ym) => { const m = monthSum(w, ym); return a + num(m.nonredirect_creations !== undefined ? m.nonredirect_creations : Math.max(0, num(m.creations) - num(m.redirect_creations))); }, 0), fmt: f0, type: 'value'
      },
      {
        label: L(lang, 'Difference: monthly − annual non-redirect creations', 'الفرق: الشهري − السنوي للإنشاءات غير التحويلية'),
        get: (w) => monthsOf(ctx).reduce((a, ym) => { const m = monthSum(w, ym); return a + num(m.nonredirect_creations !== undefined ? m.nonredirect_creations : Math.max(0, num(m.creations) - num(m.redirect_creations))); }, 0) - w.d.n, fmt: (v) => (v >= 0 ? '+' : '') + f0(v), type: 'diff'
      },
      {
        label: L(lang, 'Annual edits vs sum of group edits', 'التعديلات السنوية مقابل مجموع تعديلات المجموعات'),
        get: (w) => safeArr(w.data.year.groups).reduce((a, g) => a + num(g.edits), 0) - w.d.edits, fmt: (v) => (v >= 0 ? '+' : '') + f0(v), type: 'diff'
      },
      {
        label: L(lang, 'Annual active users vs sum of group users', 'المستخدمون النشطون السنويون مقابل مجموع مستخدمي المجموعات'),
        get: (w) => safeArr(w.data.year.groups).reduce((a, g) => a + num(g.users), 0) - w.d.active, fmt: (v) => (v >= 0 ? '+' : '') + f0(v), type: 'diff'
      },
      {
        label: L(lang, 'Block actions vs sum of monthly block actions', 'إجراءات المنع مقابل مجموع إجراءات المنع الشهرية'),
        get: (w) => safeArr((w.blocksData || {}).monthly).reduce((a, m) => a + num(m.block_actions), 0) - num((w.blocksData || {}).summary ? w.blocksData.summary.block_actions : 0), fmt: (v) => (v >= 0 ? '+' : '') + f0(v), type: 'diff'
      }
    ];
    const ar = baseOf(list);
    const rows = checks.map((ch) => [
      `<b>${esc(ch.label)}</b>`,
      ...list.map((w) => {
        const v = ch.get(w);
        if (ch.type === 'diff') {
          const cls = Math.abs(v) <= 2 ? 'pos' : (w.key === 'ar' ? 'muted' : '');
          return c(`<b class="${cls}">${esc(ch.fmt(v))}</b>`);
        }
        const tag = w.key === 'ar' ? `<span class="cs-baseline-tag">${L(lang, 'reference', 'المرجع')}</span>` : `<span class="cs-ratio">${ratioFmt(div(v, ch.get(ar)))}</span>`;
        return c(`<b>${esc(ch.fmt(v))}</b><br>${tag}`);
      })
    ]);
    return section(L(lang, 'Data checks and reconciliation — all five wikis', 'فحوص البيانات والمطابقة — الويكيبيديات الخمس'),
      L(lang, 'Good practice: before interpreting a comparison, check that annual totals match the sum of monthly values and that group totals do not exceed the annual total. Small differences come from SQL aggregation timing (month boundaries, approximate autoconfirmed status at the reference date) and are documented rather than hidden. “Articles edited” is a distinct-count measure and does not add up across months or groups.',
        'من الممارسات الجيدة: قبل تفسير أي مقارنة، تحقق من أن الإجماليات السنوية تطابق مجموع القيم الشهرية وأن إجماليات المجموعات لا تتجاوز الإجمالي السنوي. تأتي الفروق الصغيرة من توقيت تجميع SQL (حدود الأشهر، وحالة «مؤكد تلقائيًا» التقريبية عند تاريخ المرجع) وتُوثّق لا تُخفى. «المقالات المعدلة» مقياس عدّ متميز ولا يُجمع عبر الأشهر أو المجموعات.'),
      `${tableBox([L(lang, 'Consistency check', 'فحص الاتساق'), ...list.map((w) => wikiHeader(w, lang))], rows)}
      <div class="panel cs-note mt14"><p>${L(lang, 'Differences of a few edits are normal and do not change any conclusion: they are tiny relative to totals in the hundreds of thousands or millions. Larger differences would need investigation. All tables on this site use the annual summary where stated and the monthly series where stated.',
        'الفروق من بضع تعديلات أمر طبيعي ولا تغيّر أي استنتاج: فهي ضئيلة جدًا مقارنة بإجماليات بمئات الآلاف أو الملايين. أما الفروق الأكبر فتحتاج إلى تحقيق. تستخدم جميع جداول الموقع الملخص السنوي حيث يُذكر، والسلسلة الشهرية حيث يُذكر.')}</p></div>`,
      'reconciliation');
  }

  /* 24. Limitations */
  function renderLimitations(ctx, lang) {
    const L2 = (en, ar) => L(lang, en, ar);
    const cards = [
      [L2('Articles only, one year', 'المقالات فقط، سنة واحدة'), L2('Core measures cover namespace 0 (articles) for 2026 only across all five wikis. Talk-page collaboration, template work, administrative actions and earlier years are outside the core counts, so each wiki’s full community effort is larger than what is measured here.', 'تغطي المقاييس الأساسية النطاق 0 (المقالات) لعام 2026 فقط في الويكيبيديات الخمس. التعاون في صفحات النقاش والعمل في القوالب والإجراءات الإدارية والسنوات السابقة خارج الأعداد الأساسية، لذا جهد المجتمع الكامل في كل ويكي أكبر مما يُقاس هنا.')],
      [L2('No quality or readership data', 'لا بيانات جودة أو جمهور'), L2('Byte size, edit count and creation speed are not article quality. This dataset contains no pageviews, citations, readability, deletion rates, reversion rates or reader satisfaction, so a wiki with more edits is not automatically “better”.', 'حجم البايتات وعدد التعديلات وسرعة الإنشاء ليست جودة المقالة. لا تحتوي البيانات مشاهدات صفحات أو استشهادات أو سهولة قراءة أو نسب حذف أو استرجاع أو رضا القراء، لذا فكون ويكي أكثر تعديلًا لا يعني تلقائيًا أنه «أفضل».')],
      [L2('Different wikis, different rules', 'ويكيبيديات مختلفة وقواعد مختلفة'), L2('Language communities differ in size, age, automation policy, notability rules, translation workflows and admin practices. Comparisons such as anonymous share, bot share, block rate or creation gap depend heavily on those local norms; they are descriptive, not a ranking of community health.', 'تختلف المجتمعات اللغوية في الحجم والعمر وسياسة الأتمتة وقواعد الملحوظية ومسارات الترجمة وممارسات الإدارة. مؤشرات مثل حصة المجهولين والبوتات ومعدل المنع وفجوة الإنشاء تعتمد كثيرًا على تلك الأعراف المحلية؛ وهي وصفية وليست ترتيبًا لصحة المجتمع.')],
      [L2('Block logs and AI keyword matching', 'سجلات المنع ومطابقة كلمات الذكاء'), L2('Block-log totals are log events, not unique people. AI-related blocks are found by keyword/regex matching over free-text admin summaries in five languages; counts reflect what administrators wrote and can miss undocumented AI use. Treat them as documented indicators, not prevalence estimates.', 'إجماليات سجل المنع أحداث في السجل لا أشخاصًا فريدين. تُكتشف حالات المنع المرتبطة بالذكاء عبر مطابقة كلمات/تعبيرات نمطية في ملخصات إدارية حرة بخمس لغات؛ وتعكس الأعداد ما كتبه الإداريون وقد تفوت استخدامًا غير موثق للذكاء. اقرأها مؤشرات موثقة لا تقديرات انتشار.')],
      [L2('Top lists are partial', 'قوائم المتصدرين جزئية'), L2('Top-10 user lists and top-20 monthly articles are snapshots. An article heavily edited outside monthly top-20 lists is undercounted in the top-article table, and users outside the top 10 are not individually shown. Totals are unaffected.', 'قوائم أفضل 10 مستخدمين وأفضل 20 مقالة شهريًا لقطات. المقالة التي عُدّلت كثيرًا خارج قوائم أفضل 20 الشهرية تُحسب بأقل من الواقع في جدول أكثر المقالات، والمستخدمون خارج أفضل 10 لا يظهرون أفرادًا. لا تتأثر الإجماليات.')],
      [L2('UTC time and partial year', 'توقيت UTC والسنة الجزئية'), L2('All days, hours and gaps use UTC; local working hours cannot be inferred from a single global peak. The year is year-to-date through the latest replica day (2026-12-27 here), so December is partial and shares for December are lower.', 'تستخدم جميع الأيام والساعات والفجوات توقيت UTC؛ ولا يمكن استنتاج ساعات العمل المحلية من ذروة عالمية واحدة. السنة حتى آخر يوم في النسخة المتماثلة (2026-12-27 هنا)، لذا ديسمبر جزئي وحصصه أقل.')],
      [L2('Bots and account mapping', 'البوتات وتصنيف الحسابات'), L2('Bots are excluded by default and can be switched on in the header. Anonymous and temporary accounts count as active users. Autoconfirmed status is approximated at the reference date. Merging <code>editor</code> and <code>extendedconfirmed</code> into one middle tier hides local right differences.', 'تُستبعد البوتات افتراضيًا ويمكن تضمينها من الترويسة. تُحسب الحسابات المجهولة والمؤقتة كمستخدمين نشطين. تُقرَّب حالة «مؤكد تلقائيًا» عند تاريخ المرجع. ودمج <code>editor</code> و<code>extendedconfirmed</code> في فئة وسطى واحدة يخفي فروق الصلاحيات المحلية.')],
      [L2('Small monthly sample', 'عينة شهرية صغيرة'), L2('Monthly correlations use only 12 observations per wiki, so a single unusual month can move the coefficient. Correlations describe co-movement in 2026, not cause and effect.', 'تستخدم الارتباطات الشهرية 12 مشاهدة فقط لكل ويكي، لذا قد يحرك شهر غير عادي واحد المعامل. تصف الارتباطات التزامن في 2026 لا السبب والنتيجة.')]
    ];
    return section(L(lang, 'What these numbers can and cannot tell you', 'ما الذي تستطيع هذه الأرقام قوله وما لا تستطيع'),
      L(lang, 'Read this page as a set of measured activity differences across five language communities, not as a league table of quality or success.',
        'اقرأ هذه الصفحة كمجموعة فروق نشاط مقاسة عبر خمسة مجتمعات لغوية، لا كجدول ترتيب للجودة أو النجاح.'),
      `<div class="cs-limit-grid">${cards.map(([h2, p]) => `<div class="panel cs-note"><h3>${esc(h2)}</h3><p>${p}</p></div>`).join('')}</div>`,
      'limitations');
  }

  /* 25. Conclusion */
  function renderConclusion(ctx, lang) {
    const list = buildList(ctx, lang);
    const ar = baseOf(list);
    const en = list.find((w) => w.key === 'en');
    const maxEpu = maxBy(list, (w) => w.d.editsPerUser);
    const maxCre = maxBy(list, (w) => w.d.creationsPerUser * 100000);
    const maxSize = maxBy(list, (w) => w.d.avgRev);
    const maxBlock = maxBy(list, (w) => w.blockRate);
    const maxAi = maxBy(list, (w) => w.aiRate);
    const metrics = [
      { label: L(lang, 'Active users', 'المستخدمون النشطون'), get: (w) => w.d.active, fmt: f0 },
      { label: L(lang, 'Namespace 0 edits', 'تعديلات نطاق المقالات'), get: (w) => w.d.edits, fmt: f0 },
      { label: L(lang, 'New articles', 'المقالات الجديدة'), get: (w) => w.d.n, fmt: f0 },
      { label: L(lang, 'Edits per active user', 'تعديلات لكل مستخدم نشط'), get: (w) => w.d.editsPerUser, fmt: f2 },
      { label: L(lang, 'New articles per 100,000 active users', 'مقالات جديدة لكل 100 ألف مستخدم نشط'), get: (w) => w.d.creationsPerUser * 100000, fmt: f0 },
      { label: L(lang, 'Mean article length', 'متوسط طول المقالة'), get: (w) => w.d.avgRev, fmt: (v) => f0(v) + ' B' },
      { label: L(lang, 'Block actions per 100,000 active users', 'إجراءات منع لكل 100 ألف مستخدم نشط'), get: (w) => w.blockRate, fmt: f0 },
      { label: L(lang, 'AI-related blocks per 100,000 active users', 'منع مرتبط بالذكاء لكل 100 ألف مستخدم نشط'), get: (w) => w.aiRate, fmt: f1 }
    ];
    const cards = [
      [L(lang, 'Size decides raw totals', 'الحجم يحدد الإجماليات الخام'), L(lang, `English Wikipedia has <b>${f0(en.d.active)}</b> active users — <b>${ratioFmt(div(en.d.active, ar.d.active))}</b> Arabic Wikipedia’s <b>${f0(ar.d.active)}</b> — so it dominates every raw total. Raw tables answer “how big is the wiki?”, not “how active is each editor?”.`,
        `تملك ويكيبيديا الإنجليزية <b>${f0(en.d.active)}</b> مستخدمًا نشطًا — أي <b>${ratioFmt(div(en.d.active, ar.d.active))}</b> مستخدمي ويكيبيديا العربية <b>${f0(ar.d.active)}</b> — لذا تهيمن على كل إجمالي خام. تجيب الجداول الخام عن «كم حجم الويكي؟» لا «كم نشاط كل محرر؟».`)],
      [L(lang, 'Per-user activity has different leaders', 'نشاط كل مستخدم له متصدرون مختلفون'), L(lang, `<b>${esc(maxEpu.name)}</b> leads edits per active user (<b>${f2(maxEpu.d.editsPerUser)}</b> vs Arabic’s <b>${f2(ar.d.editsPerUser)}</b>, ${ratioFmt(div(maxEpu.d.editsPerUser, ar.d.editsPerUser))} baseline), while <b>${esc(maxCre.name)}</b> leads new-article creation per 100,000 active users (<b>${f0(maxCre.d.creationsPerUser * 100000)}</b> vs Arabic’s <b>${f0(ar.d.creationsPerUser * 100000)}</b>).`,
        `تتصدر <b>${esc(maxEpu.name)}</b> التعديلات لكل مستخدم نشط (<b>${f2(maxEpu.d.editsPerUser)}</b> مقابل <b>${f2(ar.d.editsPerUser)}</b> للعربية، أي ${ratioFmt(div(maxEpu.d.editsPerUser, ar.d.editsPerUser))} المرجع)، بينما تتصدر <b>${esc(maxCre.name)}</b> إنشاء المقالات الجديدة لكل 100 ألف مستخدم نشط (<b>${f0(maxCre.d.creationsPerUser * 100000)}</b> مقابل <b>${f0(ar.d.creationsPerUser * 100000)}</b> للعربية).`)],
      [L(lang, 'Content and moderation differ too', 'المحتوى والإشراف يختلفان أيضًا'), L(lang, `Longest mean articles: <b>${esc(maxSize.name)}</b> (<b>${f0(maxSize.d.avgRev)} B</b>; Arabic <b>${f0(ar.d.avgRev)} B</b>). Highest block-action rate: <b>${esc(maxBlock.name)}</b> (<b>${f0(maxBlock.blockRate)}</b> per 100k; Arabic <b>${f0(ar.blockRate)}</b>). Highest documented AI-related block rate: <b>${esc(maxAi.name)}</b> (<b>${f1(maxAi.aiRate)}</b> per 100k; Arabic <b>${f1(ar.aiRate)}</b>).`,
        `أطول متوسط مقالات: <b>${esc(maxSize.name)}</b> (<b>${f0(maxSize.d.avgRev)} B</b>؛ العربية <b>${f0(ar.d.avgRev)} B</b>). أعلى معدل إجراءات منع: <b>${esc(maxBlock.name)}</b> (<b>${f0(maxBlock.blockRate)}</b> لكل 100 ألف؛ العربية <b>${f0(ar.blockRate)}</b>). أعلى معدل موثق لمنع مرتبط بالذكاء: <b>${esc(maxAi.name)}</b> (<b>${f1(maxAi.aiRate)}</b> لكل 100 ألف؛ العربية <b>${f1(ar.aiRate)}</b>).`)],
      [L(lang, 'Read comparisons with the baseline', 'اقرأ المقارنات بالاستناد إلى المرجع'), L(lang, 'Arabic Wikipedia’s 1.00× column is a fixed reference, not a target. Different histories, automation policies, language sizes and moderation practices explain much of the variation; use the detailed sections and the bot switch to check how stable each comparison is.',
        'عمود ويكيبيديا العربية 1.00× مرجع ثابت لا هدف. تفسّر التواريخ والسياسات والأحجام اللغوية وممارسات الإشراف المختلفة جزءًا كبيرًا من التباين؛ واستخدم الأقسام المفصلة ومفتاح البوتات للتحقق من ثبات كل مقارنة.')]
    ];
    return section(L(lang, 'Conclusion — what the five-wiki comparison shows', 'الخلاصة — ما تُظهره المقارنة بين الويكيبيديات الخمس'),
      L(lang, 'Summary of the 2026 snapshot across English, Arabic, Italian, Ukrainian and Chinese Wikipedia, with Arabic Wikipedia as the 1.00× baseline for every scale-free measure.',
        'ملخص لقطة 2026 عبر ويكيبيديا الإنجليزية والعربية والإيطالية والأوكرانية والصينية، مع ويكيبيديا العربية مرجع 1.00× لكل مقياس مستقل عن الحجم.'),
      `${metricTable(list, lang, metrics, { first: L(lang, 'Key measure', 'المقياس الرئيسي') })}
      <div class="cs-finding-grid mt14">${cards.map(([h2, p], i) => `<div class="cs-finding"><span class="cs-finding-num">C${i + 1}</span><div><b>${esc(h2)}.</b> ${p}</div></div>`).join('')}</div>`,
      'conclusion');
  }

  /* 26. Pages */
  function renderPages(ctx, lang) {
    const list = buildList(ctx, lang);
    const months = monthsOf(ctx);
    const rows = months.map((ym) => [
      `<b>${esc(mlabel(lang, monthIdx(ym)))} 2026</b>`,
      ...list.map((w) => {
        const base = w.site.replace(/index\.html$/, '');
        return c(`<a href="${base}month-${ym}.html">${L(lang, 'Month', 'الشهر')}</a> · <a href="${base}top-${ym}.html">${L(lang, 'Top 10', 'أفضل 10')}</a>`);
      })
    ]);
    const table = tableBox([L(lang, 'Month', 'الشهر'), ...list.map((w) => wikiHeader(w, lang))], rows);
    const cards = list.map((w) => `<div class="panel cs-note"><h3><a href="${w.site}">${esc(w.name)}</a></h3><div class="link-list">
      <a href="${w.site}">${L(lang, 'Overview', 'نظرة عامة')} →</a>
      <a href="${w.allPage}">${L(lang, 'Full 2026 analysis', 'تحليل 2026 الكامل')} →</a>
      <a href="${w.groupsPage}">${L(lang, 'User groups', 'مجموعات المستخدمين')} →</a>
      <a href="${w.site.replace(/index\.html$/, '')}top-2026.html">${L(lang, 'Top users 2026', 'أفضل المستخدمين 2026')} →</a>
      <a href="${w.blocksPage}">${L(lang, 'Block log', 'سجل المنع')} →</a>
      <a href="${w.blocksPage}#ai">${L(lang, 'AI-related blocks', 'منع الذكاء الاصطناعي')} →</a>
      <a href="${w.docsPage}">${L(lang, 'Documentation', 'التوثيق')} →</a>
    </div></div>`).join('');
    return section(L(lang, 'Open every wiki’s pages and monthly lists', 'افتح صفحات كل ويكي وقوائم الأشهر'),
      L(lang, 'Every table in this case study can be checked against the full analytics pages for all five wikis: English, Arabic, Italian, Ukrainian and Chinese. The month grid below links to all 12 monthly overview pages and all 12 top-10 user pages for each of the five wikis.',
        'يمكن التحقق من كل جدول في دراسة الحالة مقابل صفحات التحليلات الكاملة لكل ويكي. تربط شبكة الأشهر أدناه بصفحات النظرة الشهرية الـ12 وصفحات أفضل 10 مستخدمين الـ12 لكل ويكي من الويكيبيديات الخمس.'),
      `${chartCard(L(lang, 'Monthly overview and top-10 pages — one column per wiki', 'صفحات النظرة الشهرية وأفضل 10 — عمود لكل ويكي'), L(lang, 'Each month cell links to that month’s overview and top-user leaderboard', 'كل خلية شهر تربط إلى نظرة ذلك الشهر وقائمة أفضل المستخدمين'), table)}
      <div class="cs-hero-grid mt14" style="grid-template-columns:repeat(auto-fit,minmax(230px,1fr))">${cards}</div>
      <div class="panel cs-callout mt14"><b>${L(lang, 'Cross-wiki links.', 'روابط عابرة للويكيات.')}</b> <a href="${pagePathFor(lang, 'wikis.html')}">${L(lang, 'Five-wiki overview hub', 'مركز نظرة الويكيبيديا الخمس')}</a> · <a href="${pagePathFor(lang, 'case-study.html')}">${L(lang, 'This case study (top)', 'دراسة الحالة (الأعلى)')}</a> · <a href="#five-wikis">${L(lang, 'Start of five-wiki comparison', 'بداية مقارنة الويكيبيديات الخمس')}</a></div>`,
      'pages');
  }
  function pagePathFor(lang, page) { return lang === 'ar' ? '../' + page : page; }

  /* 27. Appendix */
  function renderAppendix(ctx, lang) {
    const defs = [
      [L(lang, 'Edit', 'تعديل'), L(lang, 'One revision in namespace 0 (article pages) during 2026 UTC.', 'مراجعة واحدة في النطاق 0 (صفحات المقالات) خلال 2026 بتوقيت UTC.')],
      [L(lang, 'Active user', 'مستخدم نشط'), L(lang, 'Distinct account, IP or temporary account with at least one namespace 0 edit in the period.', 'حساب متميز أو عنوان IP أو حساب مؤقت قام بتعديل واحد على الأقل في نطاق المقالات خلال الفترة.')],
      [L(lang, 'Articles edited', 'المقالات المعدلة'), L(lang, 'Distinct namespace 0 pages edited in 2026; used as the observed content footprint. Not total wiki size.', 'صفحات نطاق 0 المتميزة المعدلة في 2026؛ تُستخدم بصمة محتوائية مرصودة وليست حجم الويكي الكلي.')],
      [L(lang, 'New article (non-redirect)', 'مقالة جديدة (غير تحويلية)'), L(lang, 'Namespace 0 page created with parent revision 0 and not currently a redirect.', 'صفحة نطاق 0 أُنشئت بمراجعة أب 0 وليست حاليًا تحويلة.')],
      [L(lang, 'Bytes added', 'البايتات المضافة'), L(lang, 'Sum of positive byte changes in article edits; net bytes sums positive and negative changes.', 'مجموع تغيّرات البايتات الموجبة في تعديلات المقالات؛ صافي البايتات يجمع التغيّرات الموجبة والسالبة.')],
      [L(lang, 'Mean article length', 'متوسط طول المقالة'), L(lang, 'Sum of revision lengths after each article edit ÷ number of edits (bytes).', 'مجموع أطوال المراجعات بعد كل تعديل مقالة ÷ عدد التعديلات (بايت).')],
      [L(lang, 'Creation gap', 'فجوة الإنشاء'), L(lang, 'Minutes between consecutive new non-redirect articles by the same creator (UTC).', 'الدقائق بين مقالتين جديدتين غير تحويليتين متتاليتين للمنشئ نفسه (UTC).')],
      [L(lang, 'Arabic baseline ratio', 'النسبة إلى المرجع العربي'), L(lang, 'For any measure: value of this wiki ÷ value of Arabic Wikipedia. Arabic = 1.00× by definition; above 1.00× is higher than Arabic, below is lower.', 'لأي مقياس: قيمة هذا الويكي ÷ قيمة ويكيبيديا العربية. العربية = 1.00× بحكم التعريف؛ فوق 1.00× أعلى من العربية وتحته أدنى.')],
      [L(lang, 'Per 100,000 active users', 'لكل 100 ألف مستخدم نشط'), L(lang, 'Measure ÷ active users × 100,000; removes the effect of wiki size.', 'المقياس ÷ المستخدمون النشطون × 100,000؛ يزيل أثر حجم الويكي.')],
      [L(lang, 'Contributor groups', 'مجموعات المساهمين'), L(lang, 'Exclusive highest-role tier: anonymous/temp, new registered, autoconfirmed, editor/extended-confirmed, advanced rights, sysop, high privilege, bot.', 'فئة حصرية بأعلى دور: مجهول/مؤقت، مسجل جديد، مؤكد تلقائيًا، محرر/مؤكد موسّع، صلاحيات متقدمة، إداري، صلاحيات عليا، بوت.')],
      [L(lang, 'Bot account', 'حساب بوت'), L(lang, 'In <code>bot</code>/<code>flow-bot</code> group or username contains bot/بوت/бот/机器人/機器人/機械人 (case-insensitive), even without a flag.', 'في مجموعة <code>bot</code>/<code>flow-bot</code> أو اسم المستخدم يحتوي bot/بوت/бот/机器人/機器人/機械人 (غير حساس للحالة)، حتى دون علم.')],
      [L(lang, 'Block action', 'إجراء منع'), L(lang, 'New block + re-block log events. Unblocks and hidden/other entries are reported separately.', 'أحداث سجل المنع الجديد وإعادة المنع. وتُعرض حالات رفع المنع والمدخلات المخفية/الأخرى منفصلة.')],
      [L(lang, 'AI-related block (documented)', 'منع مرتبط بالذكاء (موثق)'), L(lang, 'Block action whose free-text summary matches multilingual AI keywords (AI, LLM, ChatGPT, agent, AI-generated, etc.); keyword-based, recall-oriented, not prevalence.', 'إجراء منع يطابق ملخصه الحر كلمات الذكاء متعددة اللغات (AI، LLM، ChatGPT، agent، مولّد بالذكاء، إلخ)؛ مبني على الكلمات الموصوفة، لا يقيس الانتشار.')]
    ];
    return section(L(lang, 'Formulas and definitions', 'الصيغ والتعريفات'),
      L(lang, 'Reference list of every measure used across the tables for the five wikis (English, Arabic, Italian, Ukrainian, Chinese). Arabic Wikipedia is always the 1.00× baseline.', 'قائمة مرجعية لكل مقياس مستخدم في الجداول للويكيبيديات الخمس (الإنجليزية، العربية، الإيطالية، الأوكرانية، الصينية). وويكيبيديا العربية هي المرجع 1.00× دائمًا.'),
      `${tableBox([L(lang, 'Term', 'المصطلح'), L(lang, 'Definition', 'التعريف')], defs.map(([a, b]) => [`<b>${esc(a)}</b>`, b]))}
      <div class="panel cs-callout mt14"><b>${L(lang, 'Normalisation formulas.', 'صيغ التطبيع.')}</b><br>
      <code>${L(lang, 'Per active user = measure ÷ active users', 'لكل مستخدم نشط = المقياس ÷ المستخدمون النشطون')}</code><br>
      <code>${L(lang, 'Per 100,000 active = measure ÷ active users × 100,000', 'لكل 100 ألف نشط = المقياس ÷ المستخدمون النشطون × 100,000')}</code><br>
      <code>${L(lang, 'Ratio to Arabic = this wiki’s value ÷ Arabic Wikipedia’s value (Arabic = 1.00×)', 'النسبة إلى العربية = قيمة هذا الويكي ÷ قيمة ويكيبيديا العربية (العربية = 1.00×)')}</code><br>
      <code>${L(lang, 'At Arabic user base = raw value × (Arabic active users ÷ this wiki’s active users)', 'عند تعداد المستخدمين العربي = القيمة الخام × (المستخدمون النشطون في العربية ÷ مستخدمو هذا الويكي)')}</code></div>`,
      'appendix');
  }

  function renderAll(ctx, lang) {
    return [
      renderHeadline(ctx, lang),
      renderNormalization(ctx, lang),
      renderIntensity(ctx, lang),
      renderContentSize(ctx, lang),
      renderCreations(ctx, lang),
      renderGroups(ctx, lang),
      renderMonthly(ctx, lang),
      renderActivity(ctx, lang),
      renderConcentration(ctx, lang),
      renderTopEditors(ctx, lang),
      renderTopCreators(ctx, lang),
      renderMonthlyTop(ctx, lang),
      renderTopArticles(ctx, lang),
      renderGroupDist(ctx, lang),
      renderProductivity(ctx, lang),
      renderCorrelations(ctx, lang),
      renderNamespaces(ctx, lang),
      renderScorecard(ctx, lang),
      renderBots(ctx, lang),
      renderBlocks(ctx, lang),
      renderAiBlocks(ctx, lang),
      renderFaq(ctx, lang),
      renderReconciliation(ctx, lang),
      renderLimitations(ctx, lang),
      renderConclusion(ctx, lang),
      renderPages(ctx, lang),
      renderAppendix(ctx, lang)
    ].join('');
  }

  FW.part2 = renderAll;
})();

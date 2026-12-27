/* Universal number explanations, acceptable margins and status colours.
 * Loaded on every HTML page. Works after client-side rendering by observing #main.
 * English UI text by default; Arabic on RTL/Arabic-language case study.
 */
(function () {
  'use strict';

  const SCRIPT_URL = (document.currentScript && document.currentScript.src) || '';
  const ROOT_URL = SCRIPT_URL.replace(/page-annotations\.js(?:\?[^#]*)?$/, '');
  const HTML_LANG = (document.documentElement.getAttribute('lang') || 'en').toLowerCase();
  const IS_AR = HTML_LANG === 'ar';
  const T = (en, ar) => (IS_AR ? ar : en);
  const fmtPct = (x, d = 1) => (Number(x) || 0).toFixed(d) + '%';
  const fmtNum = (x, d = 2) => {
    const v = Number(x);
    if (!Number.isFinite(v)) return '—';
    return v.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: d });
  };
  const fmtRatio = (x) => {
    const v = Number(x);
    if (!Number.isFinite(v) || v <= 0) return '—';
    return (v >= 10 ? v.toFixed(1) : v >= 1 ? v.toFixed(2) : v.toPrecision(2)) + '×';
  };
  const parseNum = (text) => {
    const s = String(text || '').replace(/,/g, '');
    const m = s.match(/-?\d+(?:\.\d+)?/);
    return m ? Number(m[0]) : NaN;
  };

  /* ---------- identify wiki and load reference datasets ---------- */
  let currentWiki = 'en';
  if (/\/arwiki\//.test(location.pathname)) currentWiki = 'ar';
  else if (/\/itwiki\//.test(location.pathname)) currentWiki = 'it';
  else if (/\/ukwiki\//.test(location.pathname)) currentWiki = 'uk';
  else if (/\/zhwiki\//.test(location.pathname)) currentWiki = 'zh';
  const DIRS = { en: '', ar: 'arwiki/', it: 'itwiki/', uk: 'ukwiki/', zh: 'zhwiki/' };
  const PAGE = (document.body && document.body.dataset && document.body.dataset.page) || '';
  const BOT_KEY = 'wiki2026_include_bots';
  let includeBots = false;
  try { includeBots = localStorage.getItem(BOT_KEY) === '1'; } catch (e) { includeBots = false; }
  const DATA_FILE = includeBots ? 'data.json' : 'data-nobot.json';
  const PAGE_MONTH = (document.body && document.body.dataset && document.body.dataset.month) || '';
  const IS_CASE = /case-study\.html$/.test(location.pathname);
  const IS_HUB = /wikis\.html$/.test(location.pathname);
  const IS_BLOCKS = /blocks\.html$/.test(location.pathname) || PAGE === 'blocks';

  const fetchJson = (url) => fetch(url).then((r) => (r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status)))).catch(() => null);

  const WORLD = {
    ready: false,
    current: null,
    ar: null,
    blocks: null,
    arBlocks: null,
    all: null
  };

  function buildBase(data, blocks) {
    if (!data) return null;
    const s = (data.year && data.year.summary) || {};
    const active = Number(s.active_users) || 0;
    const nr = (x) => (x.non_redirect_creations !== undefined ? Number(x.non_redirect_creations) : Number(x.creations) || 0);
    const bs = (blocks && blocks.summary) || {};
    const ai = (blocks && blocks.ai) || {};
    const ty = (data.top_users && data.top_users['2026']) || {};
    const top10 = (ty.by_edits || []).slice(0, 10).reduce((a, u) => a + (Number(u.edits) || 0), 0);
    return {
      data, blocks, s, active, nr: nr(s),
      m: {
        edits: Number(s.edits) || 0,
        pages: Number(s.pages) || 0,
        articles_created: nr(s),
        creations: Number(s.creations) || 0,
        redirects: s.redirect_creations !== undefined ? Number(s.redirect_creations) : Math.max(0, (Number(s.creations) || 0) - nr(s)),
        redirect_share: (Number(s.creations) ? ((Number(s.redirect_creations) || Math.max(0, Number(s.creations) - nr(s))) / Number(s.creations)) : 0),
        creators: Number(s.creators) || 0,
        active_users: active,
        bytes_added: Number(s.added) || 0,
        net_bytes: Number(s.net) || 0,
        avg_article_size: Number(s.avg_revision_size) || 0,
        avg_new_size: Number(s.avg_creation_size) || 0,
        bytes_per_edit: Number(s.avg_bytes_added_per_edit) || 0,
        edits_per_user: active ? (Number(s.edits) || 0) / active : 0,
        pages_per_user: active ? (Number(s.pages) || 0) / active : 0,
        creations_per_user: active ? nr(s) / active : 0,
        creations_per_100k: active ? nr(s) / active * 100000 : 0,
        creators_per_100k: active ? (Number(s.creators) || 0) / active * 100000 : 0,
        all_creations_per_user: active ? (Number(s.creations) || 0) / active : 0,
        bytes_added_per_user: active ? (Number(s.added) || 0) / active : 0,
        net_bytes_per_user: active ? (Number(s.net) || 0) / active : 0,
        minor_share: s.minor_share !== undefined ? Number(s.minor_share) : 0,
        gap_avg: Number(s.creation_gap_avg_minutes) || 0,
        gap_median: Number(s.creation_gap_median_minutes) || 0,
        gap_same: Number(s.creation_gap_same_day_avg_minutes) || 0,
        creations_per_creator: (Number(s.creators) ? nr(s) / Number(s.creators) : 0),
        top10_share: (Number(s.edits) ? top10 / Number(s.edits) : 0),
        block_actions: Number(bs.block_actions) || 0,
        block_rate: active ? (Number(bs.block_actions) || 0) / active * 100000 : 0,
        unblocks: Number(bs.unblocks) || 0,
        unique_blocked_targets: Number(bs.unique_block_targets) || 0,
        block_per_day: Number(bs.block_actions_per_day) || 0,
        ai_blocks: Number(ai.count) || 0,
        ai_rate: active ? (Number(ai.count) || 0) / active * 100000 : 0
      },
      year: data.year || {},
      months: data.months || {}
    };
  }

  function buildPeriod(base, ym) {
    if (!base || !ym || !base.months[ym]) return base;
    const ms = base.months[ym].summary || {};
    const active = Number(ms.active_users) || 0;
    const nr = ms.non_redirect_creations !== undefined ? Number(ms.non_redirect_creations) : Math.max(0, (Number(ms.creations) || 0) - (Number(ms.redirect_creations) || 0));
    const derived = Object.assign({}, base.m, {
      edits: Number(ms.edits) || 0, pages: Number(ms.pages) || 0,
      articles_created: nr, creations: Number(ms.creations) || 0,
      redirects: ms.redirect_creations !== undefined ? Number(ms.redirect_creations) : Math.max(0, (Number(ms.creations) || 0) - nr),
      redirect_share: Number(ms.creations) ? ((ms.redirect_creations !== undefined ? Number(ms.redirect_creations) : Math.max(0, Number(ms.creations) - nr)) / Number(ms.creations)) : 0,
      creators: ms.creators !== undefined ? Number(ms.creators) : base.m.creators,
      active_users: active,
      bytes_added: Number(ms.added) || 0, net_bytes: Number(ms.net) || 0,
      avg_article_size: Number(ms.avg_revision_size) || 0,
      avg_new_size: Number(ms.avg_creation_size) || 0,
      bytes_per_edit: Number(ms.avg_bytes_added_per_edit) || 0,
      edits_per_user: active ? (Number(ms.edits) || 0) / active : 0,
      pages_per_user: active ? (Number(ms.pages) || 0) / active : 0,
      creations_per_user: active ? nr / active : 0,
      creations_per_100k: active ? nr / active * 100000 : 0,
      creators_per_100k: active && ms.creators !== undefined ? Number(ms.creators) / active * 100000 : 0,
      all_creations_per_user: active ? (Number(ms.creations) || 0) / active : 0,
      bytes_added_per_user: active ? (Number(ms.added) || 0) / active : 0,
      net_bytes_per_user: active ? (Number(ms.net) || 0) / active : 0,
      minor_share: ms.minor_share !== undefined ? Number(ms.minor_share) : 0,
      gap_avg: ms.creation_gap_avg_minutes !== undefined ? Number(ms.creation_gap_avg_minutes) : 0,
      gap_median: ms.creation_gap_median_minutes !== undefined ? Number(ms.creation_gap_median_minutes) : 0,
      gap_same: ms.creation_gap_same_day_avg_minutes !== undefined ? Number(ms.creation_gap_same_day_avg_minutes) : 0,
      creations_per_creator: ms.avg_creations_per_creator !== undefined ? Number(ms.avg_creations_per_creator) : 0
    });
    return Object.assign({}, base, { m: derived, periodSummary: ms });
  }

  function loadWorld() {
    const dir = DIRS[currentWiki] || '';
    const arDir = DIRS.ar;
    const currentDataP = fetchJson(ROOT_URL + dir + DATA_FILE);
    const arDataP = currentWiki === 'ar' ? currentDataP : fetchJson(ROOT_URL + arDir + DATA_FILE);
    const curBlocksP = fetchJson(ROOT_URL + dir + 'blocks.json');
    const arBlocksP = currentWiki === 'ar' ? curBlocksP : fetchJson(ROOT_URL + arDir + 'blocks.json');
    return Promise.all([currentDataP, arDataP, curBlocksP, arBlocksP]).then(([cd, ad, cb, ab]) => {
      worldSet(cd, ad, cb, ab);
    }).catch(() => { WORLD.ready = true; });
  }
  function worldSet(cd, ad, cb, ab) {
    let cur = buildBase(cd, cb);
    let ar = buildBase(ad, ab);
    if (PAGE === 'month' && PAGE_MONTH) {
      cur = buildPeriod(cur, PAGE_MONTH);
      ar = buildPeriod(ar, PAGE_MONTH);
    }
    WORLD.current = cur;
    WORLD.ar = ar;
    WORLD.blocks = cb;
    WORLD.arBlocks = ab;
    WORLD.ready = true;
    annotateAll();
  }

  /* ---------- catalogue of metric definitions ---------- */
  const MARGIN_TEXT = {
    relative: T('±10% around Arabic Wikipedia (0.90×–1.10×). Arabic = 1.00×.', '±10% حول ويكيبيديا العربية (0.90×–1.10×). العربية = 1.00×.'),
    reconc: T('Data-consistency tolerance: difference should stay within ±0.5% of the annual total (or ±5 in raw counts).', 'هامش اتساق البيانات: يجب أن يبقى الفرق في حدود ±0.5% من الإجمالي السنوي (أو ±5 في الأعداد الخام).'),
    descriptive: T('Descriptive measure: no fixed good/bad threshold; compare with the ±10% Arabic reference band.', 'مقياس وصفي: لا يوجد حد ثابت جيد/سيئ؛ قارن بنطاق المرجع العربي ±10%.'),
    individual: T('Individual leaderboard value: no acceptable margin applies.', 'قيمة فردية في قائمة متصدرين: لا ينطبق عليها هامش قبول.'),
    meta: T('Meta-information (count/date/rank): no acceptable margin applies.', 'معلومة وصفية (عدد/تاريخ/ترتيب): لا ينطبق عليها هامش قبول.'),
    size: T('No pass/fail margin for raw totals — they grow with wiki size. The ratio to Arabic is shown for reference only; use per-editor or per-100k rates for a fair comparison.', 'لا يوجد هامش قبول للأعداد الخام — فهي تكبر مع حجم الويكي. النسبة إلى العربية للاستدلال فقط؛ استخدم المعدلات لكل محرر أو لكل 100 ألف لمقارنة عادلة.')
  };

  /* each rule: id, test regex, en/ar name, meaning, short, formula, policy, severity, extract key */
  const RULES = [
    { id: 'reconc', test: /difference|فرق|reconcil|اتساق|monthly sum|sum of monthly/i, en: 'Data check / difference', ar: 'فحص البيانات / الفرق',
      meaningEn: 'How much a monthly or group sum differs from the annual total.', meaningAr: 'مدى اختلاف مجموع الشهور أو المجموعات عن الإجمالي السنوي.',
      howEn: 'Near zero is expected. Small differences come from aggregation timing; large differences need checking.', howAr: 'القرب من الصفر متوقع. الفروق الصغيرة سببها توقيت التجميع؛ والفروق الكبيرة تحتاج مراجعة.',
      shortEn: 'consistency check', shortAr: 'فحص اتساق', formulaEn: 'sum − annual total', formulaAr: 'المجموع − الإجمالي السنوي', policy: 'reconc', sev: 'reconc' },
    { id: 'aiRate', test: /ai[- ]?related.*(per 100|per 100,?000|100k)|ai.*100k|ذكاء.*100 ألف/i, en: 'AI-related blocks per 100k active users', ar: 'منع الذكاء لكل 100 ألف نشط',
      meaningEn: 'Documented AI-related block actions per 100,000 active article editors.', meaningAr: 'إجراءات المنع الموثقة المرتبطة بالذكاء الاصطناعي لكل 100 ألف محرر نشط.',
      howEn: 'Higher means more documented AI-related blocks per active editor. Depends on administrator wording, not true AI misuse.', howAr: 'الأعلى يعني منعًا موثقًا أكثر مرتبطًا بالذكاء لكل محرر نشط. يعتمد على صياغة الإداريين لا الانتشار الفعلي.',
      shortEn: 'AI blocks per 100k editors', shortAr: 'منع ذكاء/100 ألف', formulaEn: 'AI-related blocks ÷ active users × 100,000', formulaAr: 'منع الذكاء ÷ المستخدمون النشطون × 100,000', policy: 'relative', sev: 'aiRate' },
    { id: 'blockRate', test: /block actions?.*(per 100|per 100,?000|100k)|block.*100k|إجراءات منع.*100 ألف/i, en: 'Block actions per 100,000 active users', ar: 'إجراءات المنع لكل 100 ألف نشط',
      meaningEn: 'Blocking actions normalised per 100,000 active article editors.', meaningAr: 'إجراءات المنع مطبعة لكل 100 ألف محرر نشط.',
      howEn: 'Higher means more blocking activity per active editor. Check the reason mix before judging.', howAr: 'الأعلى يعني نشاط منع أكثر لكل محرر نشط. راجع أسباب المنع قبل الحكم.',
      shortEn: 'blocks per 100k editors', shortAr: 'منع/100 ألف', formulaEn: 'block + reblock actions ÷ active users × 100,000', formulaAr: 'block + reblock ÷ المستخدمون النشطون × 100,000', policy: 'relative', sev: 'blockRate' },
    { id: 'blockShare', test: /largest reason category|partial blocks share|share of block actions|حصة.*المنع|أكبر فئة/i, en: 'Share of block actions', ar: 'حصة من إجراءات المنع',
      meaningEn: 'Percentage share of block actions in the stated category.', meaningAr: 'النسبة المئوية لحصة إجراءات المنع في الفئة المذكورة.',
      howEn: 'A high share (50%+) means one category dominates; not necessarily bad or good by itself.', howAr: 'الحصة المرتفعة (50%+) تعني هيمنة فئة واحدة؛ وليست جيدة أو سيئة بذاتها.',
      shortEn: 'share of blocks', shortAr: 'حصة من المنع', formulaEn: 'category count ÷ all block actions', formulaAr: 'عدد الفئة ÷ جميع إجراءات المنع', policy: 'relative', sev: 'share' },
    { id: 'topEditShare', test: /top[- ]?10.*(share|edit)|top 10.*share|حصة أفضل 10/i, en: 'Top-10 editors’ share of edits', ar: 'حصة أفضل 10 محررين من التعديلات',
      meaningEn: 'How concentrated editing is: the share of all edits made by the 10 highest-edit users.', meaningAr: 'مدى تركّز التحرير: حصة جميع التعديلات التي قام بها أعلى 10 مستخدمين.',
      howEn: 'Higher means a smaller group does more of the work; below 30% is relatively shared.', howAr: 'الأعلى يعني أن مجموعة أصغر تقوم بمعظم العمل؛ وأقل من 30% يعتبر أكثر توزيعًا.',
      shortEn: 'top-10 concentration', shortAr: 'تركّز أفضل 10', formulaEn: 'top 10 users’ edits ÷ all edits', formulaAr: 'تعديلات أفضل 10 ÷ جميع التعديلات', policy: 'relative', sev: 'share' },
    { id: 'top20Art', test: /top[- ]?20.*article|أفضل 20 مقالة/i, en: 'Top-20 articles’ share of monthly edits', ar: 'حصة أفضل 20 مقالة من تعديلات الشهر',
      meaningEn: 'Average share of monthly edits going to the 20 most-edited articles.', meaningAr: 'متوسط حصة التعديلات الشهرية التي تذهب إلى أكثر 20 مقالة تعديلًا.',
      howEn: 'Higher means monthly effort concentrates on fewer pages.', howAr: 'الأعلى يعني تركّز الجهد الشهري على صفحات أقل.',
      shortEn: 'top-20 article concentration', shortAr: 'تركّز أفضل 20 مقالة', formulaEn: 'top-20 monthly article edits ÷ monthly edits', formulaAr: 'تعديلات أفضل 20 مقالة ÷ تعديلات الشهر', policy: 'relative', sev: 'share' },
    { id: 'anonShare', test: /anonymous.*share|anonymous \/ temp|مجهول|anonymous\/temp|share of edits.*anonymous/i, en: 'Anonymous/temporary share of edits', ar: 'حصة المجهولين/المؤقتين من التعديلات',
      meaningEn: 'Share of edits made by anonymous IP or temporary accounts.', meaningAr: 'حصة التعديلات التي قامت بها عناوين IP أو حسابات مؤقتة.',
      howEn: 'Higher means more editing comes from accounts without a stable login.', howAr: 'الأعلى يعني أن نسبة أكبر من التعديلات تأتي من حسابات دون تسجيل دخول ثابت.',
      shortEn: 'anonymous edit share', shortAr: 'حصة المجهولين', formulaEn: 'anonymous/temp group edits ÷ all edits', formulaAr: 'تعديلات المجهولين/المؤقتين ÷ جميع التعديلات', policy: 'relative', sev: 'anonShare' },
    { id: 'botShare', test: /bot share|bots.*share|bot.*edits|حصة البوتات|bot share of edits/i, en: 'Bot share of edits', ar: 'حصة البوتات من التعديلات',
      meaningEn: 'Share of edits made by accounts classified as bots.', meaningAr: 'حصة التعديلات التي قامت بها حسابات مصنفة كبوتات.',
      howEn: 'Higher means automated accounts do more edits. Switch bots on/off in the header to compare.', howAr: 'الأعلى يعني قيام حسابات آلية بتعديلات أكثر. بدّل البوتات من الترويسة للمقارنة.',
      shortEn: 'bot edit share', shortAr: 'حصة البوتات', formulaEn: 'bot-group edits ÷ all edits', formulaAr: 'تعديلات البوتات ÷ جميع التعديلات', policy: 'relative', sev: 'botShare' },
    { id: 'redirectShare', test: /redirect share|redirect.*share|حصة التحويلات/i, en: 'Redirect share of new pages', ar: 'حصة التحويلات من الصفحات الجديدة',
      meaningEn: 'Share of newly created article-namespace pages that are redirects.', meaningAr: 'حصة الصفحات المنشأة حديثًا في نطاق المقالات التي تكون تحويلات.',
      howEn: 'Higher means more new pages are redirects rather than full articles.', howAr: 'الأعلى يعني أن الصفحات الجديدة تحويلات أكثر منها مقالات كاملة.',
      shortEn: 'redirect share', shortAr: 'حصة التحويلات', formulaEn: 'redirect creations ÷ all new pages', formulaAr: 'إنشاءات التحويلات ÷ جميع الصفحات الجديدة', policy: 'relative', sev: 'share' },
    { id: 'minorShare', test: /minor edit share|minor.*share|حصة التعديلات الطفيفة/i, en: 'Minor edit share', ar: 'حصة التعديلات الطفيفة',
      meaningEn: 'Share of edits marked as minor by their editors.', meaningAr: 'حصة التعديلات التي وُسمت كطفيفة من محرريها.',
      howEn: 'Descriptive only: a high share does not mean higher or lower quality.', howAr: 'وصفي فقط: الحصة المرتفعة لا تعني جودة أعلى أو أقل.',
      shortEn: 'minor edit share', shortAr: 'حصة التعديلات الطفيفة', formulaEn: 'minor edits ÷ all edits', formulaAr: 'التعديلات الطفيفة ÷ جميع التعديلات', policy: 'relative', sev: 'share' },
    { id: 'gap', test: /creation gap|gap \(|gap \(min\)|median gap|avg gap|p90 gap|فجوة|gap$/i, en: 'Creation gap', ar: 'فجوة الإنشاء',
      meaningEn: 'Time (minutes) between two consecutive new non-redirect articles by the same creator.', meaningAr: 'الوقت (بالدقائق) بين مقالتين جديدتين غير تحويلتين متتاليتين للمنشئ نفسه.',
      howEn: 'Lower means articles are created faster in a row; faster is not automatically better.', howAr: 'الأقل يعني إنشاءً أسرع للمقالات المتتالية؛ والأسرع ليس أفضل تلقائيًا.',
      shortEn: 'minutes between creations', shortAr: 'دقائق بين الإنشاءات', formulaEn: 'minutes between consecutive creations by same user', formulaAr: 'الدقائق بين الإنشاءات المتتالية للمستخدم نفسه', policy: 'relative', sev: 'gap' },
    { id: 'editsPerUser', test: /avg edits|edits per active user|edits \/ active|edits per user|edits\/user|تعديلات لكل مستخدم|متوسط التعديلات/i, en: 'Edits per active user', ar: 'التعديلات لكل مستخدم نشط',
      meaningEn: 'Average number of article edits per active editor.', meaningAr: 'متوسط عدد تعديلات المقالات لكل محرر نشط.',
      howEn: 'Higher means each active editor makes more edits on average. Size of the wiki is removed.', howAr: 'الأعلى يعني أن كل محرر نشط يقوم بتعديلات أكثر في المتوسط. أثر حجم الويكي مُزال.',
      shortEn: 'edits per active editor', shortAr: 'تعديلات/محرر نشط', formulaEn: 'total edits ÷ active editors', formulaAr: 'التعديلات ÷ المحررون النشطون', policy: 'relative', sev: 'rate' },
    { id: 'creationsPerUser', test: /articles created per active|avg articles created|articles created \/ editor|new articles per active|creations per user|مقالات جديدة لكل|مقالات جديدة created/i, en: 'New articles per active user', ar: 'المقالات الجديدة لكل مستخدم نشط',
      meaningEn: 'Average number of brand-new non-redirect articles per active editor.', meaningAr: 'متوسط عدد المقالات الجديدة غير التحويلية لكل محرر نشط.',
      howEn: 'Higher means each active editor starts more new articles. Compare per 100k active users too.', howAr: 'الأعلى يعني أن كل محرر نشط يبدأ مقالات جديدة أكثر. قارن أيضًا لكل 100 ألف نشط.',
      shortEn: 'new articles per active editor', shortAr: 'مقالات جديدة/نشط', formulaEn: 'new non-redirect articles ÷ active editors', formulaAr: 'المقالات الجديدة غير التحويلية ÷ المحررون النشطون', policy: 'relative', sev: 'rate' },
    { id: 'bytesPerUser', test: /bytes added per (active )?user|bytes added \/ user|avg bytes added \/ (editor|user)|بايتات مضافة لكل مستخدم/i, en: 'Bytes added per active user', ar: 'البايتات المضافة لكل مستخدم نشط',
      meaningEn: 'Average amount of new text added per active editor.', meaningAr: 'متوسط كمية النص الجديد المضاف لكل محرر نشط.',
      howEn: 'Higher means each active editor adds more new text on average.', howAr: 'الأعلى يعني أن كل محرر نشط يضيف نصًا جديدًا أكثر في المتوسط.',
      shortEn: 'bytes added per active editor', shortAr: 'بايتات/محرر نشط', formulaEn: 'bytes added ÷ active editors', formulaAr: 'البايتات المضافة ÷ المحررون النشطون', policy: 'relative', sev: 'rate' },
    { id: 'bytesPerEdit', test: /bytes added per edit|avg bytes added per edit|bytes\/edit|bytes added per article|بايتات مضافة لكل تعديل/i, en: 'Bytes added per edit', ar: 'البايتات المضافة لكل تعديل',
      meaningEn: 'Average amount of new text added by each article edit.', meaningAr: 'متوسط كمية النص الجديد المضاف في كل تعديل مقالة.',
      howEn: 'Higher means individual edits add more new text.', howAr: 'الأعلى يعني أن كل تعديل يضيف نصًا جديدًا أكثر.',
      shortEn: 'bytes added per edit', shortAr: 'بايتات/تعديل', formulaEn: 'bytes added ÷ article edits', formulaAr: 'البايتات المضافة ÷ تعديلات المقالات', policy: 'relative', sev: 'size' },
    { id: 'avgNewSize', test: /avg new[- ]?article|avg creation size|avg new article|متوسط حجم المقالة الجديدة/i, en: 'Average new-article size', ar: 'متوسط حجم المقالة الجديدة',
      meaningEn: 'Average size in bytes of newly created non-redirect articles.', meaningAr: 'متوسط حجم المقالات الجديدة غير التحويلية بالبايت.',
      howEn: 'Higher means new articles start larger; not a quality score.', howAr: 'الأعلى يعني أن المقالات الجديدة تبدأ أكبر؛ وليس درجة جودة.',
      shortEn: 'new-article size', shortAr: 'حجم المقالة الجديدة', formulaEn: 'total size of new articles ÷ number of new articles', formulaAr: 'إجمالي حجم المقالات الجديدة ÷ عددها', policy: 'relative', sev: 'size' },
    { id: 'avgSize', test: /avg article size|average article size|mean article length|avg size|avg_revision_size|متوسط طول المقالة/i, en: 'Mean article length', ar: 'متوسط طول المقالة',
      meaningEn: 'Average length of an article page after each edit, in bytes.', meaningAr: 'متوسط طول صفحة المقالة بعد كل تعديل، بالبايت.',
      howEn: 'Higher means articles are longer on average after edits; not a quality score.', howAr: 'الأعلى يعني أن المقالات أطول في المتوسط بعد التعديلات؛ وليس درجة جودة.',
      shortEn: 'mean article length', shortAr: 'متوسط طول المقالة', formulaEn: 'total article length after edits ÷ edits', formulaAr: 'إجمالي طول المقالات بعد التعديلات ÷ التعديلات', policy: 'relative', sev: 'size' },
    { id: 'activeDays', test: /active days|avg active days|أيام النشاط/i, en: 'Active days', ar: 'أيام النشاط',
      meaningEn: 'Number of distinct UTC days on which the user or group edited articles.', meaningAr: 'عدد أيام UTC المتميزة التي عدّل فيها المستخدم أو المجموعة مقالات.',
      howEn: 'More days means activity was spread across more of the year.', howAr: 'الأيام الأكثر تعني توزّع النشاط على أيام أكثر من السنة.',
      shortEn: 'active days', shortAr: 'أيام نشاط', formulaEn: 'count of distinct UTC dates with edits', formulaAr: 'عدد تواريخ UTC المتميزة بالتعديلات', policy: 'relative', sev: 'count' },
    { id: 'activeHours', test: /active hours|avg active hours|ساعات النشاط/i, en: 'Active hours', ar: 'ساعات النشاط',
      meaningEn: 'Distinct UTC date-hour slots in which article edits happened.', meaningAr: 'خانات ساعة اليوم UTC المتميزة التي حدثت فيها تعديلات مقالات.',
      howEn: 'More hours means editing was spread across more times of day.', howAr: 'الساعات الأكثر تعني توزّع التحرير على أوقات أكثر من اليوم.',
      shortEn: 'active hours', shortAr: 'ساعات نشاط', formulaEn: 'count of distinct UTC date-hours with edits', formulaAr: 'عدد خانات التاريخ+الساعة المتميزة', policy: 'relative', sev: 'count' },
    { id: 'editsPerDay', test: /edits per active day|edits\/active day|edits\/day|تعديلات\/يوم/i, en: 'Edits per active day', ar: 'تعديلات لكل يوم نشاط',
      meaningEn: 'Average number of article edits per active UTC day.', meaningAr: 'متوسط عدد تعديلات المقالات لكل يوم نشاط بتوقيت UTC.',
      howEn: 'Higher means more edits are packed into each active day.', howAr: 'الأعلى يعني تركّز تعديلات أكثر في كل يوم نشاط.',
      shortEn: 'edits per active day', shortAr: 'تعديلات/يوم نشط', formulaEn: 'edits ÷ active days', formulaAr: 'التعديلات ÷ أيام النشاط', policy: 'relative', sev: 'rate' },
    { id: 'editsPerHour', test: /edits per active hour|edits\/active hour|edits\/hour|تعديلات\/ساعة/i, en: 'Edits per active hour', ar: 'تعديلات لكل ساعة نشاط',
      meaningEn: 'Average number of article edits per active UTC hour.', meaningAr: 'متوسط عدد تعديلات المقالات لكل ساعة نشاط بتوقيت UTC.',
      howEn: 'Higher means more edits happen within each active hour.', howAr: 'الأعلى يعني حدوث تعديلات أكثر داخل كل ساعة نشاط.',
      shortEn: 'edits per active hour', shortAr: 'تعديلات/ساعة نشطة', formulaEn: 'edits ÷ active hours', formulaAr: 'التعديلات ÷ ساعات النشاط', policy: 'relative', sev: 'rate' },
    { id: 'aiBase', test: /ai[- ]?related\s+(block actions?|blocks?)|المنع المرتبط بالذكاء|ai-related blocks$/i, en: 'AI-related block actions', ar: 'إجراءات المنع المرتبط بالذكاء',
      meaningEn: 'Block actions whose free-text summary mentions AI, LLMs, AI agents or AI-generated content.', meaningAr: 'إجراءات منع يذكر ملخصها الحر الذكاء الاصطناعي أو النماذج أو الوكلاء أو المحتوى المولّد.',
      howEn: 'This is a raw count of documented cases; use the per-100k rate for comparisons.', howAr: 'هذا عدد خام لحالات موثقة؛ استخدم المعدل لكل 100 ألف عند المقارنة.',
      shortEn: 'AI-related blocks', shortAr: 'منع مرتبط بالذكاء', formulaEn: 'matched block + reblock events', formulaAr: 'أحداث block + reblock المطابقة', policy: 'size', sev: 'count' },
    { id: 'blockActions', test: /block actions|إجراءات المنع|reblocks?|new blocks?|unblocks?/i, en: 'Block-log activity', ar: 'نشاط سجل المنع',
      meaningEn: 'Count of MediaWiki block-log events in 2026.', meaningAr: 'عدد أحداث سجل المنع في ميدياويكي خلال 2026.',
      howEn: 'Raw counts follow wiki size; compare block actions per 100,000 active editors.', howAr: 'الأعداد الخام تتبع حجم الويكي؛ قارن إجراءات المنع لكل 100 ألف محرر نشط.',
      shortEn: 'block-log events', shortAr: 'أحداث منع', formulaEn: 'block, reblock and unblock log events', formulaAr: 'أحداث السجل block وreblock وunblock', policy: 'size', sev: 'count' },
    { id: 'uniqueTargets', test: /unique (blocked )?targets|أهداف.*متميز|unique.*block/i, en: 'Unique blocked targets', ar: 'أهداف منع متميزة',
      meaningEn: 'Distinct accounts, IPs or ranges that received a block.', meaningAr: 'حسابات أو عناوين IP أو نطاقات متميزة تعرضت للمنع.',
      howEn: 'A raw count; compare with active users or block actions instead of directly.', howAr: 'عدد خام؛ قارن مع المستخدمين النشطين أو إجراءات المنع بدل المقارنة المباشرة.',
      shortEn: 'unique blocked targets', shortAr: 'أهداف منع متميزة', formulaEn: 'distinct blocked targets', formulaAr: 'الأهداف المتميزة الممنوعة', policy: 'size', sev: 'count' },
    { id: 'namespace0', test: /namespace 0 edits?|article edits|total edits|^edits$|^edits\b|تعديلات النطاق|تعديلات نطاق|^التعديلات$/i, en: 'Article edits (namespace 0)', ar: 'تعديلات المقالات (النطاق 0)',
      meaningEn: 'Total saved changes to article pages in 2026. Each saved revision counts once.', meaningAr: 'إجمالي التغييرات المحفوظة على صفحات المقالات في 2026. كل مراجعة محفوظة تُحسب مرة واحدة.',
      howEn: 'Raw totals mostly reflect wiki size. Compare edits per active editor for a fair view.', howAr: 'الإجماليات الخام تعكس حجم الويكي غالبًا. قارن التعديلات لكل محرر نشط لمقارنة عادلة.',
      shortEn: 'article edits', shortAr: 'تعديلات مقالات', formulaEn: 'number of saved edits to article pages', formulaAr: 'عدد التعديلات المحفوظة على صفحات المقالات', policy: 'size', sev: 'count' },
    { id: 'articlesEdited', test: /articles edited|pages edited|avg articles edited|المقالات المعدلة/i, en: 'Articles edited', ar: 'المقالات المعدلة',
      meaningEn: 'Different article pages that received at least one edit.', meaningAr: 'صفحات مقالات مختلفة تلقّت تعديلًا واحدًا على الأقل.',
      howEn: 'A raw total of distinct pages; compare with active users for intensity.', howAr: 'عدد خام للصفحات المتميزة؛ قارنه بالمستخدمين النشطين لقياس الكثافة.',
      shortEn: 'distinct articles edited', shortAr: 'مقالات متميزة معدلة', formulaEn: 'number of different article pages edited', formulaAr: 'عدد صفحات المقالات المختلفة المعدلة', policy: 'size', sev: 'count' },
    { id: 'articlesCreated', test: /articles created|new articles|non[- ]?redirect|المقالات الجديدة/i, en: 'New articles created', ar: 'المقالات الجديدة المنشأة',
      meaningEn: 'Brand-new article pages created in 2026. Redirect pages are not counted.', meaningAr: 'صفحات مقالات جديدة أُنشئت في 2026. صفحات التحويل غير محسوبة.',
      howEn: 'Raw totals follow wiki size; compare new articles per 100,000 active users.', howAr: 'الإجماليات الخام تتبع حجم الويكي؛ قارن المقالات الجديدة لكل 100 ألف مستخدم نشط.',
      shortEn: 'new non-redirect articles', shortAr: 'مقالات جديدة غير تحويلية', formulaEn: 'new article pages created, excluding redirects', formulaAr: 'صفحات المقالات الجديدة المنشأة دون التحويلات', policy: 'size', sev: 'count' },
    { id: 'newPages', test: /new pages|pages created|creations\b|صفحات جديدة/i, en: 'New pages incl. redirects', ar: 'صفحات جديدة مع التحويلات',
      meaningEn: 'All new article-namespace pages, including redirect pages.', meaningAr: 'جميع الصفحات الجديدة في نطاق المقالات بما فيها صفحات التحويل.',
      howEn: 'Includes redirects; compare with new articles to see how many pages are redirects.', howAr: 'تشمل التحويلات؛ قارنها بالمقالات الجديدة لمعرفة نسبة التحويلات.',
      shortEn: 'new pages incl. redirects', shortAr: 'صفحات جديدة', formulaEn: 'all new article pages incl. redirects', formulaAr: 'جميع صفحات المقالات الجديدة مع التحويلات', policy: 'size', sev: 'count' },
    { id: 'activeUsers', test: /active users|active accounts|المستخدمون النشطون/i, en: 'Active users', ar: 'المستخدمون النشطون',
      meaningEn: 'People or accounts that edited at least one article in 2026. Not total registered accounts and not readers.', meaningAr: 'الأشخاص أو الحسابات الذين عدّلوا مقالة واحدة على الأقل في 2026. ليسوا إجمالي الحسابات المسجلة ولا القراء.',
      howEn: 'Higher means more people edited articles; raw totals mostly reflect wiki size.', howAr: 'الأعلى يعني أن عددًا أكبر من الناس عدّلوا المقالات؛ والأعداد الخام تعكس حجم الويكي غالبًا.',
      shortEn: 'active editors', shortAr: 'محررون نشطون', formulaEn: 'accounts/IPs with at least one article edit', formulaAr: 'الحسابات/العناوين بتعديل واحد على الأقل', policy: 'size', sev: 'count' },
    { id: 'creators', test: /creators|creator/i, en: 'Creators of new articles', ar: 'منشئو المقالات الجديدة',
      meaningEn: 'Users who created at least one new non-redirect article.', meaningAr: 'المستخدمون الذين أنشأوا مقالة جديدة غير تحويلية واحدة على الأقل.',
      howEn: 'Raw count; compare with active users to see how many editors start new articles.', howAr: 'عدد خام؛ قارنه بالمستخدمين النشطين لمعرفة نسبة من يبدأون مقالات جديدة.',
      shortEn: 'new-article creators', shortAr: 'منشئو مقالات', formulaEn: 'number of users who created a new article', formulaAr: 'عدد المستخدمين الذين أنشأوا مقالة جديدة', policy: 'size', sev: 'count' },
    { id: 'bytesAdded', test: /bytes added|total bytes added|bytes added per|بايتات مضافة/i, en: 'Bytes added', ar: 'البايتات المضافة',
      meaningEn: 'Total amount of new text added by edits, measured in bytes. Removing text does not reduce this number.', meaningAr: 'إجمالي كمية النص الجديد المضاف بالتعديلات بالبايت. حذف النص لا يقلل هذا الرقم.',
      howEn: 'Raw totals follow wiki size; compare bytes added per active editor.', howAr: 'الإجماليات الخام تتبع حجم الويكي؛ قارن البايتات المضافة لكل محرر نشط.',
      shortEn: 'bytes added', shortAr: 'بايتات مضافة', formulaEn: 'sum of positive byte additions', formulaAr: 'مجموع إضافات البايتات الموجبة', policy: 'size', sev: 'count' },
    { id: 'netBytes', test: /net bytes|net byte|صافي البايتات/i, en: 'Net bytes', ar: 'صافي البايتات',
      meaningEn: 'Net change in article text: bytes added minus bytes removed.', meaningAr: 'صافي التغير في نص المقالات: البايتات المضافة ناقص المحذوفة.',
      howEn: 'Can be positive or negative; negative means more text was removed than added.', howAr: 'قد يكون موجبًا أو سالبًا؛ السالب يعني حذف نص أكثر من إضافته.',
      shortEn: 'net byte change', shortAr: 'صافي تغيّر البايتات', formulaEn: 'bytes added − bytes removed', formulaAr: 'البايتات المضافة − المحذوفة', policy: 'size', sev: 'count' },
    { id: 'topEditor', test: /top editor|top user|most edits|أفضل محرر|أفضل مستخدم/i, en: 'Top-editor value', ar: 'قيمة أفضل محرر',
      meaningEn: 'Value for one leading user or article; shown for context, not a community average.', meaningAr: 'قيمة لمستخدم أو مقالة متصدرة واحدة؛ تُعرض للسياق وليست متوسط المجتمع.',
      howEn: 'Individual leaderboard figure; no acceptable margin applies.', howAr: 'رقم فردي في قائمة متصدرين؛ لا ينطبق عليه هامش قبول.',
      shortEn: 'individual leaderboard value', shortAr: 'قيمة فردية', formulaEn: 'per-user or per-article total', formulaAr: 'إجمالي مستخدم أو مقالة', policy: 'individual', sev: 'neutral' },
    { id: 'topArticle', test: /most-edited|edited articles|top articles|top edited|أكثر المقالات|أكثر 10 مقالات/i, en: 'Most-edited articles', ar: 'أكثر المقالات تعديلًا',
      meaningEn: 'Sum of edits for this article in months when it appeared in the monthly top-20 list.', meaningAr: 'مجموع تعديلات المقالة في الأشهر التي ظهرت فيها ضمن قائمة أفضل 20 مقالة شهريًا.',
      howEn: 'A lower-bound count from monthly lists; heavily edited pages outside those lists are undercounted.', howAr: 'عدد حد أدنى من القوائم الشهرية؛ الصفحات كثيرة التعديل خارج القوائم تُحسب أقل من الواقع.',
      shortEn: 'monthly-list edit sum', shortAr: 'مجموع تعديلات القوائم الشهرية', formulaEn: 'sum of monthly top-20 edits', formulaAr: 'مجموع تعديلات أفضل 20 شهريًا', policy: 'individual', sev: 'neutral' },
    { id: 'groupsMeta', test: /^groups$|user groups|group tiers|مجموعات المستخدمين/i, en: 'User-group count', ar: 'عدد مجموعات المستخدمين',
      meaningEn: 'Number of exclusive primary contributor tiers compared in the dataset.', meaningAr: 'عدد فئات المساهمين الأساسية الحصرية التي تقارنها البيانات.',
      howEn: 'A count of categories, not a performance number.', howAr: 'عدد فئات وليس رقم أداء.',
      shortEn: 'number of groups', shortAr: 'عدد المجموعات', formulaEn: 'number of group tiers', formulaAr: 'عدد فئات المجموعات', policy: 'meta', sev: 'meta' },
    { id: 'metaYear', test: /^year$|^month$|days loaded|month-to-date days|latest data|^rank$|^#$/i, en: 'Period / rank label', ar: 'بيان الفترة أو الترتيب',
      meaningEn: 'Calendar/time metadata or rank, not a statistical measure.', meaningAr: 'بيان زمني أو ترتيب، وليس مقياسًا إحصائيًا.',
      howEn: 'Context only; no acceptable margin applies.', howAr: 'للسياق فقط؛ لا ينطبق عليه هامش قبول.',
      shortEn: 'time/rank label', shortAr: 'بيان زمني/ترتيب', formulaEn: '—', formulaAr: '—', policy: 'meta', sev: 'meta' },
    { id: 'nsShare', test: /namespace.*share|share of all revisions|articles.*share of all|نطاق.*حصة/i, en: 'Namespace share of revisions', ar: 'حصة النطاق من المراجعات',
      meaningEn: 'Share of all revisions (all namespaces) that occurred in this namespace.', meaningAr: 'حصة جميع المراجعات في كل النطاقات التي حدثت في هذا النطاق.',
      howEn: 'Higher means a larger part of all editing happens in this namespace.', howAr: 'الأعلى يعني أن جزءًا أكبر من التحرير يحدث في هذا النطاق.',
      shortEn: 'namespace share', shortAr: 'حصة النطاق', formulaEn: 'namespace edits ÷ all revisions', formulaAr: 'تعديلات النطاق ÷ جميع المراجعات', policy: 'relative', sev: 'share' },
    { id: 'ratioMetric', test: /ratio to|vs arabic|relative|compared with|×|نسبة إلى|المرجع العربي/i, en: 'Arabic-baseline ratio', ar: 'النسبة إلى المرجع العربي',
      meaningEn: 'This wiki’s value divided by Arabic Wikipedia’s value; 1.00× means equal to Arabic.', meaningAr: 'قيمة هذا الويكي مقسومة على قيمة ويكيبيديا العربية؛ 1.00× تعني مساويًا للعربية.',
      howEn: 'Above 1.00× is higher than Arabic; below 1.00× is lower. Descriptive comparison, not a grade.', howAr: 'فوق 1.00× أعلى من العربية؛ وتحته أدنى. مقارنة وصفية لا درجة.',
      shortEn: 'ratio to Arabic', shortAr: 'النسبة إلى العربية', formulaEn: 'this wiki ÷ Arabic Wikipedia', formulaAr: 'هذا الويكي ÷ ويكيبيديا العربية', policy: 'relative', sev: 'neutral' },
    { id: 'rankMetric', test: /rank|ترتيب/i, en: 'Rank among five wikis', ar: 'الترتيب بين الويكيبيديات الخمس',
      meaningEn: 'Position among the five wikis on this measure, 1 = highest value.', meaningAr: 'الموضع بين الويكيبيديات الخمس في هذا المقياس، 1 = أعلى قيمة.',
      howEn: 'Rank describes position only; it is not a quality score.', howAr: 'الترتيب يصف الموضع فقط وليس درجة جودة.',
      shortEn: 'rank 1–5', shortAr: 'ترتيب 1–5', formulaEn: 'position by value descending', formulaAr: 'الموضع حسب القيمة تنازليًا', policy: 'meta', sev: 'meta' },
    { id: 'shareGeneric', test: /share|percent|%|حصة|نسبة/i, en: 'Share / percentage', ar: 'حصة / نسبة مئوية',
      meaningEn: 'A percentage of a stated total; read the column or row heading for the exact denominator.', meaningAr: 'نسبة مئوية من إجمالي محدد؛ راجع عنوان العمود أو الصف لمعرفة المقام.',
      howEn: 'Higher means the part is a bigger slice of that total.', howAr: 'الأعلى يعني أن الجزء يمثل حصة أكبر من الإجمالي.',
      shortEn: 'percentage share', shortAr: 'حصة مئوية', formulaEn: 'part ÷ total × 100', formulaAr: 'الجزء ÷ الإجمالي × 100', policy: 'relative', sev: 'share' },
    { id: 'avgGeneric', test: /avg|average|mean|median|p90|متوسط|وسيط/i, en: 'Average / median measure', ar: 'مقياس متوسط / وسيط',
      meaningEn: 'A per-user, per-edit or per-article average for the stated period.', meaningAr: 'متوسط لكل مستخدم أو لكل تعديل أو لكل مقالة للفترة المذكورة.',
      howEn: 'Averages describe typical values; very active users can pull the average up.', howAr: 'المتوسطات تصف القيم المعتادة؛ والمستخدمون النشطون جدًا قد يرفعون المتوسط.',
      shortEn: 'average measure', shortAr: 'مقياس متوسط', formulaEn: 'total ÷ count', formulaAr: 'الإجمالي ÷ العدد', policy: 'relative', sev: 'rate' },
    { id: 'countGeneric', test: /count|total|users|edits|articles|pages|bytes|targets|events|actions|عدد|إجمالي|مستخدم|مقالات|بايتات/i, en: 'Count for 2026', ar: 'عدد لعام 2026',
      meaningEn: 'A raw count of events, users or pages in the stated period.', meaningAr: 'عدد خام لأحداث أو مستخدمين أو صفحات في الفترة المذكورة.',
      howEn: 'Raw counts grow with wiki size; compare per-editor rates for intensity.', howAr: 'الأعداد الخام تكبر مع حجم الويكي؛ قارن المعدلات لكل محرر لقياس الكثافة.',
      shortEn: 'raw count', shortAr: 'عدد خام', formulaEn: 'direct count', formulaAr: 'عدّ مباشر', policy: 'size', sev: 'count' }
  ];

  function entryFor(text) {
    const t = String(text || '').replace(/\s+/g, ' ').trim();
    if (!t) return null;
    const matches = RULES.filter((r) => r.test.test(t));
    if (!matches.length) return null;
    const prefer = ['reconc','aiRate','blockRate','blockShare','topEditShare','top20Art','anonShare','botShare','redirectShare','minorShare','gap',
      'editsPerUser','creationsPerUser','bytesPerUser','bytesPerEdit','avgNewSize','avgSize','activeDays','activeHours','editsPerDay','editsPerHour',
      'aiBase','blockActions','uniqueTargets','namespace0','articlesEdited','articlesCreated','newPages','activeUsers','creators','bytesAdded','netBytes',
      'topEditor','topArticle','groupsMeta','metaYear','nsShare','ratioMetric','rankMetric','shareGeneric','avgGeneric','countGeneric'];
    matches.sort((a, b) => {
      const ia = prefer.indexOf(a.id); const ib = prefer.indexOf(b.id);
      return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
    });
    return matches[0];
  }

  function fallbackEntry(label) {
    const clean = String(label || '').replace(/\s+/g, ' ').trim().slice(0, 80) || T('value', 'قيمة');
    return {
      id: 'generic', en: clean, ar: clean,
      meaningEn: `This value reports “${clean}” for the 2026 snapshot.`,
      meaningAr: `هذه القيمة تعرض «${clean}» للقطة 2026.`,
      shortEn: clean.slice(0, 45), shortAr: clean.slice(0, 45),
      formulaEn: 'see the table or section heading', formulaAr: 'راجع عنوان الجدول أو القسم',
      howEn: 'Read this together with its column or row heading; no fixed pass/fail threshold is defined.', howAr: 'اقرأه مع عنوان العمود أو الصف؛ لا يوجد حد ثابت للنجاح أو الرسوب.',
      policy: 'descriptive', sev: 'neutral'
    };
  }

  /* ---------- relative reference extraction for single-wiki pages ---------- */
  function extractKey(text, ctx, rowLabel) {
    if (!ctx) return null;
    const t = String(text || '').toLowerCase();
    const m = ctx.m;
    if (/difference|فرق|reconcil/.test(t)) return null;
    if (/ai[- ]?related|ذكاء/.test(t) && /per 100|100k|100,?000|100 ألف/.test(t)) return { value: m.ai_rate, unit: 'rate' };
    if (/ai[- ]?related|ذكاء/.test(t)) return { value: m.ai_blocks, unit: 'count' };
    if (/block actions?.*(per 100|per 100,?000|100k)|إجراءات منع.*100 ألف/.test(t)) return { value: m.block_rate, unit: 'rate' };
    if (/block actions?|reblocks?|new blocks?|unblocks?|partial blocks share/.test(t)) {
      if (/partial blocks share/.test(t) && ctx.blocks && ctx.blocks.summary && ctx.blocks.summary.block_actions) return { value: (Number(ctx.blocks.summary.partial_blocks) || 0) / Number(ctx.blocks.summary.block_actions), unit: 'share' };
      if (/unblocks?/.test(t)) return { value: m.unblocks, unit: 'count' };
      return { value: m.block_actions, unit: 'count' };
    }
    if (/unique.*target/.test(t)) return { value: m.unique_blocked_targets, unit: 'count' };
    if (/block actions per day/.test(t)) return { value: m.block_per_day, unit: 'rate' };
    if (/top[- ]?10.*(share|edit)|top 10.*share/.test(t)) return { value: m.top10_share, unit: 'share' };
    if (/anonymous.*share|share.*anonymous|anonymous \/ temp|مجهول/.test(t)) {
      const g = groupByKey(ctx, 'anonymous');
      if (g) return { value: g.edits_share || 0, unit: 'share' };
      return { value: null };
    }
    if (/bot.*share|share.*bot/.test(t)) {
      const g = groupByKey(ctx, 'bot');
      if (g) return { value: g.edits_share || 0, unit: 'share' };
      return null;
    }
    if (/redirect share/.test(t)) return { value: m.redirect_share, unit: 'share' };
    if (/minor.*share/.test(t)) return { value: m.minor_share, unit: 'share' };
    if (/creation gap|gap \(min\)|median gap|avg gap|p90 gap/.test(t)) {
      if (/same-day|same day/.test(t)) return { value: m.gap_same, unit: 'gap' };
      if (/median/.test(t)) return { value: m.gap_median, unit: 'gap' };
      return { value: m.gap_avg, unit: 'gap' };
    }
    if (/avg|average|mean/.test(t) && /article size|revision size|article length/.test(t)) return { value: m.avg_article_size, unit: 'size' };
    if (/avg|average|mean/.test(t) && /new[- ]?article size|creation size/.test(t)) return { value: m.avg_new_size, unit: 'size' };
    if (/avg|average|mean/.test(t) && /bytes added.*(edit|article)|bytes\/edit/.test(t)) return { value: m.bytes_per_edit, unit: 'size' };
    if (/avg|average|mean/.test(t) && /edits.*(user|editor|active user)|edits\/user|edits \/ user/.test(t)) return { value: m.edits_per_user, unit: 'rate' };
    if (/avg|average|mean/.test(t) && /articles created|new articles/.test(t) && /(user|editor)/.test(t)) return { value: m.creations_per_user, unit: 'rate' };
    if (/avg|average|mean/.test(t) && /bytes added/.test(t) && /(user|editor)/.test(t)) return { value: m.bytes_added_per_user, unit: 'rate' };
    if (/avg|average|mean/.test(t) && /active days/.test(t)) return { value: groupAvg(ctx, rowLabel, 'avg_active_days_per_user'), unit: 'rate' };
    if (/avg|average|mean/.test(t) && /active hours/.test(t)) return { value: groupAvg(ctx, rowLabel, 'avg_active_hours_per_user'), unit: 'rate' };
    if (/edits per active day|edits\/active day|edits\/day/.test(t)) return { value: groupAvg(ctx, rowLabel, 'edits_per_active_day'), unit: 'rate' };
    if (/edits per active hour|edits\/active hour|edits\/hour/.test(t)) return { value: groupAvg(ctx, rowLabel, 'edits_per_active_hour'), unit: 'rate' };
    if (/new articles per|articles created.*per 100|creations_per_100k/.test(t)) return { value: m.creations_per_100k, unit: 'rate' };
    if (/creators.*per 100|creator rate/.test(t)) return { value: m.creators_per_100k, unit: 'rate' };
    if (/new articles per|articles per creator|creations per creator/.test(t)) return { value: m.creations_per_creator, unit: 'rate' };
    if (/bytes added|total bytes added/.test(t)) return { value: m.bytes_added, unit: 'count' };
    if (/net bytes/.test(t)) return { value: m.net_bytes, unit: 'count' };
    if (/articles edited|pages edited/.test(t)) return { value: m.pages, unit: 'count' };
    if (/articles created|new articles/.test(t)) return { value: m.articles_created, unit: 'count' };
    if (/new pages|pages created|creations\b/.test(t)) return { value: m.creations, unit: 'count' };
    if (/redirects?/.test(t)) return { value: m.redirects, unit: 'count' };
    if (/active users|active accounts/.test(t)) return { value: m.active_users, unit: 'count' };
    if (/creators|creator/.test(t)) return { value: m.creators, unit: 'count' };
    if (/namespace 0 edits?|article edits|total edits|^edits$/.test(t)) return { value: m.edits, unit: 'count' };
    if (/share|percent|%/.test(t)) return { value: null, unit: 'share' };
    return null;
  }
  function groupTier(label) {
    const s = String(label || '').toLowerCase();
    if (/anonymous|ip|مجهول/.test(s)) return 'anonymous';
    if (/new registered|مسجل جديد/.test(s)) return 'new_registered';
    if (/autoconfirm|مؤكد تلقائي/.test(s)) return 'autoconfirmed';
    if (/editor|extended|محرر|موسّع/.test(s)) return 'mid';
    if (/advanced|متقدم/.test(s)) return 'advanced_editor';
    if (/sysop|admin|إداري/.test(s)) return 'sysop';
    if (/high privilege|bureaucrat|صلاحيات عليا/.test(s)) return 'high_privilege';
    if (/bot|بوت/.test(s)) return 'bot';
    return null;
  }
  function groupByKey(ctx, tier) {
    const groups = (ctx.year && ctx.year.groups) || [];
    const pick = groups.filter((g) => {
      const k = g.key || '';
      if (tier === 'mid') return k === 'editor' || k === 'extended_confirmed';
      return k === tier;
    });
    if (!pick.length) return null;
    if (pick.length === 1) return pick[0];
    const users = pick.reduce((a, g) => a + (Number(g.users) || 0), 0) || 1;
    const edits = pick.reduce((a, g) => a + (Number(g.edits) || 0), 0) || 0;
    const added = pick.reduce((a, g) => a + (Number(g.added) || 0), 0) || 0;
    return { users, edits, added, edits_share: ctx.m.edits ? edits / ctx.m.edits : 0 };
  }
  function groupAvg(ctx, rowLabel, field) {
    const tier = groupTier(rowLabel);
    if (!tier) return null;
    const g = groupByKey(ctx, tier);
    if (!g) return null;
    if (field === 'edits_per_active_day' || field === 'edits_per_active_hour') return Number(g[field]) || 0;
    return Number(g[field]) || 0;
  }
  function extractFromPeriod(entryId, text, curCtx, arCtx, rowLabel) {
    if (!curCtx || !arCtx) return null;
    const cur = extractKey(text, curCtx, rowLabel);
    const ref = extractKey(text, arCtx, rowLabel);
    if (!cur || !ref || cur.value == null || ref.value == null || !isFinite(cur.value) || !isFinite(ref.value) || ref.value <= 0) return null;
    return { ratio: cur.value / ref.value, curValue: cur.value, refValue: ref.value, unit: cur.unit };
  }

  /* ---------- status & labels ---------- */
  const LO = 0.90, HI = 1.10;
  function absoluteStatus(entry, value, unitText) {
    if (!entry) return { cls: 'neutral', label: T('Descriptive value', 'قيمة وصفية'), short: T('descriptive', 'وصفي') };
    const sev = entry.sev || 'neutral';
    let val = Number(value);
    if (!isFinite(val)) return { cls: 'neutral', label: T('Descriptive', 'وصفي'), short: T('descriptive', 'وصفي') };
    const hasPct = /%/.test(unitText);
    const hasPer100k = /100k|100,?000|per 100/i.test(unitText);
    if (sev === 'reconc') {
      const a = Math.abs(val);
      if (a <= 5) return { cls: 'good', label: T('Within data-consistency margin', 'داخل هامش اتساق البيانات'), short: T('consistent', 'متسق') };
      if (a <= 50) return { cls: 'warn', label: T('Above consistency margin (warning)', 'أعلى من هامش الاتساق (تحذير)'), short: T('warning', 'تحذير') };
      return { cls: 'high', label: T('Outside consistency margin', 'خارج هامش الاتساق'), short: T('outside margin', 'خارج الهامش') };
    }
    if (entry.id === 'aiRate') {
      if (val >= 25) return { cls: 'high', label: T('High AI-block rate', 'معدل منع ذكاء مرتفع جدًا'), short: T('high', 'مرتفع جدًا') };
      if (val >= 5) return { cls: 'warn', label: T('Elevated AI-block rate', 'معدل منع ذكاء مرتفع'), short: T('elevated', 'مرتفع') };
      return { cls: 'good', label: T('Within default range', 'ضمن النطاق الافتراضي'), short: T('normal', 'طبيعي') };
    }
    if (entry.id === 'blockRate') {
      if (val >= 5000) return { cls: 'high', label: T('High block-action rate', 'معدل إجراءات منع مرتفع جدًا'), short: T('high', 'مرتفع جدًا') };
      if (val >= 1000) return { cls: 'warn', label: T('Elevated block-action rate', 'معدل إجراءات منع مرتفع'), short: T('elevated', 'مرتفع') };
      return { cls: 'good', label: T('Within default range', 'ضمن النطاق الافتراضي'), short: T('normal', 'طبيعي') };
    }
    if (entry.id === 'aiBase') {
      if (val >= 500) return { cls: 'high', label: T('High AI-related count', 'عدد منع الذكاء مرتفع جدًا'), short: T('high', 'مرتفع جدًا') };
      if (val >= 50) return { cls: 'warn', label: T('Elevated AI-related count', 'عدد منع الذكاء مرتفع'), short: T('elevated', 'مرتفع') };
      return { cls: 'neutral', label: T('No fixed count threshold', 'لا يوجد حد ثابت للعدد'), short: T('descriptive', 'وصفي') };
    }
    if (sev === 'anonShare' || sev === 'botShare' || sev === 'aiShare' || (sev === 'share' && (hasPct || entry.policy === 'relative'))) {
      const p = hasPct ? val : (val <= 1 ? val * 100 : val);
      let warn = 50, high = 75;
      if (sev === 'anonShare') { warn = 15; high = 30; }
      if (sev === 'botShare') { warn = 10; high = 25; }
      if (sev === 'aiShare') { warn = 1; high = 5; }
      if (entry.id === 'redirectShare') { warn = 70; high = 85; }
      if (p >= high) return { cls: 'high', label: T('High value', 'قيمة مرتفعة جدًا'), short: T('high', 'مرتفع جدًا') };
      if (p >= warn) return { cls: 'warn', label: T('Elevated value', 'قيمة مرتفعة'), short: T('elevated', 'مرتفع') };
      if (sev === 'anonShare' || sev === 'botShare' || sev === 'aiShare') return { cls: 'good', label: T('Within default range', 'ضمن النطاق الافتراضي'), short: T('normal', 'طبيعي') };
      return { cls: 'neutral', label: T('Descriptive percentage — no fixed good/bad threshold', 'نسبة وصفية — لا يوجد حد ثابت جيد/سيئ'), short: T('descriptive', 'وصفي') };
    }
    return { cls: 'neutral', label: T('Descriptive value — no fixed good/bad threshold', 'قيمة وصفية — لا يوجد حد ثابت جيد/سيئ'), short: T('descriptive', 'وصفي') };
  }

  function computeStatus(entry, rawValue, unitText, ratio) {
    const abs = absoluteStatus(entry, rawValue, unitText);
    const policy = entry ? entry.policy : 'descriptive';
    if (policy === 'size') {
      const txt = ratio != null && isFinite(ratio) && ratio > 0
        ? T(`Raw total — ${fmtRatio(ratio)} of Arabic Wikipedia. Size difference only; no pass/fail margin. Compare per-editor or per-100k rates.`, `عدد خام — ${fmtRatio(ratio)} من ويكيبيديا العربية. فرق حجم فقط؛ لا يوجد هامش قبول. قارن المعدلات لكل محرر أو لكل 100 ألف.`)
        : T('Raw total — compare per-editor or per-100k rates; no pass/fail margin applies.', 'عدد خام — قارن المعدلات لكل محرر أو لكل 100 ألف؛ لا ينطبق هامش قبول.');
      return { cls: 'neutral', text: txt, abs: { cls: 'neutral' }, rel: null };
    }
    if (policy === 'individual') {
      return { cls: 'neutral', text: T('Individual leaderboard value — no acceptable margin applies.', 'قيمة فردية في قائمة متصدرين — لا ينطبق عليها هامش قبول.'), abs: { cls: 'neutral' }, rel: null };
    }
    if (policy === 'meta') {
      return { cls: 'neutral', text: T('Time/rank metadata — no acceptable margin applies.', 'بيان زمني أو ترتيب — لا ينطبق عليه هامش قبول.'), abs: { cls: 'neutral' }, rel: null };
    }
    if (policy === 'reconc') {
      return { cls: abs.cls, text: abs.label, abs, rel: null };
    }
    let rel = null;
    if (ratio != null && isFinite(ratio) && ratio > 0) {
      if (ratio > HI) rel = { cls: ratio / HI >= 1.5 ? 'high' : 'warn', factor: ratio / HI, dir: 'above', ratio };
      else if (ratio < LO) rel = { cls: LO / ratio >= 1.5 ? 'high' : 'warn', factor: LO / ratio, dir: 'below', ratio };
      else rel = { cls: 'good', factor: 1, dir: 'inside', ratio };
    }
    let cls = abs.cls;
    if (rel) {
      if (rel.cls === 'high' || abs.cls === 'high') cls = 'high';
      else if (rel.cls === 'warn' || abs.cls === 'warn') cls = 'warn';
      else if (abs.cls === 'good') cls = 'good';
      else cls = 'neutral';
    }
    const parts = [];
    if (rel) {
      if (rel.dir === 'inside') parts.push(T(`Inside margin (${fmtRatio(rel.ratio)} of Arabic)`, `داخل الهامش (${fmtRatio(rel.ratio)} من العربية)`));
      else if (rel.dir === 'above') parts.push(T(`Outside margin ×${fmtNum(rel.factor, 2)} above (${fmtRatio(rel.ratio)} of Arabic)`, `خارج الهامش ×${fmtNum(rel.factor, 2)} أعلى (${fmtRatio(rel.ratio)} من العربية)`));
      else parts.push(T(`Outside margin ×${fmtNum(rel.factor, 2)} below (${fmtRatio(rel.ratio)} of Arabic)`, `خارج الهامش ×${fmtNum(rel.factor, 2)} أقل (${fmtRatio(rel.ratio)} من العربية)`));
    }
    if (abs.cls !== 'neutral' || !rel) parts.push(abs.label);
    else if (abs.cls === 'neutral' && rel) parts.push(abs.label);
    return { cls, text: parts.filter(Boolean).join(' · '), abs, rel };
  }

  function marginTextFor(entry) {
    if (!entry) return MARGIN_TEXT.descriptive;
    if (entry.policy === 'reconc') return MARGIN_TEXT.reconc;
    if (entry.policy === 'individual') return MARGIN_TEXT.individual;
    if (entry.policy === 'meta') return MARGIN_TEXT.meta;
    if (entry.policy === 'size') return MARGIN_TEXT.size;
    return MARGIN_TEXT.relative;
  }

  function shortName(entry, lang) {
    if (!entry) return T('statistic', 'إحصائية');
    return IS_AR ? (entry.shortAr || entry.ar || entry.shortEn || entry.en) : (entry.shortEn || entry.en || 'statistic');
  }
  function fullMeaning(entry) {
    if (!entry) return '';
    return IS_AR ? (entry.meaningAr || entry.meaningEn || '') : (entry.meaningEn || '');
  }
  function formulaFor(entry) {
    if (!entry) return '';
    return IS_AR ? (entry.formulaAr || entry.formulaEn || '') : (entry.formulaEn || '');
  }
  function howFor(entry) {
    if (!entry) return '';
    return IS_AR ? (entry.howAr || entry.howEn || '') : (entry.howEn || '');
  }
  function cautionFor(entry) {
    if (!entry) return '';
    switch (entry.policy) {
      case 'size': return T('Do not compare raw totals directly between wikis: larger wikis naturally have larger totals. Use per-editor or per-100k rates.', 'لا تقارن الأعداد الخام مباشرة بين الويكيبيديات: الويكيبيديا الأكبر طبيعي أن أعدادها أكبر. استخدم المعدلات لكل محرر أو لكل 100 ألف.');
      case 'relative': return T('The ±10% band is a comparison aid around Arabic Wikipedia, not a quality grade. Some numbers change when the bot switch is changed.', 'نطاق ±10% أداة مقارنة حول ويكيبيديا العربية وليس درجة جودة. بعض الأرقام تتغير عند تبديل زر البوتات.');
      case 'reconc': return T('Small differences are normal aggregation effects; investigate differences above the tolerance.', 'الفروق الصغيرة آثار تجميع طبيعية؛ راجع الفروق الأعلى من الهامش.');
      case 'individual': return T('This is one user or one article; do not generalise it to the whole community.', 'هذه قيمة مستخدم أو مقالة واحدة؛ لا تعممها على المجتمع كله.');
      case 'meta': return T('This labels a period, rank or category; it is not a performance measure.', 'هذا يصف فترة أو ترتيبًا أو فئة؛ وليس مقياس أداء.');
      default: return T('This is descriptive context. Read it together with its column heading and the page guide above.', 'هذا سياق وصفي. اقرأه مع عنوان العمود ودليل الصفحة أعلاه.');
    }
  }

  /* ---------- DOM helpers ---------- */
  function cleanLabel(el) {
    if (!el) return '';
    const clone = el.cloneNode(true);
    clone.querySelectorAll('.help').forEach((x) => x.remove());
    return (clone.textContent || '').replace(/\s+/g, ' ').trim();
  }
  function ownText(el) {
    if (!el) return '';
    const clone = el.cloneNode(true);
    clone.querySelectorAll('.num-explain, .num-meta, .cs-ratio, .cs-baseline-tag, .num-status-chip').forEach((x) => x.remove());
    return (clone.textContent || '').replace(/\s+/g, ' ').trim();
  }
  function mark(el, cls) {
    el.classList.remove('num-good', 'num-warn', 'num-high', 'num-neutral');
    el.classList.add('num-' + (cls || 'neutral'));
  }
  function tableInfo(table) {
    const headers = Array.from(table.querySelectorAll('thead th')).map((th) => cleanLabel(th));
    const section = table.closest('section');
    const card = table.closest('.chart-card');
    const sectionTitle = section ? (section.querySelector('.section-title')?.textContent || '') : '';
    const cardTitle = card ? (card.querySelector('.chart-title span')?.textContent || '') : '';
    return { headers, sectionTitle, cardTitle };
  }
  function parseRatioFromCell(cell) {
    if (!cell) return null;
    if (cell.querySelector('.cs-baseline-tag')) return 1;
    const r = cell.querySelector('.cs-ratio');
    if (r) {
      const txt = r.textContent || '';
      const n = parseNum(txt.replace(/×/g, ''));
      if (Number.isFinite(n) && n > 0) return n;
    }
    return null;
  }
  function currentPeriodLabel(ratioCell) {
    const td = ratioCell || null;
    const ratio = parseRatioFromCell(td);
    return ratio;
  }
  function getCellRatio(td, contextText, rowLabel) {
    let ratio = parseRatioFromCell(td);
    const allowExtract = !IS_CASE && !IS_HUB && PAGE !== 'day' && PAGE !== 'top-month' && PAGE !== 'top-year';
    const individualTable = /top 10|top editors|top creators|most-edited|top edited|top article|monthly leaders|monthly top/i.test(contextText || '');
    if (ratio == null && allowExtract && WORLD.current && WORLD.ar) {
      if (currentWiki === 'ar') ratio = 1;
      else if (!individualTable && !groupTier(rowLabel)) {
        const ex = extractFromPeriod(null, contextText, WORLD.current, WORLD.ar, rowLabel);
        if (ex) ratio = ex.ratio;
      }
    } else if (ratio == null && !IS_CASE && currentWiki === 'ar' && !individualTable && !groupTier(rowLabel)) {
      ratio = 1;
    }
    return ratio;
  }

  /* ---------- help popover ---------- */
  const HELP_DATA = new Map();
  let HELP_SEQ = 0;
  let popoverEl = null;
  let activeHelpBtn = null;
  let helpPinned = false;
  let helpHideTimer = null;

  function ensurePopover() {
    if (popoverEl) return popoverEl;
    popoverEl = document.createElement('div');
    popoverEl.id = 'num-popover';
    popoverEl.setAttribute('role', 'dialog');
    popoverEl.setAttribute('aria-live', 'polite');
    document.body.appendChild(popoverEl);
    popoverEl.addEventListener('mouseenter', () => { if (helpHideTimer) { clearTimeout(helpHideTimer); helpHideTimer = null; } });
    popoverEl.addEventListener('mouseleave', () => { if (!helpPinned) scheduleHelpHide(); });
    return popoverEl;
  }

  function registerHelp(info, cls = '') {
    const id = ++HELP_SEQ;
    HELP_DATA.set(id, info);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'num-help' + (cls ? ' ' + cls : '');
    btn.dataset.helpId = id;
    btn.setAttribute('aria-label', T('Show explanation for this number', 'عرض شرح هذا الرقم'));
    btn.textContent = '?';
    return btn;
  }

  function renderPopover(info) {
    const e = ensurePopover();
    const rows = [];
    if (info.value) rows.push(`<div class="np-value"><span>${escapeHtml(T('Value', 'القيمة'))}</span> <b>${escapeHtml(info.value)}</b></div>`);
    rows.push(`<div class="np-row"><div class="np-k">${escapeHtml(T('What it means', 'المعنى'))}</div><div class="np-v">${escapeHtml(info.meaning || '')}</div></div>`);
    if (info.how) rows.push(`<div class="np-row"><div class="np-k">${escapeHtml(T('How to read it', 'كيف تقرأه'))}</div><div class="np-v">${escapeHtml(info.how)}</div></div>`);
    rows.push(`<div class="np-row"><div class="np-k">${escapeHtml(T('Acceptable margin', 'الهامش المقبول'))}</div><div class="np-v">${escapeHtml(info.margin || '')}</div></div>`);
    if (info.formula) rows.push(`<div class="np-row"><div class="np-k">${escapeHtml(T("How it's counted", 'كيف يُحسب'))}</div><div class="np-v">${escapeHtml(info.formula)}</div></div>`);
    if (info.caution) rows.push(`<div class="np-row"><div class="np-k">${escapeHtml(T('Keep in mind', 'انتبه'))}</div><div class="np-v">${escapeHtml(info.caution)}</div></div>`);
    rows.push(`<div class="np-status"><span class="num-status-chip chip-${escapeHtml(info.statusCls || 'neutral')}">${escapeHtml(info.statusText || '')}</span></div>`);
    e.innerHTML = `<div class="np-title">${escapeHtml(info.title || '')}</div>${rows.join('')}`;
  }

  function positionPopover(btn) {
    if (!popoverEl || !btn) return;
    const r = btn.getBoundingClientRect();
    const pad = 10;
    const vw = window.innerWidth || document.documentElement.clientWidth || 360;
    const vh = window.innerHeight || document.documentElement.clientHeight || 640;
    popoverEl.style.visibility = 'hidden';
    popoverEl.style.display = 'block';
    const pw = Math.min(360, vw - pad * 2);
    popoverEl.style.width = pw + 'px';
    const ph = popoverEl.offsetHeight || 200;
    let left = r.left + r.width / 2 - pw / 2;
    left = Math.max(pad, Math.min(left, vw - pw - pad));
    let top = r.bottom + 8;
    if (top + ph > vh - pad && r.top - ph - 8 >= pad) top = r.top - ph - 8;
    if (top < pad) top = pad;
    popoverEl.style.left = left + 'px';
    popoverEl.style.top = top + 'px';
    popoverEl.style.visibility = 'visible';
  }

  function showHelp(btn, pin) {
    if (!btn) return;
    const info = HELP_DATA.get(Number(btn.dataset.helpId));
    if (!info) return;
    if (helpHideTimer) { clearTimeout(helpHideTimer); helpHideTimer = null; }
    if (activeHelpBtn && activeHelpBtn !== btn) activeHelpBtn.classList.remove('is-open');
    activeHelpBtn = btn;
    helpPinned = !!pin;
    btn.classList.add('is-open');
    btn.setAttribute('aria-expanded', 'true');
    renderPopover(info);
    positionPopover(btn);
  }

  function hideHelp() {
    if (helpHideTimer) { clearTimeout(helpHideTimer); helpHideTimer = null; }
    helpPinned = false;
    if (activeHelpBtn) {
      activeHelpBtn.classList.remove('is-open');
      activeHelpBtn.setAttribute('aria-expanded', 'false');
      activeHelpBtn = null;
    }
    if (popoverEl) {
      popoverEl.classList.remove('open');
      popoverEl.style.display = 'none';
    }
  }
  function scheduleHelpHide() {
    if (helpHideTimer) clearTimeout(helpHideTimer);
    helpHideTimer = setTimeout(() => { if (!helpPinned) hideHelp(); }, 220);
  }
  function bindHelpEvents() {
    if (bindHelpEvents.done) return;
    bindHelpEvents.done = true;
    document.addEventListener('mouseover', (e) => {
      const btn = e.target.closest && e.target.closest('.num-help');
      if (btn) showHelp(btn, false);
    });
    document.addEventListener('mouseout', (e) => {
      const btn = e.target.closest && e.target.closest('.num-help');
      if (btn && (!e.relatedTarget || (!btn.contains(e.relatedTarget) && !(popoverEl && popoverEl.contains(e.relatedTarget))))) scheduleHelpHide();
    });
    document.addEventListener('focusin', (e) => {
      const btn = e.target.closest && e.target.closest('.num-help');
      if (btn) showHelp(btn, false);
    });
    document.addEventListener('focusout', (e) => {
      const btn = e.target.closest && e.target.closest('.num-help');
      if (btn && !helpPinned) scheduleHelpHide();
    });
    document.addEventListener('click', (e) => {
      const btn = e.target.closest && e.target.closest('.num-help');
      if (btn) {
        e.stopPropagation();
        e.preventDefault();
        if (activeHelpBtn === btn && helpPinned) hideHelp();
        else { showHelp(btn, true); ensurePopover().classList.add('open'); }
        return;
      }
      if (popoverEl && !e.target.closest('#num-popover')) hideHelp();
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideHelp(); });
    window.addEventListener('scroll', () => {
      if (!activeHelpBtn) return;
      if (helpPinned) positionPopover(activeHelpBtn); else hideHelp();
    }, true);
    window.addEventListener('resize', () => { if (activeHelpBtn) positionPopover(activeHelpBtn); });
  }

  /* ---------- annotation builders ---------- */
  function annotateStat(stat) {
    if (!stat || stat.dataset.annotated) return;
    stat.dataset.annotated = '1';
    const label = cleanLabel(stat.querySelector('.label'));
    const valEl = stat.querySelector('.value');
    if (!label || !valEl) return;
    const rawText = ownText(valEl);
    const value = parseNum(rawText);
    const entry = entryFor(label + ' ' + rawText) || fallbackEntry(label);
    let ratio = null;
    if (!IS_CASE && !IS_HUB && WORLD.current && WORLD.ar && PAGE !== 'day' && PAGE !== 'top-month' && PAGE !== 'top-year') {
      if (currentWiki === 'ar') ratio = 1;
      else {
        const ex = extractFromPeriod(null, label, WORLD.current, WORLD.ar, '');
        if (ex) ratio = ex.ratio;
      }
    }
    if (ratio == null && (currentWiki === 'ar' || stat.querySelector('.cs-baseline-tag'))) ratio = 1;
    const status = computeStatus(entry, value, label + ' ' + rawText, ratio);
    mark(valEl, status.cls);
    // one clear help icon per stat: remove the old label-level ? and use our rich popover
    stat.querySelectorAll('.label .help').forEach((x) => x.remove());
    const btn = registerHelp({
      title: shortName(entry), value: rawText, meaning: fullMeaning(entry), how: howFor(entry), margin: marginTextFor(entry), caution: cautionFor(entry),
      formula: formulaFor(entry), statusText: status.text, statusCls: status.cls
    });
    btn.classList.add('num-help-stat');
    valEl.appendChild(btn);
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function resolveTableRule(table, cell, info) {
    const row = cell.closest('tr');
    if (!row) return null;
    const idx = Array.from(row.children).indexOf(cell);
    const colHeader = (info.headers[idx] || '').replace(/\s+/g, ' ').trim();
    const firstCell = row.children[0];
    const rowLabel = cleanLabel(firstCell) || '';
    const candidates = [];
    if (colHeader) candidates.push(colHeader);
    if (colHeader && rowLabel) candidates.push(colHeader + ' ' + rowLabel);
    if (info.cardTitle) candidates.push(info.cardTitle);
    if (rowLabel) candidates.push(rowLabel);
    if (info.sectionTitle) candidates.push(info.sectionTitle);
    const combined = [colHeader, rowLabel, info.cardTitle, info.sectionTitle].filter(Boolean).join(' ');
    if (combined) candidates.push(combined);
    for (const cand of candidates) {
      const e = entryFor(cand);
      if (e) return { entry: e, label: cand, colHeader, rowLabel };
    }
    const base = rowLabel || colHeader || info.cardTitle || info.sectionTitle || T('value', 'قيمة');
    return { entry: fallbackEntry(base), label: base, colHeader, rowLabel };
  }

  function annotateTable(table) {
    if (table.dataset.annotated) return;
    table.dataset.annotated = '1';
    const info = tableInfo(table);
    const rows = Array.from(table.querySelectorAll('tbody tr'));
    rows.forEach((row) => {
      const cells = Array.from(row.children);
      cells.forEach((cell, ci) => {
        if (!cell || cell.dataset.annotated) return;
        const header = (info.headers[ci] || '').trim();
        const isNumCell = /(^|\s)num(\s|$)/.test(cell.className);
        const hasRatio = !!parseRatioFromCell(cell);
        if (!isNumCell && !hasRatio) return;
        const skipCol = /^(#|rank|month|year|date|weekday|hour|يوم|شهر|سنة|ترتيب)$/i.test(header);
        if (skipCol) return;
        const rawText = ownText(cell);
        if (!rawText || rawText === '—') return;
        const value = parseNum(rawText);
        if (!isFinite(value) && !hasRatio) return;
        const resolved = resolveTableRule(table, cell, info);
        const entry = resolved.entry;
        const ratio = getCellRatio(cell, resolved.label + ' ' + info.cardTitle, resolved.rowLabel);
        const status = computeStatus(entry, value, rawText + ' ' + header, ratio);
        cell.dataset.annotated = '1';
        const main = document.createElement('span');
        main.className = 'num-main';
        while (cell.firstChild) main.appendChild(cell.firstChild);
        cell.appendChild(main);
        cell.classList.add('has-num-help', 'cell-' + status.cls);
        const btn = registerHelp({
          title: shortName(entry), value: rawText, meaning: fullMeaning(entry), how: howFor(entry), margin: marginTextFor(entry), caution: cautionFor(entry),
          formula: formulaFor(entry), statusText: status.text, statusCls: status.cls
        }, 'num-help-cell');
        cell.appendChild(btn);
      });
    });
  }

  function annotateBars(chartCard) {
    if (!chartCard || chartCard.dataset.annotatedBars) return;
    chartCard.dataset.annotatedBars = '1';
    const title = cleanLabel(chartCard.querySelector('.chart-title span'));
    const sub = cleanLabel(chartCard.querySelector('.chart-title small'));
    const entry = entryFor(title + ' ' + sub) || fallbackEntry(title || T('chart value', 'قيمة رسم'));
    const margin = marginTextFor(entry);
    const bars = chartCard.querySelectorAll('.bar-col, .hbar-row');
    bars.forEach((bar) => {
      if (bar.dataset.annotated) return;
      bar.dataset.annotated = '1';
      const valEl = bar.querySelector('.bar-val, .hbar-val');
      if (!valEl) return;
      const rawText = ownText(valEl);
      const value = parseNum(rawText);
      const status = computeStatus(entry, value, title + ' ' + rawText, null);
      mark(valEl, status.cls);
      const existing = bar.getAttribute('title') || '';
      bar.setAttribute('title', `${existing} — ${status.text} | ${fullMeaning(entry)} | ${margin}`);
      valEl.setAttribute('title', `${shortName(entry)}: ${rawText} — ${status.text}`);
    });
  }

  function annotateChartCard(card) {
    if (!card || card.dataset.annotatedChart) return;
    card.dataset.annotatedChart = '1';
    const title = cleanLabel(card.querySelector('.chart-title span'));
    const sub = cleanLabel(card.querySelector('.chart-title small'));
    const entry = entryFor(title + ' ' + sub) || fallbackEntry(title || T('chart', 'رسم'));
    if (card.querySelector('.bar-col, .hbar-row')) annotateBars(card);
    const titleRow = card.querySelector('.chart-title');
    if (titleRow) {
      const btn = registerHelp({
        title: title || shortName(entry), value: '', meaning: fullMeaning(entry), how: howFor(entry), margin: marginTextFor(entry), caution: cautionFor(entry),
        formula: formulaFor(entry), statusText: T('Applies to every value in this chart', 'ينطبق على كل قيمة في هذا الرسم'), statusCls: 'neutral'
      }, 'num-help-chart');
      titleRow.appendChild(btn);
    }
  }

  /* ---------- page-by-page help guide ---------- */
  const WIKI_NAMES = {
    en: { en: 'English Wikipedia', ar: 'ويكيبيديا الإنجليزية' },
    ar: { en: 'Arabic Wikipedia', ar: 'ويكيبيديا العربية' },
    it: { en: 'Italian Wikipedia', ar: 'ويكيبيديا الإيطالية' },
    uk: { en: 'Ukrainian Wikipedia', ar: 'ويكيبيديا الأوكرانية' },
    zh: { en: 'Chinese Wikipedia', ar: 'ويكيبيديا الصينية' }
  };
  const MONTH_NAMES_EN = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const MONTH_NAMES_AR = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];

  function currentMonthText() {
    const ym = PAGE_MONTH || '';
    const m = Number(String(ym).split('-')[1]);
    if (!m || m < 1 || m > 12) return '';
    return IS_AR ? MONTH_NAMES_AR[m - 1] : MONTH_NAMES_EN[m - 1];
  }
  function pageType() {
    if (IS_CASE || PAGE === 'case-study') return 'case-study';
    if (IS_HUB || PAGE === 'wikis') return 'wikis';
    if (IS_BLOCKS || PAGE === 'blocks') return 'blocks';
    if (PAGE === 'month') return 'month';
    if (PAGE === 'day') return 'day';
    if (PAGE === 'groups') return 'groups';
    if (PAGE === 'top-year' || PAGE === 'top-month') return 'top';
    if (PAGE === 'all') return 'all';
    if (PAGE === 'index' || !PAGE) return 'index';
    return 'other';
  }

  function pageGuideContent(type) {
    const wn = (WIKI_NAMES[currentWiki] || WIKI_NAMES.en);
    const wikiName = IS_AR ? wn.ar : wn.en;
    const mode = includeBots ? T('Bots are currently included', 'البوتات مضمنة حاليًا') : T('Bots are currently excluded (default)', 'البوتات مستبعدة حاليًا (الافتراضي)');
    const guide = {
      index: {
        title: T('How to read this overview page', 'كيف تقرأ صفحة النظرة العامة هذه'),
        intro: T(`This page summarises ${wikiName} for the 2026 year-to-date snapshot in one place. All counts use namespace 0 (article pages) only and UTC time. ${mode}.`, `تلخص هذه الصفحة ${wikiName} للقطة 2026 حتى تاريخه في مكان واحد. جميع الأعداد تتعلق بنطاق المقالات (النطاق 0) فقط وبتوقيت UTC. ${mode}.`),
        bullets: [
          T('Top cards show total volume for the year: edits, new articles, bytes added/net, active users and averages. Click the ? icon beside any number to see what it means, how to read it and its reference margin.', 'تعرض البطاقات العلوية الحجم الإجمالي للسنة: التعديلات، والمقالات الجديدة، والبايتات المضافة/الصافية، والمستخدمين النشطون، والمتوسطات. اضغط على أيقونة ? بجانب أي رقم لمعرفة معناه وكيف تقرأه وهامشه المرجعي.'),
          T('Raw totals grow with wiki size. For fair comparisons use the per-editor averages or open the Case Study, where Arabic Wikipedia is marked as the 1.00× baseline.', 'الأعداد الخام تكبر مع حجم الويكي. للمقارنة العادلة استخدم المتوسطات لكل محرر أو افتح دراسة الحالة حيث ويكيبيديا العربية مرجع 1.00×.'),
          T('Monthly summary links open each month; user-group tables put every account in one exclusive highest-role tier; top-user tables show names only in leaderboards.', 'روابط الملخص الشهري تفتح كل شهر؛ وجداول مجموعات المستخدمين تضع كل حساب في فئة واحدة حسب أعلى دور؛ وجداول أفضل المستخدمين تعرض الأسماء فقط في قوائم المتصدرين.'),
          T('Use the switch at the top to include or exclude bot accounts everywhere; every card, table and explanation updates automatically.', 'استخدم المفتاح بالأعلى لتضمين أو استبعاد حسابات البوت في كل الصفحات؛ تتحدث كل البطاقات والجداول والشروحات تلقائيًا.')
        ]
      },
      month: {
        title: T('How to read this monthly page', 'كيف تقرأ صفحة الشهر هذه'),
        intro: T(`This page covers ${currentMonthText() || 'one month'} of 2026 for ${wikiName}. All numbers are namespace 0 (articles) only, UTC, and ${mode.toLowerCase()}.`, `تغطي هذه الصفحة ${currentMonthText() || 'شهرًا واحدًا'} من 2026 في ${wikiName}. جميع الأرقام لنطاق المقالات (النطاق 0) فقط، بتوقيت UTC، و${mode}.`),
        bullets: [
          T('Monthly totals are for this month only; compare them with the yearly overview or with the previous/next month using the month navigation.', 'الإجماليات الشهرية تخص هذا الشهر فقط؛ قارنها بالنظرة السنوية أو بالشهر السابق/التالي عبر شريط الأشهر.'),
          T('Each day has its own page; day pages show what happened on that UTC date and do not sum to the month for distinct users or pages because the same editor/article can appear on several days.', 'لكل يوم صفحته؛ تعرض صفحات الأيام ما حدث في ذلك التاريخ بتوقيت UTC ولا تُجمع لتساوي الشهر في المستخدمين أو الصفحات المتميزة لأن المحرر أو المقالة قد يظهران في عدة أيام.'),
          T('“Avg” values divide totals by active users, edits or pages as stated in the heading; click ? beside any number for the exact meaning and margin.', 'قيم «المتوسط» تقسم الإجماليات على المستخدمين النشطين أو التعديلات أو الصفحات كما هو مذكور في العنوان؛ اضغط ? بجانب أي رقم للمعنى والهامش بدقة.'),
          T('Bots are excluded by default; toggle them at the top to see how automated edits and bytes change the picture.', 'البوتات مستبعدة افتراضيًا؛ بدّلها من الأعلى لترى كيف تغيّر التعديلات والبايتات الآلية الصورة.')
        ]
      },
      day: {
        title: T('How to read this daily page', 'كيف تقرأ صفحة اليوم هذه'),
        intro: T(`This page shows one UTC day (${(document.body && document.body.dataset && document.body.dataset.date) || ''}) for ${wikiName}. ${mode}.`, `تعرض هذه الصفحة يومًا واحدًا بتوقيت UTC (${(document.body && document.body.dataset && document.body.dataset.date) || ''}) في ${wikiName}. ${mode}.`),
        bullets: [
          T('A single day can be quiet or unusually busy; read it together with month-to-date context and the monthly page before drawing conclusions.', 'قد يكون اليوم هادئًا أو مزدحمًا بشكل غير معتاد؛ اقرأه مع سياق الشهر حتى التاريخ وصفحة الشهر قبل الاستنتاج.'),
          T('Daily edits, new articles and bytes are additive over days, but distinct active users and distinct articles edited are not additive because the same actor/page can appear on many days.', 'تعديلات اليوم والمقالات الجديدة والبايتات قابلة للجمع عبر الأيام، أما المستخدمون النشطون المتميزون والمقالات المتميزة المعدلة فغير قابلة للجمع لأن الفاعل أو الصفحة قد تظهر في أيام كثيرة.'),
          T('Use the ? icons for definitions; use the month navigation to jump between dates and months.', 'استخدم أيقونات ? للتعريفات؛ واستخدم شريط الأشهر للتنقل بين التواريخ والأشهر.')
        ]
      },
      all: {
        title: T('How to read the full-year page', 'كيف تقرأ صفحة السنة الكاملة'),
        intro: T(`This is the detailed 2026 year-to-date analysis for ${wikiName}: totals, monthly trends, creation dynamics, user groups, activity rhythm, distributions and namespaces. ${mode}.`, `هذا التحليل التفصيلي لعام 2026 حتى تاريخه في ${wikiName}: الإجماليات، والاتجاهات الشهرية، وديناميكية الإنشاء، ومجموعات المستخدمين، وإيقاع النشاط، والتوزيعات، والنطاقات. ${mode}.`),
        bullets: [
          T('Read totals first, then rates: raw edits and bytes scale with wiki size, while edits per active editor, new articles per 1,000 edits and shares are easier to compare across wikis.', 'اقرأ الإجماليات أولًا ثم المعدلات: التعديلات والبايتات الخام تتأثر بحجم الويكي، بينما التعديلات لكل محرر نشط والمقالات الجديدة لكل 1000 تعديل والحصص أسهل في المقارنة بين الويكيبيديات.'),
          T('Creation gaps are minutes between consecutive new articles by the same creator: a smaller gap means faster creation, not better articles.', 'فجوات الإنشاء هي الدقائق بين المقالات الجديدة المتتالية للمنشئ نفسه: الفجوة الأصغر تعني إنشاءً أسرع لا مقالات أفضل.'),
          T('Distributions and histograms show inequality and typical values; averages can be pulled up by a few very active editors, so check medians and P90 as well.', 'التوزيعات والمدرجات تُظهر التفاوت والقيم المعتادة؛ قد ترفع المتوسطاتَ قلةٌ من المحررين النشطين جدًا، لذا راجع الوسيط والشريحة 90 أيضًا.'),
          T('Each number has a ? icon with a plain-language explanation, formula, margin and status. Bot switch changes all tables and charts.', 'لكل رقم أيقونة ? فيها شرح مبسط وصيغة وهامش وحالة. مفتاح البوتات يغيّر كل الجداول والمخططات.')
        ]
      },
      groups: {
        title: T('How to read the user-groups page', 'كيف تقرأ صفحة مجموعات المستخدمين'),
        intro: T(`This page analyses ${wikiName} contributors by exclusive primary group (highest role) for 2026. ${mode}.`, `تحلل هذه الصفحة مساهمي ${wikiName} حسب المجموعة الأساسية الحصرية (أعلى دور) لعام 2026. ${mode}.`),
        bullets: [
          T('Each account is assigned to exactly one tier — anonymous/temp, new registered, autoconfirmed, editor/extended-confirmed, advanced rights, sysop, high privilege or bot — so group totals add up without double-counting.', 'يُخصص لكل حساب فئة واحدة فقط — مجهول/مؤقت، مسجل جديد، مؤكد تلقائيًا، محرر/مؤكد موسّع، صلاحيات متقدمة، إداري، صلاحيات عليا أو بوت — لذا تُجمع إجماليات المجموعات دون عد مزدوج.'),
          T('Group averages are per user in that group; a small group of very active accounts can have a high average without representing the whole community.', 'متوسطات المجموعات لكل مستخدم في تلك المجموعة؛ المجموعة الصغيرة من الحسابات النشطة جدًا قد تملك متوسطًا مرتفعًا دون تمثيل المجتمع كله.'),
          T('The group chart uses edit shares, while tables show counts, averages and distributions. Use the ? icon on each number for definitions and reference margins.', 'مخطط المجموعات يستخدم حصص التعديلات، بينما الجداول تعرض الأعداد والمتوسطات والتوزيعات. استخدم أيقونة ? لكل رقم للتعريفات والهوامش المرجعية.'),
          T('Group rights differ between wikis (for example editor vs extended-confirmed); the case study harmonises them for fair five-wiki comparison.', 'صلاحيات المجموعات تختلف بين الويكيبيديات (مثل editor وextended-confirmed)؛ وتنسّق دراسة الحالة بينها لمقارنة عادلة بين الويكيبيديات الخمس.')
        ]
      },
      top: {
        title: T('How to read the top-users page', 'كيف تقرأ صفحة أفضل المستخدمين'),
        intro: T(`Leaderboards for ${wikiName}: top users are ranked by edits, new articles, bytes added and active days, for the year or selected month. ${mode}.`, `قوائم المتصدرين في ${wikiName}: يُرتّب المستخدمون حسب التعديلات والمقالات الجديدة والبايتات المضافة وأيام النشاط، للسنة أو للشهر المحدد. ${mode}.`),
        bullets: [
          T('Usernames appear here because these are leaderboards; group pages show only aggregates.', 'تظهر أسماء المستخدمين هنا لأنها قوائم متصدرين؛ أما صفحات المجموعات فتعرض مجاميع فقط.'),
          T('Rankings are descriptive counts, not a measure of editor value or article quality; a very active account can lead by making many small edits.', 'الترتيب أعداد وصفية وليس مقياس قيمة المحرر أو جودة المقالة؛ حساب نشط جدًا قد يتصدر عبر تعديلات صغيرة كثيرة.'),
          T('Toggle bots to see whether automated accounts are included in the list; the ? icon next to each value explains the metric and margin.', 'بدّل البوتات لترى هل الحسابات الآلية مضمّنة في القائمة؛ أيقونة ? بجانب كل قيمة تشرح المقياس والهامش.')
        ]
      },
      blocks: {
        title: T('How to read the block-log page', 'كيف تقرأ صفحة سجل المنع'),
        intro: T(`2026 block-log analytics for ${wikiName}. ${mode}.`, `تحليلات سجل المنع لعام 2026 في ${wikiName}. ${mode}.`),
        bullets: [
          T('A “block action” here means a new block plus a re-block; unblocks, hidden entries and other log events are reported separately so totals do not mix.', '«إجراء المنع» هنا يعني منعًا جديدًا وإعادة منع؛ وتُعرض حالات رفع المنع والمدخلات المخفية والأحداث الأخرى منفصلة حتى لا تختلط الإجماليات.'),
          T('Block actions per 100,000 active users removes wiki size. Raw block counts are not directly comparable between wikis of different size.', 'إجراءات المنع لكل 100 ألف مستخدم نشط تزيل أثر حجم الويكي. الأعداد الخام للمنع غير قابلة للمقارنة المباشرة بين ويكيبيديات مختلفة الحجم.'),
          T('Reason categories are assigned from cleaned free-text summaries with shared keyword rules; they describe documented reasons, not a complete audit of admin reasoning.', 'تُصنّف الأسباب من ملخصات حرة منقّحة بقواعد كلمات مشتركة؛ وهي تصف أسبابًا موثقة وليست تدقيقًا كاملًا لأسباب الإداريين.'),
          T('AI-related blocks are keyword-detected (AI, LLM, ChatGPT, agents, AI-generated content, etc.) and should be read as documented indicators, not true prevalence.', 'المنع المرتبط بالذكاء الاصطناعي يُكتشف بالكلمات المفتاحية (AI، LLM، ChatGPT، وكلاء، محتوى مولّد...) ويجب قراءته كمؤشرات موثقة لا انتشار فعلي.'),
          T('Durations and target types come from parsed log parameters; use the ? icons for each number’s meaning, margin and colour status.', 'المدد وأنواع الأهداف مستخرجة من معاملات السجل؛ استخدم أيقونات ? لمعرفة معنى كل رقم وهامشه وحالته اللونية.')
        ]
      },
      wikis: {
        title: T('How to read the five-wiki hub', 'كيف تقرأ مركز الويكيبيديات الخمس'),
        intro: T('A side-by-side overview of English, Arabic, Italian, Ukrainian and Chinese Wikipedia for 2026, with Arabic Wikipedia as the explicit 1.00× reference.', 'نظرة جنبًا إلى جنب على ويكيبيديا الإنجليزية والعربية والإيطالية والأوكرانية والصينية لعام 2026، مع ويكيبيديا العربية كمرجع 1.00× صريح.'),
        bullets: [
          T('Raw totals reflect wiki size; scale-free measures (per active user, per 100k active users, percentages) are the fair comparison.', 'الأعداد الخام تعكس حجم الويكي؛ المقاييس المستقلة عن الحجم (لكل مستخدم نشط، لكل 100 ألف نشط، النسب) هي المقارنة العادلة.'),
          T('Each ratio compares a wiki with Arabic Wikipedia; 1.00× means equal to Arabic, above 1.00× is higher and below is lower. The ±10% band is a reading aid, not a grade.', 'كل نسبة تقارن ويكيبيديا بويكيبيديا العربية؛ 1.00× تعني مساوية للعربية، وما فوقها أعلى وما تحتها أدنى. نطاق ±10% أداة قراءة لا درجة.'),
          T('Open any wiki’s own site for monthly, daily, group and block-log pages; use the Case Study for full tables and side-by-side lists.', 'افتح موقع أي ويكي لصفحات الأشهر والأيام والمجموعات وسجل المنع؛ واستخدم دراسة الحالة للجداول الكاملة والقوائم جنبًا إلى جنب.'),
          T('All values honor the shared bot switch; click any ? icon for details.', 'جميع القيم تحترم مفتاح البوتات المشترك؛ اضغط أي أيقونة ? للتفاصيل.')
        ]
      },
      'case-study': {
        title: T('How to read this case study', 'كيف تقرأ دراسة الحالة هذه'),
        intro: T('This study compares five Wikipedias in 2026. Part 1 compares all five wikis against Arabic Wikipedia as the 1.00× baseline; Part 2 provides detailed five-wiki tables and side-by-side leaderboards.', 'تقارن هذه الدراسة خمس ويكيبيديات في 2026. يقارن الجزء 1 الويكيبيديات الخمس مقابل ويكيبيديا العربية كمرجع 1.00×؛ ويقدم الجزء 2 جداول تفصيلية وقوائم متصدرين جنبًا إلى جنب للويكيبيديات الخمس.'),
        bullets: [
          T('Start with Part 1: each table has a column for all five wikis and every non-Arabic value shows its ratio to Arabic (1.00×). The ±10% band is a reference margin, not a quality score.', 'ابدأ بالجزء 1: كل جدول فيه عمود للويكيبيديات الخمس وكل قيمة غير عربية تعرض نسبتها إلى العربية (1.00×). نطاق ±10% هامش مرجعي لا درجة جودة.'),
          T('Use the ? icon beside any number for its meaning, how to read it, acceptable margin, formula, caution and status (inside/outside margin, high/elevated).', 'استخدم أيقونة ? بجوار أي رقم لمعرفة معناه وكيف تقرأه والهامش المقبول والصيغة والتنبيه والحالة (داخل/خارج الهامش، مرتفع/مرتفع جدًا).'),
          T('Raw counts are not compared as pass/fail margins because they follow wiki size; read them with per-editor and per-100k rates. Reconciliation differences use ±0.5%; block-log/AI blocks depend on administrator wording.', 'الأعداد الخام لا تقارن كهامش نجاح/رسوب لأنها تتبع حجم الويكي؛ اقرأها مع المعدلات لكل محرر ولكل 100 ألف. فروق المطابقة تستخدم ±0.5%؛ وسجل المنع والذكاء يعتمد على صياغة الإداريين.'),
          T('The header bot switch recomputes all numbers and statuses; use the topbar language switch for the Arabic RTL version.', 'مفتاح البوتات بالأعلى يعيد حساب كل الأرقام والحالات؛ واستخدم مبدّل اللغة بالأعلى للنسخة العربية RTL.')
        ]
      },
      other: {
        title: T('How to read this page', 'كيف تقرأ هذه الصفحة'),
        intro: T(`Helpful context for reading the numbers on this ${wikiName} page. ${mode}.`, `سياق مفيد لقراءة الأرقام في هذه الصفحة الخاصة بـ${wikiName}. ${mode}.`),
        bullets: [
          T('Click or hover the ? icon beside any number for its meaning, how to read it, acceptable margin and status.', 'اضغط أو مرّر على أيقونة ? بجوار أي رقم لمعرفة معناه وكيف تقرأه والهامش المقبول والحالة.'),
          T('Raw totals follow wiki size; compare rates per active user or per 100,000 active users for fair comparisons.', 'الأعداد الخام تتبع حجم الويكي؛ قارن المعدلات لكل مستخدم نشط أو لكل 100 ألف مستخدم نشط لمقارنة عادلة.'),
          T('Use the header switch to include or exclude bots; all numbers update everywhere.', 'استخدم مفتاح الترويسة لتضمين أو استبعاد البوتات؛ تتحدث كل الأرقام في كل مكان.')
        ]
      }
    };
    return guide[type] || guide.other;
  }

  let uxDone = false;
  function injectGlobalUX() {
    if (uxDone) return;
    uxDone = true;
    if (!document.getElementById('skip-to-main')) {
      const skip = document.createElement('a');
      skip.id = 'skip-to-main';
      skip.className = 'skip-link';
      skip.href = '#main';
      skip.textContent = T('Skip to main content', 'تخطَّ إلى المحتوى الرئيسي');
      document.body.insertBefore(skip, document.body.firstChild);
    }
    if (!document.getElementById('backToTop')) {
      const btn = document.createElement('button');
      btn.id = 'backToTop';
      btn.type = 'button';
      btn.setAttribute('aria-label', T('Back to top of page', 'العودة إلى أعلى الصفحة'));
      btn.innerHTML = '<span aria-hidden="true">↑</span><span class="btt-label">' + escapeHtml(T('Top', 'أعلى')) + '</span>';
      document.body.appendChild(btn);
      btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
      const onScroll = () => {
        if (window.scrollY > 420) btn.classList.add('show'); else btn.classList.remove('show');
      };
      window.addEventListener('scroll', onScroll, { passive: true });
      onScroll();
    }
    const main = document.getElementById('main');
    if (main && !main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');
    document.addEventListener('click', (e) => {
      const link = e.target.closest && e.target.closest('a[href="#page-guide-box"], .nav-help');
      if (!link) return;
      const guide = document.getElementById('page-guide-box');
      if (!guide) return;
      e.preventDefault();
      if (guide.classList.contains('pg-collapsed')) {
        guide.classList.remove('pg-collapsed');
        const b = guide.querySelector('.pg-toggle');
        if (b) { b.setAttribute('aria-expanded', 'true'); b.textContent = T('Hide guide', 'إخفاء الدليل'); }
      }
      guide.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  function injectPageGuide() {
    const main = document.getElementById('main') || document.getElementById('app');
    if (!main || document.getElementById('page-guide-box')) return;
    const type = pageType();
    const g = pageGuideContent(type);
    const el = document.createElement('section');
    el.id = 'page-guide-box';
    el.className = 'section page-guide';
    el.innerHTML = `<div class="pg-head"><div><div class="pg-eyebrow">${escapeHtml(T('Page guide', 'دليل الصفحة'))}</div><h2 class="pg-title">${escapeHtml(g.title)}</h2></div><button type="button" class="pg-toggle" aria-expanded="true">${escapeHtml(T('Hide guide', 'إخفاء الدليل'))}</button></div>
      <p class="pg-intro">${escapeHtml(g.intro)}</p>
      <ul class="pg-list">${g.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>`;
    main.insertBefore(el, main.firstChild);
    const btn = el.querySelector('.pg-toggle');
    if (btn) btn.addEventListener('click', () => {
      const hidden = el.classList.toggle('pg-collapsed');
      btn.setAttribute('aria-expanded', hidden ? 'false' : 'true');
      btn.textContent = hidden ? T('Show guide', 'إظهار الدليل') : T('Hide guide', 'إخفاء الدليل');
    });
  }

  let annotating = false;
  function annotateAll() {
    if (!WORLD.ready || annotating) return;
    const main = document.getElementById('main') || document.getElementById('app');
    if (!main) return;
    annotating = true;
    try {
      injectGlobalUX();
      injectPageGuide();
      main.querySelectorAll('.table-wrap').forEach((w) => { if (!w.hasAttribute('tabindex')) { w.setAttribute('tabindex', '0'); w.setAttribute('role', 'region'); w.setAttribute('aria-label', T('Scrollable data table', 'جدول بيانات قابل للتمرير')); } });
      main.querySelectorAll('.stat').forEach(annotateStat);
      main.querySelectorAll('.table-wrap table').forEach(annotateTable);
      main.querySelectorAll('.chart-card').forEach(annotateChartCard);
      document.querySelectorAll('.topnav a.active').forEach((a) => a.setAttribute('aria-current', 'page'));
    } finally {
      annotating = false;
    }
  }

  let scheduled = false;
  function scheduleAnnotate() {
    if (scheduled) return;
    scheduled = true;
    const run = () => { scheduled = false; annotateAll(); };
    if (window.requestAnimationFrame) window.requestAnimationFrame(run); else setTimeout(run, 30);
  }

  document.addEventListener('DOMContentLoaded', () => {
    bindHelpEvents();
    injectGlobalUX();
    const target = document.getElementById('main') || document.getElementById('app') || document.body;
    if (target && window.MutationObserver) {
      const obs = new MutationObserver(() => {
        if (annotating) return;
        scheduleAnnotate();
      });
      obs.observe(target, { childList: true, subtree: true });
    }
    loadWorld().then(() => scheduleAnnotate());
    // observe bot toggle changes; reload reference data after localStorage update
    const cb = document.getElementById('includeBotsToggle');
    if (cb) cb.addEventListener('change', () => {
      includeBots = cb.checked;
      WORLD.ready = false;
      WORLD.current = null; WORLD.ar = null;
      // clear annotations so new numbers explain again
      const main = document.getElementById('main') || document.getElementById('app');
      if (main) {
        main.querySelectorAll('[data-annotated]').forEach((el) => { delete el.dataset.annotated; });
        main.querySelectorAll('.num-help').forEach((el) => el.remove());
        if (popoverEl) { popoverEl.remove(); popoverEl = null; }
        main.querySelectorAll('.num-good,.num-warn,.num-high,.num-neutral,.cell-good,.cell-warn,.cell-high,.cell-neutral,.has-num-help').forEach((el) => el.classList.remove('num-good','num-warn','num-high','num-neutral','cell-good','cell-warn','cell-high','cell-neutral','has-num-help'));
        main.querySelectorAll('.num-main').forEach((el) => { while (el.firstChild) el.parentNode.insertBefore(el.firstChild, el); el.remove(); });
      }
      loadWorld();
    });
    // initial schedule even before data arrives; world load calls annotateAll
    setTimeout(annotateAll, 400);
  });
  // also run if DOM is already loaded when script executes
  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    bindHelpEvents();
    // let main scripts finish rendering then attempt
    setTimeout(() => { if (!WORLD.ready) loadWorld(); else scheduleAnnotate(); }, 300);
  }
})();

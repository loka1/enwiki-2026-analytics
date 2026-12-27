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
    meta: T('Meta-information (count/date/rank): no acceptable margin applies.', 'معلومة وصفية (عدد/تاريخ/ترتيب): لا ينطبق عليها هامش قبول.')
  };

  /* each rule: id, test regex, en/ar name, meaning, short, formula, policy, severity, extract key */
  const RULES = [
    { id: 'reconc', test: /difference|فرق|reconcil|اتساق|monthly sum|sum of monthly/i, en: 'Reconciliation difference', ar: 'فرق المطابقة',
      meaningEn: 'How much a monthly or group sum differs from the annual total.', meaningAr: 'مدى اختلاف مجموع الشهور أو المجموعات عن الإجمالي السنوي.',
      shortEn: 'consistency check', shortAr: 'فحص اتساق', formulaEn: 'sum − annual total', formulaAr: 'المجموع − الإجمالي السنوي', policy: 'reconc', sev: 'reconc' },
    { id: 'aiRate', test: /ai[- ]?related.*(per 100|per 100,?000|100k)|ai.*100k|ذكاء.*100 ألف/i, en: 'AI-related blocks per 100k active users', ar: 'منع الذكاء لكل 100 ألف نشط',
      meaningEn: 'Documented AI-related block actions per 100,000 active article editors.', meaningAr: 'إجراءات المنع الموثقة المرتبطة بالذكاء الاصطناعي لكل 100 ألف محرر نشط.',
      shortEn: 'AI blocks / 100k', shortAr: 'منع ذكاء/100 ألف', formulaEn: 'AI-related blocks ÷ active users × 100,000', formulaAr: 'منع الذكاء ÷ المستخدمون النشطون × 100,000', policy: 'relative', sev: 'aiRate' },
    { id: 'aiBase', test: /ai[- ]?related\s+(block actions?|blocks?)|المنع المرتبط بالذكاء|ai-related blocks$/i, en: 'AI-related block actions', ar: 'إجراءات المنع المرتبط بالذكاء',
      meaningEn: 'Block actions whose free-text summary mentions AI, LLMs, AI agents or AI-generated content.', meaningAr: 'إجراءات منع يذكر ملخصها الحر الذكاء الاصطناعي أو النماذج أو الوكلاء أو المحتوى المولّد.',
      shortEn: 'AI-related blocks', shortAr: 'منع مرتبط بالذكاء', formulaEn: 'count of matched block + reblock events', formulaAr: 'عدد أحداث block + reblock المطابقة', policy: 'relative', sev: 'count' },
    { id: 'blockRate', test: /block actions?.*(per 100|per 100,?000|100k)|block.*100k|إجراءات منع.*100 ألف/i, en: 'Block actions per 100,000 active users', ar: 'إجراءات المنع لكل 100 ألف نشط',
      meaningEn: 'Blocking actions normalised per 100,000 active article editors.', meaningAr: 'إجراءات المنع مطبعة لكل 100 ألف محرر نشط.',
      shortEn: 'block actions / 100k', shortAr: 'منع/100 ألف', formulaEn: 'block + reblock actions ÷ active users × 100,000', formulaAr: 'block + reblock ÷ المستخدمون النشطون × 100,000', policy: 'relative', sev: 'blockRate' },
    { id: 'blockActions', test: /block actions|إجراءات المنع|reblocks?|new blocks?|unblocks?|partial blocks share|largest reason category/i, en: 'Block-log activity', ar: 'نشاط سجل المنع',
      meaningEn: 'Count or share of MediaWiki block-log events in 2026.', meaningAr: 'عدد أو حصة أحداث سجل المنع في ميدياويكي خلال 2026.',
      shortEn: 'block-log event', shortAr: 'حدث منع', formulaEn: 'raw log events (block, reblock, unblock)', formulaAr: 'أحداث السجل الخام (block، reblock، unblock)', policy: 'relative', sev: 'shareOrCount' },
    { id: 'uniqueTargets', test: /unique (blocked )?targets|أهداف.*متميز|unique.*block/i, en: 'Unique blocked targets', ar: 'أهداف منع متميزة',
      meaningEn: 'Distinct accounts/IPs/ranges that received a block.', meaningAr: 'حسابات أو عناوين IP أو نطاقات متميزة تعرضت للمنع.',
      shortEn: 'unique targets', shortAr: 'أهداف متميزة', formulaEn: 'COUNT(DISTINCT target)', formulaAr: 'عدّ الأهداف المتميزة', policy: 'relative', sev: 'count' },
    { id: 'topEditShare', test: /top[- ]?10.*(share|edit)|top 10.*share|حصة أفضل 10/i, en: 'Top-10 editors’ share of edits', ar: 'حصة أفضل 10 محررين من التعديلات',
      meaningEn: 'How concentrated editing is: the share of all edits made by the 10 highest-edit users.', meaningAr: 'مدى تركّز التحرير: حصة جميع التعديلات التي قام بها أعلى 10 مستخدمين.',
      shortEn: 'top-10 concentration', shortAr: 'تركّز أفضل 10', formulaEn: 'top 10 users’ edits ÷ all edits', formulaAr: 'تعديلات أفضل 10 ÷ جميع التعديلات', policy: 'relative', sev: 'share' },
    { id: 'top20Art', test: /top[- ]?20.*article|أفضل 20 مقالة/i, en: 'Top-20 articles’ share of monthly edits', ar: 'حصة أفضل 20 مقالة من تعديلات الشهر',
      meaningEn: 'Average share of monthly edits going to the 20 most-edited articles.', meaningAr: 'متوسط حصة التعديلات الشهرية التي تذهب إلى أكثر 20 مقالة تعديلًا.',
      shortEn: 'top-20 article concentration', shortAr: 'تركّز أفضل 20 مقالة', formulaEn: 'top-20 monthly article edits ÷ monthly edits', formulaAr: 'تعديلات أفضل 20 مقالة ÷ تعديلات الشهر', policy: 'relative', sev: 'share' },
    { id: 'anonShare', test: /anonymous.*share|anonymous \/ temp|مجهول|anonymous\/temp|share of edits.*anonymous/i, en: 'Anonymous/temporary share of edits', ar: 'حصة المجهولين/المؤقتين من التعديلات',
      meaningEn: 'Share of edits made by anonymous IP or temporary accounts.', meaningAr: 'حصة التعديلات التي قامت بها عناوين IP أو حسابات مؤقتة.',
      shortEn: 'anonymous edit share', shortAr: 'حصة المجهولين', formulaEn: 'anonymous/temp group edits ÷ all edits', formulaAr: 'تعديلات المجهولين/المؤقتين ÷ جميع التعديلات', policy: 'relative', sev: 'anonShare' },
    { id: 'botShare', test: /bot share|bots.*share|bot.*edits|حصة البوتات|bot share of edits/i, en: 'Bot share of edits', ar: 'حصة البوتات من التعديلات',
      meaningEn: 'Share of edits made by accounts classified as bots.', meaningAr: 'حصة التعديلات التي قامت بها حسابات مصنفة كبوتات.',
      shortEn: 'bot edit share', shortAr: 'حصة البوتات', formulaEn: 'bot-group edits ÷ all edits', formulaAr: 'تعديلات البوتات ÷ جميع التعديلات', policy: 'relative', sev: 'botShare' },
    { id: 'redirectShare', test: /redirect share|redirect.*share|حصة التحويلات/i, en: 'Redirect share of new pages', ar: 'حصة التحويلات من الصفحات الجديدة',
      meaningEn: 'Share of newly created article-namespace pages that are redirects.', meaningAr: 'حصة الصفحات المنشأة حديثًا في نطاق المقالات التي تكون تحويلات.',
      shortEn: 'redirect share', shortAr: 'حصة التحويلات', formulaEn: 'redirect creations ÷ all new pages', formulaAr: 'إنشاءات التحويلات ÷ جميع الصفحات الجديدة', policy: 'relative', sev: 'share' },
    { id: 'minorShare', test: /minor edit share|minor.*share|حصة التعديلات الطفيفة/i, en: 'Minor edit share', ar: 'حصة التعديلات الطفيفة',
      meaningEn: 'Share of edits marked as minor by their editors.', meaningAr: 'حصة التعديلات التي وُسمت كطفيفة من محرريها.',
      shortEn: 'minor edit share', shortAr: 'حصة التعديلات الطفيفة', formulaEn: 'minor edits ÷ all edits', formulaAr: 'التعديلات الطفيفة ÷ جميع التعديلات', policy: 'relative', sev: 'share' },
    { id: 'gap', test: /creation gap|gap \(|gap \(min\)|median gap|avg gap|p90 gap|فجوة|gap$/i, en: 'Creation gap', ar: 'فجوة الإنشاء',
      meaningEn: 'Minutes between two consecutive new non-redirect articles by the same creator.', meaningAr: 'الدقائق بين مقالتين جديدتين غير تحويلتين متتاليتين للمنشئ نفسه.',
      shortEn: 'minutes between creations', shortAr: 'دقائق بين الإنشاءات', formulaEn: 'median/avg minutes between creations', formulaAr: 'وسيط/متوسط الدقائق بين الإنشاءات', policy: 'relative', sev: 'gap' },
    { id: 'namespace0', test: /namespace 0 edits?|article edits|total edits|^edits$|^edits\b|تعديلات النطاق|تعديلات نطاق|^التعديلات$/i, en: 'Namespace 0 edits', ar: 'تعديلات نطاق المقالات',
      meaningEn: 'Number of revisions made to article pages (namespace 0).', meaningAr: 'عدد المراجعات التي تمت على صفحات المقالات (النطاق 0).',
      shortEn: 'article edits', shortAr: 'تعديلات المقالات', formulaEn: 'count of namespace 0 revisions', formulaAr: 'عدد مراجعات النطاق 0', policy: 'relative', sev: 'count' },
    { id: 'articlesEdited', test: /articles edited|pages edited|avg articles edited|المقالات المعدلة/i, en: 'Articles edited', ar: 'المقالات المعدلة',
      meaningEn: 'Distinct article pages that received at least one edit.', meaningAr: 'صفحات المقالات المتميزة التي تلقت تعديلًا واحدًا على الأقل.',
      shortEn: 'distinct articles edited', shortAr: 'مقالات متميزة معدلة', formulaEn: 'COUNT(DISTINCT namespace 0 pages)', formulaAr: 'عدّ صفحات النطاق 0 المتميزة', policy: 'relative', sev: 'count' },
    { id: 'articlesCreated', test: /articles created|new articles|non[- ]?redirect|avg new[- ]?article size|avg creation size|المقالات الجديدة/i, en: 'New articles created', ar: 'المقالات الجديدة المنشأة',
      meaningEn: 'Non-redirect article pages created for the first time.', meaningAr: 'صفحات مقالات جديدة غير تحويلية أُنشئت لأول مرة.',
      shortEn: 'new non-redirect articles', shortAr: 'مقالات جديدة غير تحويلية', formulaEn: 'revision with parent id 0 and not a redirect', formulaAr: 'مراجعة بمعرّف أب 0 وليست تحويلة', policy: 'relative', sev: 'count' },
    { id: 'newPages', test: /new pages|pages created|creations\b/i, en: 'New pages incl. redirects', ar: 'صفحات جديدة مع التحويلات',
      meaningEn: 'All new article-namespace pages, including redirects.', meaningAr: 'جميع الصفحات الجديدة في نطاق المقالات بما فيها التحويلات.',
      shortEn: 'new pages incl. redirects', shortAr: 'صفحات جديدة', formulaEn: 'all namespace 0 creations', formulaAr: 'جميع إنشاءات النطاق 0', policy: 'relative', sev: 'count' },
    { id: 'activeUsers', test: /active users|active accounts|المستخدمون النشطون/i, en: 'Active users', ar: 'المستخدمون النشطون',
      meaningEn: 'Distinct accounts, IPs or temporary accounts with at least one article edit.', meaningAr: 'حسابات أو عناوين IP أو حسابات مؤقتة متميزة قامت بتعديل مقالة واحد على الأقل.',
      shortEn: 'active editors', shortAr: 'محررون نشطون', formulaEn: 'COUNT(DISTINCT actor) with ≥1 namespace 0 edit', formulaAr: 'عدّ الفاعلين المتميزين بتعديل واحد على الأقل', policy: 'relative', sev: 'count' },
    { id: 'creators', test: /creators|creator/i, en: 'Creators of new articles', ar: 'منشئو المقالات الجديدة',
      meaningEn: 'Users who created at least one new non-redirect article.', meaningAr: 'المستخدمون الذين أنشأوا مقالة جديدة غير تحويلية واحدة على الأقل.',
      shortEn: 'new-article creators', shortAr: 'منشئو مقالات', formulaEn: 'COUNT(DISTINCT creator of new articles)', formulaAr: 'عدّ منشئي المقالات المتميزين', policy: 'relative', sev: 'count' },
    { id: 'bytesAdded', test: /bytes added|total bytes added|bytes added per|بايتات مضافة/i, en: 'Bytes added', ar: 'البايتات المضافة',
      meaningEn: 'Sum of positive byte changes from article edits.', meaningAr: 'مجموع تغيّرات البايتات الموجبة الناتجة عن تعديلات المقالات.',
      shortEn: 'positive bytes added', shortAr: 'بايتات مضافة', formulaEn: 'Σ positive (new_len − old_len)', formulaAr: 'مجموع الفروق الموجبة', policy: 'relative', sev: 'count' },
    { id: 'netBytes', test: /net bytes|net byte|صافي البايتات/i, en: 'Net bytes', ar: 'صافي البايتات',
      meaningEn: 'Sum of all signed byte changes: bytes added minus bytes removed.', meaningAr: 'مجموع جميع تغيّرات البايتات: المضاف ناقص المحذوف.',
      shortEn: 'net byte change', shortAr: 'صافي تغيّر البايتات', formulaEn: 'Σ (new_len − old_len)', formulaAr: 'مجموع الفروق بالإشارة', policy: 'relative', sev: 'count' },
    { id: 'avgSize', test: /avg article size|average article size|mean article length|avg size|avg_revision_size|متوسط طول المقالة/i, en: 'Mean article length', ar: 'متوسط طول المقالة',
      meaningEn: 'Average length of an article page after each edit, in bytes.', meaningAr: 'متوسط طول صفحة المقالة بعد كل تعديل بالبايت.',
      shortEn: 'mean article length', shortAr: 'متوسط طول المقالة', formulaEn: 'Σ revision lengths ÷ edits', formulaAr: 'مجموع أطوال المراجعات ÷ التعديلات', policy: 'relative', sev: 'size' },
    { id: 'avgNewSize', test: /avg new[- ]?article|avg creation size|avg new article|متوسط حجم المقالة الجديدة/i, en: 'Average new-article size', ar: 'متوسط حجم المقالة الجديدة',
      meaningEn: 'Average byte length of newly created non-redirect articles.', meaningAr: 'متوسط طول المقالات الجديدة غير التحويلية بالبايت.',
      shortEn: 'new-article size', shortAr: 'حجم المقالة الجديدة', formulaEn: 'Σ creation lengths ÷ new articles', formulaAr: 'مجموع أطوال المقالات الجديدة ÷ عددها', policy: 'relative', sev: 'size' },
    { id: 'bytesPerEdit', test: /bytes added per edit|avg bytes added per edit|bytes\/edit|bytes added per article|بايتات مضافة لكل تعديل/i, en: 'Bytes added per edit', ar: 'البايتات المضافة لكل تعديل',
      meaningEn: 'Average positive bytes added per article edit.', meaningAr: 'متوسط البايتات الموجبة المضافة لكل تعديل مقالة.',
      shortEn: 'bytes added per edit', shortAr: 'بايتات مضافة/تعديل', formulaEn: 'bytes added ÷ edits', formulaAr: 'البايتات المضافة ÷ التعديلات', policy: 'relative', sev: 'size' },
    { id: 'editsPerUser', test: /avg edits|edits per active user|edits \/ active|edits per user|edits\/user|تعديلات لكل مستخدم/i, en: 'Edits per active user', ar: 'التعديلات لكل مستخدم نشط',
      meaningEn: 'Average number of article edits per active editor.', meaningAr: 'متوسط عدد تعديلات المقالات لكل محرر نشط.',
      shortEn: 'edits per active user', shortAr: 'تعديلات/مستخدم نشط', formulaEn: 'edits ÷ active users', formulaAr: 'التعديلات ÷ المستخدمون النشطون', policy: 'relative', sev: 'rate' },
    { id: 'creationsPerUser', test: /articles created per active|avg articles created|articles created \/ editor|new articles per active|creations per user|مقالات جديدة لكل/i, en: 'New articles per active user', ar: 'المقالات الجديدة لكل مستخدم نشط',
      meaningEn: 'Average number of new non-redirect articles per active editor.', meaningAr: 'متوسط عدد المقالات الجديدة غير التحويلية لكل محرر نشط.',
      shortEn: 'new articles per active user', shortAr: 'مقالات جديدة/نشط', formulaEn: 'new articles ÷ active users', formulaAr: 'المقالات الجديدة ÷ المستخدمون النشطون', policy: 'relative', sev: 'rate' },
    { id: 'bytesPerUser', test: /bytes added per (active )?user|bytes added \/ user|avg bytes added \/ (editor|user)|بايتات مضافة لكل مستخدم/i, en: 'Bytes added per active user', ar: 'البايتات المضافة لكل مستخدم نشط',
      meaningEn: 'Average positive bytes added per active editor.', meaningAr: 'متوسط البايتات الموجبة المضافة لكل محرر نشط.',
      shortEn: 'bytes added per active user', shortAr: 'بايتات/مستخدم نشط', formulaEn: 'bytes added ÷ active users', formulaAr: 'البايتات المضافة ÷ المستخدمون النشطون', policy: 'relative', sev: 'rate' },
    { id: 'activeDays', test: /active days|avg active days|أيام النشاط/i, en: 'Active days', ar: 'أيام النشاط',
      meaningEn: 'Number of distinct UTC days on which the user or group edited articles.', meaningAr: 'عدد أيام UTC المتميزة التي عدّل فيها المستخدم أو المجموعة مقالات.',
      shortEn: 'active days', shortAr: 'أيام نشاط', formulaEn: 'COUNT(DISTINCT UTC date)', formulaAr: 'عدد تواريخ UTC المتميزة', policy: 'relative', sev: 'count' },
    { id: 'activeHours', test: /active hours|avg active hours|ساعات النشاط/i, en: 'Active hours', ar: 'ساعات النشاط',
      meaningEn: 'Distinct UTC date-hour buckets in which article edits happened.', meaningAr: 'خانات ساعة اليوم UTC المتميزة التي حدثت فيها تعديلات مقالات.',
      shortEn: 'active hours', shortAr: 'ساعات نشاط', formulaEn: 'COUNT(DISTINCT date+hour)', formulaAr: 'عدد خانات التاريخ+الساعة المتميزة', policy: 'relative', sev: 'count' },
    { id: 'editsPerDay', test: /edits per active day|edits\/active day|edits\/day|تعديلات\/يوم/i, en: 'Edits per active day', ar: 'تعديلات لكل يوم نشاط',
      meaningEn: 'Average article edits per active UTC day.', meaningAr: 'متوسط تعديلات المقالات لكل يوم نشاط بتوقيت UTC.',
      shortEn: 'edits per active day', shortAr: 'تعديلات/يوم نشط', formulaEn: 'edits ÷ active days', formulaAr: 'التعديلات ÷ أيام النشاط', policy: 'relative', sev: 'rate' },
    { id: 'editsPerHour', test: /edits per active hour|edits\/active hour|edits\/hour|تعديلات\/ساعة/i, en: 'Edits per active hour', ar: 'تعديلات لكل ساعة نشاط',
      meaningEn: 'Average article edits per active UTC hour.', meaningAr: 'متوسط تعديلات المقالات لكل ساعة نشاط بتوقيت UTC.',
      shortEn: 'edits per active hour', shortAr: 'تعديلات/ساعة نشطة', formulaEn: 'edits ÷ active hours', formulaAr: 'التعديلات ÷ ساعات النشاط', policy: 'relative', sev: 'rate' },
    { id: 'topEditor', test: /top editor|top user|most edits|أفضل محرر|أفضل مستخدم/i, en: 'Top-editor value', ar: 'قيمة أفضل محرر',
      meaningEn: 'Value for a single leading user or article; shown for context, not a community average.', meaningAr: 'قيمة لمستخدم أو مقالة متصدرة واحدة؛ تُعرض للسياق وليست متوسط المجتمع.',
      shortEn: 'individual leaderboard value', shortAr: 'قيمة فردية', formulaEn: 'per-user or per-article total', formulaAr: 'إجمالي مستخدم أو مقالة', policy: 'individual', sev: 'neutral' },
    { id: 'topArticle', test: /most-edited|edited articles|top articles|top edited|أكثر المقالات|أكثر 10 مقالات/i, en: 'Most-edited articles', ar: 'أكثر المقالات تعديلًا',
      meaningEn: 'Sum of edits for this article across months when it appeared in the monthly top-20 list.', meaningAr: 'مجموع تعديلات المقالة عبر الأشهر التي ظهرت فيها ضمن قائمة أفضل 20 مقالة شهريًا.',
      shortEn: 'monthly-list edit sum', shortAr: 'مجموع تعديلات القوائم الشهرية', formulaEn: 'Σ monthly top-20 edits (lower bound)', formulaAr: 'مجموع تعديلات القوائم الشهرية (حد أدنى)', policy: 'individual', sev: 'neutral' },
    { id: 'groupsMeta', test: /^groups$|user groups|group tiers|مجموعات المستخدمين/i, en: 'User-group count', ar: 'عدد مجموعات المستخدمين',
      meaningEn: 'Number of exclusive primary contributor tiers compared in the dataset.', meaningAr: 'عدد فئات المساهمين الأساسية الحصرية التي تقارنها البيانات.',
      shortEn: 'number of groups', shortAr: 'عدد المجموعات', formulaEn: 'count of group tiers', formulaAr: 'عدد فئات المجموعات', policy: 'meta', sev: 'meta' },
    { id: 'metaYear', test: /^year$|^month$|days loaded|month-to-date days|latest data|^rank$|^#$/i, en: 'Period / rank label', ar: 'بيان الفترة أو الترتيب',
      meaningEn: 'Calendar/time metadata or rank, not a statistical measure.', meaningAr: 'بيان زمني أو ترتيب، وليس مقياسًا إحصائيًا.',
      shortEn: 'time/rank label', shortAr: 'بيان زمني/ترتيب', formulaEn: '—', formulaAr: '—', policy: 'meta', sev: 'meta' },
    { id: 'nsShare', test: /namespace.*share|share of all revisions|articles.*share of all|نطاق.*حصة/i, en: 'Namespace share of revisions', ar: 'حصة النطاق من المراجعات',
      meaningEn: 'Share of all revisions (all namespaces) that occurred in this namespace.', meaningAr: 'حصة جميع المراجعات في كل النطاقات التي حدثت في هذا النطاق.',
      shortEn: 'namespace share', shortAr: 'حصة النطاق', formulaEn: 'namespace edits ÷ all revision edits', formulaAr: 'تعديلات النطاق ÷ جميع المراجعات', policy: 'relative', sev: 'share' },
    { id: 'ratioMetric', test: /ratio to|vs arabic|relative|compared with|×|نسبة إلى|المرجع العربي/i, en: 'Arabic-baseline ratio', ar: 'النسبة إلى المرجع العربي',
      meaningEn: 'This wiki’s value divided by Arabic Wikipedia’s value; 1.00× means equal to Arabic.', meaningAr: 'قيمة هذا الويكي مقسومة على قيمة ويكيبيديا العربية؛ 1.00× تعني مساويًا للعربية.',
      shortEn: 'ratio to Arabic', shortAr: 'النسبة إلى العربية', formulaEn: 'this wiki ÷ Arabic Wikipedia', formulaAr: 'هذا الويكي ÷ ويكيبيديا العربية', policy: 'relative', sev: 'neutral' },
    { id: 'rankMetric', test: /rank|ترتيب/i, en: 'Rank among five wikis', ar: 'الترتيب بين الويكيبيديات الخمس',
      meaningEn: 'Position among the five wikis on this measure, 1 = highest value.', meaningAr: 'الموضع بين الويكيبيديات الخمس في هذا المقياس، 1 = أعلى قيمة.',
      shortEn: 'rank 1–5', shortAr: 'ترتيب 1–5', formulaEn: 'position by value descending', formulaAr: 'الموضع حسب القيمة تنازليًا', policy: 'meta', sev: 'meta' },
    { id: 'shareGeneric', test: /share|percent|%|حصة|نسبة/i, en: 'Share / percentage', ar: 'حصة / نسبة مئوية',
      meaningEn: 'A percentage of a stated total; read the column or row heading for the exact denominator.', meaningAr: 'نسبة مئوية من إجمالي محدد؛ راجع عنوان العمود أو الصف لمعرفة المقام.',
      shortEn: 'percentage share', shortAr: 'حصة مئوية', formulaEn: 'part ÷ total × 100', formulaAr: 'الجزء ÷ الإجمالي × 100', policy: 'relative', sev: 'share' },
    { id: 'avgGeneric', test: /avg|average|mean|median|p90|متوسط|وسيط/i, en: 'Average / median measure', ar: 'مقياس متوسط / وسيط',
      meaningEn: 'A per-user, per-edit or per-article average for the stated period.', meaningAr: 'متوسط لكل مستخدم أو لكل تعديل أو لكل مقالة للفترة المذكورة.',
      shortEn: 'average measure', shortAr: 'مقياس متوسط', formulaEn: 'total ÷ count', formulaAr: 'الإجمالي ÷ العدد', policy: 'relative', sev: 'rate' },
    { id: 'countGeneric', test: /count|total|users|edits|articles|pages|bytes|targets|events|actions|عدد|إجمالي|مستخدم|مقالات|بايتات/i, en: 'Count for 2026', ar: 'عدد لعام 2026',
      meaningEn: 'A raw count of events, users or pages in the stated period.', meaningAr: 'عدد خام لأحداث أو مستخدمين أو صفحات في الفترة المذكورة.',
      shortEn: 'raw count', shortAr: 'عدد خام', formulaEn: 'direct count', formulaAr: 'عدّ مباشر', policy: 'relative', sev: 'count' }
  ];

  function entryFor(text) {
    const t = String(text || '').replace(/\s+/g, ' ').trim();
    for (const r of RULES) {
      if (r.test.test(t)) return r;
    }
    return null;
  }

  function fallbackEntry(label) {
    const clean = String(label || '').replace(/\s+/g, ' ').trim().slice(0, 80) || T('value', 'قيمة');
    return {
      id: 'generic', en: clean, ar: clean,
      meaningEn: `This value reports “${clean}” for the 2026 snapshot.`,
      meaningAr: `هذه القيمة تعرض «${clean}» للقطة 2026.`,
      shortEn: clean.slice(0, 45), shortAr: clean.slice(0, 45),
      formulaEn: 'as defined in the table or section heading', formulaAr: 'حسب التعريف في عنوان الجدول أو القسم',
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
    rows.push(`<div class="np-row"><div class="np-k">${escapeHtml(T('Acceptable margin', 'الهامش المقبول'))}</div><div class="np-v">${escapeHtml(info.margin || '')}</div></div>`);
    if (info.formula) rows.push(`<div class="np-row"><div class="np-k">${escapeHtml(T('Formula', 'الصيغة'))}</div><div class="np-v"><code>${escapeHtml(info.formula)}</code></div></div>`);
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
      title: shortName(entry), value: rawText, meaning: fullMeaning(entry), margin: marginTextFor(entry),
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
          title: shortName(entry), value: rawText, meaning: fullMeaning(entry), margin: marginTextFor(entry),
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
        title: title || shortName(entry), value: '', meaning: fullMeaning(entry), margin: marginTextFor(entry),
        formula: formulaFor(entry), statusText: T('Applies to every value in this chart', 'ينطبق على كل قيمة في هذا الرسم'), statusCls: 'neutral'
      }, 'num-help-chart');
      titleRow.appendChild(btn);
    }
  }

  let annotating = false;
  function annotateAll() {
    if (!WORLD.ready || annotating) return;
    const main = document.getElementById('main') || document.getElementById('app');
    if (!main) return;
    annotating = true;
    try {
      main.querySelectorAll('.stat').forEach(annotateStat);
      main.querySelectorAll('.table-wrap table').forEach(annotateTable);
      main.querySelectorAll('.chart-card').forEach(annotateChartCard);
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

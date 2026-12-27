#!/usr/bin/env python3
"""Build 2026 block-log analytics datasets for all five wikis.

Reads raw/blocks_<wiki>.tsv for enwiki, arwiki, itwiki, ukwiki, zhwiki,
classifies block reasons/targets/durations in Python, and writes each
site's blocks.json.
"""
import base64
import datetime as dt
import ipaddress
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent
RAW = ROOT / "raw"
YEAR = "2026"
MONTH_LABELS = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
]
WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
TEMP_RE = re.compile(r"^~\d{4}-\d+(?:-\d+)?$")

CATEGORIES = [
    ("safety_legal", "Safety, legal & child protection", "السلامة والقانون وحماية الأطفال", [
        r"\bchild\b", r"\bminor\b", r"\bcsam\b", r"child porn", r"child abuse", r"طفل", r"قاصر", r"أطفال", r"استغلال", r"legal threat", r"تهديد قانوني", r"تهديد بالقتل", r"قتل",
    ]),
    ("harassment", "Harassment, personal attacks & threats", "التحرش والهجوم الشخصي والتهديدات", [
        r"harass", r"personal attack", r"\battack(s|ing)?\b", r"insult", r"abusive", r"\bthreat", r"intimidat", r"bully", r"تحرش", r"تهجم", r"هجوم", r"إهانة", r"شتيمة", r"شتائم", r"سباب", r"قذف", r"تهديد", r"إيذاء", r"عنصر", r"تمييز", r"بذيئة", r"بذاءة", r"نابية",
    ]),
    ("privacy_copyright", "Privacy, defamation, copyright & BLP", "الخصوصية والتشهير وحقوق النشر وسير الأحياء", [
        r"copyright", r"copyvio", r"\bblp\b", r"biographies of living persons", r"living persons", r"defam", r"privacy", r"dox", r"libel", r"حقوق النشر", r"حقوق التأليف", r"انتهاك", r"خصوصية", r"سيرة", r"تشهير", r"نسخ",
    ]),
    ("open_proxy", "Open proxy / VPN / hosting", "بروكسي مفتوح / VPN / استضافة", [
        r"open proxy", r"\bproxy\b", r"\bvpn\b", r"\btor\b", r"webhost", r"hosting", r"datacenter", r"zombie", r"botnet", r"بروكسي", r"وكيل مفتوح", r"استضافة", r"في بي ان", r"شبكة بوت", r"مضيف",
    ]),
    ("sockpuppet", "Sockpuppetry, block evasion & long-term abuse", "دمى جورب وتجاوز المنع وإساءة طويلة الأمد", [
        r"\bsock", r"sockpuppet", r"block evasion", r"\bevasion\b", r"checkuser", r"\bcu\b", r"\blta\b", r"long-term abuse", r"long term abuse", r"meatpuppet", r"دمية", r"دمى", r"جورب", r"تجاوز المنع", r"تخطي المنع", r"تهرب", r"تحايل", r"حساب بديل", r"حسابات بديلة", r"إساءة استخدام", r"إساءة استعمال", r"إساءة استخدام حسابات", r"حسابات متعددة", r"حسابات متعدد", r"تحقق مستخدم", r"تدقيق مستخدم", r"إساءة طويلة", r"\bسوك\b", r"بابيت",
    ]),
    ("spam", "Spam, promotion & advertising", "سبام ودعاية وإعلان", [
        r"\bspam", r"\badvert", r"promot", r"marketing", r"\bseo\b", r"دعاية", r"سبام", r"إعلان", r"ترويج", r"دعائي", r"تسويق", r"إعلاني",
    ]),
    ("username_policy", "Username policy violation", "مخالفة سياسة أسماء المستخدمين", [
        r"username", r"user name", r"inappropriate name", r"unacceptable name", r"disruptive username", r"impersonat", r"uw-uhblock", r"uw-ublock", r"uw-softerblock", r"uw-vaublock", r"اسم المستخدم", r"اسم مستخدم", r"اسم غير", r"اسم مضلل", r"انتحال", r"اسم مسيء", r"اسم مخالف",
    ]),
    ("abuse_filter", "Abuse filter / automated filter blocks", "منع مرشح الإساءة / الفلاتر الآلية", [
        r"abuse filter", r"edit filter", r"filtro anti abusi", r"filtro a punteggio", r"filtro.*abusi",
        r"фільтр зловживань", r"фільтром зловживань", r"фильтр злоупотреблений", r"滥用过滤器", r"防滥用过滤器", r"防濫用過濾器", r"自動過濾器", r"自动过滤器",
    ]),
    ("vandalism", "Vandalism & deliberate damage", "التخريب والإفساد المتعمد", [
        r"vandal", r"vaublock", r"uw-vandal", r"تخريب", r"تخريبي", r"عبث", r"إفساد", r"إتلاف",
    ]),
    ("bot_automation", "Unauthorized bots & automation", "بوتات غير مصرح بها وأتمتة", [
        r"\bbots?\b", r"automated", r"robot", r"script", r"بوت", r"آلي", r"تلقائي", r"أوتوماتيك",
    ]),
    ("arbitration_sanctions", "Arbitration, sanctions & community bans", "التحكيم والعقوبات والحظر المجتمعي", [
        r"arbitration", r"sanction", r"discretionary", r"topic ban", r"community ban", r"global lock", r"global ban", r"foundation ban", r"\bbann(ed|ing)?\b", r"تحكيم", r"جزاء", r"فرض", r"حظر", r"منع مجتمعي", r"قرار مجتمعي", r"حظر عالمي",
    ]),
    ("disruptive_nothere", "Disruptive editing, POV, edit warring & NOTHERE", "التحرير التعطلي ووجهة النظر وحرب التحرير وليس هنا", [
        r"edit war", r"\b3rr\b", r"disrupt", r"nothere", r"not here", r"\bpov\b", r"neutral", r"competence", r"troll", r"tendentious", r"unsourced", r"edit filter", r"anonblock", r"single-purpose", r"غرض وحيد", r"حرب تحرير", r"حرب تحريرية", r"تعطيل", r"معطل", r"ليس هنا", r"غير مؤهل", r"عدم كفاءة", r"وجهة نظر", r"تحيز", r"تسلية",
    ]),
]
CATEGORY_META = {k: (en, ar) for k, en, ar, _ in CATEGORIES}
CATEGORY_META["no_reason"] = ("No reason given", "بدون سبب مذكور")
CATEGORY_META["other"] = ("Other / uncategorized", "أخرى / غير مصنفة")
COMPILED = [(key, [re.compile(p, re.I) for p in pats]) for key, _, _, pats in CATEGORIES]
EXTRA_CATEGORY_PATTERNS = {
    "safety_legal": [
        r"minoren|minore|bambin|tutela dei minori|abuso su minori|legale|minaccia legale",
        r"неповнолітн|дитин|загроз|погроз|правов",
        r"未成年|儿童|兒童|法律|威胁|威脅",
    ],
    "harassment": [
        r"molest|insult|minacc|aggression|persecuz|bullismo",
        r"цькуван|образ|погроз|переслідуван|харасмент",
        r"骚扰|騷擾|侮辱|攻击|攻擊|威胁|威脅|霸凌",
    ],
    "privacy_copyright": [
        r"copyright|violazione|diritti d.autore|biografia|diffamaz|privacy",
        r"авторськ|порушення авторських|приватн|біограф|наклеп",
        r"版权|版權|侵权|侵權|隐私|隱私|诽谤|誹謗|传记|傳記",
    ],
    "open_proxy": [
        r"proxy|vpn|hosting|server|datacenter|tor",
        r"проксі|vpn|хостинг|сервер|дата-центр",
        r"代理|开放代理|開放代理|vpn|主机|主機|数据中心|數據中心",
    ],
    "sockpuppet": [
        r"sock|fantoccio|evasione|blocco|utente multiplo|checkuser|cu\b|lta",
        r"ляльк|обхід|обход|блокуван|кілька облікових|checkuser|ляльков",
        r"傀儡|绕过|繞過|滥用|濫用|多个账户|多個帳戶|checkuser",
    ],
    "spam": [
        r"spam|promoz|pubblicit|marketing|seo|annunci",
        r"спам|реклам|просуван|маркетинг|seo",
        r"spam|广告|廣告|宣传|宣傳|推广|推廣|营销|營銷|垃圾",
    ],
    "username_policy": [
        r"nome utente|nome inappropriato|nome utente inappropriato|imperson",
        r"ім.?я користувача|неприйнятне|недопустиме|імені|образлив",
        r"用户名|用戶名|不当|不當|冒充|违反|違反",
    ],
    "vandalism": [
        r"vandal|distruz|manomission|danneggiament|edit war",
        r"вандал|пошкодж|наруг|знущан",
        r"破坏|破壞|故意破坏|惡意|恶意",
    ],
    "bot_automation": [
        r"bot|automat|script|robot|non autorizzato",
        r"бот|автомат|скрипт|робот|несанкціонован",
        r"机器人|機器人|自動|自动|脚本|腳本|程序",
    ],
    "arbitration_sanctions": [
        r"arbitration|sanzion|divieto|bando|community ban|global",
        r"арбітраж|санкц|заборон|бан|блокуван",
        r"仲裁|制裁|封禁|禁制|社区|社區|基金會",
    ],
    "disruptive_nothere": [
        r"guerra di modifiche|edit war|disturbo|pov|non qui|competenza|troll|fonti",
        r"війна редагувань|перешкод|не тут|компетент|трол|джерел|pov",
        r"编辑战|編輯戰|扰乱|擾亂|破坏性|破壞性|未提供来源|未提供來源|观点|觀點|能力| Troll",
    ],
}
COMPILED = [(key, [re.compile(p, re.I) for p in (pats + EXTRA_CATEGORY_PATTERNS.get(key, []))]) for key, _, _, pats in CATEGORIES]



AI_PATTERNS = [
    r"(?<![A-Za-z])AI(?![A-Za-z])",
    r"(?i)artificial intelligence|intelligenza artificiale|штучний інтелект|штучний iнтелект|人工智能",
    r"(?i)chat\s*gpt|chatgpt|openai",
    r"(?i)\bllm(s)?\b|large language model|modello linguistico|мовна модель|大模型|语言模型|語言模型",
    r"(?i)ai[- ]?generated|ai[- ]?agent|ai[- ]?powered|ai slop|ai spambot|generato da ai|ші-генерован|згенерован[а-яіїєґ]*",
    r"(?i)chatbot|gemini|copilot|claude|autonomous|chatbot|агент|智能体|智能體",
    r"ذكاء\s*اصطناعي|الذكاء\s*الاصطناعي|شات\s*جي\s*بي\s*تي|تشات\s*جي\s*بي\s*تي|مولد(ة)?\s*(بـ|ب)?الذكاء|توليد\s*مقالات|محتوى\s*مولد|مقالات\s*مولدة|مولد\s*باستخدام|شات جي بي تي|تشات جي بي تي",
]
AI_PATTERNS = [re.compile(p) for p in AI_PATTERNS]
AI_CATEGORY_META = [
    ("ai_spam", "AI spam, slop & promotional abuse", "سبام ومحتوى ذكاء اصطناعي ودعائي"),
    ("ai_sockpuppet", "AI-assisted sockpuppetry & evasion", "دمى جورب/تجاوز منع بمساعدة الذكاء الاصطناعي"),
    ("ai_agent_bot", "AI agents & unauthorized automation", "وكلاء ذكاء اصطناعي وأتمتة غير مصرح بها"),
    ("ai_generated_content", "AI-generated content & article creation", "محتوى ومقالات مولدة بالذكاء الاصطناعي"),
    ("ai_llm_misuse", "LLM misuse / AI noticeboard cases", "إساءة استخدام النماذج اللغوية الكبيرة/قضايا لوحة الذكاء الاصطناعي"),
    ("ai_other", "Other AI-related block reasons", "أسباب أخرى متعلقة بالذكاء الاصطناعي"),
]
AI_CATEGORY_DICT = {k: (en, ar) for k, en, ar in AI_CATEGORY_META}


def is_ai_related(raw):
    return any(p.search(raw or "") for p in AI_PATTERNS)


def classify_ai(raw):
    raw_l = (raw or "").lower()
    blob = raw_l + " " + norm_arabic(raw_l)
    if not is_ai_related(raw):
        return None
    if re.search(r"spam|promo|advert|slop|link spam|pubblicit|реклам|спам|广告|廣告|宣传|宣傳|推广|垃圾|دعاية|سبام|إعلان|ترويج", blob):
        return "ai_spam"
    if re.search(r"sock|evasion|multiple accounts|checkuser|\bcu\b|fantoccio|evasione|ляльк|обхід|обход|傀儡|绕过|繞過|滥用|濫用|دمية|جورب|تجاوز المنع|تخطي المنع|حسابات", blob):
        return "ai_sockpuppet"
    if re.search(r"agent|chatgpt|openai|chatbot|gemini|copilot|claude|autonomous|bot script|агент|чат-бот|智能体|智能體|聊天机器人|聊天機器人|أتمتة|وكيل|شات", blob):
        return "ai_agent_bot"
    if re.search(r"generat|modello linguistico|intelligenza artificiale|згенерован|створен|生成|自动生成|自動生成|مولد|توليد|مقالات مولدة|إنشاء مقالات", blob):
        return "ai_generated_content"
    if re.search(r"\bllm|large language model|ai noticeboard|intelligenza artificiale|мовна модель|大模型|语言模型|語言模型|人工智能|نماذج لغوية|ذكاء اصطناعي|الذكاء الاصطناعي", blob):
        return "ai_llm_misuse"
    return "ai_other"


def norm_arabic(s):
    s = s.replace("أ", "ا").replace("إ", "ا").replace("آ", "ا").replace("ى", "ي").replace("ة", "ه")
    s = re.sub(r"[\u064B-\u065F\u0670]", "", s)
    return s


def clean_reason(raw):
    text = raw or ""
    text = re.sub(r"<!--.*?-->", " ", text, flags=re.S)
    text = re.sub(r"\[\[[^\]|]+\|([^\]]+)\]\]", r"\1", text)
    text = re.sub(r"\[\[([^\]]+)\]\]", r"\1", text)
    text = re.sub(r"\{\{[^{}]*\}\}", " ", text)
    text = re.sub(r"https?://\S+", " ", text)
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"'{2,}", "", text)
    text = re.sub(r"\s+", " ", text).strip(" .,;:-\t")
    if not text:
        fallback = re.sub(r"\s+", " ", raw or "").strip()
        text = fallback if fallback else ""
    return text[:260]


def classify_reason(raw):
    raw = raw or ""
    cleaned = clean_reason(raw)
    if not cleaned:
        return "no_reason"
    raw_l = (raw + " " + cleaned).lower()
    blob = raw_l + " " + norm_arabic(raw_l)
    for key, patterns in COMPILED:
        for p in patterns:
            if p.search(blob):
                return key
    return "other"


def classify_target(title):
    t = (title or "").strip()
    if not t:
        return "unknown"
    if TEMP_RE.match(t):
        return "temporary_account"
    if "/" in t:
        try:
            ipaddress.ip_network(t, strict=False)
            return "ip_range"
        except Exception:
            pass
    try:
        ipaddress.ip_address(t)
        return "ip_address"
    except Exception:
        pass
    return "registered_account"


def parse_params(params):
    text = params or ""
    if 'sitewide";b:1' in text:
        scope = "sitewide"
    elif 'sitewide";b:0' in text:
        scope = "partial"
    else:
        scope = "unknown"
    dur = None
    m = re.search(r'::duration";s:\d+:"([^"]*)"', text)
    if m:
        dur = m.group(1)
    bucket = "unknown"
    if dur is not None:
        d = dur.strip().lower()
        if "inf" in d or "indef" in d:
            bucket = "indefinite"
        else:
            mm = re.search(r"(\d+(?:\.\d+)?)\s*(year|month|week|day|hour|minute|second|anno|anni|mese|mesi|settimana|settimane|giorno|giorni|ora|ore|minuto|minuti|рік|роки|місяць|місяці|тиждень|тижні|день|дні|година|години|хвилина|хвилини|سنة|شهر|أسبوع|يوم|ساعة|دقيقة)", d)
            if mm:
                n = float(mm.group(1))
                unit = mm.group(2)
                mult = {
                    "year": 8760, "month": 720, "week": 168, "day": 24, "hour": 1, "minute": 1 / 60, "second": 1 / 3600,
                    "anno": 8760, "anni": 8760, "mese": 720, "mesi": 720, "settimana": 168, "settimane": 168, "giorno": 24, "giorni": 24, "ora": 1, "ore": 1, "minuto": 1 / 60, "minuti": 1 / 60,
                    "рік": 8760, "роки": 8760, "місяць": 720, "місяці": 720, "тиждень": 168, "тижні": 168, "день": 24, "дні": 24, "година": 1, "години": 1, "хвилина": 1 / 60, "хвилини": 1 / 60,
                    "سنة": 8760, "شهر": 720, "أسبوع": 168, "يوم": 24, "ساعة": 1, "دقيقة": 1 / 60,
                }.get(unit, 1)
                hours = n * mult
                if hours <= 24:
                    bucket = "up_to_1_day"
                elif hours <= 168:
                    bucket = "2_to_7_days"
                elif hours <= 744:
                    bucket = "8_to_31_days"
                elif hours <= 8760:
                    bucket = "32_to_365_days"
                else:
                    bucket = "over_1_year"
            elif d in ("infinite", "infinity", "indefinite"):
                bucket = "indefinite"
            else:
                bucket = "unknown"
    flags = []
    mf = re.search(r'::flags";s:\d+:"([^"]*)"', text)
    if mf and mf.group(1):
        flags = [x.strip() for x in mf.group(1).split(",") if x.strip()]
    return scope, bucket, flags


def b64_to_text(v):
    v = (v or "").strip()
    if not v:
        return ""
    # The sql CLI escapes line breaks inside TO_BASE64 output as literal "\n".
    v = v.replace("\\n", "").replace("\\r", "")
    try:
        return base64.b64decode(v).decode("utf-8", "replace")
    except Exception:
        return ""


def week_info(d):
    iso = d.isocalendar()
    year, week, _ = iso
    monday = d - dt.timedelta(days=d.weekday())
    sunday = monday + dt.timedelta(days=6)
    return f"{year}-W{week:02d}", year, week, monday.isoformat(), sunday.isoformat()


def build_wiki(wiki, wiki_name, end_date=None):
    path = RAW / f"blocks_{wiki}.tsv"
    if not path.exists():
        raise SystemExit(f"Missing {path}; run fetch_blocks.py first")
    actions = Counter()
    total_events = 0
    month_new = Counter(); month_reblock = Counter(); month_unblock = Counter()
    week_new = defaultdict(int); week_reblock = defaultdict(int); week_unblock = defaultdict(int)
    day_new = Counter(); day_unblock = Counter()
    weekday_counts = defaultdict(Counter)
    hourly_counts = defaultdict(Counter)
    category_counts = Counter()
    category_month = defaultdict(Counter)
    raw_reason_counts = Counter()
    raw_reason_category = {}
    unblock_raw = Counter()
    target_counts = Counter()
    target_month = defaultdict(Counter)
    duration_counts = Counter()
    scope_counts = Counter()
    flags_counts = Counter()
    unique_block_targets = set()
    unique_new_targets = set()
    ai_counts = Counter()
    ai_month = Counter()
    ai_week = Counter()
    ai_raw = Counter()
    ai_target_counts = Counter()
    ai_actions = Counter()
    dates_seen = set()
    week_keys = {}

    with path.open(encoding="utf-8", errors="replace") as f:
        for line in f:
            p = line.rstrip("\n").split("\t")
            if len(p) < 6:
                continue
            try:
                log_id, ts14, action, title_b64, comment_b64, params_b64 = p[:6]
                ts = dt.datetime.strptime(ts14[:14], "%Y%m%d%H%M%S").replace(tzinfo=dt.timezone.utc)
            except Exception:
                continue
            total_events += 1
            action = (action or "").strip()
            title = b64_to_text(title_b64)
            comment = b64_to_text(comment_b64)
            params = b64_to_text(params_b64)
            act_key = action if action in ("block", "reblock", "unblock") else "other"
            actions[act_key] += 1
            ym = ts.strftime("%Y-%m")
            d = ts.date()
            dates_seen.add(d)
            wk, iso_year, iso_week, wstart, wend = week_info(d)
            week_keys[wk] = {"week": wk, "iso_year": iso_year, "iso_week": iso_week, "week_start": wstart, "week_end": wend}
            if act_key == "block":
                month_new[ym] += 1; week_new[wk] += 1; day_new[d.isoformat()] += 1
                weekday_counts[d.weekday()]["new_blocks"] += 1; weekday_counts[d.weekday()]["block_actions"] += 1
                hourly_counts[ts.hour]["new_blocks"] += 1; hourly_counts[ts.hour]["block_actions"] += 1
            elif act_key == "reblock":
                month_reblock[ym] += 1; week_reblock[wk] += 1
                weekday_counts[d.weekday()]["reblocks"] += 1; weekday_counts[d.weekday()]["block_actions"] += 1
                hourly_counts[ts.hour]["reblocks"] += 1; hourly_counts[ts.hour]["block_actions"] += 1
            elif act_key == "unblock":
                month_unblock[ym] += 1; week_unblock[wk] += 1; day_unblock[d.isoformat()] += 1
                weekday_counts[d.weekday()]["unblocks"] += 1
                hourly_counts[ts.hour]["unblocks"] += 1
                unblock_raw[clean_reason(comment) or "(no reason given)"] += 1
            else:
                weekday_counts[d.weekday()]["other"] += 1
                hourly_counts[ts.hour]["other"] += 1

            if act_key in ("block", "reblock"):
                if title:
                    unique_block_targets.add(title)
                if act_key == "block" and title:
                    unique_new_targets.add(title)
                cat = classify_reason(comment)
                category_counts[cat] += 1
                category_month[cat][ym] += 1
                raw_reason_counts[clean_reason(comment) or "(no reason given)"] += 1
                if raw_reason_counts:
                    raw_reason_category.setdefault(clean_reason(comment) or "(no reason given)", cat)
                tt = classify_target(title)
                target_counts[tt] += 1
                target_month[tt][ym] += 1
                ai_cat = classify_ai(comment)
                if ai_cat:
                    ai_counts[ai_cat] += 1
                    ai_month[ym] += 1
                    ai_week[wk] += 1
                    ai_target_counts[tt] += 1
                    ai_actions[act_key] += 1
                    ai_raw[clean_reason(comment) or "(no reason given)"] += 1
                scope, dbucket, flags = parse_params(params)
                scope_counts[scope] += 1
                duration_counts[dbucket] += 1
                for fl in flags:
                    flags_counts[fl] += 1

    months = [f"2026-{m:02d}" for m in range(1, 13)]
    monthly = []
    for i, ym in enumerate(months):
        monthly.append({
            "month": ym,
            "label": f"{MONTH_LABELS[i]} 2026",
            "new_blocks": month_new[ym],
            "reblocks": month_reblock[ym],
            "unblocks": month_unblock[ym],
            "block_actions": month_new[ym] + month_reblock[ym],
            "ai_blocks": ai_month[ym],
        })
    # ISO weeks present in 2026 dates (W01..W52)
    weeks = sorted(week_keys.values(), key=lambda x: (x["iso_year"], x["iso_week"]))
    weekly = []
    for w in weeks:
        wk = w["week"]
        weekly.append({
            **w,
            "new_blocks": week_new[wk],
            "reblocks": week_reblock[wk],
            "unblocks": week_unblock[wk],
            "block_actions": week_new[wk] + week_reblock[wk],
            "ai_blocks": ai_week[wk],
        })
    # ensure contiguous rows for all loaded days in 2026-01-01..latest
    start = dt.date(2026, 1, 1)
    last = dt.date.fromisoformat(end_date) if end_date else (max(dates_seen) if dates_seen else dt.date(2026, 12, 27))
    all_days = []
    cur = start
    while cur <= last:
        ds = cur.isoformat()
        all_days.append({"date": ds, "new_blocks": day_new[ds], "unblocks": day_unblock[ds]})
        cur += dt.timedelta(days=1)
    block_actions = sum(category_counts.values())
    new_blocks = actions["block"]
    reblocks = actions["reblock"]
    unblocks = actions["unblock"]
    block_total = new_blocks + reblocks
    categories = []
    for key in [c[0] for c in CATEGORIES] + ["no_reason", "other"]:
        count = category_counts.get(key, 0)
        if count == 0 and key not in ("no_reason", "other"):
            continue
        en, ar = CATEGORY_META[key]
        categories.append({
            "key": key,
            "label": en,
            "label_ar": ar,
            "count": count,
            "share": round(count / block_actions, 6) if block_actions else 0,
            "monthly": [category_month[key][ym] for ym in months],
        })
    categories.sort(key=lambda x: (-x["count"], x["key"]))
    target_defs = [
        ("registered_account", "Registered accounts", "حسابات مسجلة"),
        ("temporary_account", "Temporary accounts", "حسابات مؤقتة"),
        ("ip_address", "IP addresses", "عناوين IP"),
        ("ip_range", "IP ranges", "نطاقات IP"),
        ("unknown", "Unknown / hidden", "غير معروف / مخفي"),
    ]
    target_types = []
    for key, en, ar in target_defs:
        c = target_counts.get(key, 0)
        target_types.append({"key": key, "label": en, "label_ar": ar, "count": c, "share": round(c / block_actions, 6) if block_actions else 0, "monthly": [target_month[key][ym] for ym in months]})
    duration_defs = [
        ("indefinite", "Indefinite", "غير محدد المدة"),
        ("up_to_1_day", "≤ 1 day", "≤ يوم واحد"),
        ("2_to_7_days", "2–7 days", "2–7 أيام"),
        ("8_to_31_days", "8–31 days", "8–31 يومًا"),
        ("32_to_365_days", "32–365 days", "32–365 يومًا"),
        ("over_1_year", "> 1 year", "> سنة"),
        ("unknown", "Unknown / not parsed", "غير معروف / لم يُحلل"),
    ]
    durations = []
    for key, en, ar in duration_defs:
        c = duration_counts.get(key, 0)
        durations.append({"key": key, "label": en, "label_ar": ar, "count": c, "share": round(c / block_actions, 6) if block_actions else 0})
    top_raw = [{"reason": r, "count": c, "share": round(c / block_actions, 6) if block_actions else 0, "category": raw_reason_category.get(r, "other")} for r, c in raw_reason_counts.most_common(25)]
    top_unblock = [{"reason": r, "count": c} for r, c in unblock_raw.most_common(12)]
    summary = {
        "year": YEAR,
        "total_events": total_events,
        "new_blocks": new_blocks,
        "reblocks": reblocks,
        "unblocks": unblocks,
        "other_actions": actions["other"],
        "block_actions": block_total,
        "unique_block_targets": len(unique_block_targets),
        "unique_new_block_targets": len(unique_new_targets),
        "block_actions_per_day": round(block_total / max(1, len(all_days)), 2),
        "reblocks_per_new_block": round(reblocks / new_blocks, 4) if new_blocks else 0,
        "unblocks_per_new_block": round(unblocks / new_blocks, 4) if new_blocks else 0,
        "sitewide_blocks": scope_counts.get("sitewide", 0),
        "partial_blocks": scope_counts.get("partial", 0),
        "unknown_scope_blocks": scope_counts.get("unknown", 0),
        "indefinite_blocks": duration_counts.get("indefinite", 0),
        "temporary_blocks": block_actions - duration_counts.get("indefinite", 0) - duration_counts.get("unknown", 0),
        "days_covered": len(all_days),
        "first_date": all_days[0]["date"] if all_days else "",
        "last_date": all_days[-1]["date"] if all_days else "",
        "top_category": categories[0]["key"] if categories else "",
    }
    return {
        "meta": {
            "wiki": wiki,
            "wiki_name": wiki_name,
            "year": YEAR,
            "generated_at": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "source": "Toolforge analytics replica logging + comment tables via lokasbot",
            "scope": "MediaWiki block log events with log_type='block' in 2026 UTC; block_actions = block + reblock",
            "first_date": summary["first_date"],
            "last_date": summary["last_date"],
        },
        "summary": summary,
        "actions": {"block": actions["block"], "reblock": actions["reblock"], "unblock": actions["unblock"], "other": actions["other"]},
        "monthly": monthly,
        "weekly": weekly,
        "daily": all_days,
        "weekday": [{"weekday": i, "label": WEEKDAYS[i], "new_blocks": weekday_counts[i]["new_blocks"], "reblocks": weekday_counts[i]["reblocks"], "unblocks": weekday_counts[i]["unblocks"], "block_actions": weekday_counts[i]["block_actions"]} for i in range(7)],
        "hourly": [{"hour": h, "new_blocks": hourly_counts[h]["new_blocks"], "reblocks": hourly_counts[h]["reblocks"], "unblocks": hourly_counts[h]["unblocks"], "block_actions": hourly_counts[h]["block_actions"]} for h in range(24)],
        "reasons": {"categories": categories, "top_raw": top_raw, "top_unblock_raw": top_unblock},
        "target_types": target_types,
        "durations": durations,
        "scope": {"sitewide": scope_counts.get("sitewide", 0), "partial": scope_counts.get("partial", 0), "unknown": scope_counts.get("unknown", 0)},
        "flags": [{"flag": k, "count": v, "share": round(v / block_actions, 6) if block_actions else 0} for k, v in flags_counts.most_common()],
        "ai": {
            "count": sum(ai_counts.values()),
            "share_of_block_actions": round(sum(ai_counts.values()) / block_actions, 6) if block_actions else 0,
            "actions": {"block": ai_actions.get("block", 0), "reblock": ai_actions.get("reblock", 0)},
            "categories": [
                {"key": k, "label": en, "label_ar": ar, "count": ai_counts.get(k, 0), "share": round(ai_counts.get(k, 0) / sum(ai_counts.values()), 6) if sum(ai_counts.values()) else 0}
                for k, en, ar in AI_CATEGORY_META if ai_counts.get(k, 0) > 0
            ],
            "target_types": [
                {"key": k, "label": en, "label_ar": ar, "count": ai_target_counts.get(k, 0), "share": round(ai_target_counts.get(k, 0) / sum(ai_counts.values()), 6) if sum(ai_counts.values()) else 0}
                for k, en, ar in [
                    ("registered_account", "Registered accounts", "حسابات مسجلة"),
                    ("temporary_account", "Temporary accounts", "حسابات مؤقتة"),
                    ("ip_address", "IP addresses", "عناوين IP"),
                    ("ip_range", "IP ranges", "نطاقات IP"),
                    ("unknown", "Unknown / hidden", "غير معروف / مخفي"),
                ] if ai_target_counts.get(k, 0) > 0
            ],
            "top_raw": [{"reason": r, "count": c, "share": round(c / sum(ai_counts.values()), 6) if sum(ai_counts.values()) else 0, "category": classify_ai(r)} for r, c in ai_raw.most_common(20)],
            "monthly": [{"month": ym, "label": f"{MONTH_LABELS[i]} 2026", "count": ai_month[ym]} for i, ym in enumerate(months)],
        },
    }


def main():
    specs = [
        ("enwiki", "English Wikipedia", ROOT / "data-nobot.json", ROOT / "blocks.json"),
        ("arwiki", "Arabic Wikipedia", ROOT / "arwiki" / "data-nobot.json", ROOT / "arwiki" / "blocks.json"),
        ("itwiki", "Italian Wikipedia", ROOT / "itwiki" / "data-nobot.json", ROOT / "itwiki" / "blocks.json"),
        ("ukwiki", "Ukrainian Wikipedia", ROOT / "ukwiki" / "data-nobot.json", ROOT / "ukwiki" / "blocks.json"),
        ("zhwiki", "Chinese Wikipedia", ROOT / "zhwiki" / "data-nobot.json", ROOT / "zhwiki" / "blocks.json"),
    ]
    only = set(sys.argv[1:]) if len(sys.argv) > 1 else None
    for wiki, name, data_path, out_path in specs:
        if only and wiki not in only:
            continue
        latest = None
        try:
            latest = json.loads(data_path.read_text(encoding="utf-8"))["meta"]["latest_date"]
        except Exception:
            latest = None
        out = build_wiki(wiki, name, latest)
        out_path.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        print(f"wrote {out_path.relative_to(ROOT)} ({len(out['monthly'])} months, {len(out['weekly'])} weeks, {out['summary']['block_actions']} block actions, AI {out['ai']['count']})")
        print("  categories:", [(c["key"], c["count"], round(c["share"] * 100, 1)) for c in out["reasons"]["categories"][:8]])
        print("  targets:", [(t["key"], t["count"], round(t["share"] * 100, 1)) for t in out["target_types"]])
        print("  top raw:", out["reasons"]["top_raw"][:3])


if __name__ == "__main__":
    main()

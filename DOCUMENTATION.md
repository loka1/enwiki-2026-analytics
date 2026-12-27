# Documentation — Five-Wiki 2026 Analytics (root = English Wikipedia + shared tooling)

## 1. Goal and scope

Static analytics suite for **five Wikipedia projects — English (root `/`), Arabic (`/arwiki/`), Italian (`/itwiki/`), Ukrainian (`/ukwiki/`) and Chinese (`/zhwiki/`)** — covering the **2026 full year** through the latest available replica revision (`2026-12-27` in this build). All five sites share the dark theme, layout, page structure, client renderer conventions, header **🌐 Wikis** switcher and bot toggle. A cross-wiki hub at `wikis.html` compares all five; the case study at `case-study.html` (English) and `arwiki/case-study.html` (Arabic RTL) is redesigned around all five wikis with **Arabic Wikipedia as the explicit 1.00× baseline**: **Part 1** has 6 thematic five-wiki sections plus orientation, and **Part 2** has 27 detailed five-wiki tables and side-by-side lists where every data table has a column for all five wikis and Arabic Wikipedia as the 1.00× baseline. The shared `five-wiki-case.js` and `five-wiki-case-part2.js` modules render the hero, TOC, abstract, guide, methodology, Part 1 and Part 2 in both languages.

Each project has its own directory with its own `fetch_data.py`, `build_data.py`, `generate_pages.py`, `app.js`, `style.css`, `data.json`, `data-nobot.json`, `blocks.json`, `README.md` and `DOCUMENTATION.md` (root handles English Wikipedia and the shared block-log/hub/case-study tooling).

- **Core scope:** namespace 0 (articles) only.
- **Timezone:** UTC for dates, hours, sessions/gaps and day boundaries.
- **Other namespaces:** reported separately in the namespace breakdown section only; they do not enter core statistics.
- **UI language:** English.
- **User groups:** mutually exclusive primary tiers (highest role) to prevent double counting.
- **Bot toggle:** header switch **Include bots** (default OFF) switches every page between `data-nobot.json` (bot-excluded) and `data.json` (all accounts).
- **Block log analytics:** all five wikis have a `blocks.html` generated from `fetch_blocks.py` + `build_blocks.py` (`raw/blocks_<wiki>.tsv` → `<wiki>/blocks.json`; root `blocks.json` for enwiki) and rendered by the shared `blocks.js`. They include new blocks, reblocks and unblocks; monthly, ISO-week, weekday and UTC-hour distributions; primary reason categories; top cleaned block summaries; target types (registered/temporary/IP/range); duration buckets; sitewide vs partial scope; unblocks; and a dedicated AI-related block section (LLM misuse, AI agents, AI spam, AI-generated content) using transparent keyword rules. The cross-wiki case study includes five-wiki block sections in both parts (`five-wiki-blocks`, `blocks`, `ai-blocks`) with one column per wiki and Arabic as the baseline. Reason/AI keyword patterns cover English, Arabic, Italian, Ukrainian and Chinese.
- **Cross-wiki case study (redesigned, 36 sections):** `case-study.html` (English default) and `arwiki/case-study.html` (Arabic RTL) are powered by shared `five-wiki-case.js` and `five-wiki-case-part2.js` modules. **Part 1** (9 sections) compares English, Arabic, Italian, Ukrainian and Chinese Wikipedia with **Arabic Wikipedia fixed as the 1.00× baseline**: hero with five wiki cards, two-part TOC, five-wiki abstract/guide/methodology, master comparison, content footprint & creation dynamics, community composition & participation, time/seasonality/rhythm, a 16-metric scorecard & rankings, and moderation/block logs/AI-related blocks. **Part 2** (27 sections) provides detailed **five-wiki tables and side-by-side lists where every data table has a column for all five wikis** (Arabic marked as baseline): raw totals, scaling to Arabic’s user base, intensity, content size, creation dynamics, groups, monthly table and seasonality, weekday/UTC rhythm, concentration, top-10 editors, top-10 creators, monthly leaders, top articles, group distributions, participation levels, monthly correlations, namespaces, a full 22-measure scorecard with Arabic rank, bot sensitivity (all vs bots-excluded datasets), detailed block logs, AI-related blocks, FAQ, reconciliation checks, limitations, conclusion, page links and appendix. Both pages honor the header bot toggle and recompute all charts client-side from the ten editing datasets and five block datasets; a topbar **English / العربية** switch links the two language versions. All five sites’ headers use clear self-explanatory navigation labels (Overview, Year 2026, User groups, Block log, Top editors, Compare wikis, 5-wiki hub, Switch wiki, bot switch).
- **Top user leaderboards:** separate HTML pages per month (and one yearly page), as requested. Group pages show averages/distributions, not user profiles.
- **Five-wiki hub:** `wikis.html` + `wikis.js` load all ten editing datasets and five block datasets, compare headline raw and scale-free metrics, seasonality and block/AI rates, and link to each project site.

## 2. Data source

- Tool: `lokasbot` on Toolforge.
- Access: `ssh toolforge` → `become lokasbot bash -lc "sql -N enwiki"` with SQL sent on stdin.
- Database: `enwiki` analytics replica (`enwiki.analytics.db.svc.wikimedia.cloud`).
- Tables: `revision_userindex`, `actor`, `user`, `page`, `user_groups`.
- Raw outputs and query definitions: `raw/` and `fetch_data.py`.

### Query windows

All month windows are UTC:

```
2026-01-01 00:00:00 UTC <= rev_timestamp < 2027-01-01 00:00:00 UTC
```

Each month is fetched separately for performance.

### Main SQL aggregations

1. **`monthly_users_YYYY-MM.tsv`** — per actor per month, namespace 0: edits, distinct pages, creations (`rev_parent_id=0`), positive bytes added, net bytes, active days, active hours, sum of `rev_len`, minor edits.
2. **`daily_stats_YYYY-MM.tsv`** — per UTC day plus rollup: edits, distinct pages, creations, bytes added/net, active users, minor edits, edit-size histogram, article-size histogram.
3. **`daily_group_hour_YYYY-MM.tsv`** — per day × user-group × UTC hour: edits, creations, bytes added, net bytes.
4. **`creations_YYYY-MM.tsv`** — every namespace 0 creation (`rev_parent_id=0`) with revision id, timestamp, page, title, `rev_len` and `page_is_redirect`.
5. **`top_articles_YYYY-MM.tsv`** — top 20 namespace 0 articles by edit count per month with editors, bytes added and net bytes.
6. **`namespaces_YYYY-MM.tsv`** — revisions per namespace per month.
7. **`year_stats.tsv`** — full-year namespace 0 rollup (edits, distinct pages/users, creations, bytes, histograms) for exact yearly summary cards.
8. **`user_groups.tsv`** — active group memberships for classification.

## 3. User group classification

Groups are assigned in this priority order (one tier per actor):

1. `bot` — `ug_group IN ('bot','flow-bot')` or any username containing `bot` or `بوت` (case-insensitive), even without a bot flag
2. `high_privilege` — bureaucrat, checkuser, suppress, interface-admin, founder
3. `sysop` — administrator
4. `advanced_editor` — rollbacker, patroller, reviewer, autopatrolled (`autoreviewer`), template editor, file mover, extended mover, account creator, event coordinator, abuse filter, mass message sender, election clerk, import, transwiki, abusefilter-helper
5. `extended_confirmed` — explicit `extendedconfirmed` group
6. `autoconfirmed` — explicit `confirmed`/`autoconfirmed` group, or account at least 4 days old at the reference date (day or month end) with at least 10 edits
7. `new_registered` — other registered accounts
8. `anonymous` — actor not linked to a registered user account

## 4. Definitions

- **Article edits / edits:** revisions in namespace 0.
- **Articles edited (site-wide):** `COUNT(DISTINCT rev_page)` in namespace 0 for the period.
- **Articles created (primary):** namespace 0, `rev_parent_id = 0`, `page_is_redirect = 0` (non-redirect new articles).
- **New pages incl. redirects:** namespace 0 `rev_parent_id = 0` regardless of current redirect flag.
- **Bytes added:** sum of positive `(rev_len - parent_len)` for namespace 0 edits.
- **Net bytes:** sum of all `(rev_len - parent_len)` (including negative).
- **Average revision size:** sum of `rev_len` / edits for namespace 0 edits (mean page length after edit).
- **Active user:** distinct actor with at least one namespace 0 edit in the period.
- **Active days / hours:** distinct UTC dates / UTC date+hour buckets with namespace 0 edits.
- **Creation gap:** minutes between consecutive non-redirect article creations by the same user (all gaps); same-day gaps restrict both to the same UTC date.
- **User distributions:** mean, median, mode (most frequent value), population standard deviation, min, max, p25, p75, p90 across users in the group.
- **Top-10 users:** separate pages `top-2026-MM.html` and `top-2026.html`; groups tabs by edits (all + non-bot/non-anonymous), articles created (non-redirect), bytes added, new pages incl. redirects, and (year) active days.
- **Bot-excluded dataset:** `data-nobot.json` uses the same pipeline with bot accounts removed from daily/top/article/category aggregates and raw user rows (`--nobot` SQL queries plus `--exclude-bots` build). The header toggle selects it by default (`localStorage` key `wiki2026_include_bots` = off).

## 5. 2026 headline totals (this build)

Default view (bot-excluded — header toggle OFF):

- Namespace 0 edits: **35,346,262**
- Distinct articles edited: **5,921,419**
- New articles (non-redirect): **197,320**
- New pages incl. redirects: **642,427** (445,049 redirects)
- Bytes added: **7,720,556,549**
- Net bytes: **4,333,873,583**
- Active users: **2,086,206**
- Average article size: **35,142.08 bytes**
- Created-article average size: **5,658.53 bytes**
- Average creation gap (non-redirect articles): **11,994.99 min** (median **965.60 min**)
- Creators of new articles: **24,550**

With bots included (header toggle ON):

- Namespace 0 edits: **41,899,397**
- Distinct articles edited: **6,952,016**
- New articles (non-redirect): **197,606**
- New pages incl. redirects: **659,409** (461,803 redirects)
- Bytes added: **8,225,807,722**
- Net bytes: **4,715,850,232**
- Active users: **2,087,155**
- Average article size: **32,701.13 bytes**
- Created-article average size: **5,658.00 bytes**
- Average creation gap (non-redirect articles): **11,993.4 min** (median **968.55 min**)
- Creators of new articles: **24,583**

> Creation gaps include gaps across days/months between a user's creations; median is much lower than mean because of long inactive intervals. Month pages also show same-day gaps.

Default (bot-excluded) group totals (2026):

| Group | Users | Edits | Avg edits/user | Share of edits |
|---|---:|---:|---:|---:|
| anonymous | 1,543,159 | 4,445,395 | 2.9 | 12.58% |
| new_registered | 305,414 | 639,920 | 2.1 | 1.81% |
| autoconfirmed | 196,754 | 3,440,938 | 17.5 | 9.74% |
| extended_confirmed | 33,724 | 13,909,241 | 412.4 | 39.36% |
| advanced_editor | 6,372 | 10,959,155 | 1,719.9 | 31.01% |
| sysop | 702 | 1,782,939 | 2,539.8 | 5.04% |
| high_privilege | 81 | 164,940 | 2,036.3 | 0.47% |

With bots included, the `bot` group has **949** users / **6,556,853** edits (**15.65%** of edits). Bot classification includes `bot`/`flow-bot` group flags plus any username containing `bot` or `بوت` (case-insensitive), even without a bot flag.

## 5b. Other wiki projects (Italian, Ukrainian, Chinese)

- **Italian Wikipedia (`itwiki/`)**: 2026 bot-excluded edits 3,166,843; active users 257,806; non-redirect creations 52,611; average article size 25,704.69 B; block actions 31,106; AI-related block actions 12 (0.04%). Tiers: anonymous/temp, new registered, autoconfirmed, advanced editor, sysop, high privilege, bot (no separate editor/extended-confirmed tier).
- **Ukrainian Wikipedia (`ukwiki/`)**: 2026 bot-excluded edits 1,156,169; active users 42,678; non-redirect creations 47,409; average article size 28,581.81 B; block actions 6,709; AI-related block actions 2 (0.03%). Tiers include explicit `editor` group.
- **Chinese Wikipedia (`zhwiki/`)**: 2026 bot-excluded edits 2,601,962; active users 111,580; non-redirect creations 55,665; average article size 28,511.43 B; block actions 118,326; AI-related block actions 73 (0.06%). Tiers include explicit `extendedconfirmed` group.
- All three use the same pipeline, bot-name rule (now including Cyrillic `бот` and Chinese `机器人`/`機器人`/`機械人`), `/100k` normalized rates, monthly/ISO-week/weekday/hour block analytics and the shared bot preference.

### Number explanations, margins and status colours (all pages)

Every HTML page loads `number-help.js` (after the page renderer) plus shared CSS styles. It automatically adds a small **?** icon beside each statistic card, table number and chart title. Hovering, focusing or clicking the icon opens a styled pop-up with a plain-language explanation of what the number means, the acceptable margin policy, the formula and the current status:

- **Default reference margin:** ±10% around Arabic Wikipedia as the 1.00× baseline (`0.90×–1.10×`). When a value is outside the band the page shows how many times outside (for example `Outside margin ×1.8`).
- **Data-consistency margin:** reconciliation differences should stay within ±0.5% of the annual total (or within ±5 raw events).
- **Colours and default text:** high / elevated values receive red / amber classes on their numbers and cells; values with no fixed good/bad threshold display explicit default text (“descriptive value — no fixed good/bad threshold”), including on Arabic Wikipedia pages. Thresholds are configured in `number-help.js`.
- **Coverage:** all 1,953 generated HTML files in the five projects (main site, month/day/top/group pages, block pages, five-wiki hub, English and Arabic case studies) include the annotation script and styles. It re-runs automatically after client rendering and when the bot switch changes the dataset.

## 6. Rebuild

```bash
python3 fetch_data.py --workers 3 --year-stats
python3 fetch_data.py --nobot --year-stats --workers 3
python3 build_data.py
python3 build_data.py --exclude-bots --out data-nobot.json
# repeat fetch/build/generate inside itwiki/, ukwiki/, zhwiki/ (and arwiki/)
python3 fetch_blocks.py                       # all five wikis
python3 build_blocks.py                       # builds all five blocks.json files
python3 generate_pages.py                     # root (English + wikis.html)
(cd arwiki && python3 generate_pages.py)
(cd itwiki && python3 generate_pages.py)
(cd ukwiki && python3 generate_pages.py)
(cd zhwiki && python3 generate_pages.py)
python3 -m http.server 8080
```

Open `http://localhost:8080` (HTTP is needed because `data.json` is fetched). Generated files: **392 root HTML pages** (English site: 389 standard pages + `case-study.html` + `blocks.html` + `wikis.html` 5-wiki hub), **391 Arabic pages** under `arwiki/` (including `arwiki/case-study.html` and `arwiki/blocks.html`), and **390 pages each** for `itwiki/`, `ukwiki/` and `zhwiki/` (390 = 389 standard + `blocks.html`; cross-wiki case study is shared at root/arwiki). Total: 1,953 HTML pages, plus ten editing datasets, five `blocks.json` files, `app.js`, `case-study.js`, `blocks.js`, `wikis.js`, `arwiki/case-study-ar.js` and `style.css` copies.

- **Help coverage tracker:** `PAGE_HELP_TRACKER.md` lists every page type, exact counts (1,953 total), all 36 case-study sections and the 6 block-log sections covered by the page guide and `?` help popovers.
- **Page guides:** every page injects a collapsible “How to read this page” guide (English, or Arabic for RTL case study) with 3–5 plain-language bullets explaining the page, UTC scope, bot state and key cautions.

- **Site usability updates:** plain-language header labels with tooltips, clickable brand link, “Page guide” header shortcut, skip-to-content link, floating Back-to-top button, keyboard-focusable table regions, active `aria-current` navigation, mobile spacing and print styles on all 1,953 pages.

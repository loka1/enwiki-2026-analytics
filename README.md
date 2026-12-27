# Wikipedia 2026 Analytics — Five Wiki Projects

Single repository and single GitHub Pages site hosting **five Wikipedia analytics projects** (English, Arabic, Italian, Ukrainian and Chinese) with the same dark theme, layout, bot toggle and page structure.

🌐 **Five-wiki overview hub:** https://loka1.github.io/enwiki-2026-analytics/wikis.html

| Project | Live URL | Source & docs |
|---|---|---|
| **English Wikipedia (enwiki)** | https://loka1.github.io/enwiki-2026-analytics/ | Root files: `fetch_data.py`, `build_data.py`, `generate_pages.py`, `app.js`, `style.css`, `DOCUMENTATION.md` |
| **Arabic Wikipedia (arwiki)** | https://loka1.github.io/enwiki-2026-analytics/arwiki/ | `arwiki/` (same pipeline; Arabic RTL case study at `arwiki/case-study.html`) |
| **Italian Wikipedia (itwiki)** | https://loka1.github.io/enwiki-2026-analytics/itwiki/ | `itwiki/` (same pipeline; 390 pages, `blocks.html`, docs) |
| **Ukrainian Wikipedia (ukwiki)** | https://loka1.github.io/enwiki-2026-analytics/ukwiki/ | `ukwiki/` (same pipeline; 390 pages, `blocks.html`, docs) |
| **Chinese Wikipedia (zhwiki)** | https://loka1.github.io/enwiki-2026-analytics/zhwiki/ | `zhwiki/` (same pipeline; 390 pages, `blocks.html`, docs) |

Top navigation has a **🌐 Wikis** dropdown linking all five sites, an **All Wikis** link to the 5-wiki overview hub (`wikis.html`), and the **Case Study** page. Every page has a header **Include bots** switch (off by default) that flips between `data-nobot.json` and `data.json`; the preference is shared across all five sites via `localStorage` (`wiki2026_include_bots`).


### Number explanations, margins and status colours (all pages)

Every HTML page loads `number-help.js` (after the page renderer) plus shared CSS styles. It automatically adds a small **?** icon beside each statistic card, table number and chart title. Hovering, focusing or clicking the icon opens a styled pop-up with a plain-language explanation of what the number means, the acceptable margin policy, the formula and the current status:

- **Default reference margin:** ±10% around Arabic Wikipedia as the 1.00× baseline (`0.90×–1.10×`). When a value is outside the band the page shows how many times outside (for example `Outside margin ×1.8`).
- **Data-consistency margin:** reconciliation differences should stay within ±0.5% of the annual total (or within ±5 raw events).
- **Colours and default text:** high / elevated values receive red / amber classes on their numbers and cells; values with no fixed good/bad threshold display explicit default text (“descriptive value — no fixed good/bad threshold”), including on Arabic Wikipedia pages. Thresholds are configured in `number-help.js`.
- **Coverage:** all 1,953 generated HTML files in the five projects (main site, month/day/top/group pages, block pages, five-wiki hub, English and Arabic case studies) include the annotation script and styles. It re-runs automatically after client rendering and when the bot switch changes the dataset.

## Five-wiki overview hub

`wikis.html` (rendered by `wikis.js`) compares all five projects in one place: raw headline table, scale-free per-active-user/per-100k metrics, average article size, block-log and AI-related-block rates, monthly edit seasonality, and links to every project site. It honors the shared bot toggle and loads all ten editing datasets (`data.json` / `data-nobot.json` for each wiki) plus all five `blocks.json` files.

2026 snapshot (bot-excluded default):

| Wiki | Active users | Namespace 0 edits | New articles (non-redirect) | Blocks (block actions) | AI-related blocks |
|---|---:|---:|---:|---:|---:|
| English | 2,086,206 | 35,346,262 | 197,320 | 149,297 | 1,247 |
| Arabic | 44,186 | 884,106 | 57,063 | 3,318 | 3 |
| Italian | 257,806 | 3,166,843 | 52,611 | 31,106 | 12 |
| Ukrainian | 42,678 | 1,156,169 | 47,409 | 6,709 | 2 |
| Chinese | 111,580 | 2,601,962 | 55,665 | 118,326 | 73 |

The cross-wiki **Case Study** (`case-study.html`, plus Arabic RTL at `arwiki/case-study.html`) is **redesigned around all five wikis with Arabic Wikipedia as the explicit 1.00× baseline**. It has **36 sections in two parts**:
- **Part 1 — Five-wiki comparison against the Arabic baseline (9 sections):** five-wiki abstract/executive summary, plain-language guide, five-project methodology, Arabic-baseline master comparison, content footprint & creation dynamics, community composition & participation, time/seasonality/rhythm, Arabic-baseline scorecard & rankings (16 scale-free indicators), and moderation/block logs/AI-related blocks. Every table/chart shows the wiki’s value and its ratio to Arabic.
- **Part 2 — Detailed five-wiki tables & lists (27 sections):** every data table now has **one column per wiki** (English, Arabic, Italian, Ukrainian, Chinese), with Arabic Wikipedia marked as the 1.00× baseline. Covers raw totals, scaling to Arabic’s user base, intensity, content size, creation dynamics, groups, monthly and weekday rhythms, concentration, side-by-side top-10 editors/creators/monthly leaders/top articles, group distributions, participation levels, monthly correlations, namespaces, a full 22-measure scorecard, bot sensitivity, detailed block logs and AI-related blocks, FAQ, data checks, limitations, conclusion, page links and definitions.
Both language versions share `five-wiki-case.js` + `five-wiki-case-part2.js` and honor the global bot toggle and all five `blocks.json`/`data*.json` datasets.

## English Wikipedia 2026 Analytics

Static HTML + JSON analytics site for **English Wikipedia (enwiki)** covering the **2026 full year** (year-to-date through the latest available replica timestamp).

- **Scope:** namespace 0 (articles) for all core metrics; other namespaces shown separately as informational only
- **Timezone:** UTC
- **Data source:** Wikimedia Toolforge analytics replica for `enwiki` via `lokasbot`
- **UI:** English, responsive, dark theme with custom SVG/HTML charts
- **Bot toggle:** header switch **Include bots** (default OFF) switches every page between the bot-excluded dataset and the all-inclusive dataset

## Pages generated

| Page | Description |
|---|---|
| `index.html` | Home: year at a glance, monthly trends, group overview, top-user preview, month browser |
| `all.html` | Full-year analysis: trends, cumulative growth, monthly table, groups, distributions, activity rhythm, namespaces, top users |
| `month-2026-01.html` … `month-2026-12.html` | One page per month: summary, daily trends, group averages, distributions, creation gaps, top articles, top new articles, heatmaps, calendar, top-user preview |
| `top-2026-01.html` … `top-2026-12.html` | Separate per-month top-10 leaderboards: by edits (all + non-bot), articles created, bytes added, new pages incl. redirects |
| `top-2026.html` | Yearly top-10 leaderboards |
| `day-2026-01-01.html` … `day-2026-12-27.html` | Lightweight page for every day loaded: daily stats, hourly chart, group breakdown, month-to-date context |
| `groups.html` | Yearly user-group analysis: tier table, comparison charts, creation gaps, per-group user distributions/histograms, monthly trends, hourly heatmap |
| `wikis.html` | Five-wiki overview hub: raw and scale-free comparison of English, Arabic, Italian, Ukrainian and Chinese Wikipedia, with block-log/AI summaries, seasonality chart and links to all project sites |
| `case-study.html` | Long cross-wiki research-style case study (English default) comparing English and Arabic Wikipedia, normalized per 100,000 active users, same-population scaling, content-footprint normalization, creation dynamics, groups, monthly/activity rhythms, bot sensitivity, limitations, links to all analytics pages, and expanded research analyses: a plain-language reading guide, interpretive FAQ, comparative scorecard, deep top-editor and top-creator profiles, monthly leaderboard turnover and recurring top users, top-20 article concentration, within-group user distributions, editing-frequency participation pyramid, monthly Pearson correlations, December-exclusion robustness checks, namespace footprint context and data-quality reconciliation notes. Topbar language switch goes to the Arabic version |
| `arwiki/case-study.html` | Arabic RTL version of the same cross-wiki case study, with matching charts, formulas and English/Arabic topbar switch; every Part 1 and Part 2 table compares all five wikis against the Arabic baseline |
| `blocks.html` | English Wikipedia 2026 block-log analytics: block volumes, monthly/weekly/weekday/hourly timing, reason categories, target types, durations/scope, and AI-related blocks |
| `arwiki/blocks.html` | Arabic Wikipedia 2026 block-log analytics with the same categories, timing charts and AI-related block section |
| `itwiki/blocks.html`, `ukwiki/blocks.html`, `zhwiki/blocks.html` | Italian, Ukrainian and Chinese Wikipedia block-log analytics with multilingual reason/AI keyword patterns |

## User groups (exclusive primary tiers)

Users are classified into one primary tier (highest role) so group averages do not double-count multi-rights accounts:

1. Anonymous / temporary
2. New registered editors
3. Autoconfirmed editors
4. Extended-confirmed editors
5. Advanced-rights editors (rollbacker, patroller, reviewer, autopatrolled, template editor, file mover, account creator, etc.)
6. Administrators (sysop)
7. Bureaucrats / high privilege (bureaucrat, checkuser, suppress, interface-admin, founder)
8. Bots — `bot` / `flow-bot` group members, or any username containing `bot` or `بوت` (case-insensitive), even without a bot flag

Autoconfirmed is approximated per date/month: registered account at least 4 days old with at least 10 edits (or explicit confirmed/autoconfirmed group).

Temporary accounts (`user_is_temp = 1` / names matching `~YYYY-NNNNN-NN`) are classified as anonymous/temporary, not as new registered editors.

The bot tier is hidden in the default bot-excluded view and appears when **Include bots** is switched on. Bot detection applies the username rule in both SQL queries and Python classification.

## Metrics

- Edits (namespace 0), distinct articles edited, articles created (non-redirect), new pages including redirects, redirect share
- Bytes added, net bytes, average bytes per edit, average article size, creation size distributions
- Creation gaps: average, median, mode, p90, same-day gaps, gap histograms, per-group gaps
- Active users, active days, active hours, edits per active day/hour, sessions not exact (replaced by active-day/hour intensity)
- Distributions: mean, median, mode, standard deviation, min, max, p25, p75, p90, bucket histograms
- Hourly, weekday × hour, day × hour, group × hour heatmaps
- Namespace breakdown, top edited articles, largest new articles
- Monthly and yearly top-10 user leaderboards (separate HTML pages)

## Data pipeline

```bash
# 1. Fetch raw aggregate TSVs from the enwiki replica (stored under raw/)
python3 fetch_data.py --workers 3 --year-stats
python3 fetch_data.py --nobot --year-stats --workers 3

# 2. Build all-inclusive and bot-excluded datasets
python3 build_data.py
python3 build_data.py --exclude-bots --out data-nobot.json
# repeat steps 1-3 inside arwiki/, itwiki/, ukwiki/, zhwiki/

# 3. Fetch and build block-log analytics for all five wikis
python3 fetch_blocks.py
python3 build_blocks.py

# 4. Generate all HTML shells
python3 generate_pages.py
(cd arwiki && python3 generate_pages.py)
(cd itwiki && python3 generate_pages.py)
(cd ukwiki && python3 generate_pages.py)
(cd zhwiki && python3 generate_pages.py)

# 5. Serve locally
python3 -m http.server 8080
# open http://localhost:8080
```

> Open through HTTP (not `file://`) because the pages fetch `data.json`.

## Files

| File | Purpose |
|---|---|
| `fetch_data.py` | Runs per-month SQL aggregation queries on the enwiki analytics replica and writes raw TSVs |
| `build_data.py` | Aggregates raw TSVs, classifies users into tiers, computes distributions/gaps/top users, writes `data.json` |
| `generate_pages.py` | Generates all static HTML shells from one template |
| `app.js` | Client-side rendering, charts, tables, heatmaps, routing for all English/Arabic analytics pages |
| `case-study.js` | Client-side renderer for the English `case-study.html`; fetches all four cross-wiki datasets, renders normalized comparison, charts and toggle behavior |
| `arwiki/case-study-ar.js` | Arabic renderer for `arwiki/case-study.html`; same datasets and charts with Arabic RTL prose |
| `fetch_blocks.py` | Fetches 2026 block-log events (`logging` + `comment`) for all five wikis from Toolforge into `raw/blocks_*.tsv` |
| `build_blocks.py` | Builds categorized block analytics (`blocks.json`, `arwiki/blocks.json`, `itwiki/blocks.json`, `ukwiki/blocks.json`, `zhwiki/blocks.json`) with English/Arabic/Italian/Ukrainian/Chinese keyword patterns |
| `blocks.js` | Shared renderer for all five block analytics pages (`blocks.html`, `arwiki/blocks.html`, `itwiki/blocks.html`, `ukwiki/blocks.html`, `zhwiki/blocks.html`) |
| `wikis.js` | Renderer for the five-wiki overview hub (`wikis.html`) |
| `five-wiki-case.js` | Shared English/Arabic module for the case-study hero, two-part TOC, abstract, guide, methodology and Part 1 five-wiki sections (Arabic baseline) |
| `five-wiki-case-part2.js` | Shared English/Arabic module for Part 2: all 27 detailed five-wiki tables and side-by-side lists, each with a column for every wiki and Arabic as the reference |
| `style.css` | Shared dark theme and responsive layout |
| `raw/` | Raw TSV query outputs |
| `data.json` | Complete site dataset (bots included) |
| `data-nobot.json` | Bot-excluded dataset loaded by default |

## Notes

- The replica timestamp range used is `2026-01-01 00:00:00 UTC` through the latest available revision (2026-12-27 in this build).
- New article counts use `page_is_redirect = 0` for primary “articles created” metrics; redirect creations are reported separately.
- “Articles edited” for group/month user averages is the sum of per-user distinct pages in namespace 0; site-wide monthly “articles edited” uses `COUNT(DISTINCT rev_page)`.
- Top-user pages intentionally list usernames (as requested); all group pages show aggregate averages/distributions only.


## Arabic Wikipedia 2026 Analytics

The Arabic Wikipedia project lives under `arwiki/` and is served at **https://loka1.github.io/enwiki-2026-analytics/arwiki/** with the same theme.

- Default bot-excluded view: **884,106** namespace 0 edits, **57,063** non-redirect articles created (**78,815** pages incl. redirects), **44,186** active users.
- With bots included: **4,212,103** namespace 0 edits, **57,066** non-redirect articles created (**84,732** pages incl. redirects), **44,214** active users.
- Header **Include bots** toggle (default off) switches all pages between both datasets.
- Full details and rebuild instructions: [`arwiki/README.md`](arwiki/README.md) and [`arwiki/DOCUMENTATION.md`](arwiki/DOCUMENTATION.md).

- See `PAGE_HELP_TRACKER.md` for the page-by-page help coverage checklist across all 1,953 pages.

- **Site usability updates:** plain-language header labels with tooltips, clickable brand link, “Page guide” header shortcut, skip-to-content link, floating Back-to-top button, keyboard-focusable table regions, active `aria-current` navigation, mobile spacing and print styles on all 1,953 pages.

# Wikipedia 2026 Analytics — English & Arabic

Single repository and single GitHub Pages site hosting both projects with the same dark theme, layout and English LTR interface.

| Project | Live URL | Source & docs |
|---|---|---|
| **English Wikipedia (enwiki)** | https://loka1.github.io/enwiki-2026-analytics/ | Root files: `fetch_data.py`, `build_data.py`, `generate_pages.py`, `app.js`, `style.css`, `DOCUMENTATION.md` |
| **Arabic Wikipedia (arwiki)** | https://loka1.github.io/enwiki-2026-analytics/arwiki/ | `arwiki/`: `arwiki/fetch_data.py`, `arwiki/build_data.py`, `arwiki/generate_pages.py`, `arwiki/app.js`, `arwiki/style.css`, `arwiki/DOCUMENTATION.md` |

Top navigation links allow switching between the English and Arabic sites and open the **Case Study** page (English by default at `case-study.html`; the case study topbar has an **English / العربية** language switch to `arwiki/case-study.html`). Every page also has a header **Include bots** switch (off by default) that flips between the bot-excluded dataset (`data-nobot.json`) and the all-accounts dataset (`data.json`).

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
| `case-study.html` | Long cross-wiki research-style case study (English default) comparing English and Arabic Wikipedia, normalized per 100,000 active users, same-population scaling, content-footprint normalization, creation dynamics, groups, monthly/activity rhythms, bot sensitivity, limitations, links to all analytics pages, and expanded research analyses: a plain-language reading guide, interpretive FAQ, comparative scorecard, deep top-editor and top-creator profiles, monthly leaderboard turnover and recurring top users, top-20 article concentration, within-group user distributions, editing-frequency participation pyramid, monthly Pearson correlations, December-exclusion robustness checks, namespace footprint context and data-quality reconciliation notes. Topbar language switch goes to the Arabic version |
| `arwiki/case-study.html` | Arabic RTL version of the same cross-wiki case study, with matching charts, formulas and English/Arabic topbar switch |
| `blocks.html` | English Wikipedia 2026 block-log analytics: block volumes, monthly/weekly/weekday/hourly timing, reason categories, target types, durations/scope, and AI-related blocks |
| `arwiki/blocks.html` | Arabic Wikipedia 2026 block-log analytics with the same categories, timing charts and AI-related block section |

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

# 3. Generate all HTML shells
python3 generate_pages.py

# 4. Serve locally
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
| `fetch_blocks.py` | Fetches 2026 block-log events (`logging` + `comment`) for enwiki and arwiki from Toolforge into `raw/blocks_*.tsv` |
| `build_blocks.py` | Builds categorized block analytics (`blocks.json`, `arwiki/blocks.json`): reasons, monthly/weekly time series, targets, durations, unblocks and AI-related blocks |
| `blocks.js` | Shared renderer for both block analytics pages (`blocks.html`, `arwiki/blocks.html`) |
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

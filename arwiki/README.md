# Arabic Wikipedia — 2026 Edit & Article Analytics

🌐 **Live site (GitHub Pages):** https://loka1.github.io/enwiki-2026-analytics/arwiki/

Static HTML + JSON analytics site for **Arabic Wikipedia (arwiki)** covering the **2026 full year** (year-to-date through the latest available replica timestamp). Same dark theme, layout and English LTR interface as the [English Wikipedia 2026 site](https://loka1.github.io/enwiki-2026-analytics/). All five projects share one repository and GitHub Pages site: English `/`, Arabic `/arwiki/`, Italian `/itwiki/`, Ukrainian `/ukwiki/`, Chinese `/zhwiki/`, plus the [5-wiki overview hub](https://loka1.github.io/enwiki-2026-analytics/wikis.html).

- **Scope:** namespace 0 (articles) for all core metrics; other namespaces shown separately as informational only
- **Timezone:** UTC
- **Data source:** Wikimedia Toolforge analytics replica for `arwiki` via `lokasbot`
- **UI:** English, responsive, dark theme with custom SVG/HTML charts
- **Bot toggle:** header switch **Include bots** (off by default) switches every page between the bot-excluded dataset (`data-nobot.json`) and the all-inclusive dataset (`data.json`)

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

## User groups (exclusive primary tiers)

Users are classified into one primary tier (highest role) so group averages do not double-count multi-rights accounts:

1. Anonymous / temporary accounts (IPs and MediaWiki temporary accounts such as `~2025-…`)
2. New registered editors
3. Autoconfirmed editors
4. Editors — explicit `editor` user group
5. Advanced-rights editors (autoreview, rollbacker, reviewer, event organiser, file mover, template editor, abusefilter, etc.)
6. Administrators (sysop)
7. Bureaucrats / high privilege (bureaucrat, checkuser, suppress, interface-admin, founder)
8. Bots — any account in `bot` / `flow-bot` **or any username containing `bot` or `بوت`** (case-insensitive), even without a bot flag

Autoconfirmed is approximated per date/month: registered account at least 4 days old with at least 10 edits (or explicit confirmed/autoconfirmed group).

## Metrics

- Edits (namespace 0), distinct articles edited, articles created (non-redirect), new pages including redirects, redirect share
- Bytes added, net bytes, average bytes per edit, average article size, creation size distributions
- Creation gaps: average, median, mode, p90, same-day gaps, gap histograms, per-group gaps
- Active users, active days, active hours, edits per active day/hour
- Distributions: mean, median, mode, standard deviation, min, max, p25, p75, p90, bucket histograms
- Hourly, weekday × hour, day × hour, group × hour heatmaps
- Namespace breakdown, top edited articles, largest new articles
- Monthly and yearly top-10 user leaderboards (separate HTML pages)

Cross-wiki comparison: the **Case Study** page (English default at `../case-study.html`; Arabic RTL version at `case-study.html`) compares Arabic and English Wikipedia on active-user-normalized and site-footprint-normalized metrics, with expanded plain-language guide, FAQ, scorecard, top-editor and top-creator, monthly-leaderboard, top-article, within-group distribution, participation-pyramid, correlation, robustness, namespace, reconciliation, block-log/moderation and AI-related-block analyses, and a redesigned **Part 1** comparing all five wikis (English, Arabic, Italian, Ukrainian, Chinese) against Arabic Wikipedia as the explicit 1.00× baseline across overview, content/creation, community groups, time/rhythm, 16-metric scorecard and moderation/AI blocks — powered by the shared root `five-wiki-case.js` — followed by Part 2’s 27 detailed five-wiki tables and side-by-side lists where every data table has a column for all five wikis, links to all analytics sites, and an **English / العربية** topbar switch. The 5-wiki hub is at `../wikis.html`. Block-log analytics has its own page at `blocks.html` (and `blocks.html` on each other site).

## 2026 headline totals

Default view (bot-excluded):

- Namespace 0 edits: **884,106**
- Distinct articles edited: **254,923**
- New articles (non-redirect): **57,063**
- New pages incl. redirects: **78,815** (21,744 redirects)
- Bytes added: **1,088,016,155**
- Net bytes: **917,821,527**
- Active users: **44,186**
- Average article size: **27,741 B**
- Average creation gap: **3,062 min** (median **33.05 min**)
- Creators of new articles: **2,344**

With bots included (header toggle ON):

- Namespace 0 edits: **4,212,103**
- Distinct articles edited: **1,250,098**
- New articles (non-redirect): **57,066**
- New pages incl. redirects: **84,732** (27,666 redirects)
- Bytes added: **1,337,845,705**
- Net bytes: **969,590,528**
- Active users: **44,214**
- Average article size: **14,952 B**
- Creators of new articles: **2,347**

## Data pipeline

```bash
# 1. Fetch raw aggregate TSVs from the arwiki replica (stored under raw/)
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
| `fetch_data.py` | Runs per-month SQL aggregation queries on the arwiki analytics replica and writes raw TSVs |
| `build_data.py` | Aggregates raw TSVs, classifies users into tiers, computes distributions/gaps/top users, writes `data.json` |
| `generate_pages.py` | Generates all static HTML shells from one template |
| `app.js` | Client-side rendering, charts, tables, heatmaps, routing for all page types |
| `style.css` | Shared dark theme and responsive layout (identical to the enwiki site) |
| `raw/` | Raw TSV query outputs |
| `data.json` | Complete site dataset (bots included) |
| `data-nobot.json` | Bot-excluded dataset used by default |

## Notes

- The replica timestamp range used is `2026-01-01 00:00:00 UTC` through the latest available revision (2026-12-27 in this build).
- Temporary accounts (`user_is_temp` / names matching `~YYYY-NNNNN-NN`) are classified as anonymous/temporary, not as new registered users.
- Bot classification includes any username containing `bot` or `بوت` (case-insensitive) even without a bot flag, plus `bot`/`flow-bot` group members.
- The header toggle is stored in `localStorage` (`wiki2026_include_bots`) and defaults to off, so every page loads the bot-excluded dataset first.
- New article counts use `page_is_redirect = 0` for primary “articles created” metrics; redirect creations are reported separately.
- “Articles edited” for group/month user averages is the sum of per-user distinct pages in namespace 0; site-wide monthly “articles edited” uses `COUNT(DISTINCT rev_page)`.
- Top-user pages intentionally list usernames (as requested); all group pages show aggregate averages/distributions only.

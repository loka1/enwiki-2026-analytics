# Chinese Wikipedia — 2026 Edit & Article Analytics

🌐 **Live site (GitHub Pages):** https://loka1.github.io/enwiki-2026-analytics/zhwiki/

Static HTML + JSON analytics site for **Chinese Wikipedia (zhwiki)** covering the **2026 full year** (year-to-date through the latest available replica timestamp, 2026-12-27 UTC). Same dark theme, layout and English LTR interface as the English Wikipedia site at `/`. All five wiki projects (English at `/`, Arabic at `/arwiki/`, Italian at `/itwiki/`, Ukrainian at `/ukwiki/`, Chinese at `/zhwiki/`) live in one repository and one GitHub Pages site.

- **Scope:** namespace 0 (articles) for all core metrics; other namespaces shown separately as informational only
- **Timezone:** UTC
- **Data source:** Wikimedia Toolforge analytics replica for `zhwiki` via `lokasbot`
- **UI:** English, responsive, dark theme with custom SVG/HTML charts
- **Bot toggle:** header switch **Include bots** (off by default) switches every page between `data-nobot.json` and `data.json`

## Pages generated (390 HTML pages)

| Page | Description |
|---|---|
| `index.html` | Home: year at a glance, monthly trends, group overview, top-user preview, month browser |
| `all.html` | Full-year analysis: trends, cumulative growth, monthly table, groups, distributions, activity rhythm, namespaces, top users |
| `month-2026-01.html` … `month-2026-12.html` | One page per month: summary, daily trends, group averages, distributions, creation gaps, top articles, top new articles, heatmaps, calendar, top-user preview |
| `top-2026-01.html` … `top-2026-12.html` | Separate per-month top-10 leaderboards: by edits, articles created, bytes added, new pages incl. redirects |
| `top-2026.html` | Yearly top-10 leaderboards |
| `day-2026-01-01.html` … `day-2026-12-27.html` | Lightweight page for every day loaded: daily stats, hourly chart, group breakdown, month-to-date context |
| `groups.html` | Yearly user-group analysis: tier table, comparison charts, creation gaps, per-group user distributions/histograms, monthly trends, hourly heatmap |
| `blocks.html` | Block-log analytics: block volume and timing, reason categories, target types, durations/scope, unblocks and AI-related blocks |

The cross-wiki **Case Study** (English at `../case-study.html`, Arabic RTL at `../arwiki/case-study.html`) and the **5-wiki Overview hub** (`../wikis.html`) include this project’s data.

## User groups (exclusive primary tiers)

Anonymous/temporary, new registered, autoconfirmed, extended-confirmed editors (explicit extendedconfirmed group), advanced-rights editors (autoreviewer, rollbacker, patroller, templateeditor, abusefilter, abusefilter-helper, transwiki, massmessage-sender, electionclerk, event-organizer and similar), sysops, high privilege (bureaucrat, checkuser, suppress, interface-admin, arbcom, founder), bots.

Bots include `bot` / `flow-bot` group members and usernames containing `bot`, `بوت`, `бот`, `机器人`, `機器人` or `機械人` (case-insensitive), even without a bot flag.

Autoconfirmed is approximated per date/month: registered account at least 4 days old with at least 10 edits, or explicit confirmed/autoconfirmed group.

## 2026 headline totals

**Default view (bot-excluded):**
- Namespace 0 edits: **2,601,962**; distinct articles edited: **629,763**; non-redirect articles created: **55,665**; new pages incl. redirects: **109,436**; active users: **111,580**; bytes added: **952,981,100**; average article size: **28,511 B**; creators: **3,433**.

**With bots included (header toggle ON):**
- Namespace 0 edits: **3,280,148**; distinct articles edited: **907,867**; non-redirect articles created: **55,670**; new pages incl. redirects: **109,699**; active users: **111,620**; bytes added: **1,065,400,474**; average article size: **25,357 B**; creators: **3,435**.

**Block log 2026:** 118,326 block actions (116,435 new blocks + 1,891 reblocks), 68,948 unblocks, 94,237 unique blocked targets; AI-related block actions: **73** (0.06% of block actions).

## Data pipeline

```bash
# 1. Fetch raw aggregate TSVs from the zhwiki replica (stored under raw/)
python3 fetch_data.py --workers 2 --year-stats
python3 fetch_data.py --nobot --year-stats --workers 2

# 2. Build all-inclusive and bot-excluded datasets
python3 build_data.py
python3 build_data.py --exclude-bots --out data-nobot.json

# 3. Generate all HTML shells
python3 generate_pages.py

# 4. Serve locally (from repository root or this directory)
python3 -m http.server 8080
```

Block-log analytics is built from the repository root: `python3 fetch_blocks.py --wiki zhwiki` then `python3 build_blocks.py`.

> Open through HTTP (not `file://`) because the pages fetch JSON.

## Files

| File | Purpose |
|---|---|
| `fetch_data.py` | Runs SQL aggregation queries on the zhwiki analytics replica and writes raw TSVs |
| `build_data.py` | Aggregates raw TSVs, classifies users into tiers, computes distributions/gaps/top users, writes `data.json` |
| `generate_pages.py` | Generates all static HTML shells from one template |
| `app.js` | Client-side rendering, charts, tables, heatmaps, routing for all analytics pages |
| `blocks.js` | Client-side renderer for `blocks.html` |
| `style.css` | Shared dark theme and responsive layout |
| `raw/` | Raw TSV query outputs (gitignored) |
| `data.json` | Complete site dataset (bots included) |
| `data-nobot.json` | Bot-excluded dataset loaded by default |
| `blocks.json` | 2026 block-log analytics dataset |
| `README.md`, `DOCUMENTATION.md` | Project documentation |

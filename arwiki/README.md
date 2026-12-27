# Arabic Wikipedia — 2026 Edit & Article Analytics

🌐 **Live site (GitHub Pages):** https://loka1.github.io/enwiki-2026-analytics/arwiki/

Static HTML + JSON analytics site for **Arabic Wikipedia (arwiki)** covering the **2026 full year** (year-to-date through the latest available replica timestamp). Same dark theme, layout and English LTR interface as the [English Wikipedia 2026 site](https://loka1.github.io/enwiki-2026-analytics/). Both sites are served from one repository and one GitHub Pages site: English at `/`, Arabic under `/arwiki/`.

- **Scope:** namespace 0 (articles) for all core metrics; other namespaces shown separately as informational only
- **Timezone:** UTC
- **Data source:** Wikimedia Toolforge analytics replica for `arwiki` via `lokasbot`
- **UI:** English, responsive, dark theme with custom SVG/HTML charts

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
8. Bots (`bot`, `flow-bot`)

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

## 2026 headline totals

- Namespace 0 edits: **4,212,103**
- Distinct articles edited: **1,250,098**
- New articles (non-redirect): **57,066**
- New pages incl. redirects: **84,732** (27,666 redirects)
- Bytes added: **1,337,845,705**
- Net bytes: **969,590,528**
- Active users: **44,214**
- Average article size: **14,952 B**
- Average creation gap: **3,062 min** (median **33.05 min**)
- Creators of new articles: **2,347**

## Data pipeline

```bash
# 1. Fetch raw aggregate TSVs from the arwiki replica (stored under raw/)
python3 fetch_data.py --workers 3 --year-stats

# 2. Build data.json from raw/
python3 build_data.py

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
| `data.json` | Complete site dataset |

## Notes

- The replica timestamp range used is `2026-01-01 00:00:00 UTC` through the latest available revision (2026-12-27 in this build).
- Temporary accounts (`user_is_temp` / names matching `~YYYY-NNNNN-NN`) are classified as anonymous/temporary, not as new registered users.
- New article counts use `page_is_redirect = 0` for primary “articles created” metrics; redirect creations are reported separately.
- “Articles edited” for group/month user averages is the sum of per-user distinct pages in namespace 0; site-wide monthly “articles edited” uses `COUNT(DISTINCT rev_page)`.
- Top-user pages intentionally list usernames (as requested); all group pages show aggregate averages/distributions only.

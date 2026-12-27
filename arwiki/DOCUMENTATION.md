# Documentation — Arabic Wikipedia 2026 Analytics

## 1. Goal and scope

Static analytics site for **Arabic Wikipedia (arwiki)** covering the **2026 full year** through the latest available replica revision (`2026-12-27` in this build). Visual theme and page structure match the **English Wikipedia 2026 Analytics** site.

- **Core scope:** namespace 0 (articles) only.
- **Timezone:** UTC for dates, hours, gaps and day boundaries.
- **Other namespaces:** reported separately in the namespace breakdown section only; they do not enter core statistics.
- **UI language:** English LTR, same theme/layout as enwiki site.
- **Bot toggle:** header switch **Include bots** (default OFF) switches every page between `data-nobot.json` (bot-excluded) and `data.json` (all accounts).
- **Block log analytics:** `blocks.html` (rendered by `blocks.js` from `blocks.json`) covers the 2026 block log for Arabic Wikipedia: monthly/ISO-week/weekday/UTC-hour timing, reason categories, top cleaned summaries, target types, duration buckets, scope, unblocks and a dedicated AI-related block section. The shared pipeline lives at the repository root in `fetch_blocks.py` and `build_blocks.py`; the cross-wiki case study has matching English-vs-Arabic `blocks`/`ai-blocks` sections in Part 2 and part-1 five-wiki sections including `five-wiki-blocks` covering all five wikis against the Arabic baseline.
- **Cross-wiki case study (redesigned, 36 sections):** every Arabic page header links to `../case-study.html` (English default) and the Arabic RTL version is `arwiki/case-study.html`, rendered by `arwiki/case-study-ar.js` with the shared root `../five-wiki-case.js` and `../five-wiki-case-part2.js` modules. **Part 1** (9 sections) compares English, Arabic, Italian, Ukrainian and Chinese Wikipedia with **Arabic Wikipedia fixed as the 1.00× baseline**: hero with five wiki cards, two-part TOC, five-wiki abstract/guide/methodology, master comparison, content footprint & creation dynamics, community composition & participation, time/seasonality/rhythm, 16-metric scorecard & rankings, and moderation/block logs/AI-related blocks. **Part 2** (27 sections) contains detailed five-wiki tables and side-by-side lists where every data table has a column for all five wikis, Arabic marked as the baseline: raw totals, scaling, intensity, content size, creation, groups, monthly/weekday activity, concentration, top editors/creators/monthly leaders/top articles, distributions, participation, correlations, namespaces, full 22-measure scorecard, bot sensitivity, detailed block logs and AI blocks, FAQ, reconciliation, limitations, conclusion, page links, appendix. Both language versions honor the shared bot toggle and load all ten editing datasets plus five `blocks.json` files; a topbar **English / العربية** switch links them. The five-wiki hub is `../wikis.html`.
- **User groups:** mutually exclusive primary tiers (highest role) to prevent double counting.
- **Top user leaderboards:** separate HTML pages per month (and one yearly page). Group pages show averages/distributions, not user profiles.

## 2. Data source

- Tool: `lokasbot` on Toolforge.
- Access: `ssh toolforge` → `become lokasbot bash -lc "sql -N arwiki"` with SQL sent on stdin.
- Database: `arwiki` analytics replica (`arwiki.analytics.db.svc.wikimedia.cloud`).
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
3. **`daily_group_hour_YYYY-MM.tsv`** — per day × user-group × UTC hour: edits (`SUM(x.edits)`), creations, bytes added, net bytes.
4. **`creations_YYYY-MM.tsv`** — every namespace 0 creation (`rev_parent_id=0`) with revision id, timestamp, page, title, `rev_len` and `page_is_redirect`.
5. **`top_articles_YYYY-MM.tsv`** — top 20 namespace 0 articles by edit count per month with editors, bytes added and net bytes.
6. **`namespaces_YYYY-MM.tsv`** — revisions per namespace per month.
7. **`year_stats.tsv`** — full-year namespace 0 rollup (edits, distinct pages/users, creations, bytes, histograms) for exact yearly summary cards.
8. **`user_groups.tsv`** — active group memberships for classification.

## 3. User group classification

Groups are assigned in this priority order (one tier per actor):

1. `bot` — `bot`/`flow-bot` group, or any username containing `bot` or `بوت` (case-insensitive), even without a bot flag
2. `high_privilege` — bureaucrat, checkuser, suppress, interface-admin, founder
3. `sysop` — administrator
4. `advanced_editor` — autoreview, rollbacker, reviewer, event-organizer, extendedmover, abusefilter, abusefilter-helper, templateeditor, filemover, accountcreator, eventcoordinator, patroller, autoreviewer, massmessage-sender, electionclerk, import, transwiki
5. `editor` — explicit `editor` group on arwiki
6. `autoconfirmed` — explicit `confirmed`/`autoconfirmed` group, or account at least 4 days old at the reference date (day or month end) with at least 10 edits
7. `new_registered` — other registered accounts
8. `anonymous` — actor not linked to a registered user account, or a temporary account (`user_is_temp = 1` in SQL / `~YYYY-NNNNN-NN` name in build)

## 4. Definitions

- **Article edits / edits:** revisions in namespace 0.
- **Articles edited (site-wide):** `COUNT(DISTINCT rev_page)` in namespace 0 for the period.
- **Articles created (primary):** namespace 0, `rev_parent_id = 0`, `page_is_redirect = 0` (non-redirect new articles).
- **New pages incl. redirects:** namespace 0 `rev_parent_id = 0` regardless of redirect flag.
- **Bytes added:** sum of positive `(rev_len - parent_len)` for namespace 0 edits.
- **Net bytes:** sum of all `(rev_len - parent_len)` (including negative).
- **Average revision size:** sum of `rev_len` / edits for namespace 0 edits (mean page length after edit).
- **Active user:** distinct actor with at least one namespace 0 edit in the period.
- **Active days / hours:** distinct UTC dates / UTC date+hour buckets with namespace 0 edits.
- **Creation gap:** minutes between consecutive non-redirect article creations by the same user (all gaps); same-day gaps restrict both to the same UTC date.
- **User distributions:** mean, median, mode (most frequent value), population standard deviation, min, max, p25, p75, p90 across users in the group.
- **Top-10 users:** separate pages `top-2026-MM.html` and `top-2026.html`; tables by edits (all + non-bot/non-anonymous), articles created (non-redirect), bytes added, new pages incl. redirects, and (year) active days.

## 5. 2026 headline totals (this build)

Default view (bot-excluded):

- Namespace 0 edits: **884,106**
- Distinct articles edited: **254,923**
- New articles (non-redirect): **57,063**
- New pages incl. redirects: **78,815** (21,744 redirects)
- Bytes added: **1,088,016,155**
- Net bytes: **917,821,527**
- Active users: **44,186**
- Average article size: **27,741.15 bytes**
- Created-article average size: **10,697.74 bytes**
- Average creation gap: **3,061.97 min** (median **33.05 min**)
- Creators of new articles: **2,344**

All accounts including bots (header toggle ON):

- Namespace 0 edits: **4,212,103**
- Distinct articles edited: **1,250,098**
- New articles (non-redirect): **57,066**
- New pages incl. redirects: **84,732** (27,666 redirects)
- Bytes added: **1,337,845,705**
- Net bytes: **969,590,528**
- Active users: **44,214**
- Average article size: **14,952.05 bytes**
- Created-article average size: **10,697.22 bytes**
- Creators of new articles: **2,347**

### Group totals — default (bot-excluded)

| Group | Users | Edits | Avg edits/user | Avg articles created/user | Share of edits |
|---|---:|---:|---:|---:|---:|
| anonymous | 29,692 | 47,306 | 1.6 | 0.01 | 5.35% |
| new_registered | 10,083 | 19,180 | 1.9 | 0.08 | 2.17% |
| autoconfirmed | 3,719 | 145,695 | 39.2 | 2.95 | 16.48% |
| editor | 248 | 143,011 | 576.7 | 56.96 | 16.18% |
| advanced_editor | 414 | 404,811 | 977.8 | 50.23 | 45.79% |
| sysop | 15 | 56,273 | 3,751.5 | 461.73 | 6.37% |
| high_privilege | 12 | 67,786 | 5,648.8 | 256.83 | 7.67% |

### Group totals — bots included

| Group | Users | Edits | Avg edits/user | Avg articles created/user | Share of edits |
|---|---:|---:|---:|---:|---:|
| anonymous | 29,692 | 47,306 | 1.6 | 0.01 | 1.12% |
| new_registered | 10,083 | 19,180 | 1.9 | 0.08 | 0.46% |
| autoconfirmed | 3,719 | 145,695 | 39.2 | 2.95 | 3.46% |
| editor | 248 | 143,011 | 576.7 | 56.96 | 3.40% |
| advanced_editor | 414 | 404,811 | 977.8 | 50.23 | 9.61% |
| sysop | 15 | 56,273 | 3,751.5 | 461.73 | 1.34% |
| high_privilege | 12 | 67,786 | 5,648.8 | 256.83 | 1.61% |
| bot | 31 | 3,328,081 | 107,357.5 | 0.16 | 79.01% |

> Creation gaps include gaps across days/months between a user's creations; median is much lower than mean because of long inactive intervals. Month pages also show same-day gaps.

## 6. Rebuild

```bash
python3 fetch_data.py --workers 3 --year-stats
python3 fetch_data.py --nobot --year-stats --workers 3
python3 build_data.py
python3 build_data.py --exclude-bots --out data-nobot.json
python3 generate_pages.py
python3 -m http.server 8080
```

Open `http://localhost:8080` (HTTP is needed because `data.json` is fetched). Generated files: 391 HTML pages (389 standard analytics pages + `case-study.html` Arabic RTL case study + `blocks.html`) + `data.json`, `data-nobot.json`, `blocks.json`, `app.js`, `blocks.js`, `case-study-ar.js`, `style.css`.

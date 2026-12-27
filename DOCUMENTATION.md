# Documentation — English Wikipedia 2026 Analytics

## 1. Goal and scope

Static analytics site for **English Wikipedia (enwiki)** covering the **2026 full year** through the latest available replica revision (`2026-12-27 06:52:57 UTC` in this build).

- **Core scope:** namespace 0 (articles) only.
- **Timezone:** UTC for dates, hours, sessions/gaps and day boundaries.
- **Other namespaces:** reported separately in the namespace breakdown section only; they do not enter core statistics.
- **UI language:** English.
- **User groups:** mutually exclusive primary tiers (highest role) to prevent double counting.
- **Top user leaderboards:** separate HTML pages per month (and one yearly page), as requested. Group pages show averages/distributions, not user profiles.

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

1. `bot` — `ug_group = 'bot'`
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

## 5. 2026 headline totals (this build)

- Namespace 0 edits: **41,899,397**
- Distinct articles edited: **6,952,016**
- New articles (non-redirect): **197,606**
- New pages incl. redirects: **659,409** (461,803 redirects)
- Bytes added: **8,225,807,722**
- Net bytes: **4,715,850,232**
- Active users: **2,087,155**
- Created-article average size: **5,658 bytes**
- Average creation gap (non-redirect articles): **11,993.4 min** (median **968.55 min**)

> Creation gaps include gaps across days/months between a user's creations; median is much lower than mean because of long inactive intervals. Month pages also show same-day gaps.

## 6. Rebuild

```bash
python3 fetch_data.py --workers 3 --year-stats
python3 build_data.py
python3 generate_pages.py
python3 -m http.server 8080
```

Open `http://localhost:8080` (HTTP is needed because `data.json` is fetched). Generated files: 389 HTML pages + `data.json`, `app.js`, `style.css`.

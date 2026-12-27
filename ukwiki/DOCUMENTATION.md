# Ukrainian Wikipedia 2026 Analytics — Documentation

## Overview

Static HTML + client-rendered JSON analytics site for **Ukrainian Wikipedia (ukwiki)**, covering 2026 year-to-date through the latest replica timestamp (2026-12-27 UTC), namespace 0 (articles) only, UTC everywhere.

- Source database: `ukwiki` on the Toolforge analytics cluster via `ssh toolforge -> become lokasbot -> sql -N ukwiki`.
- Pages are static shells with `<script src="app.js">` (or `blocks.js`); data are loaded from `data.json` (all accounts) and `data-nobot.json` (bots excluded, default).
- Header **Include bots** toggle persists in `localStorage` key `wiki2026_include_bots` (default off).
- Sibling sites: English `/`, Arabic `/arwiki/`, Italian `/itwiki/`, Ukrainian `/ukwiki/`, Chinese `/zhwiki/`; cross-wiki hub `../wikis.html`; cross-wiki case study `../case-study.html` / `../arwiki/case-study.html`.

## Pages (390 generated HTML files)

Base pages (5): `index.html`, `all.html`, `groups.html`, `blocks.html`, `top-2026.html`.
Per month (24): `month-2026-MM.html` and `top-2026-MM.html` for 2026-01 … 2026-12.
Daily (361): `day-2026-01-01.html` … `day-2026-12-27.html` (every day loaded in `data.json`).
Total: 5 + 24 + 361 = 390.

## Metrics and definitions

- **Edits**: revisions in namespace 0.
- **Articles edited**: distinct namespace 0 pages (month-level uses site-wide `COUNT(DISTINCT rev_page)`; group/month uses per-user distinct page sums).
- **New articles**: `rev_parent_id = 0` with `page_is_redirect = 0` (`non_redirect_creations`); redirects reported separately.
- **Bytes added**: sum of positive byte deltas (`rev_len` minus parent length, clamped at 0); **net bytes**: sum of signed deltas.
- **Active users**: distinct actors with ≥1 namespace 0 edit in the period.
- **Creation gaps**: minutes between consecutive non-redirect creations by the same user (UTC); same-day gaps also reported.
- **Distributions**: mean, median, mode, population std, min, max, p25, p75, p90, bucket histograms.
- **Top users**: monthly and yearly top-10 leaderboards (separate pages); group pages show aggregate averages/distributions only.

## User group tiers

Anonymous/temporary, new registered, autoconfirmed, editor (explicit editor group), advanced-rights editors (autoreview, rollbacker, filemover, extendedmover, event-organizer, accountcreator and similar), sysops, high privilege (bureaucrat, checkuser, suppress, interface-admin, arbcom, founder), bots.

Bot detection uses both SQL (`GROUP_CASE` / `BOT_FILTER_WHERE`) and Python `classify` with the same rules: `bot` / `flow-bot` group flags or username containing `bot`, `بوت`, `бот`, `机器人`, `機器人`, `機械人` (case-insensitive). Temporary accounts (`user_is_temp=1` or `~YYYY-NNNNN`) classify as anonymous/temporary. Autoconfirmed is approximated at the reference date (registered ≥4 days and ≥10 edits) or by explicit confirmed/autoconfirmed group.

## Block-log analytics

`blocks.json` is built at repository root by `fetch_blocks.py --wiki ukwiki` + `build_blocks.py` from `raw/blocks_ukwiki.tsv` (base64-encoded `logging` + `comment` fields). It covers `log_type='block'` events in 2026 UTC: block actions = block + reblock; unblocks separate; reason categories, target types (registered/temporary/IP/IP range), duration buckets, scope, flags, top cleaned raw summaries and a keyword-based AI-related subset. Reason patterns cover English, Arabic, Italian, Ukrainian and Chinese keywords. In this wiki: 6,709 block actions, 74 unblocks, 2 AI-related block actions (0.03%).

## Rebuild

```bash
cd ukwiki
python3 fetch_data.py --workers 2 --year-stats
python3 fetch_data.py --nobot --year-stats --workers 2
python3 build_data.py
python3 build_data.py --exclude-bots --out data-nobot.json
python3 generate_pages.py
# from repository root for blocks:
python3 fetch_blocks.py --wiki ukwiki
python3 build_blocks.py ukwiki
```

## 2026 totals (bot-excluded default / all accounts)

- Bot-excluded: edits **1,156,169**, articles edited **387,979**, non-redirect creations **47,409**, active users **42,678**, bytes added **991,081,409**, average article size **28,581.81 B**, creators **3,370**.
- All accounts: edits **1,552,623**, articles edited **577,805**, non-redirect creations **48,860**, active users **42,728**, bytes added **1,025,732,069**, average article size **27,085.73 B**, creators **3,376**.

# Page-by-Page Help & Explanation Tracker

Last updated: 2026-12-27
Owner: `loka1/enwiki-2026-analytics`
Purpose: track every page type and section so user-help text, number explanations, acceptable-margin status, colours and `?` help popovers are never missed on any page.

## Current status

- **Overall status:** All generated pages are covered by the shared page guide and number-help layer.
- **Total HTML pages:** **1,953**
- **Pages missing `number-help.js`:** **0**
- **Pages missing the versioned stylesheet (`style.css?v=20261227h`):** **0**
- **Page guide injected on all page types:** **Yes** (verified on index, all, month, day, groups, top, blocks, hub, English case study, Arabic case study, and new-wiki pages)
- **Old inline explanation blocks under numbers:** **Removed** (0 pages)
- **Help popovers:** `?` icon beside every statistic, table number and chart title; opens on hover/focus/click; closes on outside click / `Esc`.
- **Bot switch:** Recomputes page guide, numbers, margins, colours and popovers.

## 1. Coverage by wiki

| Wiki | Directory | HTML pages | Page guide | `?` help | Margin/colour layer | Notes |
|---|---|---:|---|---|---|---|
| English | `/` | 392 | ✅ | ✅ | ✅ | Includes case study + 5-wiki hub + blocks |
| Arabic | `/arwiki/` | 391 | ✅ | ✅ | ✅ | Includes Arabic RTL case study + blocks |
| Italian | `/itwiki/` | 390 | ✅ | ✅ | ✅ | Includes blocks |
| Ukrainian | `/ukwiki/` | 390 | ✅ | ✅ | ✅ | Includes blocks |
| Chinese | `/zhwiki/` | 390 | ✅ | ✅ | ✅ | Includes blocks |
| **Total** | | **1,953** | ✅ | ✅ | ✅ | |

## 2. Page-type checklist (covers all 1,953 pages)

| Page type | File pattern | Count per wiki | Total across 5 wikis | Page guide title | Status |
|---|---|---:|---:|---|---|
| Year overview | `index.html` | 1 | 5 | How to read this overview page | ✅ Done |
| Full-year analysis | `all.html` | 1 | 5 | How to read the full-year page | ✅ Done |
| User groups | `groups.html` | 1 | 5 | How to read the user-groups page | ✅ Done |
| Yearly top users | `top-2026.html` | 1 | 5 | How to read the top-users page | ✅ Done |
| Block log & AI blocks | `blocks.html` | 1 | 5 | How to read the block-log page | ✅ Done |
| Monthly page | `month-YYYY-MM.html` | 12 | 60 | How to read this monthly page | ✅ Done |
| Monthly top users | `top-YYYY-MM.html` | 12 | 60 | How to read the top-users page | ✅ Done |
| Daily page | `day-YYYY-MM-DD.html` | 361 | 1,805 | How to read this daily page | ✅ Done |
| Five-wiki hub | `wikis.html` | 0 or 1 | 1 | How to read the five-wiki hub | ✅ Done |
| Case study (English) | `case-study.html` | 0 or 1 | 1 | How to read this case study | ✅ Done |
| Case study (Arabic RTL) | `arwiki/case-study.html` | 0 or 1 | 1 | كيف تقرأ دراسة الحالة هذه | ✅ Done |
| **Total** | | **390–392** | **1,953** | | ✅ |

### Exact page-count reconciliation

- Base pages per wiki: `1 index + 1 all + 1 groups + 1 top-2026 + 1 blocks + 12 monthly + 12 monthly-top + 361 daily = 390`
- English: `390 + 1 case study + 1 hub = 392`
- Arabic: `390 + 1 Arabic case study = 391`
- Italian / Ukrainian / Chinese: `390 each`
- Grand total: `392 + 391 + 390 + 390 + 390 = 1,953` ✅

## 3. Content shown on every page

Each page now has:

- **Page guide panel at top** (`#page-guide-box`):
  - Clear title (“How to read this page”)
  - Short intro naming the wiki, period, UTC and bot state
  - 3–5 plain-language bullets
  - Collapsible Show/Hide guide button
- **`?` help icon beside every statistic card, table number and chart title**
- **Help popover contents:**
  - Value
  - What it means (plain language)
  - How to read it (interpretation guidance)
  - Acceptable margin / reference policy
  - How it’s counted (simple method)
  - Keep in mind (caution)
  - Status chip (inside margin / outside margin ×N / high / elevated / descriptive)
- **Colours:** high = red, elevated = amber, directional good = green, neutral = default text.
- **Raw totals:** clearly labelled as size-dependent — no misleading “outside margin” warning; per-editor and per-100k rates carry the ±10% Arabic-baseline margin.
- **Data consistency checks:** ±0.5% / ±5 events tolerance.

## 4. Case Study section checklist (36 sections × 2 languages)

### Part 1 — Five-wiki comparison against Arabic baseline (9 sections)

- [x] `abstract` — Abstract & executive summary
- [x] `guide` — How to read this case study
- [x] `methodology` — Data, scope & methodology
- [x] `five-wikis` — Arabic-baseline master comparison
- [x] `five-wiki-content` — Content footprint, article size & creation
- [x] `five-wiki-groups` — Community composition & participation
- [x] `five-wiki-time` — Time, seasonality & activity rhythm
- [x] `five-wiki-scorecard` — Arabic-baseline scorecard & rankings
- [x] `five-wiki-blocks` — Moderation, block logs & AI-related blocks

### Part 2 — Detailed five-wiki tables & lists (27 sections)

- [x] `headline` — Raw totals
- [x] `normalization` — Scaling to Arabic Wikipedia’s user base
- [x] `intensity` — Per-active-user editing, creations & growth
- [x] `content-size` — Article length, bytes & content footprint
- [x] `creations` — How new articles are created
- [x] `groups` — Contributor groups
- [x] `monthly` — Month-by-month activity
- [x] `activity` — Time of day & weekday
- [x] `concentration` — Top-user & top-article concentration
- [x] `top-editors` — Top 10 editors side by side
- [x] `top-creators` — Top 10 creators side by side
- [x] `monthly-top` — Monthly leaders
- [x] `top-articles` — Most-edited articles side by side
- [x] `group-dist` — Edits per user by group
- [x] `productivity` — Participation levels
- [x] `correlations` — Monthly relationships & consistency checks
- [x] `namespaces` — Non-article namespaces
- [x] `scorecard` — Full 22-measure scorecard with Arabic rank
- [x] `bots` — Bot sensitivity (all vs bots excluded)
- [x] `blocks` — Block logs, reasons, timing & targets
- [x] `ai-blocks` — AI-related blocks
- [x] `faq` — Common questions
- [x] `reconciliation` — Data checks & reconciliation
- [x] `limitations` — Limits of the numbers
- [x] `conclusion` — Conclusion
- [x] `pages` — Links to every wiki’s pages
- [x] `appendix` — Formulas & definitions

- [x] English case study page guide present
- [x] Arabic RTL case study page guide present
- [x] All case-study tables have one column per wiki (Arabic = baseline)
- [x] All case-study charts have five wiki series

## 5. Block-log page sections (6 sections × 5 wikis)

- [x] `overview` — Block activity at a glance
- [x] `time` — When blocks happen
- [x] `reasons` — Why accounts are blocked
- [x] `targets` — Who is blocked
- [x] `ai` — AI-related blocks
- [x] `methodology` — Methodology, definitions & caveats
- [x] Page guide on all five block pages
- [x] `?` help icons on cards, tables and charts
- [x] High/elevated colour flags (e.g. Arabic block rate and AI rate)

## 6. Core metric coverage checklist

- [x] Active users
- [x] Article edits (namespace 0)
- [x] Articles edited (distinct pages)
- [x] New articles (non-redirect)
- [x] New pages incl. redirects
- [x] Redirect share
- [x] Creators of new articles
- [x] Bytes added
- [x] Net bytes
- [x] Mean article length
- [x] Average new-article size
- [x] Bytes added per edit
- [x] Edits per active editor
- [x] New articles per active editor
- [x] Bytes added per active editor
- [x] Active days / active hours
- [x] Edits per active day / hour
- [x] Creation gap (avg / median / P90 / same-day)
- [x] Minor edit share
- [x] User groups & group distributions
- [x] Top-10 concentration
- [x] Top-20 articles concentration
- [x] Block actions / per 100k / unblocks / targets / reasons / durations
- [x] AI-related blocks / per 100k / subcategories
- [x] Bot share and bot sensitivity
- [x] Reconciliation differences
- [x] Namespace shares
- [x] Arabic-baseline ratios and Arabic rank

## 7. Tracking rules for future changes

Whenever a new page, section, chart table or metric is added:

1. Add the page type or section to this file with a checkbox.
2. Make sure its HTML shell includes `number-help.js?v=…` and versioned `style.css?v=…`.
3. Ensure the metric has an entry in `number-help.js` (meaning, how to read, margin policy, formula, caution, severity).
4. Run the verification checklist below.
5. Update the “Last updated” line and page counts.

## 8. Verification commands

```bash
# 1) Count HTML pages per wiki (expected 392/391/390/390/390 = 1,953)
python3 - <<'PY'
from pathlib import Path
for d in ['.','arwiki','itwiki','ukwiki','zhwiki']:
    print(d, len(list(Path(d).glob('*.html'))))
PY

# 2) Ensure every generated HTML page loads the help script & stylesheet
python3 - <<'PY'
from pathlib import Path
for d in ['.','arwiki','itwiki','ukwiki','zhwiki']:
    miss=[f for f in Path(d).glob('*.html') if 'number-help.js' not in f.read_text(errors='replace') or 'style.css?v=' not in f.read_text(errors='replace')]
    print(d, 'missing:', len(miss))
PY
```

## 10. Header clarity & site usability (all 1,953 pages)

- [x] Top navigation labels rewritten in plain language: Overview · Full year · User groups · Block log · Top editors · Compare 5 wikis · All 5 wikis · Page guide · Switch wiki · Include bots.
- [x] Every header link has an explanatory `title` tooltip.
- [x] Brand/logo is clickable and returns to the wiki overview.
- [x] **Page guide** header button jumps to (and expands) the page guide on every page.
- [x] Arabic case-study header and month navigation fully localised in Arabic.
- [x] Month navigation labels updated in every wiki app/blocks/case-study script (Overview, Full year, User groups, Top editors, Block log).
- [x] Skip-to-content link and keyboard focus outlines on all controls.
- [x] Floating **Back to top** button after scrolling.
- [x] Keyboard-focusable scrollable table regions with accessible labels.
- [x] Active navigation links get `aria-current="page"`.
- [x] Hover/focus states for nav pills, cards, stats and table rows; improved mobile spacing/tap targets; print styles.
- [x] Versioned assets (`number-help.js?v=20261227j`, `style.css?v=20261227j`) on all 1,953 HTML pages.

## 9. Changelog for help layer

- [x] Added central `number-help.js` (and kept `page-annotations.js` synced) with per-number explanations, margins, status and colour classes.
- [x] Replaced visible inline notes with `?` icons and hover/click popover.
- [x] Simplified/expanded help text: meaning, how to read, how counted, caution, margin and status.
- [x] Raw totals no longer falsely flagged “outside margin”; per-editor and per-100k rates keep ±10% margin.
- [x] Fixed English bot-excluded averages: `16.94` edits/editor, `0.31` avg creations/editor, `3,700.76` bytes/editor.
- [x] Added page-level “How to read this page” guide for every page type (all 1,953 pages).
- [x] Versioned assets to bypass browser caches across all HTML pages.

**Status: complete for all currently generated pages.** ✅

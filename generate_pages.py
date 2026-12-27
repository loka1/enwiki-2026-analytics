#!/usr/bin/env python3
"""Generate static HTML shells for the enwiki 2026 analytics site.

Actual content is rendered client-side from data.json by app.js.
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA_PATH = ROOT / "data.json"

TEMPLATE = """<!DOCTYPE html>
<html lang="en" dir="ltr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{title} — {sitename}</title>
  <meta name="description" content="{description}" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="style.css?v=20261227j" />
</head>
<body data-page="{page}" data-month="{month}" data-date="{date}">
  <div class="wrap">
    <div class="topbar">
      <a class="brand" href="index.html" title="Back to year overview"><span class="dot">📊</span> {brand}</a>
      <nav class="topnav" aria-label="Main navigation">
        <a href="index.html" data-nav="index" title="Year at a glance: main numbers for 2026">Overview</a>
        <a href="all.html" data-nav="all" title="Full-year analysis: trends, user groups, activity and distributions">Full year</a>
        <a href="groups.html" data-nav="groups" title="Contributor groups, tiers, averages and distributions">User groups</a>
        <a href="blocks.html" data-nav="blocks" title="Block-log activity, reasons, timing and AI-related blocks">Block log</a>
        <a href="top-2026.html" data-nav="top-year" title="Top 10 editors and article creators for 2026">Top editors</a>
        <a href="case-study.html" data-nav="case-study" title="Detailed comparison of all five wikis against Arabic Wikipedia (1.00× baseline)">Compare 5 wikis</a>
        <a href="wikis.html" title="Overview hub comparing all five Wikipedia projects">All 5 wikis</a>
        <a href="#page-guide-box" class="nav-help" id="navPageGuide" title="Jump to the short guide explaining how to read this page">Page guide</a>
        <details class="wiki-menu">
          <summary title="Switch to another Wikipedia project">🌐 Switch wiki</summary>
          <div class="wiki-menu-list">
            <a href="index.html">English Wikipedia</a>
            <a href="arwiki/index.html">Arabic Wikipedia</a>
            <a href="itwiki/index.html">Italian Wikipedia</a>
            <a href="ukwiki/index.html">Ukrainian Wikipedia</a>
            <a href="zhwiki/index.html">Chinese Wikipedia</a>
            <div class="wiki-menu-sep"></div>
            <a href="wikis.html" title="Overview hub comparing all five Wikipedia projects">All 5 wikis</a>
          </div>
        </details>{langswitch}
        <label class="bot-toggle" title="Include bot accounts in every number across the site (default: excluded)">
          <input type="checkbox" id="includeBotsToggle" />
          <span class="bots-track"><span class="bots-thumb"></span></span>
          <span class="bots-label">Include bots</span>
        </label>
      </nav>
    </div>
    <nav class="navdays" id="navdays" aria-label="Months"></nav>
    <div id="app"></div>
    <div id="loading" class="loading">Loading data.json ...</div>
    <main id="main" style="display:none"></main>
    <footer id="footer" class="footer"></footer>
  </div>
  {extra_scripts}<script src="{script}"></script>
  <script src="number-help.js?v=20261227j"></script>
</body>
</html>
"""

MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]


def write_page(filename, title, description, page, month="", date="", script="app.js", langswitch="", brand="English Wikipedia · 2026 Analytics", sitename="English Wikipedia 2026 Analytics", extra_scripts=""):
    html = TEMPLATE.format(
        title=title,
        sitename=sitename,
        brand=brand,
        description=description,
        page=page,
        month=month,
        date=date,
        script=script,
        langswitch=langswitch,
        extra_scripts=extra_scripts,
    )
    (ROOT / filename).write_text(html, encoding="utf-8")


def main():
    data = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    months = data["meta"]["months"]
    count = 0

    write_page("index.html", "Home", "English Wikipedia 2026 edits, articles created, bytes, groups and monthly analytics.", "index")
    write_page("all.html", "All Year 2026", "Full-year 2026 analysis of English Wikipedia article namespace edits, creations, groups and distributions.", "all")
    write_page("groups.html", "User Groups", "English Wikipedia 2026 contributor analysis by user group tier.", "groups")
    write_page("top-2026.html", "Top Users 2026", "Top 10 English Wikipedia users of 2026 by edits, articles created and bytes added.", "top-year")
    write_page("case-study.html", "Five Wikipedias in 2026", "Cross-wiki 2026 case study comparing English, Arabic, Italian, Ukrainian and Chinese Wikipedia, normalized by active users and content footprint.", "case-study", script="case-study.js?v=20261227d", extra_scripts='<script src="five-wiki-case.js?v=20261227d"></script>\n  <script src="five-wiki-case-part2.js?v=20261227d"></script>\n  ', langswitch='<span class="lang-switch" aria-label="Language"><span class="active">English</span><a href="arwiki/case-study.html" hreflang="ar">العربية</a></span>')
    write_page("blocks.html", "Blocked Users & Moderation", "English Wikipedia 2026 block log analytics: block reasons, timing by month/week, targets, durations and AI-related blocks.", "blocks", script="blocks.js")
    write_page("wikis.html", "All Wikis — 5-Wiki Overview", "Cross-wiki 2026 overview of English, Arabic, Italian, Ukrainian and Chinese Wikipedia analytics.", "wikis", script="wikis.js", brand="Wikipedia 2026 Analytics · Five-Wiki Overview", sitename="Wikipedia 2026 Analytics")
    count += 7

    for ym in months:
        y, m = map(int, ym.split("-"))
        label = f"{MONTH_NAMES[m - 1]} {y}"
        write_page(
            f"month-{ym}.html", label,
            f"English Wikipedia {label} analytics: edits, articles created, bytes, groups, distributions and daily pages.",
            "month", month=ym,
        )
        write_page(
            f"top-{ym}.html", f"Top 10 Users — {label}",
            f"Top 10 English Wikipedia users of {label} by edits, articles created and bytes added.",
            "top-month", month=ym,
        )
        count += 2

        month_obj = data["months"].get(ym, {})
        for d in month_obj.get("days", []):
            date = d["date"]
            dd = int(date[8:10])
            write_page(
                f"day-{date}.html", f"{MONTH_NAMES[m - 1]} {dd}, {y}",
                f"English Wikipedia daily analytics for {date} (UTC, namespace 0).",
                "day", month=ym, date=date,
            )
            count += 1

    print(f"generated {count} HTML files")


if __name__ == "__main__":
    main()

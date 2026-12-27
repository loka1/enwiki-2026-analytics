#!/usr/bin/env python3
"""Generate static HTML shells for the arwiki 2026 analytics site.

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
  <title>{title} — Arabic Wikipedia 2026 Analytics</title>
  <meta name="description" content="{description}" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="style.css?v=20261227h" />
</head>
<body data-page="{page}" data-month="{month}" data-date="{date}">
  <div class="wrap">
    <div class="topbar">
      <div class="brand"><span class="dot">📊</span> Arabic Wikipedia · 2026 Analytics</div>
      <nav class="topnav" aria-label="Main navigation">
        <a href="index.html" data-nav="index">Overview</a>
        <a href="all.html" data-nav="all">Year 2026</a>
        <a href="groups.html" data-nav="groups">User groups</a>
        <a href="blocks.html" data-nav="blocks">Block log</a>
        <a href="top-2026.html" data-nav="top-year">Top editors</a>
        <a href="../case-study.html">Compare wikis</a>
        <a href="../wikis.html">5-wiki hub</a>
        <details class="wiki-menu">
          <summary>🌐 Switch wiki</summary>
          <div class="wiki-menu-list">
            <a href="../index.html">English Wikipedia</a>
            <a href="index.html">Arabic Wikipedia</a>
            <a href="../itwiki/index.html">Italian Wikipedia</a>
            <a href="../ukwiki/index.html">Ukrainian Wikipedia</a>
            <a href="../zhwiki/index.html">Chinese Wikipedia</a>
            <div class="wiki-menu-sep"></div>
            <a href="../wikis.html">5-wiki hub</a>
          </div>
        </details>
        <label class="bot-toggle" title="Show numbers with bot accounts included (default: bots are excluded)">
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
  <script src="{script}"></script>
  <script src="../number-help.js?v=20261227h"></script>
</body>
</html>
"""

MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]


def write_page(filename, title, description, page, month="", date="", script="app.js"):
    html = TEMPLATE.format(
        title=title,
        description=description,
        page=page,
        month=month,
        date=date,
        script=script,
    )
    (ROOT / filename).write_text(html, encoding="utf-8")



CASE_AR_TEMPLATE = """<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>خمس ويكيبيديات في 2026 — دراسة حالة مقابل المرجع العربي</title>
  <meta name="description" content="دراسة حالة بحثية تقارن ويكيبيديا الإنجليزية والعربية والإيطالية والأوكرانية والصينية في 2026 بعد تطبيع الأرقام حسب المستخدمين النشطين وحجم المحتوى." />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Noto+Kufi+Arabic:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="style.css?v=20261227h" />
</head>
<body data-page="case-study" data-lang="ar">
  <div class="wrap">
    <div class="topbar">
      <div class="brand"><span class="dot">📊</span> دراسة حالة · خمس ويكيبيديات 2026</div>
      <nav class="topnav" aria-label="التنقل الرئيسي">
        <a href="index.html">نظرة عامة</a>
        <a href="all.html">2026 بالأرقام</a>
        <a href="groups.html">مجموعات المستخدمين</a>
        <a href="top-2026.html">أفضل المحررين</a>
        <a href="case-study.html" class="active" data-nav="case-study">مقارنة الويكيبيديا الخمس</a>
        <a href="blocks.html">سجل المنع</a>
        <a href="../wikis.html">الويكيبيديا الخمس</a>
        <details class="wiki-menu">
          <summary>🌐 تبديل الويكي</summary>
          <div class="wiki-menu-list">
            <a href="../index.html">الإنجليزية</a>
            <a href="index.html">العربية</a>
            <a href="../itwiki/index.html">الإيطالية</a>
            <a href="../ukwiki/index.html">الأوكرانية</a>
            <a href="../zhwiki/index.html">الصينية</a>
            <div class="wiki-menu-sep"></div>
            <a href="../wikis.html">مركز الويكيبيديا الخمس</a>
          </div>
        </details>
        <span class="lang-switch" aria-label="اللغة"><a href="../case-study.html" hreflang="en">English</a><span class="active">العربية</span></span>
        <label class="bot-toggle" title="عرض الأرقام مع أو بدون حسابات البوت (افتراضيًا: بدون بوتات)">
          <input type="checkbox" id="includeBotsToggle" />
          <span class="bots-track"><span class="bots-thumb"></span></span>
          <span class="bots-label">تضمين البوتات</span>
        </label>
      </nav>
    </div>
    <nav class="navdays" id="navdays" aria-label="الأشهر"></nav>
    <div id="app"></div>
    <div id="loading" class="loading">جارٍ تحميل بيانات الويكيبيديا الخمس ...</div>
    <main id="main" style="display:none"></main>
    <footer id="footer" class="footer"></footer>
  </div>
  <script src="../five-wiki-case.js?v=20261227d"></script>
  <script src="../five-wiki-case-part2.js?v=20261227d"></script>
  <script src="case-study-ar.js?v=20261227d"></script>
  <script src="../number-help.js?v=20261227h"></script>
</body>
</html>
"""


def write_case_study_ar():
    (ROOT / "case-study.html").write_text(CASE_AR_TEMPLATE, encoding="utf-8")


def main():
    data = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    months = data["meta"]["months"]
    count = 0

    write_page("index.html", "Home", "Arabic Wikipedia 2026 edits, articles created, bytes, groups and monthly analytics.", "index")
    write_page("all.html", "All Year 2026", "Full-year 2026 analysis of Arabic Wikipedia article namespace edits, creations, groups and distributions.", "all")
    write_page("groups.html", "User Groups", "Arabic Wikipedia 2026 contributor analysis by user group tier.", "groups")
    write_page("top-2026.html", "Top Users 2026", "Top 10 Arabic Wikipedia users of 2026 by edits, articles created and bytes added.", "top-year")
    write_page("blocks.html", "Blocked Users & Moderation", "Arabic Wikipedia 2026 block log analytics: block reasons, timing by month/week, targets, durations and AI-related blocks.", "blocks", script="blocks.js")
    count += 5

    for ym in months:
        y, m = map(int, ym.split("-"))
        label = f"{MONTH_NAMES[m - 1]} {y}"
        write_page(
            f"month-{ym}.html", label,
            f"Arabic Wikipedia {label} analytics: edits, articles created, bytes, groups, distributions and daily pages.",
            "month", month=ym,
        )
        write_page(
            f"top-{ym}.html", f"Top 10 Users — {label}",
            f"Top 10 Arabic Wikipedia users of {label} by edits, articles created and bytes added.",
            "top-month", month=ym,
        )
        count += 2

        month_obj = data["months"].get(ym, {})
        for d in month_obj.get("days", []):
            date = d["date"]
            dd = int(date[8:10])
            write_page(
                f"day-{date}.html", f"{MONTH_NAMES[m - 1]} {dd}, {y}",
                f"Arabic Wikipedia daily analytics for {date} (UTC, namespace 0).",
                "day", month=ym, date=date,
            )
            count += 1

    write_case_study_ar()
    count += 1
    print(f"generated {count} HTML files")


if __name__ == "__main__":
    main()

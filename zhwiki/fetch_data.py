#!/usr/bin/env python3
"""Fetch zhwiki 2026 aggregate data from Toolforge replica.

Uses ssh toolforge -> become lokasbot -> sql -N zhwiki.
SQL is passed on stdin to avoid shell quoting issues.
Writes tab-separated files under raw/.
"""
import argparse
import os
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

RAW = Path(__file__).resolve().parent / "raw"
RAW.mkdir(exist_ok=True)

MONTHS = [f"2026-{m:02d}" for m in range(1, 13)]


def month_bounds(ym):
    y, m = map(int, ym.split("-"))
    start = f"{y:04d}{m:02d}01000000"
    if m == 12:
        end = f"{y+1:04d}0101000000"
    else:
        end = f"{y:04d}{m+1:02d}01000000"
    return start, end


# SQL classification shared with Python build (must stay in sync)
GROUP_CASE = """
CASE
  WHEN u.user_is_temp = 1 OR a.actor_user IS NULL THEN 'anonymous'
  WHEN ug.is_bot = 1 OR LOWER(CONVERT(a.actor_name USING utf8mb4)) LIKE '%bot%' OR CONVERT(a.actor_name USING utf8mb4) LIKE '%بوت%' OR LOWER(CONVERT(a.actor_name USING utf8mb4)) LIKE '%бот%' OR CONVERT(a.actor_name USING utf8mb4) LIKE '%机器人%' OR CONVERT(a.actor_name USING utf8mb4) LIKE '%機器人%' OR CONVERT(a.actor_name USING utf8mb4) LIKE '%機械人%' THEN 'bot'
  WHEN ug.is_high = 1 THEN 'high_privilege'
  WHEN ug.is_sysop = 1 THEN 'sysop'
  WHEN ug.is_advanced = 1 THEN 'advanced_editor'
  WHEN ug.is_extended = 1 THEN 'extended_confirmed'
  WHEN (ug.is_confirmed = 1 OR (
        u.user_registration IS NOT NULL
        AND u.user_registration <= DATE_FORMAT(DATE_SUB(x.d, INTERVAL 4 DAY), '%Y%m%d%H%i%s')
        AND COALESCE(u.user_editcount, 0) >= 10
  )) THEN 'autoconfirmed'
  ELSE 'new_registered'
END
"""

GROUP_JOIN = """
LEFT JOIN (
  SELECT ug_user,
    MAX(ug_group IN ('bot','flow-bot')) AS is_bot,
    MAX(ug_group IN ('bureaucrat','checkuser','suppress','interface-admin','founder','arbcom')) AS is_high,
    MAX(ug_group = 'sysop') AS is_sysop,
    MAX(ug_group IN ('autoreviewer','rollbacker','patroller','templateeditor','abusefilter-helper','abusefilter','transwiki','massmessage-sender','electionclerk','event-organizer','accountcreator','filemover','extendedmover','reviewer','eventcoordinator','import','botadmin')) AS is_advanced,
    MAX(ug_group = 'extendedconfirmed') AS is_extended,
    MAX(ug_group IN ('confirmed','autoconfirmed')) AS is_confirmed
  FROM user_groups
  WHERE ug_expiry IS NULL OR ug_expiry > '20261227000000'
  GROUP BY ug_user
) ug ON ug.ug_user = u.user_id
"""


BOT_FILTER_JOIN = """
LEFT JOIN actor ba ON ba.actor_id = r.rev_actor
LEFT JOIN user bu ON bu.user_id = ba.actor_user
LEFT JOIN (
  SELECT DISTINCT ug_user
  FROM user_groups
  WHERE ug_group IN ('bot','flow-bot')
    AND (ug_expiry IS NULL OR ug_expiry > '20261227000000')
) botug ON botug.ug_user = bu.user_id
"""

BOT_FILTER_WHERE = " AND botug.ug_user IS NULL AND (ba.actor_name IS NULL OR (LOWER(CONVERT(ba.actor_name USING utf8mb4)) NOT LIKE '%bot%' AND CONVERT(ba.actor_name USING utf8mb4) NOT LIKE '%بوت%' AND LOWER(CONVERT(ba.actor_name USING utf8mb4)) NOT LIKE '%бот%' AND CONVERT(ba.actor_name USING utf8mb4) NOT LIKE '%机器人%' AND CONVERT(ba.actor_name USING utf8mb4) NOT LIKE '%機器人%' AND CONVERT(ba.actor_name USING utf8mb4) NOT LIKE '%機械人%'))"


def sql_user_groups():
    return """
SELECT ug_user, ug_group
FROM user_groups
WHERE ug_expiry IS NULL OR ug_expiry > '20261227000000'
ORDER BY ug_user, ug_group
"""


def sql_monthly_users(start, end):
    return f"""
SELECT
  x.rev_actor, a.actor_user, a.actor_name, u.user_editcount, u.user_registration,
  x.edits, x.pages, x.creations, x.added, x.net,
  x.active_days, x.active_hours, x.len_sum, x.minor
FROM (
  SELECT r.rev_actor,
    COUNT(*) AS edits,
    COUNT(DISTINCT r.rev_page) AS pages,
    SUM(r.rev_parent_id = 0) AS creations,
    SUM(GREATEST(COALESCE(r.rev_len,0) - COALESCE(pp.rev_len,0), 0)) AS added,
    SUM(COALESCE(r.rev_len,0) - COALESCE(pp.rev_len,0)) AS net,
    COUNT(DISTINCT DATE(r.rev_timestamp)) AS active_days,
    COUNT(DISTINCT CONCAT(DATE(r.rev_timestamp), ' ', HOUR(r.rev_timestamp))) AS active_hours,
    SUM(COALESCE(r.rev_len,0)) AS len_sum,
    SUM(r.rev_minor_edit) AS minor
  FROM revision_userindex r
  JOIN page p ON p.page_id = r.rev_page
  LEFT JOIN revision_userindex pp ON pp.rev_id = r.rev_parent_id
  WHERE r.rev_timestamp >= '{start}' AND r.rev_timestamp < '{end}'
    AND p.page_namespace = 0
  GROUP BY r.rev_actor
) x
JOIN actor a ON a.actor_id = x.rev_actor
LEFT JOIN user u ON u.user_id = a.actor_user
"""


def sql_daily_stats(start, end, exclude_bots=False):
    delta = "COALESCE(r.rev_len,0) - COALESCE(pp.rev_len,0)"
    length = "COALESCE(r.rev_len,0)"
    bot_join = BOT_FILTER_JOIN if exclude_bots else ""
    bot_where = BOT_FILTER_WHERE if exclude_bots else ""
    return f"""
SELECT
  DATE(r.rev_timestamp) AS d,
  COUNT(*) AS edits,
  COUNT(DISTINCT r.rev_page) AS pages,
  SUM(r.rev_parent_id = 0) AS creations,
  SUM(GREATEST({delta}, 0)) AS added,
  SUM({delta}) AS net,
  COUNT(DISTINCT r.rev_actor) AS active_users,
  SUM({length}) AS len_sum,
  SUM(r.rev_minor_edit) AS minor,
  SUM(CASE WHEN {delta} < 0 THEN 1 ELSE 0 END) AS d_neg,
  SUM(CASE WHEN {delta} = 0 THEN 1 ELSE 0 END) AS d_zero,
  SUM(CASE WHEN {delta} BETWEEN 1 AND 100 THEN 1 ELSE 0 END) AS d_1_100,
  SUM(CASE WHEN {delta} BETWEEN 101 AND 500 THEN 1 ELSE 0 END) AS d_101_500,
  SUM(CASE WHEN {delta} BETWEEN 501 AND 2000 THEN 1 ELSE 0 END) AS d_501_2k,
  SUM(CASE WHEN {delta} BETWEEN 2001 AND 10000 THEN 1 ELSE 0 END) AS d_2k_10k,
  SUM(CASE WHEN {delta} > 10000 THEN 1 ELSE 0 END) AS d_gt10k,
  SUM(CASE WHEN {length} < 1024 THEN 1 ELSE 0 END) AS s_lt1k,
  SUM(CASE WHEN {length} BETWEEN 1024 AND 5119 THEN 1 ELSE 0 END) AS s_1k_5k,
  SUM(CASE WHEN {length} BETWEEN 5120 AND 10239 THEN 1 ELSE 0 END) AS s_5k_10k,
  SUM(CASE WHEN {length} BETWEEN 10240 AND 51199 THEN 1 ELSE 0 END) AS s_10k_50k,
  SUM(CASE WHEN {length} BETWEEN 51200 AND 102399 THEN 1 ELSE 0 END) AS s_50k_100k,
  SUM(CASE WHEN {length} >= 102400 THEN 1 ELSE 0 END) AS s_gt100k
FROM revision_userindex r
JOIN page p ON p.page_id = r.rev_page
LEFT JOIN revision_userindex pp ON pp.rev_id = r.rev_parent_id
{bot_join}
WHERE r.rev_timestamp >= '{start}' AND r.rev_timestamp < '{end}'
  AND p.page_namespace = 0{bot_where}
GROUP BY DATE(r.rev_timestamp) WITH ROLLUP
"""


def sql_daily_group_hour(start, end):
    delta = "COALESCE(r.rev_len,0) - COALESCE(pp.rev_len,0)"
    return f"""
SELECT
  x.d, {GROUP_CASE.strip()} AS grp, x.h,
  SUM(x.edits) AS edits,
  SUM(x.creations) AS creations,
  SUM(x.added) AS added,
  SUM(x.net) AS net
FROM (
  SELECT r.rev_actor,
    DATE(r.rev_timestamp) AS d,
    HOUR(r.rev_timestamp) AS h,
    COUNT(*) AS edits,
    SUM(r.rev_parent_id = 0) AS creations,
    SUM(GREATEST({delta}, 0)) AS added,
    SUM({delta}) AS net
  FROM revision_userindex r
  JOIN page p ON p.page_id = r.rev_page
  LEFT JOIN revision_userindex pp ON pp.rev_id = r.rev_parent_id
  WHERE r.rev_timestamp >= '{start}' AND r.rev_timestamp < '{end}'
    AND p.page_namespace = 0
  GROUP BY r.rev_actor, d, h
) x
JOIN actor a ON a.actor_id = x.rev_actor
LEFT JOIN user u ON u.user_id = a.actor_user
{GROUP_JOIN}
GROUP BY x.d, grp, x.h
ORDER BY x.d, grp, x.h
"""


def sql_creations(start, end):
    return f"""
SELECT
  r.rev_actor, r.rev_id, r.rev_timestamp, r.rev_page, p.page_title,
  COALESCE(r.rev_len,0), p.page_is_redirect
FROM revision_userindex r
JOIN page p ON p.page_id = r.rev_page
WHERE r.rev_timestamp >= '{start}' AND r.rev_timestamp < '{end}'
  AND p.page_namespace = 0
  AND r.rev_parent_id = 0
ORDER BY r.rev_timestamp, r.rev_id
"""


def sql_top_articles(start, end, exclude_bots=False):
    delta = "COALESCE(r.rev_len,0) - COALESCE(pp.rev_len,0)"
    bot_join = BOT_FILTER_JOIN if exclude_bots else ""
    bot_where = BOT_FILTER_WHERE if exclude_bots else ""
    return f"""
SELECT
  p.page_id, p.page_title, COUNT(*) AS edits,
  COUNT(DISTINCT r.rev_actor) AS editors,
  SUM(GREATEST({delta}, 0)) AS added,
  SUM({delta}) AS net
FROM revision_userindex r
JOIN page p ON p.page_id = r.rev_page
LEFT JOIN revision_userindex pp ON pp.rev_id = r.rev_parent_id
{bot_join}
WHERE r.rev_timestamp >= '{start}' AND r.rev_timestamp < '{end}'
  AND p.page_namespace = 0{bot_where}
GROUP BY p.page_id, p.page_title
ORDER BY edits DESC, added DESC
LIMIT 20
"""


def sql_namespaces(start, end, exclude_bots=False):
    bot_join = BOT_FILTER_JOIN if exclude_bots else ""
    bot_where = BOT_FILTER_WHERE if exclude_bots else ""
    return f"""
SELECT p.page_namespace, COUNT(*) AS c
FROM revision_userindex r
JOIN page p ON p.page_id = r.rev_page
{bot_join}
WHERE r.rev_timestamp >= '{start}' AND r.rev_timestamp < '{end}'{bot_where}
GROUP BY p.page_namespace
ORDER BY c DESC
"""



def sql_year_stats(exclude_bots=False):
    delta = "COALESCE(r.rev_len,0) - COALESCE(pp.rev_len,0)"
    bot_join = BOT_FILTER_JOIN if exclude_bots else ""
    bot_where = BOT_FILTER_WHERE if exclude_bots else ""
    length = "COALESCE(r.rev_len,0)"
    return f"""
SELECT
  COUNT(*) AS edits,
  COUNT(DISTINCT r.rev_page) AS pages,
  SUM(r.rev_parent_id = 0) AS creations,
  SUM(GREATEST({delta}, 0)) AS added,
  SUM({delta}) AS net,
  COUNT(DISTINCT r.rev_actor) AS active_users,
  SUM({length}) AS len_sum,
  SUM(r.rev_minor_edit) AS minor,
  SUM(CASE WHEN {delta} < 0 THEN 1 ELSE 0 END) AS d_neg,
  SUM(CASE WHEN {delta} = 0 THEN 1 ELSE 0 END) AS d_zero,
  SUM(CASE WHEN {delta} BETWEEN 1 AND 100 THEN 1 ELSE 0 END) AS d_1_100,
  SUM(CASE WHEN {delta} BETWEEN 101 AND 500 THEN 1 ELSE 0 END) AS d_101_500,
  SUM(CASE WHEN {delta} BETWEEN 501 AND 2000 THEN 1 ELSE 0 END) AS d_501_2k,
  SUM(CASE WHEN {delta} BETWEEN 2001 AND 10000 THEN 1 ELSE 0 END) AS d_2k_10k,
  SUM(CASE WHEN {delta} > 10000 THEN 1 ELSE 0 END) AS d_gt10k,
  SUM(CASE WHEN {length} < 1024 THEN 1 ELSE 0 END) AS s_lt1k,
  SUM(CASE WHEN {length} BETWEEN 1024 AND 5119 THEN 1 ELSE 0 END) AS s_1k_5k,
  SUM(CASE WHEN {length} BETWEEN 5120 AND 10239 THEN 1 ELSE 0 END) AS s_5k_10k,
  SUM(CASE WHEN {length} BETWEEN 10240 AND 51199 THEN 1 ELSE 0 END) AS s_10k_50k,
  SUM(CASE WHEN {length} BETWEEN 51200 AND 102399 THEN 1 ELSE 0 END) AS s_50k_100k,
  SUM(CASE WHEN {length} >= 102400 THEN 1 ELSE 0 END) AS s_gt100k
FROM revision_userindex r
JOIN page p ON p.page_id = r.rev_page
LEFT JOIN revision_userindex pp ON pp.rev_id = r.rev_parent_id
{bot_join}
WHERE r.rev_timestamp >= '20260101000000' AND r.rev_timestamp < '20270101000000'
  AND p.page_namespace = 0{bot_where}
"""


def run_sql(sql, outfile):
    outfile = Path(outfile)
    tmp = outfile.with_suffix(outfile.suffix + ".tmp")
    cmd = ["ssh", "toolforge", 'become lokasbot bash -lc "sql -N zhwiki"']
    try:
        proc = subprocess.run(cmd, input=sql.encode(), stdout=subprocess.PIPE,
                              stderr=subprocess.PIPE, timeout=1200)
    except subprocess.TimeoutExpired:
        return outfile.name, False, "timeout"
    if proc.returncode != 0:
        return outfile.name, False, proc.stderr.decode(errors="replace")[-500:]
    if not proc.stdout.strip():
        return outfile.name, False, "empty output"
    tmp.write_bytes(proc.stdout)
    tmp.replace(outfile)
    return outfile.name, True, f"{len(proc.stdout)} bytes"


def build_tasks(months):
    tasks = []
    for ym in months:
        start, end = month_bounds(ym)
        tasks.append((f"monthly_users_{ym}.tsv", sql_monthly_users(start, end)))
        tasks.append((f"daily_stats_{ym}.tsv", sql_daily_stats(start, end)))
        tasks.append((f"daily_group_hour_{ym}.tsv", sql_daily_group_hour(start, end)))
        tasks.append((f"creations_{ym}.tsv", sql_creations(start, end)))
        tasks.append((f"top_articles_{ym}.tsv", sql_top_articles(start, end)))
        tasks.append((f"namespaces_{ym}.tsv", sql_namespaces(start, end)))
    return tasks


def build_nobot_tasks(months):
    tasks = []
    for ym in months:
        start, end = month_bounds(ym)
        tasks.append((f"daily_stats_nobot_{ym}.tsv", sql_daily_stats(start, end, True)))
        tasks.append((f"top_articles_nobot_{ym}.tsv", sql_top_articles(start, end, True)))
        tasks.append((f"namespaces_nobot_{ym}.tsv", sql_namespaces(start, end, True)))
    return tasks

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--months", nargs="*", default=MONTHS)
    ap.add_argument("--workers", type=int, default=3)
    ap.add_argument("--skip-groups", action="store_true")
    ap.add_argument("--only", default=None, help="substring filter on output filename")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--year-stats", action="store_true")
    ap.add_argument("--nobot", action="store_true", help="fetch bot-excluded data variants")
    args = ap.parse_args()

    tasks = []
    if not args.skip_groups:
        tasks.append(("user_groups.tsv", sql_user_groups()))
    if args.nobot:
        if getattr(args, "year_stats", False):
            tasks.append(("year_stats_nobot.tsv", sql_year_stats(True)))
        tasks += build_nobot_tasks(args.months)
    else:
        if getattr(args, "year_stats", False):
            tasks.append(("year_stats.tsv", sql_year_stats()))
        tasks += build_tasks(args.months)
    if args.only:
        tasks = [t for t in tasks if args.only in t[0]]
    if not args.force:
        tasks = [t for t in tasks if not (RAW / t[0]).exists() or (RAW / t[0]).stat().st_size == 0]

    print(f"tasks: {len(tasks)} (workers={args.workers})", flush=True)
    with ThreadPoolExecutor(max_workers=args.workers) as ex:
        futs = {ex.submit(run_sql, sql, RAW / name): name for name, sql in tasks}
        for fut in as_completed(futs):
            name, ok, msg = fut.result()
            print(f"[{'OK' if ok else 'FAIL'}] {name}: {msg}", flush=True)
            if not ok:
                print(f"  file: {name}", flush=True)


if __name__ == "__main__":
    main()

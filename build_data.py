#!/usr/bin/env python3
"""Build data.json for the enwiki 2026 analytics site from raw/ TSV files."""
import argparse
import calendar
import datetime as dt
import json
import math
import os
import re
import statistics
from collections import defaultdict, Counter
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parent
RAW = ROOT / "raw"
OUT = ROOT / "data.json"

YEAR = 2026
YEAR_REF = dt.datetime(2026, 12, 27)
MONTHS = [f"2026-{m:02d}" for m in range(1, 13)]

GROUP_ORDER = [
    "anonymous",
    "new_registered",
    "autoconfirmed",
    "extended_confirmed",
    "advanced_editor",
    "sysop",
    "high_privilege",
    "bot",
]
GROUP_META = {
    "anonymous": {
        "label": "Anonymous / temporary",
        "color": "#94a3b8",
        "description": "Edits whose actor is not linked to a registered user account (anonymous/IP or temporary account).",
    },
    "new_registered": {
        "label": "New registered editors",
        "color": "#f97316",
        "description": "Registered accounts not yet autoconfirmed (less than 4 days old or fewer than 10 edits).",
    },
    "autoconfirmed": {
        "label": "Autoconfirmed editors",
        "color": "#eab308",
        "description": "Registered accounts at least 4 days old with at least 10 edits, excluding higher tiers.",
    },
    "extended_confirmed": {
        "label": "Extended-confirmed editors",
        "color": "#22c55e",
        "description": "Accounts in the explicit extendedconfirmed group (30 days and 500 edits), excluding higher tiers.",
    },
    "advanced_editor": {
        "label": "Advanced-rights editors",
        "color": "#06b6d4",
        "description": "Rollbackers, patrollers, reviewers, autopatrolled, template editors, file movers, account creators and similar rights.",
    },
    "sysop": {
        "label": "Administrators (sysop)",
        "color": "#3b82f6",
        "description": "Accounts in the sysop (administrator) group.",
    },
    "high_privilege": {
        "label": "Bureaucrats / high privilege",
        "color": "#a855f7",
        "description": "Bureaucrats, checkusers, suppress/oversight, interface administrators and founder accounts.",
    },
    "bot": {
        "label": "Bots",
        "color": "#ec4899",
        "description": "Accounts with a bot group flag (bot/flow-bot) or with 'bot' or 'بوت' in the username (case-insensitive); bot name match applies even without a bot flag.",
    },
}
GROUP_LABEL = {k: v["label"] for k, v in GROUP_META.items()}

HIGH_GROUPS = {"bureaucrat", "checkuser", "suppress", "interface-admin", "founder"}
ADVANCED_GROUPS = {
    "rollbacker", "patroller", "reviewer", "autoreviewer", "templateeditor",
    "filemover", "extendedmover", "accountcreator", "eventcoordinator",
    "abusefilter", "massmessage-sender", "electionclerk", "import", "transwiki",
    "abusefilter-helper",
}

EDIT_HIST_LABELS = ["< 0", "0", "1–100", "101–500", "501–2K", "2K–10K", "> 10K"]
SIZE_HIST_LABELS = ["< 1K", "1–5K", "5–10K", "10–50K", "50–100K", "> 100K"]
GAP_HIST_LABELS = ["< 0.5m", "0.5–1m", "1–5m", "5–15m", "15–60m", "1–4h", "4–24h", "> 24h"]

NS_CATEGORIES = [
    ("articles", "Articles", {0}),
    ("talk", "Article talk", {1}),
    ("user", "User", {2}),
    ("user_talk", "User talk", {3}),
    ("project", "Project / Wikipedia", {4, 5}),
    ("file", "File", {6, 7}),
    ("template", "Template", {10, 11}),
    ("help", "Help", {12, 13}),
    ("category", "Category", {14, 15}),
    ("portal", "Portal", {100, 101}),
    ("draft", "Draft", {118, 119}),
    ("module", "Module", {828, 829}),
]


def to_int(val, default=0):
    if val is None:
        return default
    val = str(val).strip()
    if val == "" or val.upper() == "NULL":
        return default
    try:
        return int(float(val))
    except ValueError:
        return default


def to_str(val):
    if val is None:
        return ""
    val = str(val).strip()
    if val.upper() == "NULL":
        return ""
    return val


def is_null(val):
    return val is None or str(val).strip().upper() in ("", "NULL")


def parse_ts14(s):
    s = to_str(s)
    if len(s) < 14:
        return None
    try:
        return dt.datetime.strptime(s[:14], "%Y%m%d%H%M%S")
    except ValueError:
        return None


def month_last_day(ym):
    y, m = map(int, ym.split("-"))
    return dt.datetime(y, m, calendar.monthrange(y, m)[1])


TEMP_NAME_RE = re.compile(r"^~\d{4}-\d+-\d+$")


def is_temp_name(name):
    return bool(name and TEMP_NAME_RE.match(str(name).strip()))


def classify(actor_user, groups, editcount, registration, ref_date, name=""):
    if actor_user in (None, 0, "0", "") or is_temp_name(name):
        return "anonymous"
    if "bot" in groups or "bot" in (name or "").lower() or "بوت" in (name or ""):
        return "bot"
    if groups & HIGH_GROUPS:
        return "high_privilege"
    if "sysop" in groups:
        return "sysop"
    if groups & ADVANCED_GROUPS:
        return "advanced_editor"
    if "extendedconfirmed" in groups:
        return "extended_confirmed"
    reg = parse_ts14(registration)
    cutoff = ref_date - dt.timedelta(days=4)
    if ("confirmed" in groups or "autoconfirmed" in groups or
            (reg is not None and reg <= cutoff and (editcount or 0) >= 10)):
        return "autoconfirmed"
    return "new_registered"


def user_url(username):
    if not username:
        return ""
    return "https://en.wikipedia.org/wiki/User:" + quote(username.replace(" ", "_"))


def page_url(title):
    if not title:
        return ""
    return "https://en.wikipedia.org/wiki/" + quote(title.replace(" ", "_"))


def safe_round(x, nd=2):
    if x is None or (isinstance(x, float) and (math.isnan(x) or math.isinf(x))):
        return 0
    return round(x, nd)


def pct(sorted_vals, q):
    if not sorted_vals:
        return 0
    if len(sorted_vals) == 1:
        return sorted_vals[0]
    pos = (len(sorted_vals) - 1) * q
    lo = int(math.floor(pos))
    hi = int(math.ceil(pos))
    if lo == hi:
        return sorted_vals[lo]
    return sorted_vals[lo] * (hi - pos) + sorted_vals[hi] * (pos - lo)


def dist_stats(values):
    """Mean/median/std/min/max/percentiles for a list of numbers."""
    n = len(values)
    if n == 0:
        return {"count": 0, "mean": 0, "median": 0, "mode": 0, "std": 0, "min": 0,
                "max": 0, "p25": 0, "p75": 0, "p90": 0, "sum": 0}
    s = sorted(values)
    mean = sum(s) / n
    var = sum((x - mean) ** 2 for x in s) / n if n > 1 else 0
    mode_val = Counter(s).most_common(1)[0][0] if n else 0
    return {
        "count": n,
        "mean": safe_round(mean, 2),
        "median": safe_round(statistics.median(s), 2),
        "mode": safe_round(mode_val, 2),
        "std": safe_round(math.sqrt(var), 2),
        "min": safe_round(s[0], 2),
        "max": safe_round(s[-1], 2),
        "p25": safe_round(pct(s, 0.25), 2),
        "p75": safe_round(pct(s, 0.75), 2),
        "p90": safe_round(pct(s, 0.90), 2),
        "sum": safe_round(sum(s), 2),
    }


def hist_counts(values, labels, edges):
    """values -> counts per bucket; edges are upper bounds (exclusive) with last open."""
    counts = [0] * len(labels)
    for v in values:
        placed = False
        for i, e in enumerate(edges):
            if v < e:
                counts[i] += 1
                placed = True
                break
        if not placed:
            counts[-1] += 1
    return counts


def gap_bucket_minutes(m):
    if m < 0.5:
        return 0
    if m < 1:
        return 1
    if m < 5:
        return 2
    if m < 15:
        return 3
    if m < 60:
        return 4
    if m < 240:
        return 5
    if m < 1440:
        return 6
    return 7


def gap_hist_from_gaps(gaps_min):
    h = [0] * len(GAP_HIST_LABELS)
    for g in gaps_min:
        h[gap_bucket_minutes(g)] += 1
    return h


def compute_gap_metrics(times_by_actor, actor_group=None):
    """Return overall stats, per-group stats, per-user stats from epoch lists."""
    overall_gaps = []
    overall_same_day = []
    per_group_gaps = defaultdict(list)
    per_group_same_day = defaultdict(list)
    per_group_user_avgs = defaultdict(list)
    per_user = {}
    for actor, times in times_by_actor.items():
        if len(times) < 2:
            if actor_group is not None:
                per_user[actor] = {"gap_count": 0, "avg_gap_minutes": 0,
                                   "same_day_count": 0, "avg_same_day_gap_minutes": 0}
            continue
        times = sorted(times)
        gaps = [(b - a) / 60.0 for a, b in zip(times, times[1:])]
        same = []
        for a, b in zip(times, times[1:]):
            da = dt.datetime.utcfromtimestamp(a).date()
            db = dt.datetime.utcfromtimestamp(b).date()
            if da == db:
                same.append((b - a) / 60.0)
        overall_gaps.extend(gaps)
        overall_same_day.extend(same)
        per_user[actor] = {
            "gap_count": len(gaps),
            "avg_gap_minutes": safe_round(statistics.mean(gaps), 2) if gaps else 0,
            "same_day_count": len(same),
            "avg_same_day_gap_minutes": safe_round(statistics.mean(same), 2) if same else 0,
        }
        if actor_group is not None:
            grp = actor_group.get(actor, "anonymous")
            per_group_gaps[grp].extend(gaps)
            per_group_same_day[grp].extend(same)
            if gaps:
                per_group_user_avgs[grp].append(statistics.mean(gaps))

    def summarize(gaps, same_day, label=None):
        if not gaps:
            return {
                "gap_count": 0, "avg_gap_minutes": 0, "median_gap_minutes": 0,
                "p90_gap_minutes": 0, "avg_same_day_gap_minutes": 0,
                "median_same_day_gap_minutes": 0, "same_day_count": 0,
                "gap_hist": [0] * len(GAP_HIST_LABELS),
            }
        s = sorted(gaps)
        ss = sorted(same_day)
        return {
            "gap_count": len(gaps),
            "avg_gap_minutes": safe_round(statistics.mean(s), 2),
            "median_gap_minutes": safe_round(statistics.median(s), 2),
            "p90_gap_minutes": safe_round(pct(s, 0.9), 2),
            "avg_same_day_gap_minutes": safe_round(statistics.mean(ss), 2) if ss else 0,
            "median_same_day_gap_minutes": safe_round(statistics.median(ss), 2) if ss else 0,
            "same_day_count": len(ss),
            "gap_hist": gap_hist_from_gaps(s),
        }

    groups = {}
    if actor_group is not None:
        for grp in GROUP_ORDER:
            g = summarize(per_group_gaps.get(grp, []), per_group_same_day.get(grp, []))
            ua = per_group_user_avgs.get(grp, [])
            g["users_with_creations"] = len({a for a in times_by_actor
                                             if actor_group.get(a) == grp and len(times_by_actor[a]) >= 2})
            g["avg_user_gap_minutes"] = safe_round(statistics.mean(ua), 2) if ua else 0
            g["median_user_gap_minutes"] = safe_round(statistics.median(sorted(ua)), 2) if ua else 0
            groups[grp] = g
    return summarize(overall_gaps, overall_same_day), groups, per_user


def load_user_groups():
    groups = defaultdict(set)
    path = RAW / "user_groups.tsv"
    if not path.exists():
        return groups
    with path.open(encoding="utf-8", errors="replace") as f:
        for line in f:
            parts = line.rstrip("\n").split("\t")
            if len(parts) < 2:
                continue
            uid = to_int(parts[0], None)
            if uid is not None:
                groups[uid].add(parts[1].strip())
    return groups


def parse_monthly_users(path, groups_by_user, ym):
    ref_date = month_last_day(ym)
    rows = []
    users = {}
    with path.open(encoding="utf-8", errors="replace") as f:
        for line in f:
            p = line.rstrip("\n").split("\t")
            if len(p) < 14:
                continue
            actor_id = to_int(p[0])
            actor_user = None if is_null(p[1]) else to_int(p[1])
            name = to_str(p[2])
            editcount = to_int(p[3])
            registration = to_str(p[4])
            edits = to_int(p[5])
            pages = to_int(p[6])
            creations = to_int(p[7])
            added = to_int(p[8])
            net = to_int(p[9])
            adays = to_int(p[10])
            ahours = to_int(p[11])
            len_sum = to_int(p[12])
            minor = to_int(p[13])
            gset = groups_by_user.get(actor_user, set()) if actor_user else set()
            grp = classify(actor_user, gset, editcount, registration, ref_date, name)
            if actor_user in (None, 0):
                grp = "anonymous"
            row = {
                "actor_id": actor_id, "actor_user": actor_user, "name": name,
                "editcount": editcount, "registration": registration,
                "group": grp, "edits": edits, "pages": pages,
                "creations": creations, "added": added, "net": net,
                "active_days": adays, "active_hours": ahours,
                "len_sum": len_sum, "minor": minor,
            }
            rows.append(row)
            users[actor_id] = row
    return rows, users


def parse_daily_stats(path):
    lines = path.read_text(encoding="utf-8", errors="replace").splitlines()
    lines = [ln for ln in lines if ln.strip()]
    if not lines:
        return [], None
    def parse_row(p):
        vals = list(map(lambda x: to_int(x), p[1:]))
        while len(vals) < 21:
            vals.append(0)
        return vals
    # MySQL WITH ROLLUP row is the last row (it repeats the final date in this client).
    rollup_vals = parse_row(lines[-1].split("\t"))
    day_lines = lines[:-1] if len(lines) > 1 else []
    # If the last two rows share the same date, the final is definitely the rollup.
    if len(lines) > 1 and lines[-1].split("\t")[0] == lines[-2].split("\t")[0]:
        day_lines = lines[:-1]
    days = []
    for ln in day_lines:
        p = ln.split("\t")
        if len(p) < 2:
            continue
        v = parse_row(p)
        d = p[0]
        days.append(make_daily_obj(d, v))
    total = make_totals_obj(rollup_vals)
    return days, total


def make_daily_obj(date, v):
    (edits, pages, creations, added, net, active_users, len_sum, minor,
     d_neg, d_zero, d_1_100, d_101_500, d_501_2k, d_2k_10k, d_gt10k,
     s_lt1k, s_1k_5k, s_5k_10k, s_10k_50k, s_50k_100k, s_gt100k) = v
    edit_hist = [d_neg, d_zero, d_1_100, d_101_500, d_501_2k, d_2k_10k, d_gt10k]
    size_hist = [s_lt1k, s_1k_5k, s_5k_10k, s_10k_50k, s_50k_100k, s_gt100k]
    return {
        "date": date,
        "edits": edits,
        "pages": pages,
        "creations": creations,
        "added": added,
        "net": net,
        "active_users": active_users,
        "minor": minor,
        "len_sum": len_sum,
        "avg_revision_size": safe_round(len_sum / edits if edits else 0),
        "avg_bytes_added_per_edit": safe_round(added / edits if edits else 0),
        "avg_net_per_edit": safe_round(net / edits if edits else 0),
        "creations_per_edit": safe_round(creations / edits if edits else 0, 4),
        "avg_edits_per_active_user": safe_round(edits / active_users if active_users else 0),
        "avg_creations_per_active_user": safe_round(creations / active_users if active_users else 0),
        "minor_share": safe_round(minor / edits if edits else 0, 4),
        "edit_hist": edit_hist,
        "size_hist": size_hist,
    }


def make_totals_obj(v):
    (edits, pages, creations, added, net, active_users, len_sum, minor,
     d_neg, d_zero, d_1_100, d_101_500, d_501_2k, d_2k_10k, d_gt10k,
     s_lt1k, s_1k_5k, s_5k_10k, s_10k_50k, s_50k_100k, s_gt100k) = v
    edit_hist = [d_neg, d_zero, d_1_100, d_101_500, d_501_2k, d_2k_10k, d_gt10k]
    size_hist = [s_lt1k, s_1k_5k, s_5k_10k, s_10k_50k, s_50k_100k, s_gt100k]
    return {
        "edits": edits, "pages": pages, "creations": creations,
        "added": added, "net": net, "active_users": active_users,
        "minor": minor, "len_sum": len_sum,
        "avg_revision_size": safe_round(len_sum / edits if edits else 0),
        "avg_bytes_added_per_edit": safe_round(added / edits if edits else 0),
        "avg_net_per_edit": safe_round(net / edits if edits else 0),
        "creations_per_edit": safe_round(creations / edits if edits else 0, 4),
        "avg_edits_per_active_user": safe_round(edits / active_users if active_users else 0),
        "avg_creations_per_active_user": safe_round(creations / active_users if active_users else 0),
        "avg_bytes_added_per_active_user": safe_round(added / active_users if active_users else 0),
        "minor_share": safe_round(minor / edits if edits else 0, 4),
        "edit_hist": edit_hist, "size_hist": size_hist,
    }


def build_groups_for_month(rows, month_total):
    by_group = defaultdict(list)
    for r in rows:
        by_group[r["group"]].append(r)
    result = []
    total_edits = month_total.get("edits", 0) or 1
    total_users = len(rows) or 1

    def sum_field(items, field):
        return sum(x[field] for x in items)

    for grp in GROUP_ORDER:
        items = by_group.get(grp, [])
        users = len(items)
        edits = sum_field(items, "edits")
        pages = sum_field(items, "pages")
        creations = sum_field(items, "creations")
        ncreations = sum_field(items, "nonredirect_creations")
        added = sum_field(items, "added")
        net = sum_field(items, "net")
        adays = sum_field(items, "active_days")
        ahours = sum_field(items, "active_hours")
        minor = sum_field(items, "minor")
        len_sum = sum_field(items, "len_sum")
        meta = GROUP_META[grp]
        entry = {
            "key": grp,
            "label": meta["label"],
            "color": meta["color"],
            "users": users,
            "users_share": safe_round(users / total_users, 4) if users else 0,
            "edits": edits,
            "edits_share": safe_round(edits / total_edits, 4) if edits else 0,
            "pages_sum": pages,
            "creations": creations,
            "nonredirect_creations": ncreations,
            "redirect_creations": creations - ncreations,
            "added": added,
            "net": net,
            "active_days_sum": adays,
            "active_hours_sum": ahours,
            "minor": minor,
            "len_sum": len_sum,
            "avg_edits_per_user": safe_round(edits / users, 2) if users else 0,
            "avg_pages_per_user": safe_round(pages / users, 2) if users else 0,
            "avg_creations_per_user": safe_round(creations / users, 2) if users else 0,
            "avg_articles_created_per_user": safe_round(ncreations / users, 2) if users else 0,
            "avg_added_per_user": safe_round(added / users, 2) if users else 0,
            "avg_net_per_user": safe_round(net / users, 2) if users else 0,
            "avg_active_days_per_user": safe_round(adays / users, 2) if users else 0,
            "avg_active_hours_per_user": safe_round(ahours / users, 2) if users else 0,
            "avg_revision_size": safe_round(len_sum / edits, 2) if edits else 0,
            "avg_bytes_added_per_edit": safe_round(added / edits, 2) if edits else 0,
            "avg_creations_per_edit": safe_round(creations / edits, 4) if edits else 0,
            "avg_articles_created_per_edit": safe_round(ncreations / edits, 4) if edits else 0,
            "edits_per_active_day": safe_round(edits / adays, 2) if adays else 0,
            "edits_per_active_hour": safe_round(edits / ahours, 2) if ahours else 0,
            "minor_share": safe_round(minor / edits, 4) if edits else 0,
        }
        # distributions across users in this group
        if users:
            entry["dist_edits"] = dist_stats([x["edits"] for x in items])
            entry["dist_creations"] = dist_stats([x["nonredirect_creations"] for x in items])
            entry["dist_added"] = dist_stats([x["added"] for x in items])
            entry["dist_pages"] = dist_stats([x["pages"] for x in items])
        else:
            empty = {"count": 0, "mean": 0, "median": 0, "mode": 0, "std": 0, "min": 0,
                     "max": 0, "p25": 0, "p75": 0, "p90": 0, "sum": 0}
            entry["dist_edits"] = empty
            entry["dist_creations"] = empty
            entry["dist_added"] = empty
            entry["dist_pages"] = empty
        result.append(entry)
    return result


def parse_creations(path, month_users):
    """Return list of creation dicts with creator metadata/group resolved."""
    rows = []
    with path.open(encoding="utf-8", errors="replace") as f:
        for line in f:
            p = line.rstrip("\n").split("\t")
            if len(p) < 7:
                continue
            actor_id = to_int(p[0])
            rev_id = to_int(p[1])
            ts = parse_ts14(p[2])
            if ts is None:
                continue
            page_id = to_int(p[3])
            title = to_str(p[4])
            length = to_int(p[5])
            is_redirect = to_int(p[6])
            uinfo = month_users.get(actor_id)
            name = uinfo["name"] if uinfo else f"User {actor_id}"
            grp = uinfo["group"] if uinfo else "anonymous"
            rows.append({
                "actor_id": actor_id, "rev_id": rev_id,
                "ts": calendar.timegm(ts.timetuple()),
                "ts_iso": ts.strftime("%Y-%m-%d %H:%M:%S"),
                "date": ts.strftime("%Y-%m-%d"),
                "page_id": page_id, "title": title.replace("_", " "),
                "len": length, "is_redirect": bool(is_redirect),
                "creator": name, "group": grp,
                "creator_url": user_url(name) if uinfo and uinfo.get("actor_user") else "",
            })
    return rows


def summarize_creations(creations):
    # Primary creation metrics use real new articles: namespace 0 rev_parent_id=0
    # and page_is_redirect = 0. Redirect creations are counted separately.
    real = [c for c in creations if not c["is_redirect"]]
    times_by_actor = defaultdict(list)
    for c in real:
        times_by_actor[c["actor_id"]].append(c["ts"])
    actor_group = {c["actor_id"]: c["group"] for c in real}
    overall, by_group, per_user = compute_gap_metrics(times_by_actor, actor_group)
    all_times = defaultdict(list)
    for c in creations:
        all_times[c["actor_id"]].append(c["ts"])
    all_actor_group = {c["actor_id"]: c["group"] for c in creations}
    overall_all, _, _ = compute_gap_metrics(all_times, all_actor_group)
    lengths = [c["len"] for c in real]
    all_lengths = [c["len"] for c in creations]
    size_hist = hist_counts(lengths, SIZE_HIST_LABELS, [1024, 5120, 10240, 51200, 102400])
    all_size_hist = hist_counts(all_lengths, SIZE_HIST_LABELS, [1024, 5120, 10240, 51200, 102400])
    creators = len(times_by_actor)
    all_creators = len(all_times)
    total_len = sum(lengths)
    return {
        "creations": len(creations),
        "nonredirect_creations": len(real),
        "redirect_creations": len(creations) - len(real),
        "redirect_share": safe_round((len(creations) - len(real)) / len(creations), 4) if creations else 0,
        "creators": creators,
        "all_creators": all_creators,
        "avg_creations_per_creator": safe_round(len(real) / creators, 2) if creators else 0,
        "avg_creation_size": safe_round(total_len / len(lengths), 2) if lengths else 0,
        "size_hist": size_hist,
        "all_size_hist": all_size_hist,
        "gap_stats": overall,
        "all_gap_stats": overall_all,
        "group_gap_stats": by_group,
    }, per_user, times_by_actor


def parse_top_articles(path):
    out = []
    if not path.exists():
        return out
    with path.open(encoding="utf-8", errors="replace") as f:
        for line in f:
            p = line.rstrip("\n").split("\t")
            if len(p) < 6:
                continue
            title = to_str(p[1]).replace("_", " ")
            out.append({
                "page_id": to_int(p[0]),
                "title": title,
                "url": page_url(title),
                "edits": to_int(p[2]),
                "editors": to_int(p[3]),
                "added": to_int(p[4]),
                "net": to_int(p[5]),
            })
    return out


def parse_namespaces(path):
    counts = defaultdict(int)
    if not path.exists():
        return []
    with path.open(encoding="utf-8", errors="replace") as f:
        for line in f:
            p = line.rstrip("\n").split("\t")
            if len(p) < 2:
                continue
            ns = to_int(p[0])
            c = to_int(p[1])
            cat = None
            for key, label, ns_set in NS_CATEGORIES:
                if ns in ns_set:
                    cat = (key, label)
                    break
            if cat is None:
                cat = ("other", "Other namespaces")
            counts[cat] += c
    order = [("articles", "Articles"), ("talk", "Article talk"), ("user", "User"),
             ("user_talk", "User talk"), ("project", "Project / Wikipedia"),
             ("file", "File"), ("template", "Template"), ("help", "Help"),
             ("category", "Category"), ("portal", "Portal"), ("draft", "Draft"),
             ("module", "Module"), ("other", "Other namespaces")]
    return [{"key": k, "label": lbl, "edits": counts.get((k, lbl), 0)} for k, lbl in order]


def parse_daily_groups_hour(path, exclude_bots=False):
    """Return (daily_groups, group_hourly, daily_hourly) for a month."""
    daily_groups = defaultdict(lambda: {g: {"edits": 0, "creations": 0, "added": 0, "net": 0}
                                         for g in GROUP_ORDER})
    group_hourly = {g: [0] * 24 for g in GROUP_ORDER}
    daily_hourly = defaultdict(lambda: [0] * 24)
    if not path.exists():
        return {}, group_hourly, {}
    with path.open(encoding="utf-8", errors="replace") as f:
        for line in f:
            p = line.rstrip("\n").split("\t")
            if len(p) < 7:
                continue
            d = p[0]
            grp = p[1]
            h = to_int(p[2])
            if exclude_bots and grp == "bot":
                continue
            if grp not in GROUP_META:
                grp = "anonymous"
            edits = to_int(p[3])
            creations = to_int(p[4])
            added = to_int(p[5])
            net = to_int(p[6])
            dg = daily_groups[d][grp]
            dg["edits"] += edits
            dg["creations"] += creations
            dg["added"] += added
            dg["net"] += net
            group_hourly[grp][h] += edits
            daily_hourly[d][h] += edits
    return {d: dict(v) for d, v in daily_groups.items()}, group_hourly, dict(daily_hourly)


def build_weekday_hour(daily_hourly):
    grid = [[0] * 24 for _ in range(7)]
    for d, hours in daily_hourly.items():
        try:
            dt_obj = dt.datetime.strptime(d, "%Y-%m-%d")
        except ValueError:
            continue
        wd = dt_obj.weekday()  # Monday=0
        for h, c in enumerate(hours):
            grid[wd][h] += c
    return grid


def top_users_for_rows(rows, per_user_gaps, key_fn=None, limit=10, include_bots=True):
    """Rows are user-month rows; rank by metric."""
    def enrich(r):
        gap = per_user_gaps.get(r["actor_id"], {})
        base = {
            "actor_id": r["actor_id"],
            "username": r["name"],
            "user_id": r["actor_user"],
            "url": user_url(r["name"]) if r.get("actor_user") else "",
            "group": r["group"],
            "group_label": GROUP_LABEL.get(r["group"], r["group"]),
            "edits": r["edits"],
            "pages": r["pages"],
            "creations": r["nonredirect_creations"],
            "creations_all": r["creations"],
            "added": r["added"],
            "net": r["net"],
            "active_days": r["active_days"],
            "active_hours": r["active_hours"],
            "avg_revision_size": safe_round(r["len_sum"] / r["edits"], 2) if r["edits"] else 0,
            "avg_gap_minutes": gap.get("avg_gap_minutes", 0),
            "same_day_gap_minutes": gap.get("avg_same_day_gap_minutes", 0),
            "gap_count": gap.get("gap_count", 0),
        }
        return base

    def rank(sel, field):
        arr = [r for r in sel if r[field] > 0]
        arr.sort(key=lambda r: (r[field], r["actor_id"]), reverse=True)
        out = []
        for i, r in enumerate(arr[:limit], 1):
            e = enrich(r)
            e["rank"] = i
            out.append(e)
        return out

    nonbot = [r for r in rows if r["group"] != "bot" and r["group"] != "anonymous"]
    return {
        "by_edits": rank(rows, "edits"),
        "by_edits_nonbot": rank(nonbot, "edits"),
        "by_creations": rank(rows, "nonredirect_creations"),
        "by_creations_all": rank(rows, "creations"),
        "by_bytes": rank(rows, "added"),
    }


def merge_year_users(year_users, rows, groups_by_user):
    for r in rows:
        aid = r["actor_id"]
        cur = year_users.get(aid)
        if cur is None:
            year_users[aid] = [
                r["actor_user"], r["name"], r["editcount"], r["registration"],
                r["edits"], r["pages"], r["creations"], r["added"], r["net"],
                r["active_days"], r["active_hours"], r["len_sum"], r["minor"], 1,
                r["nonredirect_creations"],
            ]
        else:
            # update metadata to latest non-null values
            cur[0] = r["actor_user"]
            cur[1] = r["name"]
            cur[2] = r["editcount"]
            cur[3] = r["registration"]
            cur[4] += r["edits"]
            cur[5] += r["pages"]
            cur[6] += r["creations"]
            cur[7] += r["added"]
            cur[8] += r["net"]
            cur[9] += r["active_days"]
            cur[10] += r["active_hours"]
            cur[11] += r["len_sum"]
            cur[12] += r["minor"]
            cur[13] += 1
            cur[14] += r["nonredirect_creations"]


def year_group_stats(year_users, groups_by_user, year_creations):
    by_group = defaultdict(list)
    actor_group = {}
    rows = []
    for aid, v in year_users.items():
        actor_user, name, editcount, registration = v[0], v[1], v[2], v[3]
        gset = groups_by_user.get(actor_user, set()) if actor_user else set()
        grp = classify(actor_user, gset, editcount, registration, YEAR_REF, name)
        if actor_user in (None, 0):
            grp = "anonymous"
        actor_group[aid] = grp
        row = {
            "actor_id": aid, "actor_user": actor_user, "name": name,
            "editcount": editcount, "registration": registration, "group": grp,
            "edits": v[4], "pages": v[5], "creations": v[6], "added": v[7],
            "net": v[8], "active_days": v[9], "active_hours": v[10],
            "len_sum": v[11], "minor": v[12], "months_active": v[13],
            "nonredirect_creations": v[14],
        }
        rows.append(row)
        by_group[grp].append(row)

    overall_gap, _, per_user_gaps = compute_gap_metrics(year_creations, actor_group)
    groups = []
    total_edits = sum(r["edits"] for r in rows) or 1
    total_users = len(rows) or 1
    for grp in GROUP_ORDER:
        items = by_group.get(grp, [])
        users = len(items)
        edits = sum(x["edits"] for x in items)
        pages = sum(x["pages"] for x in items)
        creations = sum(x["creations"] for x in items)
        ncreations = sum(x["nonredirect_creations"] for x in items)
        added = sum(x["added"] for x in items)
        net = sum(x["net"] for x in items)
        adays = sum(x["active_days"] for x in items)
        ahours = sum(x["active_hours"] for x in items)
        minor = sum(x["minor"] for x in items)
        len_sum = sum(x["len_sum"] for x in items)
        meta = GROUP_META[grp]
        entry = {
            "key": grp, "label": meta["label"], "color": meta["color"],
            "users": users,
            "users_share": safe_round(users / total_users, 4) if users else 0,
            "edits": edits,
            "edits_share": safe_round(edits / total_edits, 4) if edits else 0,
            "pages_sum": pages,
            "creations": creations,
            "nonredirect_creations": ncreations,
            "redirect_creations": creations - ncreations,
            "added": added,
            "net": net,
            "active_days_sum": adays,
            "active_hours_sum": ahours,
            "minor": minor,
            "len_sum": len_sum,
            "avg_edits_per_user": safe_round(edits / users, 2) if users else 0,
            "avg_pages_per_user": safe_round(pages / users, 2) if users else 0,
            "avg_creations_per_user": safe_round(creations / users, 2) if users else 0,
            "avg_articles_created_per_user": safe_round(ncreations / users, 2) if users else 0,
            "avg_added_per_user": safe_round(added / users, 2) if users else 0,
            "avg_net_per_user": safe_round(net / users, 2) if users else 0,
            "avg_active_days_per_user": safe_round(adays / users, 2) if users else 0,
            "avg_active_hours_per_user": safe_round(ahours / users, 2) if users else 0,
            "avg_revision_size": safe_round(len_sum / edits, 2) if edits else 0,
            "avg_bytes_added_per_edit": safe_round(added / edits, 2) if edits else 0,
            "avg_creations_per_edit": safe_round(creations / edits, 4) if edits else 0,
            "avg_articles_created_per_edit": safe_round(ncreations / edits, 4) if edits else 0,
            "edits_per_active_day": safe_round(edits / adays, 2) if adays else 0,
            "edits_per_active_hour": safe_round(edits / ahours, 2) if ahours else 0,
            "minor_share": safe_round(minor / edits, 4) if edits else 0,
        }
        if users:
            entry["dist_edits"] = dist_stats([x["edits"] for x in items])
            entry["dist_creations"] = dist_stats([x["nonredirect_creations"] for x in items])
            entry["dist_added"] = dist_stats([x["added"] for x in items])
            entry["dist_pages"] = dist_stats([x["pages"] for x in items])
            # user-level histograms for group page
            entry["hist_edits"] = hist_counts([x["edits"] for x in items], ["1", "2–4", "5–9", "10–49", "50–199", "200–999", "1000+"], [2, 5, 10, 50, 200, 1000])
            entry["hist_creations"] = hist_counts([x["nonredirect_creations"] for x in items], ["0", "1", "2–4", "5–9", "10–49", "50+"], [1, 2, 5, 10, 50])
            entry["hist_added"] = hist_counts([x["added"] for x in items], ["0", "1–999", "1K–10K", "10K–100K", "100K–1M", ">1M"], [1, 1000, 10000, 100000, 1000000])
        else:
            empty = {"count": 0, "mean": 0, "median": 0, "mode": 0, "std": 0, "min": 0,
                     "max": 0, "p25": 0, "p75": 0, "p90": 0, "sum": 0}
            entry["dist_edits"] = empty
            entry["dist_creations"] = empty
            entry["dist_added"] = empty
            entry["dist_pages"] = empty
            entry["hist_edits"] = [0] * 7
            entry["hist_creations"] = [0] * 6
            entry["hist_added"] = [0] * 6
        groups.append(entry)

    # rank year top users
    def enrich_rank(row, field):
        gap = per_user_gaps.get(row["actor_id"], {})
        return {
            "actor_id": row["actor_id"],
            "username": row["name"],
            "user_id": row["actor_user"],
            "url": user_url(row["name"]) if row["actor_user"] else "",
            "group": row["group"],
            "group_label": GROUP_LABEL.get(row["group"], row["group"]),
            "edits": row["edits"],
            "pages": row["pages"],
            "creations": row["nonredirect_creations"],
            "creations_all": row["creations"],
            "added": row["added"],
            "net": row["net"],
            "active_days": row["active_days"],
            "active_hours": row["active_hours"],
            "months_active": row["months_active"],
            "avg_revision_size": safe_round(row["len_sum"] / row["edits"], 2) if row["edits"] else 0,
            "avg_gap_minutes": gap.get("avg_gap_minutes", 0),
            "same_day_gap_minutes": gap.get("avg_same_day_gap_minutes", 0),
            "gap_count": gap.get("gap_count", 0),
        }

    def rank(sel, field):
        arr = [r for r in sel if r[field] > 0]
        arr.sort(key=lambda r: (r[field], r["actor_id"]), reverse=True)
        return [dict(enrich_rank(r, field), rank=i) for i, r in enumerate(arr[:10], 1)]

    nonbot = [r for r in rows if r["group"] not in ("bot", "anonymous")]
    top = {
        "by_edits": rank(rows, "edits"),
        "by_edits_nonbot": rank(nonbot, "edits"),
        "by_creations": rank(rows, "nonredirect_creations"),
        "by_creations_all": rank(rows, "creations"),
        "by_bytes": rank(rows, "added"),
        "by_active_days": rank(rows, "active_days"),
    }
    return groups, top, overall_gap, actor_group


def empty_year_summary():
    return {
        "edits": 0, "pages": 0, "creations": 0, "added": 0, "net": 0,
        "active_users": 0, "minor": 0, "len_sum": 0,
        "avg_revision_size": 0, "avg_bytes_added_per_edit": 0,
        "avg_net_per_edit": 0, "creations_per_edit": 0,
        "avg_edits_per_active_user": 0, "avg_creations_per_active_user": 0,
        "avg_bytes_added_per_active_user": 0, "minor_share": 0,
        "edit_hist": [0] * 7, "size_hist": [0] * 6,
    }


def parse_year_stats(path):
    if not path.exists():
        return None
    lines = [ln for ln in path.read_text(encoding="utf-8", errors="replace").splitlines() if ln.strip()]
    if not lines:
        return None
    p = lines[0].split("\t")
    vals = [to_int(x) for x in p]
    while len(vals) < 21:
        vals.append(0)
    return make_totals_obj(vals)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--months", nargs="*", default=None)
    ap.add_argument("--out", default=str(OUT))
    ap.add_argument("--exclude-bots", action="store_true", help="build bot-excluded dataset")
    args = ap.parse_args()
    global GROUP_ORDER
    if args.exclude_bots:
        GROUP_ORDER = [g for g in GROUP_ORDER if g != "bot"]
    months_to_load = args.months or MONTHS

    groups_by_user = load_user_groups()
    year_users = {}
    year_creations = defaultdict(list)
    year_edit_hist = [0] * 7
    year_size_hist = [0] * 6
    year_hourly = [0] * 24
    year_weekday_hour = [[0] * 24 for _ in range(7)]
    year_group_hourly = {g: [0] * 24 for g in GROUP_ORDER}
    year_namespaces = defaultdict(int)
    year_creation_hist = [0] * 6
    year_gap_hist = [0] * len(GAP_HIST_LABELS)
    year_creations_count = 0
    year_creations_total_len = 0

    months_data = {}
    top_users_data = {}
    month_summaries = []
    loaded_months = []
    latest_date = None
    total_days = 0

    for ym in months_to_load:
        p_users = RAW / f"monthly_users_{ym}.tsv"
        p_daily = RAW / (f"daily_stats_nobot_{ym}.tsv" if args.exclude_bots else f"daily_stats_{ym}.tsv")
        if not p_users.exists() or not p_daily.exists():
            print(f"skip {ym}: missing files")
            continue
        print(f"build {ym} ...", flush=True)
        all_rows, month_users = parse_monthly_users(p_users, groups_by_user, ym)
        rows = [r for r in all_rows if not (args.exclude_bots and r["group"] == "bot")]
        days, month_total = parse_daily_stats(p_daily)
        if month_total is None:
            month_total = empty_year_summary()
        month_days = len(days)
        total_days += month_days
        if days:
            latest_date = days[-1]["date"]
        # creation data
        creations = []
        p_cre = RAW / f"creations_{ym}.tsv"
        if p_cre.exists():
            creations = parse_creations(p_cre, month_users)
            if args.exclude_bots:
                creations = [c for c in creations if c["group"] != "bot"]
        creation_summary, per_user_gaps, month_times = summarize_creations(creations)
        # enrich daily stats with per-day real-article creation counts
        day_nr = defaultdict(int)
        day_creators = defaultdict(set)
        day_lens = defaultdict(list)
        for c in creations:
            if not c["is_redirect"]:
                day_nr[c["date"]] += 1
                day_creators[c["date"]].add(c["actor_id"])
                day_lens[c["date"]].append(c["len"])
        for d in days:
            d["nonredirect_creations"] = day_nr.get(d["date"], 0)
            d["redirect_creations"] = d["creations"] - d["nonredirect_creations"]
            d["creators"] = len(day_creators.get(d["date"], ()))
            lens = day_lens.get(d["date"], [])
            d["avg_creation_size"] = safe_round(sum(lens) / len(lens), 2) if lens else 0
        # attach non-redirect creation counts to user-month rows
        cc = defaultdict(lambda: [0, 0])
        for c in creations:
            cc[c["actor_id"]][0] += 1
            if not c["is_redirect"]:
                cc[c["actor_id"]][1] += 1
        for r in rows:
            pair = cc.get(r["actor_id"])
            r["nonredirect_creations"] = pair[1] if pair else 0
        # groups (built after nonredirect_creations is attached)
        month_groups = build_groups_for_month(rows, month_total)
        # attach gap stats to month groups
        group_gaps = creation_summary["group_gap_stats"]
        for g in month_groups:
            g["gap_stats"] = group_gaps.get(g["key"], {})
        # top users
        top_users_data[ym] = top_users_for_rows(rows, per_user_gaps)
        # top new articles (exclude redirects)
        real_creations = [c for c in creations if not c["is_redirect"]]
        top_new = sorted(real_creations, key=lambda c: c["len"], reverse=True)[:12]
        top_new_small = [{
            "title": c["title"], "url": page_url(c["title"]), "page_id": c["page_id"],
            "creator": c["creator"], "creator_url": c["creator_url"],
            "group": c["group"], "group_label": GROUP_LABEL.get(c["group"], c["group"]),
            "len": c["len"], "date": c["date"], "is_redirect": c["is_redirect"],
        } for c in top_new]
        # daily groups & hourly
        dg_path = RAW / f"daily_group_hour_{ym}.tsv"
        daily_groups, group_hourly, daily_hourly = parse_daily_groups_hour(dg_path, args.exclude_bots)
        # fill all days
        for d in days:
            date = d["date"]
            if date not in daily_groups:
                daily_groups[date] = {g: {"edits": 0, "creations": 0, "added": 0, "net": 0}
                                      for g in GROUP_ORDER}
            else:
                for g in GROUP_ORDER:
                    if g not in daily_groups[date]:
                        daily_groups[date][g] = {"edits": 0, "creations": 0, "added": 0, "net": 0}
            if date not in daily_hourly:
                daily_hourly[date] = [0] * 24
        month_hourly = [0] * 24
        for hours in daily_hourly.values():
            for h, c in enumerate(hours):
                month_hourly[h] += c
        weekday_hour = build_weekday_hour(daily_hourly)
        # top articles
        top_articles = parse_top_articles(RAW / (f"top_articles_nobot_{ym}.tsv" if args.exclude_bots else f"top_articles_{ym}.tsv"))
        # namespace
        namespace = parse_namespaces(RAW / (f"namespaces_nobot_{ym}.tsv" if args.exclude_bots else f"namespaces_{ym}.tsv"))

        # month summary enrich
        creation_summary_slim = {k: v for k, v in creation_summary.items() if k != "group_gap_stats"}
        month_summary = dict(month_total)
        month_summary.update({
            "month": ym,
            "label": dt.datetime.strptime(ym + "-01", "%Y-%m-%d").strftime("%B %Y"),
            "days": month_days,
            "first_date": days[0]["date"] if days else None,
            "last_date": days[-1]["date"] if days else None,
            "creations": month_total.get("creations", 0),
            "nonredirect_creations": creation_summary.get("nonredirect_creations", 0),
            "redirect_creations": creation_summary.get("redirect_creations", 0),
            "redirect_share": creation_summary.get("redirect_share", 0),
            "avg_articles_edited_per_active_user": safe_round(month_total.get("pages", 0) / month_total.get("active_users", 1), 2) if month_total.get("active_users") else 0,
            "avg_creations_per_creator": creation_summary.get("avg_creations_per_creator", 0),
            "avg_creation_size": creation_summary.get("avg_creation_size", 0),
            "creation_gap_avg_minutes": creation_summary.get("gap_stats", {}).get("avg_gap_minutes", 0),
            "creation_gap_median_minutes": creation_summary.get("gap_stats", {}).get("median_gap_minutes", 0),
            "creation_gap_same_day_avg_minutes": creation_summary.get("gap_stats", {}).get("avg_same_day_gap_minutes", 0),
        })
        month_summaries.append({
            "month": ym, "label": month_summary["label"], "days": month_days,
            "first_date": month_summary["first_date"], "last_date": month_summary["last_date"],
            "edits": month_total.get("edits", 0), "pages": month_total.get("pages", 0),
            "creations": month_total.get("creations", 0),
            "nonredirect_creations": creation_summary.get("nonredirect_creations", 0),
            "redirect_creations": creation_summary.get("redirect_creations", 0),
            "redirect_share": creation_summary.get("redirect_share", 0),
            "added": month_total.get("added", 0), "net": month_total.get("net", 0),
            "active_users": month_total.get("active_users", 0),
            "avg_revision_size": month_total.get("avg_revision_size", 0),
            "avg_bytes_added_per_edit": month_total.get("avg_bytes_added_per_edit", 0),
            "creations_per_edit": month_total.get("creations_per_edit", 0),
            "avg_edits_per_active_user": month_total.get("avg_edits_per_active_user", 0),
            "creation_gap_avg_minutes": month_summary["creation_gap_avg_minutes"],
        })

        months_data[ym] = {
            "summary": month_summary,
            "days": days,
            "groups": month_groups,
            "edit_hist": month_total.get("edit_hist", [0] * 7),
            "size_hist": month_total.get("size_hist", [0] * 6),
            "creation_stats": creation_summary_slim,
            "creation_size_hist": creation_summary.get("size_hist", [0] * 6),
            "gap_hist": creation_summary.get("gap_stats", {}).get("gap_hist", [0] * len(GAP_HIST_LABELS)),
            "namespace": namespace,
            "top_articles": top_articles,
            "top_new_articles": top_new_small,
            "hourly": month_hourly,
            "weekday_hour": weekday_hour,
            "group_hourly": group_hourly,
            "daily_hourly": daily_hourly,
            "daily_groups": daily_groups,
        }
        loaded_months.append(ym)

        # accumulate year
        merge_year_users(year_users, rows, groups_by_user)
        for aid, times in month_times.items():
            year_creations[aid].extend(times)
        for i, x in enumerate(month_total.get("edit_hist", [0] * 7)):
            year_edit_hist[i] += x
        for i, x in enumerate(month_total.get("size_hist", [0] * 6)):
            year_size_hist[i] += x
        for h, x in enumerate(month_hourly):
            year_hourly[h] += x
        for wd in range(7):
            for h in range(24):
                year_weekday_hour[wd][h] += weekday_hour[wd][h]
        for g in GROUP_ORDER:
            for h in range(24):
                year_group_hourly[g][h] += group_hourly[g][h]
        for item in namespace:
            year_namespaces[item["key"]] += item["edits"]
        for i, x in enumerate(creation_summary.get("size_hist", [0] * 6)):
            year_creation_hist[i] += x
        for i, x in enumerate(creation_summary.get("gap_stats", {}).get("gap_hist", [0] * len(GAP_HIST_LABELS))):
            year_gap_hist[i] += x
        year_creations_count += len(creations)
        year_creations_total_len += sum(c["len"] for c in real_creations)

    if not loaded_months:
        raise SystemExit("No months could be loaded")

    # Year group stats and rankings
    year_groups, year_top, year_overall_gap, year_actor_group = year_group_stats(
        year_users, groups_by_user, year_creations)
    # Attach per-group gap stats into year groups
    # Recompute group gap stats using year_actor_group (year_group_stats didn't return per-group gaps)
    _, year_group_gaps, _ = compute_gap_metrics(year_creations, year_actor_group)
    for g in year_groups:
        g["gap_stats"] = year_group_gaps.get(g["key"], {})

    # Year summary
    ystats = parse_year_stats(RAW / ("year_stats_nobot.tsv" if args.exclude_bots else "year_stats.tsv"))
    if ystats is not None:
        year_summary = ystats
        year_summary["active_users"] = ystats.get("active_users") or len(year_users)
        # Recompute derived per-user/per-edit averages from final year totals.
        _ed = year_summary.get("edits") or 0
        _au = year_summary.get("active_users") or 0
        _len = year_summary.get("len_sum") or 0
        _added = year_summary.get("added") or 0
        _net = year_summary.get("net") or 0
        _cre = year_summary.get("creations") or 0
        _minor = year_summary.get("minor") or 0
        year_summary.update({
            "avg_revision_size": safe_round(_len / _ed if _ed else 0),
            "avg_bytes_added_per_edit": safe_round(_added / _ed if _ed else 0),
            "avg_net_per_edit": safe_round(_net / _ed if _ed else 0),
            "creations_per_edit": safe_round(_cre / _ed if _ed else 0, 4),
            "avg_edits_per_active_user": safe_round(_ed / _au if _au else 0),
            "avg_creations_per_active_user": safe_round(_cre / _au if _au else 0),
            "avg_bytes_added_per_active_user": safe_round(_added / _au if _au else 0),
            "minor_share": safe_round(_minor / _ed if _ed else 0, 4),
        })
    else:
        # fallback: sum monthly stats; distinct pages/users may be approximate
        year_summary = empty_year_summary()
        year_summary["edits"] = sum(m["edits"] for m in month_summaries)
        year_summary["pages"] = sum(m["pages"] for m in month_summaries)
        year_summary["creations"] = sum(m["creations"] for m in month_summaries)
        year_summary["added"] = sum(m["added"] for m in month_summaries)
        year_summary["net"] = sum(m["net"] for m in month_summaries)
        year_summary["active_users"] = len(year_users)
        year_summary["len_sum"] = sum(m["summary"]["len_sum"] for m in months_data.values())
        year_summary["minor"] = sum(m["summary"]["minor"] for m in months_data.values())
        year_summary["edit_hist"] = year_edit_hist
        year_summary["size_hist"] = year_size_hist
        ed = year_summary["edits"] or 1
        au = year_summary["active_users"] or 1
        year_summary.update({
            "avg_revision_size": safe_round(year_summary["len_sum"] / ed),
            "avg_bytes_added_per_edit": safe_round(year_summary["added"] / ed),
            "avg_net_per_edit": safe_round(year_summary["net"] / ed),
            "creations_per_edit": safe_round(year_summary["creations"] / ed, 4),
            "avg_edits_per_active_user": safe_round(year_summary["edits"] / au),
            "avg_creations_per_active_user": safe_round(year_summary["creations"] / au),
            "avg_bytes_added_per_active_user": safe_round(year_summary["added"] / au),
            "minor_share": safe_round(year_summary["minor"] / ed, 4),
        })
    year_summary.update({
        "months": len(loaded_months),
        "days": total_days,
        "first_date": month_summaries[0].get("first_date") if month_summaries else None,
        "last_date": latest_date,
        "creators": sum(1 for times in year_creations.values() if len(times) >= 1),
        "creation_gap_avg_minutes": year_overall_gap.get("avg_gap_minutes", 0),
        "creation_gap_median_minutes": year_overall_gap.get("median_gap_minutes", 0),
        "creation_gap_same_day_avg_minutes": year_overall_gap.get("avg_same_day_gap_minutes", 0),
        "avg_creation_size": safe_round(year_creations_total_len / sum(m.get("nonredirect_creations", 0) for m in month_summaries), 2) if sum(m.get("nonredirect_creations", 0) for m in month_summaries) else 0,
        "non_redirect_creations": sum(m.get("nonredirect_creations", 0) for m in month_summaries),
        "redirect_creations": sum(m.get("redirect_creations", 0) for m in month_summaries),
    })

    year_namespace = []
    ns_order = [("articles", "Articles"), ("talk", "Article talk"), ("user", "User"),
                ("user_talk", "User talk"), ("project", "Project / Wikipedia"),
                ("file", "File"), ("template", "Template"), ("help", "Help"),
                ("category", "Category"), ("portal", "Portal"), ("draft", "Draft"),
                ("module", "Module"), ("other", "Other namespaces")]
    for k, lbl in ns_order:
        year_namespace.append({"key": k, "label": lbl, "edits": year_namespaces.get(k, 0)})

    year_obj = {
        "summary": year_summary,
        "months": month_summaries,
        "groups": year_groups,
        "hourly": year_hourly,
        "weekday_hour": year_weekday_hour,
        "group_hourly": year_group_hourly,
        "edit_hist": year_edit_hist,
        "size_hist": year_size_hist,
        "creation_stats": {
            "creations": year_creations_count,
            "nonredirect_creations": sum(m.get("nonredirect_creations", 0) for m in month_summaries),
            "redirect_creations": sum(m.get("redirect_creations", 0) for m in month_summaries),
            "creators": year_summary.get("creators", 0),
            "avg_creation_size": year_summary.get("avg_creation_size", 0),
            "size_hist": year_creation_hist,
            "gap_stats": year_overall_gap,
        },
        "gap_hist": year_gap_hist,
        "namespace": year_namespace,
    }

    # Top users for year (with per-user gap info resolved)
    year_top = year_top  # already built
    top_users_data[YEAR] = year_top

    meta = {
        "wiki": "enwiki",
        "wiki_name": "English Wikipedia",
        "year": YEAR,
        "timezone": "UTC",
        "namespace_scope": "0 (articles)",
        "bots_included": not args.exclude_bots,
        "generated_at": dt.datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%SZ"),
        "months": loaded_months,
        "days_covered": total_days,
        "latest_date": latest_date,
        "group_order": GROUP_ORDER,
        "groups": [
            {"key": k, "label": GROUP_META[k]["label"],
             "color": GROUP_META[k]["color"],
             "description": GROUP_META[k]["description"]}
            for k in GROUP_ORDER
        ],
        "labels": {
            "edit_hist": EDIT_HIST_LABELS,
            "size_hist": SIZE_HIST_LABELS,
            "gap_hist": GAP_HIST_LABELS,
        },
        "source": {
            "cluster": "analytics",
            "host": "enwiki.analytics.db.svc.wikimedia.cloud",
            "database": "enwiki",
            "tables": "revision_userindex, actor, user, page, user_groups",
            "tool": "lokasbot via ssh toolforge -> sql -N enwiki",
        },
        "definitions": {
            "edits": "Number of revisions in namespace 0 (articles) only.",
            "pages": "Distinct article pages edited in the period (month-level uses site-wide distinct pages; group/month uses sum of per-user distinct pages).",
            "creations": "New articles created in namespace 0 (rev_parent_id = 0).",
            "added": "Sum of positive byte differences (new revision length minus parent revision length) for namespace 0 edits.",
            "net": "Sum of all byte differences (positive and negative) for namespace 0 edits.",
            "avg_revision_size": "Average page length in bytes after each namespace 0 edit (sum of rev_len / edits).",
            "avg_bytes_added_per_edit": "Average positive bytes added per namespace 0 edit.",
            "avg_edits_per_active_user": "Edits divided by distinct active users in the period.",
            "creations_per_edit": "New articles created divided by all namespace 0 edits.",
            "active_users": "Distinct actors (registered users, bots, anonymous/temp) with at least one namespace 0 edit in the period.",
            "active_days": "Distinct UTC dates on which the user edited namespace 0.",
            "active_hours": "Distinct UTC date+hour buckets with at least one namespace 0 edit.",
            "edits_per_active_hour": "Edits divided by the sum of distinct user active-hours.",
            "creation_gap": "Minutes between one new article creation and the next creation by the same user (UTC). Same-day gaps restrict both creations to the same UTC date.",
            "group_tiers": "Users are assigned to one primary tier (highest role) so group averages do not double-count multi-rights accounts: bot > high privilege > sysop > advanced editor > extended-confirmed > autoconfirmed > new registered > anonymous/temp. The bot tier includes bot/flow-bot group flags and any username containing \"bot\" or \"بوت\" (case-insensitive), even without a bot flag.",
            "autoconfirmed": "Approximation: registered account is at least 4 days old at the reference date and has at least 10 edits, or is in the explicit confirmed/autoconfirmed group.",
            "distributions": "User-level distributions show mean, median, mode (most frequent value), standard deviation (population), min, max, p25, p75 and p90 across users in the group.",
            "timezone": "All dates, hours and gaps are computed in UTC.",
        },
    }

    out_obj = {
        "meta": meta,
        "year": year_obj,
        "months": months_data,
        "top_users": top_users_data,
    }
    out_path = Path(args.out)
    out_path.write_text(json.dumps(out_obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"wrote {out_path} ({out_path.stat().st_size/1024/1024:.2f} MB)")
    print(f"months={len(loaded_months)} months_summary={len(month_summaries)}")
    print(f"year edits={year_summary['edits']:,} creations={year_summary['creations']:,} active_users={year_summary['active_users']:,}")


if __name__ == "__main__":
    main()

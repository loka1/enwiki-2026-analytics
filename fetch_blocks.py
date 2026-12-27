#!/usr/bin/env python3
"""Fetch 2026 MediaWiki block log events for enwiki, arwiki, itwiki, ukwiki, zhwiki from Toolforge.

Writes raw/blocks_<wiki>.tsv (base64-encoded text fields to keep TSV parsing safe).
"""
import argparse
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent
RAW = ROOT / "raw"

SQL = """SELECT
  l.log_id,
  l.log_timestamp,
  IFNULL(l.log_action, ''),
  IFNULL(TO_BASE64(l.log_title), ''),
  IFNULL(TO_BASE64(c.comment_text), ''),
  IFNULL(TO_BASE64(l.log_params), '')
FROM logging l
LEFT JOIN comment c ON c.comment_id = l.log_comment_id
WHERE l.log_type = 'block'
  AND l.log_timestamp >= '20260101000000'
  AND l.log_timestamp < '20270101000000';
"""


def fetch_wiki(wiki, force=False):
    RAW.mkdir(exist_ok=True)
    out = RAW / f"blocks_{wiki}.tsv"
    if out.exists() and out.stat().st_size > 0 and not force:
        print(f"[SKIP] {out.name} exists")
        return
    print(f"[FETCH] {wiki} block logs ...", flush=True)
    cmd = ["ssh", "toolforge", f'become lokasbot bash -lc "sql -N {wiki}"']
    with out.open("wb") as f:
        proc = subprocess.run(cmd, input=SQL.encode("utf-8"), stdout=f, stderr=subprocess.PIPE, timeout=1200)
    if proc.returncode != 0:
        err = proc.stderr.decode("utf-8", "replace")
        raise SystemExit(f"fetch failed for {wiki}: {err}")
    size = out.stat().st_size
    print(f"[OK] {out}: {size} bytes", flush=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--wiki", action="append", choices=["enwiki", "arwiki", "itwiki", "ukwiki", "zhwiki"], help="wiki(s) to fetch (default: all five)")
    args = ap.parse_args()
    wikis = args.wiki or ["enwiki", "arwiki", "itwiki", "ukwiki", "zhwiki"]
    for wiki in wikis:
        fetch_wiki(wiki, force=args.force)


if __name__ == "__main__":
    main()

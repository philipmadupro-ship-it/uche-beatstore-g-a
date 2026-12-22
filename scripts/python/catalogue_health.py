#!/usr/bin/env python3
"""Catalogue health report (read-only).

Mirrors src/lib/store/readiness.ts exactly:
  HARD blockers (nobody can buy it): not-listed, no-price
  CONVERSION issues: no-cover, no-tags (genre OR mood), no-metadata (bpm null OR key empty)
Two extra WARNINGS (never hard): no-preview, stems-tier-no-wav.
"""
import argparse
import csv
import datetime
import os
import sys
from collections import Counter

import supabase_read

HARD = ("not-listed", "no-price")
CONVERSION = ("no-cover", "no-tags", "no-metadata")
WARNINGS = ("no-preview", "stems-tier-no-wav")


def has_tag_in(tags, categories):
    return any(
        (t.get("tag") or "").strip() and (t.get("category") or "").lower() in categories
        for t in tags or []
    )


def classify_track(track, tags, has_default_price, stems_or_exclusive_tier=False):
    """Return (hard, conversion, warnings) lists of issue names."""
    hard, conv, warn = [], [], []
    if not track.get("store_listed"):
        hard.append("not-listed")
    # Same as readiness.ts: an own price (any non-null value) or a profile
    # default counts. Blank = inherit the default, NOT free.
    own_price = track.get("lease_price_usd") is not None or track.get("exclusive_price_usd") is not None
    if not own_price and not has_default_price:
        hard.append("no-price")
    if not track.get("cover_url"):
        conv.append("no-cover")
    if not has_tag_in(tags, ("genre", "mood")):
        conv.append("no-tags")
    if track.get("bpm") is None or not track.get("key"):
        conv.append("no-metadata")
    # Deviation from readiness.ts (which has no delivery checks): warnings only.
    if track.get("store_listed") and not track.get("preview_url"):
        warn.append("no-preview")
    if (stems_or_exclusive_tier and not track.get("wav_url")
            and track.get("stems_status") != "done"):
        warn.append("stems-tier-no-wav")
    return hard, conv, warn


def default_price_present(profile):
    if not profile:
        return False
    return (profile.get("license_lease_price_usd") is not None
            or profile.get("license_exclusive_price_usd") is not None)


def build_report(tracks, tags_by_track, profiles_by_user, tiered_tracks, listed_only=False):
    rows = []
    for t in tracks:
        if t.get("org_id") is not None:
            continue  # producer rows only
        if listed_only and not t.get("store_listed"):
            continue
        hard, conv, warn = classify_track(
            t,
            tags_by_track.get(t["id"], []),
            default_price_present(profiles_by_user.get(t.get("user_id"))),
            t["id"] in tiered_tracks,
        )
        rows.append({
            "track_id": t["id"], "title": t.get("title") or "",
            "listed": "yes" if t.get("store_listed") else "no",
            "hard_issues": ";".join(hard), "conversion_issues": ";".join(conv),
            "delivery_warnings": ";".join(warn),
        })
    return rows


def summarise(rows):
    counts = Counter()
    for r in rows:
        for col in ("hard_issues", "conversion_issues", "delivery_warnings"):
            for name in filter(None, r[col].split(";")):
                counts[name] += 1
    unpurchasable = sum(1 for r in rows if r["hard_issues"])
    return {"total": len(rows), "unpurchasable": unpurchasable, "counts": counts}


def write_csv(rows, path):
    fields = ["track_id", "title", "listed", "hard_issues", "conversion_issues", "delivery_warnings"]
    with open(path, "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=fields)
        w.writeheader()
        for r in rows:
            # Guard against spreadsheet formula injection from track titles.
            r = dict(r)
            if r["title"][:1] in ("=", "+", "-", "@"):
                r["title"] = "'" + r["title"]
            w.writerow(r)


def tiered_track_ids(licenses, track_licenses):
    """Tracks with an enabled exclusive or stems-included tier."""
    special = {l["id"] for l in licenses if l.get("is_exclusive") or l.get("stems_included")}
    return {tl["track_id"] for tl in track_licenses
            if tl.get("enabled", True) and tl["license_id"] in special}


def main(argv=None):
    ap = argparse.ArgumentParser(description="Read-only catalogue health report.")
    ap.add_argument("--out", default=".", help="folder for the CSV (default: here)")
    ap.add_argument("--listed-only", action="store_true", help="only tracks on the store")
    args = ap.parse_args(argv)
    client = supabase_read.require_config_or_exit()

    tracks = client.select(
        "tracks",
        select="id,user_id,title,store_listed,cover_url,preview_url,wav_url,stems_status,"
               "bpm,key,lease_price_usd,exclusive_price_usd,org_id",
        filters={"org_id": "is.null"},
    )
    profiles = client.select(
        "creator_profiles", select="user_id,license_lease_price_usd,license_exclusive_price_usd")
    tags = client.select("track_tags", select="track_id,tag,category")
    licenses = client.select_optional("licenses", select="id,is_exclusive,stems_included")
    track_licenses = client.select_optional("track_licenses", select="track_id,license_id,enabled")

    tags_by_track = {}
    for tg in tags:
        tags_by_track.setdefault(tg["track_id"], []).append(tg)
    tiered = tiered_track_ids(licenses or [], track_licenses or [])
    rows = build_report(tracks, tags_by_track, {p["user_id"]: p for p in profiles},
                        tiered, args.listed_only)

    os.makedirs(args.out, exist_ok=True)
    path = os.path.join(args.out, f"catalogue-health-{datetime.date.today().isoformat()}.csv")
    write_csv(rows, path)
    s = summarise(rows)
    print(f"Tracks checked: {s['total']}")
    print(f"Cannot be bought right now (hard blockers): {s['unpurchasable']}")
    for name in HARD + CONVERSION + WARNINGS:
        print(f"  {name}: {s['counts'].get(name, 0)}")
    print(f"CSV written: {path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

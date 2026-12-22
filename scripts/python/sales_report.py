#!/usr/bin/env python3
"""Sales report (read-only): one CSV row per sale + a Markdown summary.

Columns used (checked against supabase/migrations):
  license_purchases: id, status, amount_usd, license_type, line_items, track_ids,
                     created_at (019, 029)
  project_access_links: id, project_id, amount_usd, created_at, expires_at (042, 044)
      - no status column: a bundle refund/dispute sets expires_at, so a link whose
        expires_at is set and already past is treated as revoked.
  store_plays: track_id, played_at (049)      -> plays
  store_events: event_type 'pdp_view' (097)   -> views
  promo_codes: code, uses_count, ... (047)    -> lifetime uses only. A purchase
        row does not store its promo code (it is only in Stripe metadata), so
        per-sale promo attribution is NOT derivable and is skipped.
"""
import argparse
import csv
import datetime
import os
import sys
from collections import Counter, defaultdict
from decimal import ROUND_HALF_UP, Decimal

import supabase_read

EXCLUDED = ("refunded", "disputed")


def to_cents(value):
    """numeric/JSON number/str -> integer cents, without float arithmetic."""
    if value is None:
        return 0
    return int((Decimal(str(value)) * 100).quantize(Decimal("1"), rounding=ROUND_HALF_UP))


def fmt_money(cents):
    sign = "-" if cents < 0 else ""
    cents = abs(cents)
    return f"{sign}${cents // 100:,}.{cents % 100:02d}"


def split_cents(total, n):
    """Split integer cents into n parts that add up exactly."""
    if n <= 0:
        return []
    base, rem = divmod(total, n)
    return [base + (1 if i < rem else 0) for i in range(n)]


def parse_ts(value):
    return datetime.datetime.fromisoformat(str(value).replace("Z", "+00:00"))


def purchase_lines(p):
    """[(track_id, license_type)] from line_items, else from track_ids."""
    items = p.get("line_items")
    if isinstance(items, list) and items:
        return [(i.get("track_id"), i.get("license_type") or p.get("license_type")) for i in items]
    return [(t, p.get("license_type")) for t in p.get("track_ids") or []]


def build_sales(purchases, links, now=None):
    """Normalise both sources into sale dicts with integer cents."""
    now = now or datetime.datetime.now(datetime.timezone.utc)
    sales = []
    for p in purchases:
        status = p.get("status") or "paid"
        if status == "failed":
            continue
        sales.append({
            "id": p["id"], "kind": "track_license", "created_at": p["created_at"],
            "status": status, "license_type": p.get("license_type") or "",
            "cents": to_cents(p.get("amount_usd")), "lines": purchase_lines(p),
        })
    for link in links:
        exp = link.get("expires_at")
        revoked = bool(exp) and parse_ts(exp) <= now
        sales.append({
            "id": link["id"], "kind": "project_bundle", "created_at": link["created_at"],
            "status": "refunded" if revoked else "paid", "license_type": "bundle",
            "cents": to_cents(link.get("amount_usd")), "lines": [],
        })
    return sorted(sales, key=lambda s: s["created_at"])


def aggregate(sales, plays_by_track, titles=None):
    """Gross and breakdowns over PAID sales; refunded/disputed counted apart."""
    paid = [s for s in sales if s["status"] not in EXCLUDED]
    excluded = [s for s in sales if s["status"] in EXCLUDED]
    by_month, by_type = defaultdict(int), defaultdict(int)
    beat_gross, beat_sales = defaultdict(int), Counter()
    for s in paid:
        by_month[s["created_at"][:7]] += s["cents"]
        by_type[s["license_type"] or "unknown"] += s["cents"]
        if s["lines"]:
            for (tid, _), part in zip(s["lines"], split_cents(s["cents"], len(s["lines"]))):
                if tid:
                    beat_gross[tid] += part
                    beat_sales[tid] += 1
    top = sorted(beat_gross.items(), key=lambda kv: (-kv[1], kv[0]))[:10]
    conversion = []
    for tid, gross in top:
        plays = plays_by_track.get(tid, 0)
        pct = (beat_sales[tid] * 100.0 / plays) if plays else None
        conversion.append((tid, (titles or {}).get(tid, tid), gross, beat_sales[tid], plays, pct))
    return {
        "gross": sum(s["cents"] for s in paid), "sale_count": len(paid),
        "by_month": dict(sorted(by_month.items())), "by_type": dict(sorted(by_type.items())),
        "top": conversion,
        "excluded_count": len(excluded), "excluded_cents": sum(s["cents"] for s in excluded),
        "excluded_by_status": dict(Counter(s["status"] for s in excluded)),
    }


def write_sales_csv(sales, path):
    with open(path, "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["sale_id", "date", "kind", "status", "license_type", "amount_usd", "track_ids"])
        for s in sales:
            w.writerow([s["id"], s["created_at"][:10], s["kind"], s["status"], s["license_type"],
                        f"{s['cents'] // 100}.{s['cents'] % 100:02d}",
                        ";".join(t for t, _ in s["lines"] if t)])


def render_summary(agg, start, end, notes, promo_rows):
    out = [f"# Sales summary {start} to {end}", ""]
    out += [f"**Gross (paid only): {fmt_money(agg['gross'])}** from {agg['sale_count']} sales.", ""]
    if agg["excluded_count"]:
        parts = ", ".join(f"{n} {k}" for k, n in agg["excluded_by_status"].items())
        out += [f"Not counted in gross: {parts} ({fmt_money(agg['excluded_cents'])}).", ""]
    out += ["## Gross by month", ""] + [f"- {m}: {fmt_money(c)}" for m, c in agg["by_month"].items()] + [""]
    out += ["## Gross by licence type", ""] + [f"- {t}: {fmt_money(c)}" for t, c in agg["by_type"].items()] + [""]
    out += ["## Top 10 beats by gross (plays vs sales)", "",
            "A multi-beat cart is split evenly between its beats.", ""]
    for _, title, gross, sales, plays, pct in agg["top"]:
        conv = f"{pct:.1f}%" if pct is not None else "n/a (no plays recorded)"
        out.append(f"- {title}: {fmt_money(gross)}, {sales} sales, {plays} plays, conversion {conv}")
    if not agg["top"]:
        out.append("- No beat sales in this period.")
    out.append("")
    if promo_rows is not None:
        out += ["## Promo codes (lifetime uses, not limited to this period)", ""]
        out += [f"- {c}: {u} uses" for c, u in promo_rows] or ["- none"]
        out.append("")
    if notes:
        out += ["## Skipped sections", ""] + [f"- {n}" for n in notes] + [""]
    return "\n".join(out)


def main(argv=None):
    today = datetime.date.today()
    ap = argparse.ArgumentParser(description="Read-only sales report.")
    ap.add_argument("--from", dest="start", default=(today - datetime.timedelta(days=30)).isoformat())
    ap.add_argument("--to", dest="end", default=today.isoformat())
    ap.add_argument("--out", default=".")
    args = ap.parse_args(argv)
    try:
        start = datetime.date.fromisoformat(args.start)
        end = datetime.date.fromisoformat(args.end)
    except ValueError:
        print("ERROR: dates must look like 2026-01-31", file=sys.stderr)
        return 2
    if end < start:
        print("ERROR: --to is before --from", file=sys.stderr)
        return 2
    client = supabase_read.require_config_or_exit()
    lo = start.isoformat()
    hi = (end + datetime.timedelta(days=1)).isoformat()  # --to is inclusive
    # PostgREST takes repeated params for two bounds on one column.
    def ranged(col):
        return {col: f"gte.{lo}", "and": f"({col}.lt.{hi})"}

    purchases = client.select(
        "license_purchases",
        select="id,status,amount_usd,license_type,line_items,track_ids,created_at",
        filters=ranged("created_at"))
    links = client.select(
        "project_access_links", select="id,project_id,amount_usd,created_at,expires_at",
        filters=ranged("created_at"))
    notes = []
    plays = client.select_optional(
        "store_plays", select="track_id", filters=ranged("played_at"))
    plays_by_track = Counter(p["track_id"] for p in plays or [])
    if plays is None:
        notes.append("Plays: store_plays not available, conversion skipped.")
    promos = client.select_optional("promo_codes", select="code,uses_count", order="uses_count.desc")
    if promos is None:
        notes.append("Promo codes: table not available.")
    notes.append("Promo per sale: not stored on a purchase (Stripe metadata only), so not derivable.")

    sales = build_sales(purchases, links)
    top_ids = {t for s in sales for t, _ in s["lines"] if t}
    titles = {}
    ids = sorted(top_ids)
    for i in range(0, len(ids), 100):  # keep the URL short
        chunk = ",".join(ids[i:i + 100])
        for t in client.select("tracks", select="id,title", filters={"id": f"in.({chunk})"}):
            titles[t["id"]] = t.get("title") or t["id"]
    agg = aggregate(sales, plays_by_track, titles)

    os.makedirs(args.out, exist_ok=True)
    stamp = today.isoformat()
    csv_path = os.path.join(args.out, f"sales-{stamp}.csv")
    md_path = os.path.join(args.out, f"sales-summary-{stamp}.md")
    write_sales_csv(sales, csv_path)
    promo_rows = [(p["code"], p.get("uses_count") or 0) for p in promos] if promos is not None else None
    with open(md_path, "w", encoding="utf-8") as fh:
        fh.write(render_summary(agg, lo, end.isoformat(), notes, promo_rows))
    print(f"Gross (paid only): {fmt_money(agg['gross'])} from {agg['sale_count']} sales")
    print(f"Not counted (refunded/disputed): {agg['excluded_count']}")
    print(f"Written: {csv_path}\nWritten: {md_path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

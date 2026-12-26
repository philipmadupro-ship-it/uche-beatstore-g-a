import datetime
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import sales_report as sr  # noqa: E402

NOW = datetime.datetime(2026, 12, 1, tzinfo=datetime.timezone.utc)


def purchase(i, cents_usd, status="paid", lt="lease", tracks=("t1",), month="2026-11"):
    return {"id": i, "status": status, "amount_usd": cents_usd, "license_type": lt,
            "line_items": [{"track_id": t, "license_type": lt} for t in tracks],
            "track_ids": list(tracks), "created_at": f"{month}-05T10:00:00+00:00"}


class Money(unittest.TestCase):
    def test_cents_exact(self):
        self.assertEqual(sr.to_cents(19.99), 1999)
        self.assertEqual(sr.to_cents("0.1") + sr.to_cents("0.2"), 30)
        self.assertEqual(sr.to_cents(None), 0)

    def test_split_adds_up(self):
        self.assertEqual(sum(sr.split_cents(1000, 3)), 1000)

    def test_format(self):
        self.assertEqual(sr.fmt_money(123456), "$1,234.56")


class Aggregate(unittest.TestCase):
    def test_refunds_excluded_from_gross(self):
        sales = sr.build_sales([purchase("a", 30), purchase("b", 50, status="refunded"),
                                purchase("c", 20, status="disputed"),
                                purchase("d", 9, status="failed")], [], NOW)
        agg = sr.aggregate(sales, {})
        self.assertEqual(agg["gross"], 3000)
        self.assertEqual(agg["excluded_count"], 2)
        self.assertEqual(agg["excluded_cents"], 7000)

    def test_by_month_type_and_top_conversion(self):
        sales = sr.build_sales([
            purchase("a", 30, month="2026-10"), purchase("b", 100, lt="exclusive"),
            purchase("c", 60, tracks=("t1", "t2"))], [], NOW)
        agg = sr.aggregate(sales, {"t1": 10}, {"t1": "Night"})
        self.assertEqual(agg["by_month"], {"2026-10": 3000, "2026-11": 16000})
        self.assertEqual(agg["by_type"], {"exclusive": 10000, "lease": 9000})
        top = agg["top"][0]
        self.assertEqual((top[1], top[2], top[3], top[4]), ("Night", 16000, 3, 10))
        self.assertAlmostEqual(top[5], 30.0)

    def test_no_plays_gives_none(self):
        agg = sr.aggregate(sr.build_sales([purchase("a", 30)], [], NOW), {})
        self.assertIsNone(agg["top"][0][5])

    def test_bundle_revoked_by_expiry(self):
        links = [{"id": "l1", "amount_usd": 40, "created_at": "2026-11-02T00:00:00Z", "expires_at": None},
                 {"id": "l2", "amount_usd": 25, "created_at": "2026-11-03T00:00:00Z",
                  "expires_at": "2026-11-10T00:00:00Z"}]
        agg = sr.aggregate(sr.build_sales([], links, NOW), {})
        self.assertEqual((agg["gross"], agg["excluded_cents"]), (4000, 2500))

    def test_summary_mentions_skips(self):
        agg = sr.aggregate(sr.build_sales([purchase("a", 30)], [], NOW), {})
        md = sr.render_summary(agg, "2026-11-01", "2026-11-30", ["Promo per sale: skipped"], None)
        self.assertIn("Skipped sections", md)
        self.assertIn("$30.00", md)


if __name__ == "__main__":
    unittest.main()

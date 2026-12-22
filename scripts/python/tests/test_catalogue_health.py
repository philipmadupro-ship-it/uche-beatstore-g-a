import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import catalogue_health as ch  # noqa: E402

GOOD_TAGS = [{"tag": "Trap", "category": "genre"}]


def track(**kw):
    base = {"id": "t1", "user_id": "u1", "title": "A", "store_listed": True,
            "cover_url": "c", "preview_url": "p", "wav_url": "w", "bpm": 140,
            "key": "Fm", "lease_price_usd": 30, "exclusive_price_usd": None, "org_id": None}
    base.update(kw)
    return base


class Classify(unittest.TestCase):
    def test_clean_track(self):
        self.assertEqual(ch.classify_track(track(), GOOD_TAGS, False), ([], [], []))

    def test_unlisted_is_hard(self):
        hard, _, _ = ch.classify_track(track(store_listed=False), GOOD_TAGS, False)
        self.assertEqual(hard, ["not-listed"])

    def test_blank_price_inherits_profile_default(self):
        t = track(lease_price_usd=None)
        self.assertEqual(ch.classify_track(t, GOOD_TAGS, True)[0], [])
        self.assertEqual(ch.classify_track(t, GOOD_TAGS, False)[0], ["no-price"])

    def test_conversion_issues(self):
        t = track(cover_url=None, bpm=None)
        _, conv, _ = ch.classify_track(t, [], False)
        self.assertEqual(conv, ["no-cover", "no-tags", "no-metadata"])

    def test_mood_tag_counts_and_empty_key_is_missing(self):
        _, conv, _ = ch.classify_track(track(key=""), [{"tag": "Dark", "category": "mood"}], False)
        self.assertEqual(conv, ["no-metadata"])

    def test_missing_preview_is_warning_not_hard(self):
        hard, conv, warn = ch.classify_track(track(preview_url=None), GOOD_TAGS, False)
        self.assertEqual((hard, conv, warn), ([], [], ["no-preview"]))

    def test_stems_tier_without_wav_is_warning(self):
        t = track(wav_url=None, stems_status="none")
        self.assertEqual(ch.classify_track(t, GOOD_TAGS, False, True)[2], ["stems-tier-no-wav"])
        t = track(wav_url=None, stems_status="done")
        self.assertEqual(ch.classify_track(t, GOOD_TAGS, False, True)[2], [])


class Report(unittest.TestCase):
    def test_org_rows_skipped_and_listed_only(self):
        tracks = [track(id="a"), track(id="b", org_id="o"), track(id="c", store_listed=False)]
        rows = ch.build_report(tracks, {"a": GOOD_TAGS, "c": GOOD_TAGS}, {"u1": {}}, set())
        self.assertEqual([r["track_id"] for r in rows], ["a", "c"])
        rows = ch.build_report(tracks, {}, {}, set(), listed_only=True)
        self.assertEqual([r["track_id"] for r in rows], ["a"])

    def test_summary_counts(self):
        rows = ch.build_report([track(id="a", store_listed=False)], {}, {}, set())
        s = ch.summarise(rows)
        self.assertEqual(s["unpurchasable"], 1)
        self.assertEqual(s["counts"]["not-listed"], 1)

    def test_tiered_tracks(self):
        lic = [{"id": "L1", "is_exclusive": True}, {"id": "L2"}]
        tl = [{"track_id": "a", "license_id": "L1", "enabled": True},
              {"track_id": "b", "license_id": "L2", "enabled": True},
              {"track_id": "c", "license_id": "L1", "enabled": False}]
        self.assertEqual(ch.tiered_track_ids(lic, tl), {"a"})


if __name__ == "__main__":
    unittest.main()

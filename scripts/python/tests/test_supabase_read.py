import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import supabase_read as sb  # noqa: E402


class ReadOnly(unittest.TestCase):
    def test_no_write_methods(self):
        names = [n.lower() for n in dir(sb.ReadClient) if not n.startswith("__")]
        for bad in ("post", "patch", "put", "delete", "insert", "update", "upsert", "write"):
            self.assertFalse([n for n in names if bad in n], bad)

    def test_only_get_in_source(self):
        with open(sb.__file__, encoding="utf-8") as fh:
            src = fh.read()
        self.assertIn('method="GET"', src)
        for bad in ('"POST"', '"PATCH"', '"DELETE"', '"PUT"'):
            self.assertNotIn(bad, src)

    def test_missing_env_message(self):
        with self.assertRaises(sb.MissingConfig) as cm:
            sb.config_from_env({})
        self.assertIn("SUPABASE_URL", str(cm.exception))

    def test_repr_hides_key(self):
        self.assertNotIn("secret", repr(sb.ReadClient("https://x.supabase.co", "secret")))

    def test_paging(self):
        calls = []

        class Fake(sb.ReadClient):
            def _get(self, table, params, start, end):
                calls.append((start, end))
                return [{}] * (sb.PAGE_SIZE if start < 2000 else 5)

        self.assertEqual(len(Fake("https://x", "k").select("t")), 2005)
        self.assertEqual(calls, [(0, 999), (1000, 1999), (2000, 2999)])


if __name__ == "__main__":
    unittest.main()

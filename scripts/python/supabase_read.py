"""Tiny READ-ONLY Supabase (PostgREST) client. Standard library only.

It can only issue GET requests. There is deliberately no method that writes.
Credentials come from the environment (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)
and are never printed or logged.
"""
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request

PAGE_SIZE = 1000


class MissingConfig(Exception):
    pass


def config_from_env(env=None):
    env = os.environ if env is None else env
    url = (env.get("SUPABASE_URL") or "").strip().rstrip("/")
    key = (env.get("SUPABASE_SERVICE_ROLE_KEY") or "").strip()
    missing = [n for n, v in (("SUPABASE_URL", url), ("SUPABASE_SERVICE_ROLE_KEY", key)) if not v]
    if missing:
        raise MissingConfig(
            "Missing environment variable(s): " + ", ".join(missing)
            + ". Set them first (see scripts/python/README.md)."
        )
    return url, key


def require_config_or_exit():
    """For scripts: returns a client, or prints a clear message and exits 2."""
    try:
        url, key = config_from_env()
    except MissingConfig as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        raise SystemExit(2)
    return ReadClient(url, key)


class ReadClient:
    def __init__(self, base_url, key):
        self._base = base_url.rstrip("/") + "/rest/v1"
        self._key = key

    def __repr__(self):  # never expose the key
        return f"ReadClient({self._base})"

    def _get(self, table, params, start, end):
        query = urllib.parse.urlencode(params, safe="(),.*:")
        req = urllib.request.Request(
            f"{self._base}/{table}?{query}",
            method="GET",
            headers={
                "apikey": self._key,
                "Authorization": f"Bearer {self._key}",
                "Accept": "application/json",
                "Range-Unit": "items",
                "Range": f"{start}-{end}",
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                return json.load(resp)
        except urllib.error.HTTPError as exc:
            # Report status and PostgREST's message only; never the key.
            detail = exc.read().decode("utf-8", "replace")[:300]
            raise RuntimeError(f"Reading {table} failed: HTTP {exc.code} {detail}") from None
        except urllib.error.URLError as exc:
            raise RuntimeError(f"Reading {table} failed: {exc.reason}") from None

    def select(self, table, select="*", filters=None, order=None):
        """Return every row, paged 1000 at a time. `filters` is {col: 'eq.x'}."""
        params = {"select": select}
        params.update(filters or {})
        if order:
            params["order"] = order
        rows, start = [], 0
        while True:
            page = self._get(table, params, start, start + PAGE_SIZE - 1)
            rows.extend(page)
            if len(page) < PAGE_SIZE:
                return rows
            start += PAGE_SIZE

    def select_optional(self, table, **kwargs):
        """Like select, but None if the table/column does not exist yet."""
        try:
            return self.select(table, **kwargs)
        except RuntimeError as exc:
            if any(c in str(exc) for c in ("HTTP 404", "HTTP 400", "42P01", "42703")):
                return None
            raise

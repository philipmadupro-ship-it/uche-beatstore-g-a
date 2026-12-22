# Python reports (read-only)

Two scripts that read your store data and write files. They never change anything in Supabase.

## One-time setup
1. Install Python 3.12 from python.org. Nothing else to install.
2. Set two environment variables (Supabase dashboard > Project Settings > API):
   - `SUPABASE_URL` — the project URL
   - `SUPABASE_SERVICE_ROLE_KEY` — the service role key. Keep it private; never paste it into chat or commit it.

   Mac/Linux: `export SUPABASE_URL=...` and `export SUPABASE_SERVICE_ROLE_KEY=...`
   Windows (PowerShell): `$env:SUPABASE_URL="..."` and `$env:SUPABASE_SERVICE_ROLE_KEY="..."`

If either is missing the scripts stop and tell you which.

## Catalogue health
`python3 scripts/python/catalogue_health.py [--out FOLDER] [--listed-only]`

Writes `catalogue-health-YYYY-MM-DD.csv` and prints counts. Same rules as the app's "needs attention" panel:
- **Hard** (nobody can buy it): `not-listed`, `no-price` (no own price and no profile default; blank means "use the default", not free).
- **Conversion** (harder to sell): `no-cover`, `no-tags` (needs a genre or mood tag), `no-metadata` (BPM or key missing).
- **Delivery warnings** (extra, not blockers): `no-preview` (listed beat with no preview clip), `stems-tier-no-wav` (an exclusive/stems tier is on but there is no WAV and stems are not done).

## Sales report
`python3 scripts/python/sales_report.py [--from 2026-11-01] [--to 2026-11-30] [--out FOLDER]`

Default is the last 30 days. Writes `sales-YYYY-MM-DD.csv` (one row per sale) and `sales-summary-YYYY-MM-DD.md`:
gross by month and licence type, top 10 beats, plays vs sales (conversion), promo code uses.
- Refunded and disputed sales are listed separately and **not** in gross.
- A multi-beat cart's price is split evenly between its beats.
- A bundle whose link has been expired (refund/dispute) counts as refunded.
- Promo use per sale is not stored, so only each code's lifetime uses are shown. The summary says so.

## Tests
`python3 -m unittest discover scripts/python/tests -v` (no network needed).

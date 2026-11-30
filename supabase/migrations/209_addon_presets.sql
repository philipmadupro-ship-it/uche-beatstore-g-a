-- 209_addon_presets.sql
-- Add-ons: the producer's own presets (batch video settings, promo pack,
-- stems pack), saved on the account so every browser sees them.
--
-- NOT APPLIED. Independent of 206–208.
--
-- One row per preset: `kind` (video | promo | stems), a name unique per
-- producer and kind (case-insensitive), and `settings` jsonb whose shape the
-- app validates (lib/addons/presets.ts). The size is bounded here too. RLS is
-- on with NO policy for the API roles and their privileges are revoked: every
-- read and write is the service-role route /api/addons/presets, which filters
-- on the owner. Until this is applied the dashboard keeps presets in the
-- browser (localStorage) and the route answers { schemaReady: false } / 503.
-- Idempotent.

CREATE TABLE IF NOT EXISTS public.addon_presets (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind        text NOT NULL CHECK (kind IN ('video', 'promo', 'stems')),
  name        text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 40),
  settings    jsonb NOT NULL CHECK (jsonb_typeof(settings) = 'object' AND pg_column_size(settings) <= 4096),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS addon_presets_user_kind_name
  ON public.addon_presets (user_id, kind, lower(name));

ALTER TABLE public.addon_presets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.addon_presets FROM anon, authenticated;

NOTIFY pgrst, 'reload schema';

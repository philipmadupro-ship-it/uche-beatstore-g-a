-- 212_crm_taxonomy.sql
-- RAM-03: the producer's own CRM vocabulary. Stages (contacts.crm_status) and
-- roles (contacts.category / secondary_category) were hardcoded lists; a row
-- here either OVERRIDES a built-in value (label, colour, order, hidden) or
-- ADDS a custom one. The built-in keys live in code (lib/crm/taxonomy.ts) and
-- never need a row, so derived logic that switches on them keeps working.
--
-- NOT APPLIED. Independent of 206-211.
--
-- contacts.crm_status and category are free text with NO check constraint
-- (mig 092 left stages to Zod on purpose), so this migration changes no
-- existing column and rewrites no stored value. beat_sends.status and
-- buyer_pipeline_status keep their CHECKs and are not configurable.
--
-- Same-owner rule: nothing references across tables. A contact stores a plain
-- key, the key is looked up under the CALLER's user_id, and user_id is part of
-- the primary key, so one owner's custom value can never be another's.
--
-- RLS is on with NO policy for the API roles and their privileges are
-- revoked: every read and write is the service-role route /api/crm/taxonomy,
-- which filters on the owner (the 209 pattern). Until this is applied the app
-- shows the built-in lists and the route answers { schemaReady: false } / 503.
-- Idempotent.

CREATE TABLE IF NOT EXISTS public.crm_taxonomy (
  user_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind        text NOT NULL CHECK (kind IN ('stage', 'role')),
  key         text NOT NULL CHECK (key ~ '^[a-z0-9][a-z0-9_&-]{0,39}$'),
  -- NULL = the built-in's own label.
  label       text CHECK (label IS NULL OR char_length(label) BETWEEN 1 AND 40),
  -- A palette id from lib/crm/taxonomy.ts (the colours the app already uses);
  -- stages only. A free colour is not storable.
  color       text CHECK (color IS NULL OR (kind = 'stage' AND color ~ '^[a-z]{3,12}$')),
  position    integer CHECK (position IS NULL OR position BETWEEN 0 AND 100000),
  hidden      boolean NOT NULL DEFAULT false,
  -- Roles only: the tab a custom (or regrouped) role files under.
  role_group  text CHECK (role_group IS NULL OR (kind = 'role' AND role_group IN ('artist', 'producer', 'label', 'other'))),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, kind, key)
);

ALTER TABLE public.crm_taxonomy ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.crm_taxonomy FROM anon, authenticated;

NOTIFY pgrst, 'reload schema';

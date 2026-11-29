-- 210_plugin_link.sql
-- U2C Studio x Beatstore: the DAW plugin (FL Studio) signs in and sends beats.
--
-- NOT APPLIED. Needs 207 (api_tokens).
--
-- 1. A new token scope, `beats:write`: a token with it may upload a new beat
--    (a draft track, never listed) or a new version of one of the producer's
--    own tracks, and list the producer's tracks to pick one. Nothing else.
-- 2. `plugin_link_requests`: "Sign in with the store" for a plugin, the same
--    shape as a TV or CLI device sign-in. The plugin asks for a link and shows
--    a short code; the producer opens /link in a browser where they are
--    already signed in, sees which device asks, and approves. The plugin polls
--    with its secret device code and receives a fresh token ONCE.
--    Only the SHA-256 of the device code is stored, and the token is minted at
--    the moment it is handed over (so no plaintext token is ever stored).
--
-- No API role can read or write the table (privileges revoked, RLS on with no
-- policy); every access is a service-role route. Idempotent.

ALTER TABLE public.api_tokens DROP CONSTRAINT IF EXISTS api_tokens_scopes_check;
ALTER TABLE public.api_tokens ADD CONSTRAINT api_tokens_scopes_check
  CHECK (scopes <@ ARRAY['visualizer:write', 'visualizer:render', 'beats:write']::text[] AND cardinality(scopes) >= 1);

CREATE TABLE IF NOT EXISTS public.plugin_link_requests (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_code_hash  text NOT NULL UNIQUE CHECK (device_code_hash ~ '^[0-9a-f]{64}$'),
  user_code         text NOT NULL CHECK (user_code ~ '^[A-Z2-9]{4}-[A-Z2-9]{4}$'),
  client_name       text NOT NULL CHECK (char_length(client_name) BETWEEN 1 AND 80),
  status            text NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending', 'approved', 'denied', 'consumed')),
  user_id           uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  token_id          uuid REFERENCES public.api_tokens(id) ON DELETE SET NULL,
  expires_at        timestamptz NOT NULL,
  decided_at        timestamptz,
  last_poll_at      timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now(),
  CHECK (status = 'pending' OR status = 'denied' OR user_id IS NOT NULL)
);

-- A short code is unique among the requests still open, so a typed code finds one row.
CREATE UNIQUE INDEX IF NOT EXISTS plugin_link_requests_open_code
  ON public.plugin_link_requests (user_code) WHERE status IN ('pending', 'approved');
CREATE INDEX IF NOT EXISTS idx_plugin_link_requests_expires ON public.plugin_link_requests (expires_at);

ALTER TABLE public.plugin_link_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.plugin_link_requests FROM anon, authenticated;

NOTIFY pgrst, 'reload schema';

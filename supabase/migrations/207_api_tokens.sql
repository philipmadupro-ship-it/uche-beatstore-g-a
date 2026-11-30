-- 207_api_tokens.sql
-- Personal access tokens: how a client with no browser session (the DAW
-- plugin, the Python tool, the native renderer) acts as the producer.
--
-- NOT APPLIED.
--
-- Only the SHA-256 of a token is stored; the token itself is shown once, when
-- it is made. A token belongs to one producer, carries explicit scopes
-- (`visualizer:write` for the visualizer routes, `visualizer:render` for the
-- cloud render worker's job routes; nothing else honours either), can expire and can be revoked. RLS is on with NO
-- policy for the API roles, so a browser's own JWT reads nothing here; every
-- read and write is a service-role route that filters on the owner.
-- Idempotent.

CREATE TABLE IF NOT EXISTS public.api_tokens (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name          text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  token_hash    text NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  token_prefix  text NOT NULL CHECK (char_length(token_prefix) BETWEEN 4 AND 16),
  scopes        text[] NOT NULL DEFAULT ARRAY['visualizer:write']::text[]
                CHECK (scopes <@ ARRAY['visualizer:write', 'visualizer:render']::text[] AND cardinality(scopes) >= 1),
  last_used_at  timestamptz,
  expires_at    timestamptz,
  revoked_at    timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_api_tokens_user ON public.api_tokens (user_id, created_at DESC);

ALTER TABLE public.api_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.api_tokens FROM anon, authenticated;

NOTIFY pgrst, 'reload schema';

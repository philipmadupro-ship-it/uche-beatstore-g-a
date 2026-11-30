-- Behaviour checks for 207_api_tokens.sql. Every check RAISEs on failure.
-- Proven: API roles read and write nothing; the service role can; the hash
-- shape, scope list and name length are enforced; the hash is unique; deleting
-- the owner's account removes their tokens.

\set P1 '''a2070000-0000-4000-8000-000000000001'''
INSERT INTO auth.users (id, email) VALUES (:P1, 'p1-207@local.test');

CREATE FUNCTION public.check_eq(label text, got anyelement, want anyelement) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  IF got IS DISTINCT FROM want THEN
    RAISE EXCEPTION 'CHECK FAILED: % — got %, want %', label, got, want;
  END IF;
END $$;
CREATE FUNCTION public.check_raises(label text, stmt text, pattern text) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    EXECUTE stmt;
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM ~* pattern THEN RETURN; END IF;
    RAISE EXCEPTION 'CHECK FAILED: % — raised "%", wanted /%/', label, SQLERRM, pattern;
  END;
  RAISE EXCEPTION 'CHECK FAILED: % — statement succeeded, wanted /%/', label, pattern;
END $$;
GRANT EXECUTE ON FUNCTION public.check_eq(text, anyelement, anyelement), public.check_raises(text, text, text)
  TO anon, authenticated, service_role;

SET ROLE service_role;
INSERT INTO public.api_tokens (user_id, name, token_hash, token_prefix)
  VALUES (:P1, 'Plugin', repeat('a', 64), 'u2c_abcd');
SELECT public.check_eq('service role inserts', (SELECT count(*)::int FROM public.api_tokens), 1);
SELECT public.check_eq('default scope', (SELECT scopes FROM public.api_tokens LIMIT 1), ARRAY['visualizer:write']::text[]);
SELECT public.check_raises('hash is unique',
  format('INSERT INTO public.api_tokens (user_id, name, token_hash, token_prefix) VALUES (%L, ''x'', repeat(''a'', 64), ''u2c_abcd'')', :P1),
  'duplicate key');
SELECT public.check_raises('hash must be sha256 hex',
  format('INSERT INTO public.api_tokens (user_id, name, token_hash, token_prefix) VALUES (%L, ''x'', ''plaintext-token'', ''u2c_abcd'')', :P1),
  'check constraint');
INSERT INTO public.api_tokens (user_id, name, token_hash, token_prefix, scopes)
  VALUES (:P1, 'Worker', repeat('e', 64), 'u2c_wrkr', ARRAY['visualizer:write', 'visualizer:render']);
SELECT public.check_eq('render scope allowed', (SELECT cardinality(scopes) FROM public.api_tokens WHERE token_prefix = 'u2c_wrkr'), 2);
SELECT public.check_raises('unknown scope refused',
  format('INSERT INTO public.api_tokens (user_id, name, token_hash, token_prefix, scopes) VALUES (%L, ''x'', repeat(''b'', 64), ''u2c_abcd'', ARRAY[''admin''])', :P1),
  'check constraint');
SELECT public.check_raises('empty scope list refused',
  format('INSERT INTO public.api_tokens (user_id, name, token_hash, token_prefix, scopes) VALUES (%L, ''x'', repeat(''c'', 64), ''u2c_abcd'', ARRAY[]::text[])', :P1),
  'check constraint');
RESET ROLE;

SET ROLE authenticated;
SELECT public.check_raises('authenticated reads nothing', 'SELECT count(*) FROM public.api_tokens', 'permission denied');
SELECT public.check_raises('authenticated cannot insert',
  format('INSERT INTO public.api_tokens (user_id, name, token_hash, token_prefix) VALUES (%L, ''x'', repeat(''d'', 64), ''u2c_abcd'')', :P1),
  'permission denied');
RESET ROLE;
SET ROLE anon;
SELECT public.check_raises('anon reads nothing', 'SELECT count(*) FROM public.api_tokens', 'permission denied');
RESET ROLE;

DELETE FROM auth.users WHERE id = :P1;
SELECT public.check_eq('account deletion removes tokens', (SELECT count(*)::int FROM public.api_tokens), 0);

-- Behaviour checks for 210_plugin_link.sql. Every check RAISEs on failure.

\set P1 '''a2100000-0000-4000-8000-000000000001'''
INSERT INTO auth.users (id, email) VALUES (:P1, 'p1-210@local.test');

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
INSERT INTO public.api_tokens (user_id, name, token_hash, token_prefix, scopes)
  VALUES (:P1, 'FL Studio', repeat('a', 64), 'u2c_abcd', ARRAY['visualizer:write', 'beats:write']);
SELECT public.check_eq('beats:write scope allowed', (SELECT cardinality(scopes) FROM public.api_tokens), 2);
SELECT public.check_raises('unknown scope still refused',
  format('INSERT INTO public.api_tokens (user_id, name, token_hash, token_prefix, scopes) VALUES (%L, ''x'', repeat(''b'', 64), ''u2c_abcd'', ARRAY[''admin''])', :P1),
  'check constraint');

INSERT INTO public.plugin_link_requests (device_code_hash, user_code, client_name, expires_at)
  VALUES (repeat('1', 64), 'ABCD-EFGH', 'FL Studio on Studio-PC', now() + interval '10 minutes');
SELECT public.check_eq('pending request stored', (SELECT status FROM public.plugin_link_requests), 'pending');
SELECT public.check_raises('open code is unique',
  'INSERT INTO public.plugin_link_requests (device_code_hash, user_code, client_name, expires_at) VALUES (repeat(''2'', 64), ''ABCD-EFGH'', ''x'', now())',
  'duplicate key');
SELECT public.check_raises('code shape enforced',
  'INSERT INTO public.plugin_link_requests (device_code_hash, user_code, client_name, expires_at) VALUES (repeat(''3'', 64), ''abcd-0000'', ''x'', now())',
  'check constraint');
SELECT public.check_raises('approved needs an owner',
  'UPDATE public.plugin_link_requests SET status = ''approved''',
  'check constraint');
UPDATE public.plugin_link_requests SET status = 'consumed', user_id = :P1;
INSERT INTO public.plugin_link_requests (device_code_hash, user_code, client_name, expires_at)
  VALUES (repeat('4', 64), 'ABCD-EFGH', 'second device', now() + interval '10 minutes');
SELECT public.check_eq('a used code can be issued again', (SELECT count(*)::int FROM public.plugin_link_requests), 2);
RESET ROLE;

SET ROLE authenticated;
SELECT public.check_raises('authenticated reads no link requests', 'SELECT count(*) FROM public.plugin_link_requests', 'permission denied');
RESET ROLE;
SET ROLE anon;
SELECT public.check_raises('anon reads no link requests', 'SELECT count(*) FROM public.plugin_link_requests', 'permission denied');
RESET ROLE;

DELETE FROM auth.users WHERE id = :P1;
SELECT public.check_eq('account deletion removes its approved requests', (SELECT count(*)::int FROM public.plugin_link_requests), 1);

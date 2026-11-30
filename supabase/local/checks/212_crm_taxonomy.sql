-- Behaviour checks for 212_crm_taxonomy.sql. Every check RAISEs on failure.
-- Proven: API roles read and write nothing; the service role can; kind, key
-- shape, label length, colour, position and role_group rules are enforced; a key
-- is unique per owner and kind but two owners may share one; deleting the
-- owner's account removes only their rows.


\set P1 '''a2120000-0000-4000-8000-000000000001'''
\set P2 '''a2120000-0000-4000-8000-000000000002'''
INSERT INTO auth.users (id, email) VALUES (:P1, 'p1-212@local.test'), (:P2, 'p2-212@local.test');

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
INSERT INTO public.crm_taxonomy (user_id, kind, key, label, color, position) VALUES (:P1, 'stage', 'vip', 'VIP', 'gold', 25);
INSERT INTO public.crm_taxonomy (user_id, kind, key, label, role_group) VALUES (:P1, 'role', 'vocalist', 'Vocalist', 'artist');
INSERT INTO public.crm_taxonomy (user_id, kind, key, hidden) VALUES (:P1, 'stage', 'cold', true);
SELECT public.check_eq('service role inserts', (SELECT count(*)::int FROM public.crm_taxonomy), 3);
SELECT public.check_raises('key unique per owner and kind',
  format('INSERT INTO public.crm_taxonomy (user_id, kind, key, label) VALUES (%L, ''stage'', ''vip'', ''Again'')', :P1), 'duplicate key');
INSERT INTO public.crm_taxonomy (user_id, kind, key, label) VALUES (:P1, 'role', 'vip', 'VIP role');
INSERT INTO public.crm_taxonomy (user_id, kind, key, label, color) VALUES (:P2, 'stage', 'vip', 'Other VIP', 'mint');
SELECT public.check_eq('same key in another kind or another owner is fine', (SELECT count(*)::int FROM public.crm_taxonomy), 5);
SELECT public.check_raises('unknown kind refused',
  format('INSERT INTO public.crm_taxonomy (user_id, kind, key, label) VALUES (%L, ''tag'', ''x'', ''x'')', :P1), 'check constraint');
SELECT public.check_raises('upper-case key refused',
  format('INSERT INTO public.crm_taxonomy (user_id, kind, key, label) VALUES (%L, ''stage'', ''Bad'', ''x'')', :P1), 'check constraint');
SELECT public.check_raises('key with a space refused',
  format('INSERT INTO public.crm_taxonomy (user_id, kind, key, label) VALUES (%L, ''stage'', ''a b'', ''x'')', :P1), 'check constraint');
SELECT public.check_raises('key longer than 40 refused',
  format('INSERT INTO public.crm_taxonomy (user_id, kind, key, label) VALUES (%L, ''stage'', %L, ''x'')', :P1, repeat('a', 41)), 'check constraint');
SELECT public.check_raises('empty label refused',
  format('INSERT INTO public.crm_taxonomy (user_id, kind, key, label) VALUES (%L, ''stage'', ''e'', '''')', :P1), 'check constraint');
SELECT public.check_raises('label over 40 refused',
  format('INSERT INTO public.crm_taxonomy (user_id, kind, key, label) VALUES (%L, ''stage'', ''l'', %L)', :P1, repeat('x', 41)), 'check constraint');
SELECT public.check_raises('a role cannot carry a colour',
  format('INSERT INTO public.crm_taxonomy (user_id, kind, key, label, color) VALUES (%L, ''role'', ''c'', ''C'', ''mint'')', :P1), 'check constraint');
SELECT public.check_raises('a colour must be a palette-shaped id, not a hex',
  format('INSERT INTO public.crm_taxonomy (user_id, kind, key, label, color) VALUES (%L, ''stage'', ''h'', ''H'', ''#ff00ff'')', :P1), 'check constraint');
SELECT public.check_raises('a stage cannot carry a role group',
  format('INSERT INTO public.crm_taxonomy (user_id, kind, key, label, role_group) VALUES (%L, ''stage'', ''g'', ''G'', ''artist'')', :P1), 'check constraint');
SELECT public.check_raises('unknown role group refused',
  format('INSERT INTO public.crm_taxonomy (user_id, kind, key, label, role_group) VALUES (%L, ''role'', ''g'', ''G'', ''boss'')', :P1), 'check constraint');
SELECT public.check_raises('negative position refused',
  format('INSERT INTO public.crm_taxonomy (user_id, kind, key, label, position) VALUES (%L, ''stage'', ''p'', ''P'', -1)', :P1), 'check constraint');
RESET ROLE;

SET ROLE authenticated;
SELECT public.check_raises('authenticated reads nothing', 'SELECT count(*) FROM public.crm_taxonomy', 'permission denied');
SELECT public.check_raises('authenticated cannot insert',
  format('INSERT INTO public.crm_taxonomy (user_id, kind, key, label) VALUES (%L, ''stage'', ''z'', ''Z'')', :P1), 'permission denied');
RESET ROLE;
SET ROLE anon;
SELECT public.check_raises('anon reads nothing', 'SELECT count(*) FROM public.crm_taxonomy', 'permission denied');
RESET ROLE;

DELETE FROM auth.users WHERE id = :P1;
SELECT public.check_eq('account deletion removes the owner rows only', (SELECT count(*)::int FROM public.crm_taxonomy), 1);
DELETE FROM auth.users WHERE id = :P2;

DROP FUNCTION public.check_eq(text, anyelement, anyelement);
DROP FUNCTION public.check_raises(text, text, text);

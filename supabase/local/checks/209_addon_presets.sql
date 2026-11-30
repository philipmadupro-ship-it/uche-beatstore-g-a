-- Behaviour checks for 209_addon_presets.sql. Every check RAISEs on failure.
-- Proven: API roles read and write nothing; the service role can; kind, name
-- length and settings shape are enforced; a name is unique per producer and
-- kind regardless of case; deleting the owner's account removes their presets.

\set P1 '''a2090000-0000-4000-8000-000000000001'''
\set P2 '''a2090000-0000-4000-8000-000000000002'''
INSERT INTO auth.users (id, email) VALUES (:P1, 'p1-209@local.test'), (:P2, 'p2-209@local.test');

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
INSERT INTO public.addon_presets (user_id, kind, name, settings)
  VALUES (:P1, 'video', 'Reels', '{"aspect":"9:16","length_s":30,"look":"exe","stage":"nigredo"}');
SELECT public.check_eq('service role inserts', (SELECT count(*)::int FROM public.addon_presets), 1);
SELECT public.check_raises('name unique per producer and kind, any case',
  format('INSERT INTO public.addon_presets (user_id, kind, name, settings) VALUES (%L, ''video'', ''REELS'', ''{}'')', :P1),
  'duplicate key');
INSERT INTO public.addon_presets (user_id, kind, name, settings) VALUES (:P1, 'promo', 'Reels', '{}');
INSERT INTO public.addon_presets (user_id, kind, name, settings) VALUES (:P2, 'video', 'Reels', '{}');
SELECT public.check_eq('same name in another kind or account is fine', (SELECT count(*)::int FROM public.addon_presets), 3);
SELECT public.check_raises('unknown kind refused',
  format('INSERT INTO public.addon_presets (user_id, kind, name, settings) VALUES (%L, ''tag'', ''x'', ''{}'')', :P1),
  'check constraint');
SELECT public.check_raises('empty name refused',
  format('INSERT INTO public.addon_presets (user_id, kind, name, settings) VALUES (%L, ''stems'', '''', ''{}'')', :P1),
  'check constraint');
SELECT public.check_raises('settings must be an object',
  format('INSERT INTO public.addon_presets (user_id, kind, name, settings) VALUES (%L, ''stems'', ''x'', ''[1,2]'')', :P1),
  'check constraint');
SELECT public.check_raises('settings size is bounded',
  format('INSERT INTO public.addon_presets (user_id, kind, name, settings) VALUES (%L, ''stems'', ''big'', jsonb_build_object(''pad'', repeat(md5(random()::text), 400)))', :P1),
  'check constraint');
RESET ROLE;

SET ROLE authenticated;
SELECT public.check_raises('authenticated reads nothing', 'SELECT count(*) FROM public.addon_presets', 'permission denied');
SELECT public.check_raises('authenticated cannot insert',
  format('INSERT INTO public.addon_presets (user_id, kind, name, settings) VALUES (%L, ''stems'', ''x'', ''{}'')', :P1),
  'permission denied');
RESET ROLE;
SET ROLE anon;
SELECT public.check_raises('anon reads nothing', 'SELECT count(*) FROM public.addon_presets', 'permission denied');
RESET ROLE;

DELETE FROM auth.users WHERE id = :P1;
SELECT public.check_eq('account deletion removes presets', (SELECT count(*)::int FROM public.addon_presets), 1);
DELETE FROM auth.users WHERE id = :P2;

DROP FUNCTION public.check_eq(text, anyelement, anyelement);
DROP FUNCTION public.check_raises(text, text, text);

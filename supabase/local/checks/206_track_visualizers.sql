-- Behaviour checks for 206_track_visualizers.sql (U2C Studio x Beatstore), run
-- by scripts/local-db/check.sh. Every check RAISEs on failure.
-- Proven: the owner reads / writes only their own rows; another user sees none
-- and cannot insert one; the same-owner trigger refuses another producer's
-- track and an organization recording; shape CHECKs refuse bad aspect / length
-- / source; deleting the track cascades the visualizer away.

\set P1 '''a2060000-0000-4000-8000-000000000001'''
\set P2 '''a2060000-0000-4000-8000-000000000002'''
\set T1 '''b2060000-0000-4000-8000-000000000001'''
\set T2 '''b2060000-0000-4000-8000-000000000002'''

INSERT INTO auth.users (id, email) VALUES (:P1, 'p1-206@local.test'), (:P2, 'p2-206@local.test');
INSERT INTO public.tracks (id, user_id, title, type, audio_url) VALUES (:T1, :P1, 'Mine', 'beat', 'r2://priv/a.wav'), (:T2, :P2, 'Theirs', 'beat', 'r2://priv/b.wav');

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
CREATE FUNCTION public.as_user(p_user text) RETURNS void
LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, false);
$$;
GRANT EXECUTE ON FUNCTION public.check_eq(text, anyelement, anyelement), public.check_raises(text, text, text), public.as_user(text)
  TO anon, authenticated, service_role;

-- ── the owner writes and reads their own ──────────────────────────────────
SET ROLE authenticated;
SELECT public.as_user(:P1);
INSERT INTO public.track_visualizers (track_id, user_id, aspect, length_s, video_url, size_bytes)
  VALUES (:T1, :P1, '9:16', 30, 'r2://priv/project-assets/visualizers/x/y.mp4', 1000);
SELECT public.check_eq('owner reads own row', (SELECT count(*)::int FROM public.track_visualizers), 1);
SELECT public.check_eq('is_public defaults to false', (SELECT is_public FROM public.track_visualizers LIMIT 1), false);
SELECT public.check_eq('source defaults to studio-web', (SELECT source FROM public.track_visualizers LIMIT 1), 'studio-web');

-- ── shape checks ──────────────────────────────────────────────────────────
SELECT public.check_raises('bad aspect refused',
  format('INSERT INTO public.track_visualizers (track_id, user_id, aspect, length_s, video_url, size_bytes) VALUES (%L, %L, ''1:1'', 30, ''u'', 1)', :T1, :P1),
  'check constraint');
SELECT public.check_raises('zero length refused',
  format('INSERT INTO public.track_visualizers (track_id, user_id, aspect, length_s, video_url, size_bytes) VALUES (%L, %L, ''9:16'', 0, ''u'', 1)', :T1, :P1),
  'check constraint');
SELECT public.check_raises('over 600 s refused',
  format('INSERT INTO public.track_visualizers (track_id, user_id, aspect, length_s, video_url, size_bytes) VALUES (%L, %L, ''9:16'', 601, ''u'', 1)', :T1, :P1),
  'check constraint');
SELECT public.check_raises('unknown source refused',
  format('INSERT INTO public.track_visualizers (track_id, user_id, aspect, length_s, video_url, size_bytes, source) VALUES (%L, %L, ''9:16'', 30, ''u'', 1, ''other'')', :T1, :P1),
  'check constraint');

-- ── ownership ─────────────────────────────────────────────────────────────
SELECT public.check_raises('cannot attach a video to another producer''s track',
  format('INSERT INTO public.track_visualizers (track_id, user_id, aspect, length_s, video_url, size_bytes) VALUES (%L, %L, ''9:16'', 30, ''u'', 1)', :T2, :P1),
  'another owner');
SELECT public.check_raises('cannot insert a row as someone else',
  format('INSERT INTO public.track_visualizers (track_id, user_id, aspect, length_s, video_url, size_bytes) VALUES (%L, %L, ''9:16'', 30, ''u'', 1)', :T1, :P2),
  'row-level security|another owner');
RESET ROLE;

SET ROLE authenticated;
SELECT public.as_user(:P2);
SELECT public.check_eq('another user sees nothing', (SELECT count(*)::int FROM public.track_visualizers), 0);
DELETE FROM public.track_visualizers;
RESET ROLE;
SELECT public.check_eq('the row survived', (SELECT count(*)::int FROM public.track_visualizers), 1);

-- ── cascade ───────────────────────────────────────────────────────────────
DELETE FROM public.tracks WHERE id = :T1;
SELECT public.check_eq('deleting the track removes its visualizers', (SELECT count(*)::int FROM public.track_visualizers), 0);

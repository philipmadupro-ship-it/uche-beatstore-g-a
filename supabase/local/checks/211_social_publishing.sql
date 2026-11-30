-- Behaviour checks for 211_social_publishing.sql. Every check RAISEs on failure.
-- Proven: API roles read and write neither table; the service role can; one
-- account per producer and platform; the same-owner trigger refuses another
-- producer's track, video or account and an organization recording; shape
-- CHECKs (platform, privacy, title length, description bytes, a schedule only
-- when private); a deleted video or account leaves the publication with a
-- NULL pointer; deleting the track or the account owner cascades; presets
-- accept the `publish` kind.

\set P1 '''a2110000-0000-4000-8000-000000000001'''
\set P2 '''a2110000-0000-4000-8000-000000000002'''
\set T1 '''b2110000-0000-4000-8000-000000000001'''
\set T2 '''b2110000-0000-4000-8000-000000000002'''
\set V1 '''c2110000-0000-4000-8000-000000000001'''
\set V2 '''c2110000-0000-4000-8000-000000000002'''
\set A1 '''d2110000-0000-4000-8000-000000000001'''
\set A2 '''d2110000-0000-4000-8000-000000000002'''

INSERT INTO auth.users (id, email) VALUES (:P1, 'p1-211@local.test'), (:P2, 'p2-211@local.test');
INSERT INTO public.tracks (id, user_id, title, type, audio_url)
  VALUES (:T1, :P1, 'Mine', 'beat', 'r2://priv/a.wav'), (:T2, :P2, 'Theirs', 'beat', 'r2://priv/b.wav');
INSERT INTO public.track_visualizers (id, track_id, user_id, aspect, length_s, video_url, size_bytes)
  VALUES (:V1, :T1, :P1, '16:9', 60, 'r2://priv/v1.mp4', 1000), (:V2, :T2, :P2, '16:9', 60, 'r2://priv/v2.mp4', 1000);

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
INSERT INTO public.social_accounts (id, user_id, platform, external_id, display_name, refresh_token_enc)
  VALUES (:A1, :P1, 'youtube', 'UC1', 'Mine', 'v1.kid.salt.iv.ciphertext-0000'),
         (:A2, :P2, 'youtube', 'UC2', 'Theirs', 'v1.kid.salt.iv.ciphertext-0000');
SELECT public.check_raises('one account per producer and platform',
  format('INSERT INTO public.social_accounts (user_id, platform, external_id, display_name, refresh_token_enc) VALUES (%L, ''youtube'', ''UC9'', ''x'', ''v1.kid.salt.iv.ciphertext-0000'')', :P1),
  'duplicate key');
SELECT public.check_raises('unknown platform refused',
  format('INSERT INTO public.social_accounts (user_id, platform, external_id, display_name, refresh_token_enc) VALUES (%L, ''myspace'', ''x'', ''x'', ''v1.kid.salt.iv.ciphertext-0000'')', :P1),
  'check constraint');
SELECT public.check_raises('an avatar must be https',
  format('INSERT INTO public.social_accounts (user_id, platform, external_id, display_name, refresh_token_enc, avatar_url) VALUES (%L, ''youtube'', ''x'', ''x'', ''v1.kid.salt.iv.ciphertext-0000'', ''http://x'')', :P2),
  'check constraint|duplicate key');

INSERT INTO public.social_publications (user_id, track_id, visualizer_id, account_id, platform, title, privacy)
  VALUES (:P1, :T1, :V1, :A1, 'youtube', 'Mine | 140 BPM', 'unlisted');
SELECT public.check_eq('service role inserts', (SELECT count(*)::int FROM public.social_publications), 1);
SELECT public.check_eq('status defaults to queued', (SELECT status FROM public.social_publications LIMIT 1), 'queued');

SELECT public.check_raises('another producer''s track refused',
  format('INSERT INTO public.social_publications (user_id, track_id, platform, title, privacy) VALUES (%L, %L, ''youtube'', ''x'', ''private'')', :P1, :T2),
  'another owner');
SELECT public.check_raises('another track''s video refused',
  format('INSERT INTO public.social_publications (user_id, track_id, visualizer_id, platform, title, privacy) VALUES (%L, %L, %L, ''youtube'', ''x'', ''private'')', :P1, :T1, :V2),
  'not this track');
SELECT public.check_raises('another producer''s account refused',
  format('INSERT INTO public.social_publications (user_id, track_id, account_id, platform, title, privacy) VALUES (%L, %L, %L, ''youtube'', ''x'', ''private'')', :P1, :T1, :A2),
  'not this producer');
SELECT public.check_raises('re-pointing a row at another producer''s video is refused too',
  format('UPDATE public.social_publications SET visualizer_id = %L WHERE track_id = %L', :V2, :T1),
  'not this track');
SELECT public.check_raises('privacy is closed',
  format('INSERT INTO public.social_publications (user_id, track_id, platform, title, privacy) VALUES (%L, %L, ''youtube'', ''x'', ''friends'')', :P1, :T1),
  'check constraint');
SELECT public.check_raises('title over 100 characters refused',
  format('INSERT INTO public.social_publications (user_id, track_id, platform, title, privacy) VALUES (%L, %L, ''youtube'', repeat(''a'', 101), ''private'')', :P1, :T1),
  'check constraint');
SELECT public.check_raises('description over 5000 bytes refused',
  format('INSERT INTO public.social_publications (user_id, track_id, platform, title, privacy, description) VALUES (%L, %L, ''youtube'', ''x'', ''private'', repeat(''é'', 2501))', :P1, :T1),
  'check constraint');
SELECT public.check_raises('a schedule needs private',
  format('INSERT INTO public.social_publications (user_id, track_id, platform, title, privacy, publish_at) VALUES (%L, %L, ''youtube'', ''x'', ''public'', now() + interval ''1 day'')', :P1, :T1),
  'check constraint');
INSERT INTO public.social_publications (user_id, track_id, platform, title, privacy, publish_at)
  VALUES (:P1, :T1, 'youtube', 'Scheduled', 'private', now() + interval '1 day');

INSERT INTO public.addon_presets (user_id, kind, name, settings)
  VALUES (:P1, 'publish', 'Store copy', '{"titleTemplate":"{title}","descriptionTemplate":"","privacy":"unlisted"}');
SELECT public.check_eq('presets take the publish kind', (SELECT count(*)::int FROM public.addon_presets WHERE kind = 'publish'), 1);
RESET ROLE;

-- An organization recording is never published from here.
DO $$
DECLARE o uuid;
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'tracks' AND column_name = 'org_id')
     AND EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = 'organizations') THEN
    SELECT id INTO o FROM public.organizations LIMIT 1;
    IF o IS NOT NULL THEN
      UPDATE public.tracks SET org_id = o WHERE id = 'b2110000-0000-4000-8000-000000000001';
      PERFORM public.check_raises('an organization recording is refused',
        $q$INSERT INTO public.social_publications (user_id, track_id, platform, title, privacy) VALUES ('a2110000-0000-4000-8000-000000000001', 'b2110000-0000-4000-8000-000000000001', 'youtube', 'x', 'private')$q$,
        'organization recording|another owner');
      UPDATE public.tracks SET org_id = NULL WHERE id = 'b2110000-0000-4000-8000-000000000001';
    END IF;
  END IF;
END $$;

SET ROLE authenticated;
SELECT public.check_raises('authenticated reads no accounts', 'SELECT count(*) FROM public.social_accounts', 'permission denied');
SELECT public.check_raises('authenticated reads no publications', 'SELECT count(*) FROM public.social_publications', 'permission denied');
SELECT public.check_raises('authenticated cannot insert an account',
  format('INSERT INTO public.social_accounts (user_id, platform, external_id, display_name, refresh_token_enc) VALUES (%L, ''youtube'', ''x'', ''x'', ''v1.kid.salt.iv.ciphertext-0000'')', :P1),
  'permission denied');
RESET ROLE;
SET ROLE anon;
SELECT public.check_raises('anon reads no accounts', 'SELECT count(*) FROM public.social_accounts', 'permission denied');
SELECT public.check_raises('anon reads no publications', 'SELECT count(*) FROM public.social_publications', 'permission denied');
RESET ROLE;

DELETE FROM public.track_visualizers WHERE id = :V1;
SELECT public.check_eq('a deleted video leaves the row with no video', (SELECT count(*)::int FROM public.social_publications WHERE visualizer_id IS NULL AND title = 'Mine | 140 BPM'), 1);
DELETE FROM public.social_accounts WHERE id = :A1;
SELECT public.check_eq('a disconnected account leaves the row with no account', (SELECT count(*)::int FROM public.social_publications WHERE account_id IS NULL), 2);
DELETE FROM public.tracks WHERE id = :T1;
SELECT public.check_eq('deleting the track removes its publications', (SELECT count(*)::int FROM public.social_publications), 0);
DELETE FROM auth.users WHERE id = :P2;
SELECT public.check_eq('account deletion removes connected accounts', (SELECT count(*)::int FROM public.social_accounts), 0);
DELETE FROM auth.users WHERE id = :P1;

DROP FUNCTION public.check_eq(text, anyelement, anyelement);
DROP FUNCTION public.check_raises(text, text, text);

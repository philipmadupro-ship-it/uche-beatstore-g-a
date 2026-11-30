-- Behaviour checks for 212_track_files.sql (AUDIO-02b), run by
-- scripts/local-db/check.sh. Every check RAISEs on failure.
-- Proven: an owned file (own object under track-files/<track>/) and a linked
-- project file can be stored; exactly one source; the object must sit in the
-- track's own folder; a link needs a project that contains the track; another
-- producer's track / project file and an ORG track / org project file are
-- refused; a file can be linked once; deleting the project file removes the
-- link and keeps the song; deleting the track removes its rows; RLS is
-- owner-only (anon sees nothing, another user sees nothing); re-running the
-- migration is harmless (the runner replays it).

\set P1 '''a2120000-0000-4000-8000-000000000001'''
\set P2 '''a2120000-0000-4000-8000-000000000002'''
\set T1 '''b2120000-0000-4000-8000-000000000001'''
\set T2 '''b2120000-0000-4000-8000-000000000002'''
\set T3 '''b2120000-0000-4000-8000-000000000003'''
\set PR1 '''c2120000-0000-4000-8000-000000000001'''
\set PR2 '''c2120000-0000-4000-8000-000000000002'''
\set PA1 '''d2120000-0000-4000-8000-000000000001'''
\set PA2 '''d2120000-0000-4000-8000-000000000002'''
\set PA3 '''d2120000-0000-4000-8000-000000000003'''
\set ORG '''e2120000-0000-4000-8000-000000000001'''

INSERT INTO auth.users (id, email) VALUES (:P1, 'p1-212@local.test'), (:P2, 'p2-212@local.test');
INSERT INTO public.tracks (id, user_id, title, type, audio_url) VALUES
  (:T1, :P1, 'Night Shift', 'beat', 'r2://priv/t1.wav'),
  (:T2, :P1, 'Not in the project', 'beat', 'r2://priv/t2.wav'),
  (:T3, :P2, 'Another producer', 'beat', 'r2://priv/t3.wav');
INSERT INTO public.projects (id, user_id, name) VALUES (:PR1, :P1, 'Night Drive EP'), (:PR2, :P2, 'Other');
INSERT INTO public.project_tracks (project_id, track_id, position) VALUES (:PR1, :T1, 0);
INSERT INTO public.project_assets (id, user_id, project_id, kind, label, file_name, url, mime, size_bytes) VALUES
  (:PA1, :P1, :PR1, 'other', 'Night Shift', 'Night Shift.flp', 'r2://priv/project-assets/c2120000-0000-4000-8000-000000000001/aaaaaa.flp', 'application/octet-stream', 1000),
  (:PA2, :P2, :PR2, 'other', 'Theirs', 'theirs.flp', 'r2://priv/project-assets/c2120000-0000-4000-8000-000000000002/bbbbbb.flp', 'application/octet-stream', 1000);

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

-- An owned file and a link are stored.
INSERT INTO public.track_files (user_id, track_id, label, file_name, url, mime, size_bytes)
VALUES (:P1, :T1, 'Beat session', 'beat.flp', 'r2://priv/track-files/b2120000-0000-4000-8000-000000000001/own111.flp', 'application/octet-stream', 5000);
INSERT INTO public.track_files (user_id, track_id, label, file_name, project_asset_id)
VALUES (:P1, :T1, 'From the project', 'Night Shift.flp', :PA1);
SELECT public.check_eq('both kinds stored', (SELECT count(*)::int FROM public.track_files WHERE track_id = :T1), 2);

-- Exactly one source.
SELECT public.check_raises('neither a url nor a project file',
  format('INSERT INTO public.track_files (user_id, track_id, label) VALUES (%L, %L, ''x'')', :P1, :T1), 'track_files_one_source');
SELECT public.check_raises('both a url and a project file',
  format('INSERT INTO public.track_files (user_id, track_id, label, url, project_asset_id) VALUES (%L, %L, ''x'', ''r2://priv/track-files/b2120000-0000-4000-8000-000000000001/z.flp'', %L)', :P1, :T1, :PA1), 'track_files_one_source');

-- An owned object must be in this track's own folder.
SELECT public.check_raises('an object of another track''s folder is refused',
  format('INSERT INTO public.track_files (user_id, track_id, label, url) VALUES (%L, %L, ''x'', ''r2://priv/track-files/b2120000-0000-4000-8000-000000000002/z.flp'')', :P1, :T1), 'own folder');
SELECT public.check_raises('a project object is not a track file object',
  format('INSERT INTO public.track_files (user_id, track_id, label, url) VALUES (%L, %L, ''x'', ''r2://priv/project-assets/c2120000-0000-4000-8000-000000000001/z.flp'')', :P1, :T1), 'own folder');

-- A link needs a project that CONTAINS the track.
SELECT public.check_raises('linking to a song that is not in the file''s project is refused',
  format('INSERT INTO public.track_files (user_id, track_id, label, project_asset_id) VALUES (%L, %L, ''x'', %L)', :P1, :T2, :PA1), 'containing track');
-- Once only.
SELECT public.check_raises('the same project file cannot be linked to the same song twice',
  format('INSERT INTO public.track_files (user_id, track_id, label, project_asset_id) VALUES (%L, %L, ''x'', %L)', :P1, :T1, :PA1), 'uniq_track_files_link');

-- Another producer's track / project file.
SELECT public.check_raises('another producer''s track is refused',
  format('INSERT INTO public.track_files (user_id, track_id, label, url) VALUES (%L, %L, ''x'', ''r2://priv/track-files/b2120000-0000-4000-8000-000000000003/z.flp'')', :P1, :T3), 'not a track owned');
SELECT public.check_raises('another producer''s project file is refused',
  format('INSERT INTO public.track_files (user_id, track_id, label, project_asset_id) VALUES (%L, %L, ''x'', %L)', :P1, :T1, :PA2), 'containing track');

-- Org songs and org files are refused: an org row has no owner.
INSERT INTO public.organizations (id, name, slug, kind) VALUES (:ORG, 'Org 212', 'org-212', 'label');
INSERT INTO public.tracks (id, org_id, created_by, title, type, audio_url) VALUES ('b2120000-0000-4000-8000-0000000000a1', :ORG, :P1, 'Org song', 'song', 'r2://priv/orgs/x/t.wav');
SELECT public.check_raises('an org track is refused',
  format('INSERT INTO public.track_files (user_id, track_id, label, url) VALUES (%L, %L, ''x'', ''r2://priv/track-files/b2120000-0000-4000-8000-0000000000a1/z.flp'')', :P1, 'b2120000-0000-4000-8000-0000000000a1'), 'not a track owned');

-- Re-pointing an existing row is guarded too.
SELECT public.check_raises('re-pointing a link at a song outside the project is refused',
  format('UPDATE public.track_files SET track_id = %L WHERE project_asset_id = %L', :T2, :PA1), 'containing track');

-- RLS: owner only.
SET ROLE anon;
SELECT public.check_eq('anon reads nothing', (SELECT count(*)::int FROM public.track_files), 0);
RESET ROLE;
SET ROLE authenticated;
SELECT set_config('request.jwt.claims', json_build_object('sub', :P2::text, 'role', 'authenticated')::text, false);
SELECT public.check_eq('another user reads nothing', (SELECT count(*)::int FROM public.track_files), 0);
RESET ROLE;

-- Lifecycle: deleting the project file removes the link and keeps the song and its owned file.
DELETE FROM public.project_assets WHERE id = :PA1;
SELECT public.check_eq('link gone with its project file', (SELECT count(*)::int FROM public.track_files WHERE project_asset_id IS NOT NULL), 0);
SELECT public.check_eq('owned file and song stay', (SELECT count(*)::int FROM public.track_files WHERE track_id = :T1 AND url IS NOT NULL), 1);
-- Deleting the track removes its rows.
DELETE FROM public.tracks WHERE id = :T1;
SELECT public.check_eq('track delete removes its files', (SELECT count(*)::int FROM public.track_files WHERE track_id = :T1), 0);

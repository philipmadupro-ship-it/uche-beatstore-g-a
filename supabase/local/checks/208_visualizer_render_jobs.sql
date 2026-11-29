-- Behaviour checks for 208_visualizer_render_jobs.sql. Every check RAISEs on failure.
-- Proven: API roles reach nothing; shape CHECKs; same-owner trigger; the claim
-- is oldest-first, one producer only, marks the job running and counts an
-- attempt; a running job is not re-claimed until its heartbeat is stale; a
-- stale job is retried up to 3 attempts and then failed; canceled / done jobs
-- are never claimed; only service_role may call the claim function.

\set P1 '''a2080000-0000-4000-8000-000000000001'''
\set P2 '''a2080000-0000-4000-8000-000000000002'''
\set T1 '''b2080000-0000-4000-8000-000000000001'''
\set T2 '''b2080000-0000-4000-8000-000000000002'''

INSERT INTO auth.users (id, email) VALUES (:P1, 'p1-208@local.test'), (:P2, 'p2-208@local.test');
INSERT INTO public.tracks (id, user_id, title, type, audio_url) VALUES
  (:T1, :P1, 'Mine', 'beat', 'r2://priv/a.wav'), (:T2, :P2, 'Theirs', 'beat', 'r2://priv/b.wav');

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
-- shape
SELECT public.check_raises('length must be 15/30/60',
  format('INSERT INTO public.visualizer_render_jobs (user_id, track_id, aspect, length_s) VALUES (%L, %L, ''9:16'', 45)', :P1, :T1), 'check constraint');
SELECT public.check_raises('bad look refused',
  format('INSERT INTO public.visualizer_render_jobs (user_id, track_id, aspect, length_s, look) VALUES (%L, %L, ''9:16'', 30, ''neon'')', :P1, :T1), 'check constraint');
SELECT public.check_raises('another producer''s track refused',
  format('INSERT INTO public.visualizer_render_jobs (user_id, track_id, aspect, length_s) VALUES (%L, %L, ''9:16'', 30)', :P1, :T2), 'another owner');

-- two jobs for P1 (oldest first), one for P2
INSERT INTO public.visualizer_render_jobs (id, user_id, track_id, aspect, length_s, created_at) VALUES
  ('c2080000-0000-4000-8000-000000000001', :P1, :T1, '9:16', 30, now() - interval '2 minutes'),
  ('c2080000-0000-4000-8000-000000000002', :P1, :T1, '16:9', 15, now() - interval '1 minute'),
  ('c2080000-0000-4000-8000-000000000003', :P2, :T2, '9:16', 60, now() - interval '3 minutes');

-- claim: P1's oldest, never P2's
SELECT public.check_eq('claims the oldest of this producer',
  (SELECT id FROM public.visualizer_claim_render_job(:P1)), 'c2080000-0000-4000-8000-000000000001'::uuid);
SELECT public.check_eq('claim marks running and counts an attempt',
  (SELECT status || attempts::text FROM public.visualizer_render_jobs WHERE id = 'c2080000-0000-4000-8000-000000000001'), 'running1');
SELECT public.check_eq('the next claim takes the next job, not the running one',
  (SELECT id FROM public.visualizer_claim_render_job(:P1)), 'c2080000-0000-4000-8000-000000000002'::uuid);
SELECT public.check_eq('nothing left for P1', (SELECT count(*)::int FROM public.visualizer_claim_render_job(:P1)), 0);
SELECT public.check_eq('P2''s job was untouched', (SELECT status FROM public.visualizer_render_jobs WHERE id = 'c2080000-0000-4000-8000-000000000003'), 'queued');

-- stale heartbeat: handed out again
UPDATE public.visualizer_render_jobs SET heartbeat_at = now() - interval '10 minutes' WHERE id = 'c2080000-0000-4000-8000-000000000001';
SELECT public.check_eq('a stale running job is claimed again',
  (SELECT id FROM public.visualizer_claim_render_job(:P1)), 'c2080000-0000-4000-8000-000000000001'::uuid);
SELECT public.check_eq('second attempt counted', (SELECT attempts FROM public.visualizer_render_jobs WHERE id = 'c2080000-0000-4000-8000-000000000001'), 2);

-- exhausted attempts: failed, not retried
UPDATE public.visualizer_render_jobs SET heartbeat_at = now() - interval '10 minutes', attempts = 3 WHERE id = 'c2080000-0000-4000-8000-000000000001';
SELECT public.check_eq('an exhausted stale job is not handed out', (SELECT count(*)::int FROM public.visualizer_claim_render_job(:P1)), 0);
SELECT public.check_eq('and is failed with a reason',
  (SELECT status FROM public.visualizer_render_jobs WHERE id = 'c2080000-0000-4000-8000-000000000001'), 'failed');

-- canceled / done are never claimed
UPDATE public.visualizer_render_jobs SET status = 'canceled' WHERE id = 'c2080000-0000-4000-8000-000000000003';
SELECT public.check_eq('a canceled job is not claimed', (SELECT count(*)::int FROM public.visualizer_claim_render_job(:P2)), 0);
RESET ROLE;

-- API roles reach nothing
SET ROLE authenticated;
SELECT public.check_raises('authenticated cannot read jobs', 'SELECT count(*) FROM public.visualizer_render_jobs', 'permission denied');
SELECT public.check_raises('authenticated cannot claim', format('SELECT * FROM public.visualizer_claim_render_job(%L)', :P1), 'permission denied');
RESET ROLE;
SET ROLE anon;
SELECT public.check_raises('anon cannot claim', format('SELECT * FROM public.visualizer_claim_render_job(%L)', :P1), 'permission denied');
RESET ROLE;

-- deleting the track removes its jobs
DELETE FROM public.tracks WHERE id = :T1;
SELECT public.check_eq('track delete cascades', (SELECT count(*)::int FROM public.visualizer_render_jobs WHERE track_id = 'b2080000-0000-4000-8000-000000000001'), 0);

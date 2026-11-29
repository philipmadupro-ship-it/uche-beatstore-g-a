-- 208_visualizer_render_jobs.sql
-- U2C Studio x Beatstore: cloud rendering. A producer asks for a beat video to
-- be rendered by the native renderer on a worker; the worker (a separate
-- machine holding a `visualizer:render` access token, mig 207) claims a job,
-- fetches the track's audio, renders, uploads the MP4 through the ordinary
-- visualizer upload (source 'server-render') and reports the result.
--
-- NOT APPLIED. Needs 206 (track_visualizers) and 207 (api_tokens).
--
-- Shape: one row per request. status queued -> running -> done | failed, or
-- canceled. A worker keeps a running job alive with heartbeats; a job whose
-- heartbeat is older than the stale window is handed to the next claim, up to
-- 3 attempts, then it fails. `visualizer_claim_render_job` does the claim in
-- one statement (FOR UPDATE SKIP LOCKED), scoped to ONE producer, so two
-- workers never take the same job and a token only ever reaches its owner's.
--
-- No API role can read or write the table (privileges revoked, RLS on with no
-- policy); every access is a service-role route that filters on the owner.
-- Idempotent.

CREATE TABLE IF NOT EXISTS public.visualizer_render_jobs (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  track_id       uuid NOT NULL REFERENCES public.tracks(id) ON DELETE CASCADE,
  status         text NOT NULL DEFAULT 'queued'
                 CHECK (status IN ('queued', 'running', 'done', 'failed', 'canceled')),
  aspect         text NOT NULL CHECK (aspect IN ('9:16', '16:9')),
  length_s       integer NOT NULL CHECK (length_s IN (15, 30, 60)),
  look           text NOT NULL DEFAULT 'exe' CHECK (look IN ('exe', 'lab', 'scope', 'player')),
  stage          text NOT NULL DEFAULT 'nigredo' CHECK (stage IN ('nigredo', 'albedo', 'citrinitas', 'rubedo')),
  title          text CHECK (title IS NULL OR char_length(title) BETWEEN 1 AND 80),
  cue_sheet      jsonb,
  attempts       integer NOT NULL DEFAULT 0,
  claimed_at     timestamptz,
  heartbeat_at   timestamptz,
  finished_at    timestamptz,
  error          text CHECK (error IS NULL OR char_length(error) <= 500),
  visualizer_id  uuid REFERENCES public.track_visualizers(id) ON DELETE SET NULL,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_render_jobs_open
  ON public.visualizer_render_jobs (user_id, created_at)
  WHERE status IN ('queued', 'running');
CREATE INDEX IF NOT EXISTS idx_render_jobs_track
  ON public.visualizer_render_jobs (track_id, created_at DESC);

ALTER TABLE public.visualizer_render_jobs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.visualizer_render_jobs FROM anon, authenticated;

-- The track must be the row owner's own producer track (same rule as 206).
CREATE OR REPLACE FUNCTION public.render_jobs_same_owner()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  t_user uuid;
  t_org  uuid;
BEGIN
  SELECT user_id, org_id INTO t_user, t_org FROM public.tracks WHERE id = NEW.track_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'render job: track % does not exist', NEW.track_id;
  END IF;
  IF t_org IS NOT NULL THEN
    RAISE EXCEPTION 'render job: an organization recording cannot be rendered here';
  END IF;
  IF t_user IS DISTINCT FROM NEW.user_id THEN
    RAISE EXCEPTION 'render job: track belongs to another owner';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS render_jobs_same_owner ON public.visualizer_render_jobs;
CREATE TRIGGER render_jobs_same_owner
  BEFORE INSERT OR UPDATE OF track_id, user_id ON public.visualizer_render_jobs
  FOR EACH ROW EXECUTE FUNCTION public.render_jobs_same_owner();

-- Claim the oldest job of ONE producer: queued, or running with a stale
-- heartbeat (its worker died). A stale job that has already used its 3
-- attempts is failed instead of retried forever.
CREATE OR REPLACE FUNCTION public.visualizer_claim_render_job(p_user uuid, p_stale_seconds integer DEFAULT 300)
RETURNS SETOF public.visualizer_render_jobs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  cutoff timestamptz := now() - make_interval(secs => GREATEST(p_stale_seconds, 30));
  j public.visualizer_render_jobs;
BEGIN
  UPDATE public.visualizer_render_jobs
     SET status = 'failed', error = 'The render worker stopped answering.', finished_at = now()
   WHERE user_id = p_user AND status = 'running' AND heartbeat_at < cutoff AND attempts >= 3;

  SELECT * INTO j
    FROM public.visualizer_render_jobs
   WHERE user_id = p_user
     AND (status = 'queued' OR (status = 'running' AND heartbeat_at < cutoff))
   ORDER BY created_at
   FOR UPDATE SKIP LOCKED
   LIMIT 1;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  UPDATE public.visualizer_render_jobs
     SET status = 'running', attempts = attempts + 1, claimed_at = now(), heartbeat_at = now(), error = NULL
   WHERE id = j.id
   RETURNING * INTO j;
  RETURN NEXT j;
END $$;

REVOKE ALL ON FUNCTION public.visualizer_claim_render_job(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.visualizer_claim_render_job(uuid, integer) TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.visualizer_render_jobs TO service_role;

NOTIFY pgrst, 'reload schema';

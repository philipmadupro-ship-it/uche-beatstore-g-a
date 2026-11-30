-- Rollback for 208_visualizer_render_jobs.sql. Queued and running jobs are lost;
-- videos already rendered stay (they are ordinary track_visualizers rows).
DROP FUNCTION IF EXISTS public.visualizer_claim_render_job(uuid, integer);
DROP TRIGGER IF EXISTS render_jobs_same_owner ON public.visualizer_render_jobs;
DROP FUNCTION IF EXISTS public.render_jobs_same_owner();
DROP TABLE IF EXISTS public.visualizer_render_jobs;
NOTIFY pgrst, 'reload schema';

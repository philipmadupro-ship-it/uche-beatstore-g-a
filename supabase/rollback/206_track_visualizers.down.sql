-- Rollback for 206_track_visualizers.sql. Drops the table (and with it every
-- stored cue sheet and video REFERENCE). The MP4 objects stay in the private
-- bucket under project-assets/visualizers/ and must be removed there by hand
-- if wanted; nothing else points at them.
DROP TRIGGER IF EXISTS track_visualizers_same_owner ON public.track_visualizers;
DROP FUNCTION IF EXISTS public.track_visualizers_same_owner();
DROP TABLE IF EXISTS public.track_visualizers;
NOTIFY pgrst, 'reload schema';

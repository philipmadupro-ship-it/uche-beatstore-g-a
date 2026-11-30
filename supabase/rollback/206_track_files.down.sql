-- Rollback for 206_track_files.sql (AUDIO-02b). Run by hand only.
-- Drops the song-level file table. Objects owned by a row (track-files/<track>/…)
-- stay in the private bucket until the routes' cleanup or a manual prune: dropping
-- the table does not delete bytes. Project files are untouched.
DROP TRIGGER IF EXISTS track_files_guard ON public.track_files;
DROP FUNCTION IF EXISTS public.track_files_guard();
DROP TABLE IF EXISTS public.track_files;
NOTIFY pgrst, 'reload schema';

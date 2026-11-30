-- AUDIO-02b: project files that belong to a SONG. A DAW session (.flp, .als, …
-- or a zipped session) attached to a track itself, not only parked in a
-- project's Files.
--
-- One table, two kinds of row (exactly one of `url` / `project_asset_id`):
--   OWNED   `url` is the row's own object in the PRIVATE bucket, under
--           track-files/<track_id>/. Uploaded from the track drawer; works for
--           a song that is in no project. Never read by any portal, share or
--           store code — only by the owner-gated /api/tracks/[id]/files routes.
--   LINKED  `project_asset_id` points at a file already in one of the song's
--           PROJECTS. It owns no object: name, size and download come from the
--           project file, and its portal flag stays the project file's. Deleting
--           the project file deletes the link (CASCADE); removing the link never
--           touches the object.
--
-- Owner-only RLS (never owner-or-null). Org songs / files are refused: an org
-- track has user_id NULL, an org project file has user_id NULL, so neither can
-- equal the owner. Expand only; no backfill; idempotent.
--
-- Rollback: supabase/rollback/212_track_files.down.sql

CREATE TABLE IF NOT EXISTS public.track_files (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  track_id         uuid NOT NULL REFERENCES public.tracks(id) ON DELETE CASCADE,
  label            text NOT NULL DEFAULT '',
  file_name        text NOT NULL DEFAULT '',
  url              text,
  project_asset_id uuid REFERENCES public.project_assets(id) ON DELETE CASCADE,
  mime             text,
  size_bytes       bigint,
  position         integer NOT NULL DEFAULT 0,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'track_files_one_source') THEN
    ALTER TABLE public.track_files ADD CONSTRAINT track_files_one_source
      CHECK ((url IS NOT NULL) <> (project_asset_id IS NOT NULL));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'track_files_size_check') THEN
    ALTER TABLE public.track_files ADD CONSTRAINT track_files_size_check
      CHECK (size_bytes IS NULL OR size_bytes >= 0);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_track_files_track ON public.track_files (track_id, position);
CREATE INDEX IF NOT EXISTS idx_track_files_user ON public.track_files (user_id);
CREATE INDEX IF NOT EXISTS idx_track_files_asset ON public.track_files (project_asset_id) WHERE project_asset_id IS NOT NULL;
-- A project file is linked to a song at most once.
CREATE UNIQUE INDEX IF NOT EXISTS uniq_track_files_link
  ON public.track_files (track_id, project_asset_id) WHERE project_asset_id IS NOT NULL;

-- Same owner, and the link-membership rule: the row, its (producer) track and
-- — for a link — its project file all belong to one user, and the project file's
-- project actually CONTAINS this track ("linked to one of THAT project's
-- songs"). An owned row's object must sit in this track's own folder. The check
-- runs when the row is written; if the song is later taken out of the project
-- the link keeps working (the owner still owns both).
CREATE OR REPLACE FUNCTION public.track_files_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.tracks t
    WHERE t.id = NEW.track_id AND t.user_id = NEW.user_id AND t.org_id IS NULL
  ) THEN
    RAISE EXCEPTION 'track_files: track % is not a track owned by %', NEW.track_id, NEW.user_id;
  END IF;

  IF NEW.project_asset_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.project_assets pa
      JOIN public.project_tracks pt ON pt.project_id = pa.project_id AND pt.track_id = NEW.track_id
      WHERE pa.id = NEW.project_asset_id AND pa.user_id = NEW.user_id AND pa.org_id IS NULL
    ) THEN
      RAISE EXCEPTION 'track_files: project file % is not a file of a project containing track % owned by %',
        NEW.project_asset_id, NEW.track_id, NEW.user_id;
    END IF;
  ELSIF position(('track-files/' || NEW.track_id::text || '/') IN NEW.url) = 0 THEN
    RAISE EXCEPTION 'track_files: object % is not in track %''s own folder', NEW.url, NEW.track_id;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS track_files_guard ON public.track_files;
CREATE TRIGGER track_files_guard
  BEFORE INSERT OR UPDATE OF user_id, track_id, url, project_asset_id ON public.track_files
  FOR EACH ROW EXECUTE FUNCTION public.track_files_guard();

ALTER TABLE public.track_files ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS track_files_owner_select ON public.track_files;
CREATE POLICY track_files_owner_select ON public.track_files
  FOR SELECT USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS track_files_owner_write ON public.track_files;
CREATE POLICY track_files_owner_write ON public.track_files
  FOR ALL USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id AND (SELECT public.is_producer()));

NOTIFY pgrst, 'reload schema';

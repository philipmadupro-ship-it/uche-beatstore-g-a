-- 206_track_visualizers.sql
-- U2C Studio x Beatstore: the rendered beat video (and the edit that made it)
-- belonging to a track.
--
-- NOT APPLIED.
--
-- One track can hold several visualizers (9:16 and 16:9, a 15 s teaser and the
-- full length, an older look). `video_url` is an OPAQUE private-bucket
-- reference (`r2://bucket/key` or `local://key`); it never reaches a browser.
-- The MP4 carries the full section audio, so the owner streams it through an
-- owner-gated route and nothing here is publicly readable. Public serving, if
-- the producer wants it, is a later, field-by-field route driven by
-- `is_public`; there is deliberately NO "anyone can select" policy.
--
-- `cue_sheet` is the exact Studio edit (web-app/CUES.md), so the video can be
-- re-rendered later by the web app, the native renderer or the Python tool.
-- `source` says which front end sent it.
--
-- Same-owner trigger: the track must belong to the row's user and must not be
-- a Label OS (org) row. Owner-only RLS. Idempotent.

CREATE TABLE IF NOT EXISTS public.track_visualizers (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  track_id    uuid NOT NULL REFERENCES public.tracks(id) ON DELETE CASCADE,
  user_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  aspect      text NOT NULL CHECK (aspect IN ('9:16', '16:9')),
  length_s    numeric(6, 2) NOT NULL CHECK (length_s > 0 AND length_s <= 600),
  stage       text CHECK (stage IS NULL OR stage IN ('nigredo', 'albedo', 'citrinitas', 'rubedo')),
  look        text CHECK (look IS NULL OR look IN ('exe', 'lab', 'scope', 'player')),
  video_url   text NOT NULL,
  poster_url  text,
  size_bytes  bigint NOT NULL CHECK (size_bytes > 0),
  cue_sheet   jsonb,
  source      text NOT NULL DEFAULT 'studio-web'
              CHECK (source IN ('studio-web', 'studio-plugin', 'studio-native', 'python', 'server-render')),
  is_public   boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_track_visualizers_track_created
  ON public.track_visualizers (track_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_track_visualizers_user
  ON public.track_visualizers (user_id);

ALTER TABLE public.track_visualizers ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public'
                 AND tablename = 'track_visualizers' AND policyname = 'owner_only') THEN
    CREATE POLICY owner_only ON public.track_visualizers
      FOR ALL TO authenticated
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

-- The track must be the row owner's own producer track.
CREATE OR REPLACE FUNCTION public.track_visualizers_same_owner()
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
    RAISE EXCEPTION 'track_visualizers: track % does not exist', NEW.track_id;
  END IF;
  IF t_org IS NOT NULL THEN
    RAISE EXCEPTION 'track_visualizers: an organization recording cannot hold a visualizer';
  END IF;
  IF t_user IS DISTINCT FROM NEW.user_id THEN
    RAISE EXCEPTION 'track_visualizers: track belongs to another owner';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS track_visualizers_same_owner ON public.track_visualizers;
CREATE TRIGGER track_visualizers_same_owner
  BEFORE INSERT OR UPDATE OF track_id, user_id ON public.track_visualizers
  FOR EACH ROW EXECUTE FUNCTION public.track_visualizers_same_owner();

NOTIFY pgrst, 'reload schema';

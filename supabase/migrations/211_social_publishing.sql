-- 211_social_publishing.sql
-- Beatstore → social: publish a finished beat (its store title, description,
-- tags, BPM, key, store link and rendered video) to the producer's own
-- channel. YouTube today; TikTok and Instagram Reels are planned platforms of
-- the same tables (`platform` is a closed CHECK, widened when one ships).
--
-- NOT APPLIED. Needs 206 (track_visualizers) and 209 (addon_presets).
--
-- 1. `social_accounts`: one connected account per producer per platform. The
--    OAuth refresh token is stored ONLY as AES-256-GCM ciphertext
--    (`lib/publishing/token-box.ts`, aad = the row's user id) and never
--    selected by a route that answers a browser.
-- 2. `social_publications`: one row per publish request, the log the beat's
--    "On YouTube" link reads. Status queued → uploading → published / failed.
--    A resumable upload's session URL is a bearer credential for that upload,
--    so it lives here (service role only) and never reaches a browser.
--    `locked_at` is the claim: a driver takes a row by compare-and-set and a
--    lock older than 15 minutes is taken over (the server or the cron died
--    mid-upload), so two drivers never upload the same row at once.
-- 3. `addon_presets.kind` gains `publish` (title / description templates).
--
-- No API role can read or write either new table (privileges revoked, RLS on
-- with no policy); every access is a service-role route filtering on the
-- owner. A same-owner trigger keeps a publication on the producer's own
-- track, video and account. Idempotent.

CREATE TABLE IF NOT EXISTS public.social_accounts (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  platform          text NOT NULL CHECK (platform IN ('youtube')),
  external_id       text NOT NULL CHECK (char_length(external_id) BETWEEN 1 AND 128),
  display_name      text NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 200),
  avatar_url        text CHECK (avatar_url IS NULL OR avatar_url ~ '^https://'),
  refresh_token_enc text NOT NULL CHECK (char_length(refresh_token_enc) BETWEEN 20 AND 4096),
  scopes            text[] NOT NULL DEFAULT '{}',
  status            text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'needs_reconnect')),
  connected_at      timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS social_accounts_user_platform
  ON public.social_accounts (user_id, platform);

ALTER TABLE public.social_accounts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.social_accounts FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS public.social_publications (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  track_id        uuid NOT NULL REFERENCES public.tracks(id) ON DELETE CASCADE,
  visualizer_id   uuid REFERENCES public.track_visualizers(id) ON DELETE SET NULL,
  account_id      uuid REFERENCES public.social_accounts(id) ON DELETE SET NULL,
  platform        text NOT NULL CHECK (platform IN ('youtube')),
  status          text NOT NULL DEFAULT 'queued'
                  CHECK (status IN ('queued', 'uploading', 'published', 'failed', 'canceled')),
  title           text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 100),
  description     text NOT NULL DEFAULT '' CHECK (octet_length(description) <= 5000),
  tags            text[] NOT NULL DEFAULT '{}',
  privacy         text NOT NULL CHECK (privacy IN ('private', 'unlisted', 'public')),
  publish_at      timestamptz,
  made_for_kids   boolean NOT NULL DEFAULT false,
  upload_url      text,
  bytes_total     bigint CHECK (bytes_total IS NULL OR bytes_total > 0),
  bytes_sent      bigint NOT NULL DEFAULT 0 CHECK (bytes_sent >= 0),
  external_id     text,
  external_url    text CHECK (external_url IS NULL OR external_url ~ '^https://'),
  error           text CHECK (error IS NULL OR char_length(error) <= 300),
  attempts        integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  locked_at       timestamptz,
  published_at    timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  -- A scheduled publish is uploaded private and YouTube flips it at publish_at.
  CHECK (publish_at IS NULL OR privacy = 'private')
);

CREATE INDEX IF NOT EXISTS idx_social_publications_track
  ON public.social_publications (track_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_social_publications_open
  ON public.social_publications (status, locked_at)
  WHERE status IN ('queued', 'uploading');
CREATE INDEX IF NOT EXISTS idx_social_publications_user_created
  ON public.social_publications (user_id, created_at DESC);

ALTER TABLE public.social_publications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.social_publications FROM anon, authenticated;

-- The track, the video and the account must all be the row owner's own, and
-- the track must be a producer track (never a Label OS org recording).
CREATE OR REPLACE FUNCTION public.social_publications_same_owner()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  t_user uuid;
  t_org  uuid;
  v_ok   boolean;
BEGIN
  SELECT user_id, org_id INTO t_user, t_org FROM public.tracks WHERE id = NEW.track_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'social_publications: track % does not exist', NEW.track_id;
  END IF;
  IF t_org IS NOT NULL THEN
    RAISE EXCEPTION 'social_publications: an organization recording cannot be published here';
  END IF;
  IF t_user IS DISTINCT FROM NEW.user_id THEN
    RAISE EXCEPTION 'social_publications: track belongs to another owner';
  END IF;
  IF NEW.visualizer_id IS NOT NULL THEN
    SELECT (user_id = NEW.user_id AND track_id = NEW.track_id) INTO v_ok
      FROM public.track_visualizers WHERE id = NEW.visualizer_id;
    IF NOT COALESCE(v_ok, false) THEN
      RAISE EXCEPTION 'social_publications: the video is not this track''s';
    END IF;
  END IF;
  IF NEW.account_id IS NOT NULL THEN
    SELECT (user_id = NEW.user_id AND platform = NEW.platform) INTO v_ok
      FROM public.social_accounts WHERE id = NEW.account_id;
    IF NOT COALESCE(v_ok, false) THEN
      RAISE EXCEPTION 'social_publications: the account is not this producer''s';
    END IF;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS social_publications_same_owner ON public.social_publications;
CREATE TRIGGER social_publications_same_owner
  BEFORE INSERT OR UPDATE OF track_id, user_id, visualizer_id, account_id ON public.social_publications
  FOR EACH ROW EXECUTE FUNCTION public.social_publications_same_owner();

REVOKE ALL ON FUNCTION public.social_publications_same_owner() FROM PUBLIC, anon, authenticated;

-- Presets: a publish template is a fourth kind.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = 'addon_presets') THEN
    ALTER TABLE public.addon_presets DROP CONSTRAINT IF EXISTS addon_presets_kind_check;
    ALTER TABLE public.addon_presets ADD CONSTRAINT addon_presets_kind_check
      CHECK (kind IN ('video', 'promo', 'stems', 'publish'));
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';

-- Rollback for 211_social_publishing.sql.
-- Drops every connected account (the stored tokens go with them; revoke the
-- app's access in the Google account too) and the publish log. Videos already
-- on YouTube stay there. Publish presets are deleted so the old kind CHECK
-- can come back.

DROP TRIGGER IF EXISTS social_publications_same_owner ON public.social_publications;
DROP FUNCTION IF EXISTS public.social_publications_same_owner();
DROP TABLE IF EXISTS public.social_publications;
DROP TABLE IF EXISTS public.social_accounts;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = 'addon_presets') THEN
    DELETE FROM public.addon_presets WHERE kind = 'publish';
    ALTER TABLE public.addon_presets DROP CONSTRAINT IF EXISTS addon_presets_kind_check;
    ALTER TABLE public.addon_presets ADD CONSTRAINT addon_presets_kind_check
      CHECK (kind IN ('video', 'promo', 'stems'));
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';

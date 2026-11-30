-- Rollback for 210_plugin_link.sql. Plugin sign-in stops; tokens with
-- `beats:write` must be revoked first (the old CHECK refuses them).
DROP TABLE IF EXISTS public.plugin_link_requests;
UPDATE public.api_tokens SET revoked_at = COALESCE(revoked_at, now()) WHERE 'beats:write' = ANY (scopes);
UPDATE public.api_tokens SET scopes = array_remove(scopes, 'beats:write') WHERE 'beats:write' = ANY (scopes) AND cardinality(scopes) > 1;
DELETE FROM public.api_tokens WHERE scopes = ARRAY['beats:write']::text[];
ALTER TABLE public.api_tokens DROP CONSTRAINT IF EXISTS api_tokens_scopes_check;
ALTER TABLE public.api_tokens ADD CONSTRAINT api_tokens_scopes_check
  CHECK (scopes <@ ARRAY['visualizer:write', 'visualizer:render']::text[] AND cardinality(scopes) >= 1);
NOTIFY pgrst, 'reload schema';

-- Rollback for 209_addon_presets.sql. Presets saved on the account are lost;
-- the dashboard falls back to presets kept in each browser.
DROP TABLE IF EXISTS public.addon_presets;
NOTIFY pgrst, 'reload schema';

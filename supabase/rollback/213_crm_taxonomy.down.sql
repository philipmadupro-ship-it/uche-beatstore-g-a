-- Rollback for 213_crm_taxonomy.sql. The producer's own stage / role labels,
-- colours, order and custom values are lost; contacts keep the keys they hold
-- (nothing was ever rewritten) and the CRM falls back to the built-in lists,
-- showing an unknown stored key humanised.
DROP TABLE IF EXISTS public.crm_taxonomy;
NOTIFY pgrst, 'reload schema';

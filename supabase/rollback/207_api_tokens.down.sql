-- Rollback for 207_api_tokens.sql. Every token stops working at once.
DROP TABLE IF EXISTS public.api_tokens;
NOTIFY pgrst, 'reload schema';

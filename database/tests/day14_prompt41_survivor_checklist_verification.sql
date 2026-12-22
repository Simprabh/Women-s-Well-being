-- Read-only verification of the private checklist table.
SELECT c.relname AS table_name, c.relrowsecurity AS rls_enabled
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relname = 'survivor_safety_plans';
SELECT policyname, cmd, roles, qual, with_check
FROM pg_policies WHERE schemaname = 'public' AND tablename = 'survivor_safety_plans'
ORDER BY cmd;
SELECT
  has_table_privilege('anon', 'public.survivor_safety_plans', 'SELECT') AS anonymous_can_read,
  has_table_privilege('authenticated', 'public.survivor_safety_plans', 'SELECT') AS authenticated_can_read_with_rls;

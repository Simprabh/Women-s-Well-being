-- Optional private safety planning persistence. Apply after migrations 007/008.
BEGIN;
CREATE TABLE IF NOT EXISTS public.survivor_safety_plans (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  completed_items smallint[] NOT NULL DEFAULT '{}'::smallint[],
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT survivor_safety_plans_allowed_items CHECK (
    array_position(completed_items, NULL) IS NULL
    AND cardinality(completed_items) <= 4
    AND completed_items <@ ARRAY[0,1,2,3]::smallint[]
  )
);
ALTER TABLE public.survivor_safety_plans ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.survivor_safety_plans FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.survivor_safety_plans TO authenticated;
DROP POLICY IF EXISTS survivor_plan_owner_select ON public.survivor_safety_plans;
CREATE POLICY survivor_plan_owner_select ON public.survivor_safety_plans
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS survivor_plan_owner_insert ON public.survivor_safety_plans;
CREATE POLICY survivor_plan_owner_insert ON public.survivor_safety_plans
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS survivor_plan_owner_update ON public.survivor_safety_plans;
CREATE POLICY survivor_plan_owner_update ON public.survivor_safety_plans
  FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS survivor_plan_owner_delete ON public.survivor_safety_plans;
CREATE POLICY survivor_plan_owner_delete ON public.survivor_safety_plans
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);
COMMIT;

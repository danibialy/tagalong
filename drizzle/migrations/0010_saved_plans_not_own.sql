DROP POLICY IF EXISTS "Own saves add" ON public.saved_plans;
CREATE POLICY "Own saves add" ON public.saved_plans FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid() AND NOT public.is_plan_organizer(plan_id, auth.uid()));
GRANT SELECT, INSERT, DELETE ON public.saved_plans TO authenticated;
GRANT ALL ON public.saved_plans TO service_role;
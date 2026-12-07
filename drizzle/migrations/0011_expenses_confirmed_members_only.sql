CREATE OR REPLACE FUNCTION public.is_expense_member(_plan_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_plan_organizer(_plan_id, _user_id) OR EXISTS (
    SELECT 1 FROM public.seat_requests r JOIN public.deposits d ON d.request_id = r.request_id
    WHERE r.plan_id = _plan_id AND r.user_id = _user_id AND r.status = 'accepted' AND d.status = 'succeeded')
$$;
REVOKE EXECUTE ON FUNCTION public.is_expense_member(uuid, uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_expense_member(uuid, uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "Members add own expenses" ON public.expenses;
DROP POLICY IF EXISTS "Members view expenses" ON public.expenses;
DROP POLICY IF EXISTS "Payer deletes own expenses" ON public.expenses;
DROP POLICY IF EXISTS "Payer edits own expenses" ON public.expenses;
CREATE POLICY "Confirmed members view expenses" ON public.expenses FOR SELECT TO authenticated USING (public.is_expense_member(plan_id, auth.uid()));
CREATE POLICY "Confirmed members add own expenses" ON public.expenses FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND public.is_expense_member(plan_id, auth.uid()));
CREATE POLICY "Payer edits own expenses" ON public.expenses FOR UPDATE TO authenticated USING (user_id = auth.uid() AND public.is_expense_member(plan_id, auth.uid())) WITH CHECK (user_id = auth.uid() AND public.is_expense_member(plan_id, auth.uid()));
CREATE POLICY "Payer deletes own expenses" ON public.expenses FOR DELETE TO authenticated USING (user_id = auth.uid() AND public.is_expense_member(plan_id, auth.uid()));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.expenses TO authenticated;
GRANT ALL ON public.expenses TO service_role;
ALTER TABLE public.expenses ADD CONSTRAINT expenses_amount_positive CHECK (amount > 0) NOT VALID;
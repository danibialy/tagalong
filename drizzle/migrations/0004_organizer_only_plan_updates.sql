DROP POLICY "Organizer or admin updates plan" ON public.plans;

CREATE POLICY "Organizer updates own plan"
ON public.plans
FOR UPDATE
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());
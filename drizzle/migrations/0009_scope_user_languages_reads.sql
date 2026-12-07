DROP POLICY IF EXISTS "View languages" ON public.user_languages;
CREATE POLICY "Own or requester languages visible to organizer" ON public.user_languages
FOR SELECT TO authenticated
USING (
  user_id = auth.uid()
  OR EXISTS (
    SELECT 1 FROM public.seat_requests r
    WHERE r.user_id = user_languages.user_id
      AND public.is_plan_organizer(r.plan_id, auth.uid())
  )
);
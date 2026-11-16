DROP POLICY IF EXISTS "signed in reads trends" ON public.content_trends;
CREATE POLICY "team and ambassadors read trends" ON public.content_trends
FOR SELECT TO authenticated
USING (public.is_team() OR public.my_advisor_id() IS NOT NULL);
DROP POLICY IF EXISTS "read titles" ON public.titles;
DROP POLICY IF EXISTS "update titles" ON public.titles;
CREATE POLICY "read titles" ON public.titles FOR SELECT TO authenticated
  USING (tmdb_id IS NOT NULL OR public.title_on_my_list(id));
CREATE POLICY "update titles" ON public.titles FOR UPDATE TO authenticated
  USING (public.title_on_my_list(id))
  WITH CHECK (public.title_on_my_list(id));
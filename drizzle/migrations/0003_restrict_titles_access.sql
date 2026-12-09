CREATE OR REPLACE FUNCTION public.title_on_my_list(_title_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.list_titles lt
    WHERE lt.title_id = _title_id AND public.is_list_member(lt.list_id)
  )
$$;
REVOKE EXECUTE ON FUNCTION public.title_on_my_list(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.title_on_my_list(uuid) TO authenticated;

DROP POLICY IF EXISTS "read titles" ON public.titles;
DROP POLICY IF EXISTS "update titles" ON public.titles;

-- Movie-database titles (tmdb_id set) are public catalog data shared so lists can reuse them;
-- hand-entered titles are visible only to their creator and members of lists holding them.
CREATE POLICY "read titles" ON public.titles FOR SELECT TO authenticated
  USING (tmdb_id IS NOT NULL OR created_by = auth.uid() OR public.title_on_my_list(id));

CREATE POLICY "update titles" ON public.titles FOR UPDATE TO authenticated
  USING (created_by = auth.uid() OR public.title_on_my_list(id))
  WITH CHECK (created_by = auth.uid() OR public.title_on_my_list(id));
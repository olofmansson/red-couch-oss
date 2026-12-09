ALTER TABLE public.list_title_seasons ADD COLUMN status text NOT NULL DEFAULT 'watched' CHECK (status IN ('watching','watched'));
GRANT UPDATE ON public.list_title_seasons TO authenticated;
ALTER TABLE public.list_titles DROP CONSTRAINT IF EXISTS list_titles_series_status_check;
ALTER TABLE public.list_titles ADD CONSTRAINT list_titles_series_status_check CHECK (series_status IN ('want','watching','partial','finished'));
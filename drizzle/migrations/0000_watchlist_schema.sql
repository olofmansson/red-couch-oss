CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  display_name text,
  theme text NOT NULL DEFAULT 'system',
  hidden_columns jsonb NOT NULL DEFAULT '{"movies":[],"series":[]}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.lists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE, DELETE ON public.lists TO authenticated;
GRANT ALL ON public.lists TO service_role;
ALTER TABLE public.lists ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.list_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  list_id uuid NOT NULL REFERENCES public.lists(id) ON DELETE CASCADE,
  user_id uuid,
  invited_email text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (list_id, invited_email)
);
CREATE INDEX ON public.list_members(user_id);
GRANT SELECT, INSERT, DELETE ON public.list_members TO authenticated;
GRANT ALL ON public.list_members TO service_role;
ALTER TABLE public.list_members ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.services TO authenticated;
GRANT ALL ON public.services TO service_role;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.titles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL CHECK (type IN ('movie','series')),
  tmdb_id int,
  imdb_id text,
  title text NOT NULL,
  year int,
  genres text[] NOT NULL DEFAULT '{}',
  description text,
  poster_url text,
  cast_top3 text[] NOT NULL DEFAULT '{}',
  cast_full text[] NOT NULL DEFAULT '{}',
  seasons int,
  imdb_rating numeric,
  imdb_votes int,
  rt_score int,
  ratings_updated_at timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (type, tmdb_id)
);
GRANT SELECT, INSERT, UPDATE ON public.titles TO authenticated;
GRANT ALL ON public.titles TO service_role;
ALTER TABLE public.titles ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.list_titles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  list_id uuid NOT NULL REFERENCES public.lists(id) ON DELETE CASCADE,
  title_id uuid NOT NULL REFERENCES public.titles(id) ON DELETE CASCADE,
  service text NOT NULL DEFAULT 'Unknown',
  watched boolean NOT NULL DEFAULT false,
  watched_at timestamptz,
  grade text CHECK (grade IN ('bad','ok','good')),
  comment text,
  comment_edited_by uuid,
  comment_edited_at timestamptz,
  series_status text NOT NULL DEFAULT 'want' CHECK (series_status IN ('want','watching','finished')),
  added_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (list_id, title_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.list_titles TO authenticated;
GRANT ALL ON public.list_titles TO service_role;
ALTER TABLE public.list_titles ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.list_title_seasons (
  list_title_id uuid NOT NULL REFERENCES public.list_titles(id) ON DELETE CASCADE,
  season_number int NOT NULL,
  watched_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (list_title_id, season_number)
);
GRANT SELECT, INSERT, DELETE ON public.list_title_seasons TO authenticated;
GRANT ALL ON public.list_title_seasons TO service_role;
ALTER TABLE public.list_title_seasons ENABLE ROW LEVEL SECURITY;

-- helpers
CREATE OR REPLACE FUNCTION public.is_list_member(_list_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.list_members WHERE list_id = _list_id AND user_id = auth.uid())
$$;

CREATE OR REPLACE FUNCTION public.shares_list_with(_other uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.list_members a JOIN public.list_members b ON a.list_id = b.list_id
    WHERE a.user_id = auth.uid() AND b.user_id = _other)
$$;

CREATE OR REPLACE FUNCTION public.create_list(_name text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _id uuid; _email text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  SELECT email INTO _email FROM public.profiles WHERE id = auth.uid();
  INSERT INTO public.lists(name, created_by) VALUES (_name, auth.uid()) RETURNING id INTO _id;
  INSERT INTO public.list_members(list_id, user_id, invited_email) VALUES (_id, auth.uid(), lower(_email));
  RETURN _id;
END $$;
REVOKE EXECUTE ON FUNCTION public.create_list(text) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.create_list(text) TO authenticated;

-- policies
CREATE POLICY "own or co-member profile" ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.shares_list_with(id));
CREATE POLICY "update own profile" ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid()) WITH CHECK (id = auth.uid());

CREATE POLICY "members read lists" ON public.lists FOR SELECT TO authenticated USING (public.is_list_member(id));
CREATE POLICY "members update lists" ON public.lists FOR UPDATE TO authenticated USING (public.is_list_member(id)) WITH CHECK (public.is_list_member(id));
CREATE POLICY "members delete lists" ON public.lists FOR DELETE TO authenticated USING (public.is_list_member(id));

CREATE POLICY "members read members" ON public.list_members FOR SELECT TO authenticated USING (public.is_list_member(list_id));
CREATE POLICY "members add members" ON public.list_members FOR INSERT TO authenticated WITH CHECK (public.is_list_member(list_id));
CREATE POLICY "members remove members" ON public.list_members FOR DELETE TO authenticated USING (public.is_list_member(list_id));

CREATE POLICY "own services" ON public.services FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "read titles" ON public.titles FOR SELECT TO authenticated USING (true);
CREATE POLICY "insert titles" ON public.titles FOR INSERT TO authenticated WITH CHECK (created_by = auth.uid());
CREATE POLICY "update titles" ON public.titles FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "members list_titles" ON public.list_titles FOR ALL TO authenticated
  USING (public.is_list_member(list_id)) WITH CHECK (public.is_list_member(list_id));

CREATE POLICY "members seasons" ON public.list_title_seasons FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.list_titles lt WHERE lt.id = list_title_id AND public.is_list_member(lt.list_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.list_titles lt WHERE lt.id = list_title_id AND public.is_list_member(lt.list_id)));

-- member triggers
CREATE OR REPLACE FUNCTION public.list_members_before_insert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  NEW.invited_email := lower(trim(NEW.invited_email));
  IF NEW.user_id IS NULL THEN
    SELECT id INTO NEW.user_id FROM public.profiles WHERE lower(email) = NEW.invited_email LIMIT 1;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER list_members_bi BEFORE INSERT ON public.list_members
  FOR EACH ROW EXECUTE FUNCTION public.list_members_before_insert();

CREATE OR REPLACE FUNCTION public.list_members_guard_last()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF OLD.user_id IS NOT NULL
     AND EXISTS (SELECT 1 FROM public.lists WHERE id = OLD.list_id)
     AND NOT EXISTS (SELECT 1 FROM public.list_members WHERE list_id = OLD.list_id AND user_id IS NOT NULL AND id <> OLD.id) THEN
    RAISE EXCEPTION 'A list must keep at least one member. Delete the list instead.';
  END IF;
  RETURN OLD;
END $$;
CREATE TRIGGER list_members_bd BEFORE DELETE ON public.list_members
  FOR EACH ROW EXECUTE FUNCTION public.list_members_guard_last();

-- signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _list uuid; _email text := lower(NEW.email);
BEGIN
  INSERT INTO public.profiles(id, email, display_name)
  VALUES (NEW.id, _email, COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(_email, '@', 1)));
  INSERT INTO public.services(user_id, name, sort_order) VALUES
    (NEW.id, 'Netflix', 0), (NEW.id, 'HBO Max', 1), (NEW.id, 'Disney+', 2), (NEW.id, 'Amazon Prime Video', 3);
  INSERT INTO public.lists(name, created_by) VALUES ('My list', NEW.id) RETURNING id INTO _list;
  INSERT INTO public.list_members(list_id, user_id, invited_email) VALUES (_list, NEW.id, _email);
  UPDATE public.list_members SET user_id = NEW.id WHERE invited_email = _email AND user_id IS NULL;
  RETURN NEW;
END $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.list_members_before_insert() FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.list_members_guard_last() FROM anon, authenticated, public;
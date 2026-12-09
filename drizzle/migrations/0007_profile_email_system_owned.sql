REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE (display_name, theme, hidden_columns, default_list_id) ON public.profiles TO authenticated;

CREATE OR REPLACE FUNCTION public.handle_user_email_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.email IS DISTINCT FROM OLD.email AND NEW.email IS NOT NULL THEN
    UPDATE public.profiles SET email = lower(NEW.email) WHERE id = NEW.id;
    UPDATE public.list_members SET user_id = NEW.id
      WHERE invited_email = lower(NEW.email) AND user_id IS NULL;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS on_auth_user_email_changed ON auth.users;
CREATE TRIGGER on_auth_user_email_changed
AFTER UPDATE OF email ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_user_email_change();
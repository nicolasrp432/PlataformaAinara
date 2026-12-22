-- A recipient's in-app notice must not prevent a different account from leaving.
ALTER TABLE public.notifications
  DROP CONSTRAINT IF EXISTS notifications_created_by_fkey,
  ADD CONSTRAINT notifications_created_by_fkey FOREIGN KEY (created_by)
    REFERENCES public.profiles(id) ON DELETE SET NULL;

-- Only an actual, visible reply can generate a notice. The browser never supplies
-- the recipient, message or link, and does not have INSERT access to notifications.
CREATE OR REPLACE FUNCTION public.circle_reply_notice()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $notice$
BEGIN
  IF NEW.user_id IS DISTINCT FROM auth.uid() OR NOT public.has_community_access() THEN
    RETURN NEW;
  END IF;
  INSERT INTO public.notifications (user_id, kind, title, body, link)
    SELECT parent.user_id, 'comment_reply', 'Han respondido a tu publicación',
      'Abre Círculos para leer la respuesta.', '/taberna?post=' || parent.id::text
    FROM public.reflections AS parent
    WHERE parent.id = NEW.parent_id AND parent.is_public
      AND parent.parent_id IS NULL AND parent.lesson_id IS NULL
      AND parent.user_id <> NEW.user_id;
  RETURN NEW;
END
$notice$;
REVOKE ALL ON FUNCTION public.circle_reply_notice() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS circle_reply_notice_insert ON public.reflections;
CREATE TRIGGER circle_reply_notice_insert
  AFTER INSERT ON public.reflections FOR EACH ROW
  WHEN (NEW.parent_id IS NOT NULL AND NEW.lesson_id IS NULL AND NEW.is_public)
  EXECUTE FUNCTION public.circle_reply_notice();

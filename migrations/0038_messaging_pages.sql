-- Limit transfer and work to the viewer's conversations. RLS stays in force,
-- including the visibility rules on member_profiles.
CREATE INDEX IF NOT EXISTS messages_thread_cursor
  ON public.messages (conversation_id, created_at DESC, id DESC);

CREATE OR REPLACE FUNCTION public.mitra_inbox_page(p_search text DEFAULT '', p_offset integer DEFAULT 0)
RETURNS TABLE (conversation_id uuid, last_message_at timestamptz, other_id uuid,
  full_name text, avatar_url text, body text, created_at timestamptz, sender_id uuid, unread_count bigint)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  WITH page AS (
    SELECT cp.conversation_id, cp.last_read_at, c.last_message_at,
           person.id, person.full_name, person.avatar_url
    FROM public.conversation_participants cp
    JOIN public.conversations c ON c.id = cp.conversation_id
    LEFT JOIN LATERAL (
      SELECT p.id, p.full_name, p.avatar_url
      FROM public.conversation_participants other
      JOIN public.member_profiles p ON p.id = other.user_id
      WHERE other.conversation_id = cp.conversation_id AND other.user_id <> auth.uid()
      ORDER BY p.id LIMIT 1
    ) person ON true
    WHERE cp.user_id = auth.uid() AND (
      coalesce(trim(p_search), '') = '' OR
      strpos(lower(person.full_name), lower(trim(p_search))) > 0 OR
      EXISTS (SELECT 1 FROM public.messages m WHERE m.conversation_id = cp.conversation_id
        AND strpos(lower(m.body), lower(trim(p_search))) > 0)
    )
    ORDER BY c.last_message_at DESC NULLS LAST, cp.conversation_id DESC
    LIMIT 31 OFFSET greatest(p_offset, 0)
  )
  SELECT page.conversation_id, page.last_message_at, page.id, page.full_name, page.avatar_url,
         latest.body, latest.created_at, latest.sender_id,
    (SELECT count(*) FROM public.messages m WHERE m.conversation_id = page.conversation_id
       AND m.sender_id <> auth.uid() AND m.created_at > coalesce(page.last_read_at, 'epoch'::timestamptz))
  FROM page
  LEFT JOIN LATERAL (
    SELECT m.body, m.created_at, m.sender_id FROM public.messages m
    WHERE m.conversation_id = page.conversation_id ORDER BY m.created_at DESC, m.id DESC LIMIT 1
  ) latest ON true
  ORDER BY page.last_message_at DESC NULLS LAST, page.conversation_id DESC;
$$;
REVOKE ALL ON FUNCTION public.mitra_inbox_page(text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mitra_inbox_page(text, integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.mitra_unread_messages()
RETURNS bigint LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT count(*) FROM public.conversation_participants cp
  JOIN public.messages m ON m.conversation_id = cp.conversation_id
  WHERE cp.user_id = auth.uid() AND m.sender_id <> auth.uid()
    AND m.created_at > coalesce(cp.last_read_at, 'epoch'::timestamptz);
$$;
REVOKE ALL ON FUNCTION public.mitra_unread_messages() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mitra_unread_messages() TO authenticated;

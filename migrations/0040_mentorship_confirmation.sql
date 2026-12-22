BEGIN;

-- Keep the existing per-calendar lock, slot conflict check and plan decision.
-- A stale page must not reserve at a changed price, duration or entitlement.
-- Throwing here rolls back the insert in the same transaction.
CREATE OR REPLACE FUNCTION public.book_mentorship_checked(
  p_mentor_id uuid, p_scheduled_at timestamptz, p_notes text,
  p_expected_price numeric, p_expected_duration integer
)
RETURNS TABLE(id uuid, status text, duration_minutes integer, price numeric, hold_expires_at timestamptz)
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp AS $$
DECLARE booking record;
BEGIN
  SELECT * INTO STRICT booking
    FROM public.book_mentorship_session(p_mentor_id, p_scheduled_at, p_notes);
  IF booking.price IS DISTINCT FROM p_expected_price OR
     booking.duration_minutes IS DISTINCT FROM p_expected_duration THEN
    RAISE EXCEPTION 'Stale booking details' USING ERRCODE = 'P0400';
  END IF;
  RETURN QUERY SELECT booking.id, booking.status, booking.duration_minutes, booking.price, booking.hold_expires_at;
END $$;
REVOKE ALL ON FUNCTION public.book_mentorship_checked(uuid,timestamptz,text,numeric,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.book_mentorship_checked(uuid,timestamptz,text,numeric,integer) TO authenticated;

-- Serialize requests from two open tabs and coalesce an exact retry. Retain
-- ordinary row policies and permit separate requests for different subjects.
CREATE OR REPLACE FUNCTION public.request_mentorship_once(p_mentor_id uuid, p_notes text)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp AS $$
DECLARE account_id uuid := auth.uid(); request_id uuid;
BEGIN
  IF account_id IS NULL THEN RAISE EXCEPTION 'Unauthenticated' USING ERRCODE = '42501'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('mentor-request:' || account_id::text,0));
  SELECT id INTO request_id FROM public.mentorship_requests
    WHERE user_id = account_id AND mentor_id IS NOT DISTINCT FROM p_mentor_id
      AND notes = btrim(p_notes) AND status = 'pending'
    ORDER BY created_at LIMIT 1;
  IF request_id IS NULL THEN
    INSERT INTO public.mentorship_requests (user_id, mentor_id, notes)
      VALUES (account_id, p_mentor_id, btrim(p_notes)) RETURNING id INTO request_id;
  END IF;
  RETURN request_id;
END $$;
REVOKE ALL ON FUNCTION public.request_mentorship_once(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.request_mentorship_once(uuid,text) TO authenticated;

COMMIT;

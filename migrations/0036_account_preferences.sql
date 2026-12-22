BEGIN;

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS daily_phrase_enabled boolean NOT NULL DEFAULT true;

-- The request itself is the durable account hold. Subscription changes must
-- neither clear it nor revoke an independently purchased lifetime entitlement.
CREATE OR REPLACE FUNCTION public.request_account_deletion(p_reason text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  account_id uuid := auth.uid();
  request_id uuid;
BEGIN
  IF account_id IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501'; END IF;
  PERFORM 1 FROM public.profiles WHERE id = account_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'No profile'; END IF;
  SELECT id INTO request_id FROM public.deletion_requests
    WHERE user_id = account_id AND status = 'pending' ORDER BY requested_at LIMIT 1;
  IF request_id IS NULL THEN
    INSERT INTO public.deletion_requests(user_id,reason)
      VALUES(account_id, NULLIF(left(trim(p_reason),500),'')) RETURNING id INTO request_id;
  END IF;
  RETURN request_id;
END $$;
REVOKE ALL ON FUNCTION public.request_account_deletion(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.request_account_deletion(text) TO authenticated;
DROP POLICY IF EXISTS deletion_requests_insert_own ON public.deletion_requests;

-- All recipients or none, even if a cron run is retried during the first one.
CREATE OR REPLACE FUNCTION public.deliver_daily_phrase(p_day date, p_phrase text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  recipients integer;
BEGIN
  IF p_day IS NULL OR NULLIF(trim(p_phrase), '') IS NULL THEN
    RAISE EXCEPTION 'Invalid phrase';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('mitra:daily-phrase:' || p_day::text, 0));
  INSERT INTO public.notifications (user_id, kind, title, body, link, metadata)
    SELECT p.id, 'system', 'Reflexión del día', p_phrase, '/reflexion',
      jsonb_build_object('phrase_date', p_day)
    FROM public.profiles p
    WHERE p.daily_phrase_enabled
      AND NOT EXISTS (SELECT 1 FROM public.deletion_requests d
        WHERE d.user_id = p.id AND d.status = 'pending')
      AND NOT EXISTS (SELECT 1 FROM public.notifications n
        WHERE n.user_id = p.id AND n.kind = 'system' AND n.metadata->>'phrase_date' = to_char(p_day,'YYYY-MM-DD'));
  GET DIAGNOSTICS recipients = ROW_COUNT;
  RETURN recipients;
END $$;
REVOKE ALL ON FUNCTION public.deliver_daily_phrase(date,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.deliver_daily_phrase(date,text) TO service_role;
COMMIT;

-- Only server code can specify an amount, another user or a payment reference.
REVOKE EXECUTE ON FUNCTION public.award_activity_xp(uuid,integer,text,text), public.confirm_mentorship_payment(uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.award_activity_xp(uuid,integer,text,text), public.confirm_mentorship_payment(uuid,text) TO service_role;
REVOKE ALL ON public.xp_awards FROM anon, authenticated;
GRANT SELECT ON public.xp_awards TO authenticated;

CREATE SCHEMA IF NOT EXISTS mitra_rewards;
REVOKE ALL ON SCHEMA mitra_rewards FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA mitra_rewards TO authenticated;

-- The privileged operation is limited to a verified activity of the calling user.
CREATE OR REPLACE FUNCTION mitra_rewards.claim(p_source text, p_entry uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $fn$
DECLARE
  actor uuid := auth.uid();
  today date := (now() AT TIME ZONE 'UTC')::date;
  day_key text := to_char(today, 'YYYY-MM-DD');
BEGIN
  IF actor IS NULL THEN RAISE insufficient_privilege; END IF;
  IF p_source = 'daily_reflection' AND EXISTS (
    SELECT 1 FROM public.daily_reflections WHERE id = p_entry AND user_id = actor AND entry_date = today
  ) THEN
    RETURN public.award_activity_xp(actor, 25, p_source, day_key);
  ELSIF p_source = 'life_wheel' AND EXISTS (
    SELECT 1 FROM public.life_wheel_entries WHERE id = p_entry AND user_id = actor
      AND (created_at AT TIME ZONE 'UTC')::date = today
  ) THEN
    RETURN public.award_activity_xp(actor, 30, p_source, p_entry::text);
  ELSIF p_source = 'community_reflection' AND public.has_community_access() AND EXISTS (
    SELECT 1 FROM public.reflections WHERE id = p_entry AND user_id = actor AND is_public
      AND parent_id IS NULL AND lesson_id IS NULL AND length(btrim(content)) BETWEEN 1 AND 4000
      AND (created_at AT TIME ZONE 'UTC')::date = today
  ) THEN
    RETURN public.award_activity_xp(actor, 20, p_source, day_key);
  END IF;
  RAISE insufficient_privilege;
END
$fn$;
REVOKE ALL ON FUNCTION mitra_rewards.claim(text,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION mitra_rewards.claim(text,uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.claim_practice_xp(p_source text, p_entry uuid)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $fn$
  SELECT mitra_rewards.claim(p_source, p_entry);
$fn$;
REVOKE ALL ON FUNCTION public.claim_practice_xp(text,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_practice_xp(text,uuid) TO authenticated;

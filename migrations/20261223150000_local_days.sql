-- El día cambia a medianoche en la hora de cada persona. La aplicación envía la fecha
-- local y la base comprueba que sea hoy en algún lugar del mundo: entre UTC-12 y UTC+14.
-- Cada fecha sigue dando un solo premio, así que cambiar de zona no suma XP de más.
-- Se puede ejecutar más de una vez y es compatible con la versión anterior de la web.
BEGIN;

CREATE OR REPLACE FUNCTION public.is_local_today(p_day date)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $fn$
  SELECT COALESCE(p_day BETWEEN (now() AT TIME ZONE 'UTC' - interval '12 hours')::date
                            AND (now() AT TIME ZONE 'UTC' + interval '14 hours')::date, false);
$fn$;
REVOKE ALL ON FUNCTION public.is_local_today(date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_local_today(date) TO authenticated;

-- El diario se premia por la fecha de su entrada; Círculos, una vez por fecha local.
CREATE OR REPLACE FUNCTION mitra_rewards.claim(p_source text, p_entry uuid, p_day date)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $fn$
DECLARE
  actor uuid := auth.uid();
  day_key text := to_char(p_day, 'YYYY-MM-DD');
BEGIN
  IF actor IS NULL OR NOT public.is_local_today(p_day) THEN RAISE insufficient_privilege; END IF;
  IF p_source = 'daily_reflection' AND EXISTS (
    SELECT 1 FROM public.daily_reflections WHERE id = p_entry AND user_id = actor AND entry_date = p_day
  ) THEN
    RETURN public.award_activity_xp(actor, 25, p_source, day_key);
  ELSIF p_source = 'life_wheel' AND EXISTS (
    SELECT 1 FROM public.life_wheel_entries WHERE id = p_entry AND user_id = actor
      AND created_at > now() - interval '1 day'
  ) THEN
    RETURN public.award_activity_xp(actor, 30, p_source, p_entry::text);
  ELSIF p_source = 'community_reflection' AND public.has_community_access() AND EXISTS (
    SELECT 1 FROM public.reflections WHERE id = p_entry AND user_id = actor AND is_public
      AND parent_id IS NULL AND lesson_id IS NULL AND length(btrim(content)) BETWEEN 1 AND 4000
      AND created_at > now() - interval '1 day'
  ) THEN
    RETURN public.award_activity_xp(actor, 20, p_source, day_key);
  END IF;
  RAISE insufficient_privilege;
END
$fn$;
REVOKE ALL ON FUNCTION mitra_rewards.claim(text,uuid,date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION mitra_rewards.claim(text,uuid,date) TO authenticated;

CREATE OR REPLACE FUNCTION public.claim_practice_xp(p_source text, p_entry uuid, p_day date)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $fn$
  SELECT mitra_rewards.claim(p_source, p_entry, p_day);
$fn$;
REVOKE ALL ON FUNCTION public.claim_practice_xp(text,uuid,date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_practice_xp(text,uuid,date) TO authenticated;

-- Un reto por fecha, ahora también en la primera hora del día local.
DROP POLICY IF EXISTS challenge_plan ON public.daily_challenges;
CREATE POLICY challenge_plan ON public.daily_challenges FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()) AND public.is_local_today(day));

-- Los días de práctica de cada habilidad, en la zona de quien consulta.
CREATE OR REPLACE FUNCTION public.get_skill_progress(p_zone text)
RETURNS TABLE(skill text, attempts bigint, reviewed bigint, tried bigint, practice_days bigint, last_attempt timestamptz)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $fn$
  SELECT e.payload->>'type',
         count(*),
         count(*) FILTER (WHERE e.payload->>'review' IN ('Pude probarlo','Me costó','No se dio la ocasión','Prefiero pasar')),
         count(*) FILTER (WHERE e.payload->>'review' IN ('Pude probarlo','Me costó')),
         count(DISTINCT (e.created_at AT TIME ZONE p_zone)::date),
         max(e.created_at)
  FROM public.emotional_records AS e
  WHERE e.user_id = (SELECT auth.uid()) AND e.kind = 'practice'
    AND e.payload->>'type' IN ('tiempo','pausa','apoyo','celebrar')
    AND jsonb_typeof(e.payload->'intention') = 'string'
    AND length(btrim(e.payload->>'intention')) > 0
  GROUP BY e.payload->>'type';
$fn$;
REVOKE ALL ON FUNCTION public.get_skill_progress(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_skill_progress(text) TO authenticated;

COMMIT;
NOTIFY pgrst, 'reload schema';

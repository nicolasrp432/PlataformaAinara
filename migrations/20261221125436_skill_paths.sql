-- Keeps the existing community audience. Replies inherit the room of their root.
ALTER TABLE public.reflections ADD COLUMN IF NOT EXISTS skill text
  CHECK (skill IS NULL OR (skill IN ('tiempo','pausa','apoyo','celebrar') AND parent_id IS NULL AND lesson_id IS NULL));
CREATE INDEX IF NOT EXISTS reflections_skill_recent
  ON public.reflections(skill, created_at DESC, id DESC)
  WHERE is_public AND lesson_id IS NULL AND parent_id IS NULL;

CREATE TABLE IF NOT EXISTS public.circle_follows (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  skill text NOT NULL CHECK (skill IN ('tiempo','pausa','apoyo','celebrar')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id,skill)
);
ALTER TABLE public.circle_follows ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.circle_follows FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT(user_id,skill), DELETE ON public.circle_follows TO authenticated;
DROP POLICY IF EXISTS own_circle_follows ON public.circle_follows;
CREATE POLICY own_circle_follows ON public.circle_follows FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()) AND (SELECT public.has_community_access()));

-- A personal summary, independent from XP and the recent-history display limit.
CREATE OR REPLACE FUNCTION public.get_skill_progress()
RETURNS TABLE(skill text, attempts bigint, reviewed bigint, tried bigint, practice_days bigint, last_attempt timestamptz)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  SELECT e.payload->>'type',
         count(*),
         count(*) FILTER (WHERE e.payload->>'review' IN ('Pude probarlo','Me costó','No se dio la ocasión','Prefiero pasar')),
         count(*) FILTER (WHERE e.payload->>'review' IN ('Pude probarlo','Me costó')),
         count(DISTINCT (e.created_at AT TIME ZONE 'UTC')::date),
         max(e.created_at)
  FROM public.emotional_records AS e
  WHERE e.user_id = (SELECT auth.uid()) AND e.kind = 'practice'
    AND e.payload->>'type' IN ('tiempo','pausa','apoyo','celebrar')
    AND jsonb_typeof(e.payload->'intention') = 'string'
    AND length(btrim(e.payload->>'intention')) > 0
  GROUP BY e.payload->>'type';
$$;
REVOKE ALL ON FUNCTION public.get_skill_progress() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_skill_progress() TO authenticated;
-- Serialize first saves as well as replacements. Keep the existing RPC for older clients.
CREATE OR REPLACE FUNCTION public.save_chart_revision(p_chart jsonb, p_previous timestamptz)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $chart$
DECLARE
  owner_id uuid := auth.uid();
  actual timestamptz;
BEGIN
  IF owner_id IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('mitra.chart.' || owner_id::text,0));
  SELECT updated_at INTO actual FROM public.natal_charts WHERE user_id = owner_id FOR UPDATE;
  IF actual IS DISTINCT FROM p_previous THEN
    RAISE EXCEPTION 'Chart revision changed' USING ERRCODE='PT409';
  END IF;
  RETURN public.save_natal_chart(p_chart);
END $chart$;
REVOKE ALL ON FUNCTION public.save_chart_revision(jsonb,timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_chart_revision(jsonb,timestamptz) TO authenticated;
NOTIFY pgrst, 'reload schema';

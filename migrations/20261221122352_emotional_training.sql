-- Additive. Existing journal summaries, lessons and rewards are untouched.
CREATE TABLE IF NOT EXISTS public.emotional_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('moment','practice','intention','map')),
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload)='object' AND payload <> '{}'::jsonb AND octet_length(payload::text) <= 16000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS emotional_owner_recent ON public.emotional_records(user_id,kind,created_at DESC,id DESC);
ALTER TABLE public.emotional_records ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.emotional_records FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE, INSERT(user_id,kind,payload), UPDATE(payload) ON public.emotional_records TO authenticated;
DROP POLICY IF EXISTS emotional_owner ON public.emotional_records;
CREATE POLICY emotional_owner ON public.emotional_records FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.touch_emotional_record()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $fn$
BEGIN
  NEW.updated_at := clock_timestamp();
  RETURN NEW;
END
$fn$;
REVOKE ALL ON FUNCTION public.touch_emotional_record() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS emotional_revision ON public.emotional_records;
CREATE TRIGGER emotional_revision BEFORE UPDATE ON public.emotional_records
  FOR EACH ROW EXECUTE FUNCTION public.touch_emotional_record();

ALTER TABLE public.reflections ADD COLUMN IF NOT EXISTS support_kind text CHECK (support_kind IN ('listen','ideas','experience'));
CREATE TABLE IF NOT EXISTS public.reflection_reports (
  reflection_id uuid NOT NULL REFERENCES public.reflections(id) ON DELETE CASCADE,
  reporter_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reason text NOT NULL CHECK (reason IN ('advice','harassment','privacy','danger','other')),
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  PRIMARY KEY (reflection_id, reporter_id)
);
CREATE INDEX IF NOT EXISTS reports_by_author ON public.reflection_reports(reporter_id);
CREATE INDEX IF NOT EXISTS open_reports ON public.reflection_reports(created_at) WHERE resolved_at IS NULL;
ALTER TABLE public.reflection_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.reflection_reports FROM PUBLIC, anon, authenticated;
GRANT INSERT(reflection_id,reporter_id,reason), SELECT, UPDATE(resolved_at) ON public.reflection_reports TO authenticated;
DROP POLICY IF EXISTS submit_report ON public.reflection_reports;
CREATE POLICY submit_report ON public.reflection_reports FOR INSERT TO authenticated WITH CHECK (
  reporter_id = (SELECT auth.uid()) AND resolved_at IS NULL AND (SELECT public.has_community_access())
  AND EXISTS (SELECT 1 FROM public.reflections r WHERE r.id = reflection_id AND r.is_public AND r.lesson_id IS NULL)
);
DROP POLICY IF EXISTS review_reports ON public.reflection_reports;
CREATE POLICY review_reports ON public.reflection_reports FOR SELECT TO authenticated USING ((SELECT public.is_platform_admin()));
DROP POLICY IF EXISTS resolve_report ON public.reflection_reports;
CREATE POLICY resolve_report ON public.reflection_reports FOR UPDATE TO authenticated
  USING ((SELECT public.is_platform_admin())) WITH CHECK ((SELECT public.is_platform_admin()));

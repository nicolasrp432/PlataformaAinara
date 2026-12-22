-- Personal goals are separate from daily intentions and from the public profile.
CREATE TABLE IF NOT EXISTS public.weekly_goals (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 area text NOT NULL CHECK (area IN ('health','relationships','family','work','money','growth','leisure','environment')),
 skill text NOT NULL CHECK (skill IN ('tiempo','pausa','apoyo','celebrar')),
 step text NOT NULL CHECK (char_length(btrim(step)) BETWEEN 1 AND 500),
 target smallint NOT NULL CHECK (target BETWEEN 1 AND 7),
 status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','done','archived')),
 created_at timestamptz NOT NULL DEFAULT now(),
 started_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS weekly_one_active ON public.weekly_goals(user_id) WHERE status='active';
CREATE INDEX IF NOT EXISTS weekly_recent ON public.weekly_goals(user_id,updated_at DESC,id DESC);

ALTER TABLE public.weekly_goals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.weekly_goals FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE, INSERT(user_id,area,skill,step,target), UPDATE(area,skill,step,target,status)
  ON public.weekly_goals TO authenticated;
DROP POLICY IF EXISTS goal_read ON public.weekly_goals;
DROP POLICY IF EXISTS goal_create ON public.weekly_goals;
DROP POLICY IF EXISTS goal_edit ON public.weekly_goals;
DROP POLICY IF EXISTS goal_delete ON public.weekly_goals;
CREATE POLICY goal_read ON public.weekly_goals FOR SELECT TO authenticated USING(user_id=(SELECT auth.uid()));
CREATE POLICY goal_create ON public.weekly_goals FOR INSERT TO authenticated WITH CHECK(user_id=(SELECT auth.uid()));
CREATE POLICY goal_edit ON public.weekly_goals FOR UPDATE TO authenticated
  USING(user_id=(SELECT auth.uid()) AND status='active') WITH CHECK(user_id=(SELECT auth.uid()));
CREATE POLICY goal_delete ON public.weekly_goals FOR DELETE TO authenticated USING(user_id=(SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.weekly_goal_revision() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $fn$
BEGIN
 NEW.updated_at := clock_timestamp();
 IF NEW.skill <> OLD.skill OR NEW.area <> OLD.area THEN
   NEW.started_at := NEW.updated_at;
 END IF;
 RETURN NEW;
END
$fn$;
REVOKE ALL ON FUNCTION public.weekly_goal_revision() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS weekly_goal_changed ON public.weekly_goals;
CREATE TRIGGER weekly_goal_changed BEFORE UPDATE ON public.weekly_goals
 FOR EACH ROW EXECUTE FUNCTION public.weekly_goal_revision();

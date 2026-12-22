-- Private real-world attempts. A practice in the app never completes a challenge.
CREATE TABLE IF NOT EXISTS public.daily_challenges (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 day date NOT NULL DEFAULT (now() AT TIME ZONE 'UTC')::date,
 skill text NOT NULL CHECK (skill IN ('tiempo','pausa','apoyo','celebrar')),
 variant smallint NOT NULL CHECK (variant BETWEEN 0 AND 6),
 brief boolean NOT NULL,
 status text NOT NULL DEFAULT 'planned' CHECK (status IN ('planned','tried','difficult','skipped')),
 updated_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT challenge_one_per_day UNIQUE(user_id,day)
);
ALTER TABLE public.daily_challenges ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.daily_challenges FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE, INSERT(user_id,day,skill,variant,brief), UPDATE(status)
  ON public.daily_challenges TO authenticated;
DROP POLICY IF EXISTS challenge_read ON public.daily_challenges;
DROP POLICY IF EXISTS challenge_plan ON public.daily_challenges;
DROP POLICY IF EXISTS challenge_review ON public.daily_challenges;
DROP POLICY IF EXISTS challenge_remove ON public.daily_challenges;
CREATE POLICY challenge_read ON public.daily_challenges FOR SELECT TO authenticated
 USING (user_id=(SELECT auth.uid()));
CREATE POLICY challenge_plan ON public.daily_challenges FOR INSERT TO authenticated
 WITH CHECK (user_id=(SELECT auth.uid()) AND day=(now() AT TIME ZONE 'UTC')::date);
CREATE POLICY challenge_review ON public.daily_challenges FOR UPDATE TO authenticated
 USING (user_id=(SELECT auth.uid())) WITH CHECK (user_id=(SELECT auth.uid()));
CREATE POLICY challenge_remove ON public.daily_challenges FOR DELETE TO authenticated
 USING (user_id=(SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.challenge_revision() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $fn$
BEGIN
 NEW.updated_at := clock_timestamp();
 RETURN NEW;
END
$fn$;
REVOKE ALL ON FUNCTION public.challenge_revision() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS challenge_changed ON public.daily_challenges;
CREATE TRIGGER challenge_changed BEFORE UPDATE ON public.daily_challenges
 FOR EACH ROW EXECUTE FUNCTION public.challenge_revision();

-- Requires 0025_learning_integrity.sql. Preserve existing activity dates.
BEGIN;
ALTER TABLE public.user_progress ADD COLUMN IF NOT EXISTS updated_at timestamptz;
ALTER TABLE public.user_progress ALTER COLUMN updated_at SET DEFAULT now();

CREATE OR REPLACE FUNCTION public.touch_learning_progress()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.touch_learning_progress() FROM PUBLIC;

-- Older installations already have on_progress_updated from 003c.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.user_progress'::regclass
      AND tgname = 'on_progress_updated' AND NOT tgisinternal
  ) THEN
    CREATE TRIGGER on_progress_updated BEFORE UPDATE ON public.user_progress
      FOR EACH ROW EXECUTE FUNCTION public.touch_learning_progress();
  END IF;
END $$;

-- Owner reads are constrained by xp_awards_owner from 0025.
ALTER TABLE public.xp_awards ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.xp_awards TO authenticated;
CREATE INDEX IF NOT EXISTS xp_awards_user_created_at
  ON public.xp_awards(user_id, created_at DESC);
COMMIT;

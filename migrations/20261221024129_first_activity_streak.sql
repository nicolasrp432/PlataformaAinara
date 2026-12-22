CREATE OR REPLACE FUNCTION public.award_activity_xp(p_user_id uuid,p_amount integer,p_source text,p_source_id text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE profile public.profiles%ROWTYPE; inserted integer; amount integer := 0; previous_level integer;
BEGIN
 SELECT * INTO profile FROM public.profiles WHERE id = p_user_id FOR UPDATE;
 IF profile.id IS NULL OR p_amount NOT BETWEEN 1 AND 10000 THEN RAISE EXCEPTION 'Invalid XP award' USING ERRCODE = '22023'; END IF;
 INSERT INTO public.xp_awards(user_id,source,source_id,amount) VALUES(p_user_id,p_source,p_source_id,p_amount) ON CONFLICT DO NOTHING;
 GET DIAGNOSTICS inserted = ROW_COUNT;
 previous_level := COALESCE(profile.level,1);
 IF inserted > 0 THEN
  amount := p_amount;
  UPDATE public.profiles SET xp = COALESCE(xp,0) + p_amount,level = floor((COALESCE(xp,0)+p_amount)::numeric / 500)::integer + 1,
   streak_days = CASE WHEN (last_activity_date AT TIME ZONE 'UTC')::date = (now() AT TIME ZONE 'UTC')::date THEN GREATEST(streak_days,1)
      WHEN (last_activity_date AT TIME ZONE 'UTC')::date = (now() AT TIME ZONE 'UTC')::date - 1 THEN GREATEST(streak_days,0)+1 ELSE 1 END,
   last_activity_date = now() WHERE id = p_user_id RETURNING * INTO profile;
 END IF;
 RETURN jsonb_build_object('newXP',profile.xp,'newLevel',profile.level,'streakDays',profile.streak_days,'leveledUp',profile.level > previous_level,'xpEarned',amount);
END $$;

-- Repair only a zero streak with an actual award today, never a signup alone.
UPDATE public.profiles p SET streak_days = 1
WHERE COALESCE(p.streak_days,0) = 0
  AND (p.last_activity_date AT TIME ZONE 'UTC')::date = (now() AT TIME ZONE 'UTC')::date
  AND EXISTS (SELECT 1 FROM public.xp_awards a WHERE a.user_id = p.id
    AND (a.created_at AT TIME ZONE 'UTC')::date = (now() AT TIME ZONE 'UTC')::date);

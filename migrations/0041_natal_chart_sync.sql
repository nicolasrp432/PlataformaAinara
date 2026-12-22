-- Save both representations together, keeping the caller's row policies.
BEGIN;
CREATE OR REPLACE FUNCTION public.save_natal_chart(p_chart jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp AS $$
DECLARE
  owner_id uuid := auth.uid();
  saved_id uuid;
  chart public.natal_charts%ROWTYPE;
BEGIN
  IF owner_id IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501'; END IF;
  SELECT * INTO chart FROM jsonb_populate_record(NULL::public.natal_charts, p_chart);
  INSERT INTO public.natal_charts (
    user_id,birth_date,birth_time,birth_city,birth_country,latitude,longitude,timezone,
    planets,houses,aspects,ascendant,midheaven,calculated_at
  ) VALUES (
    owner_id,chart.birth_date,chart.birth_time,chart.birth_city,chart.birth_country,
    chart.latitude,chart.longitude,chart.timezone,chart.planets,chart.houses,
    chart.aspects,chart.ascendant,chart.midheaven,coalesce(chart.calculated_at,now())
  )
  ON CONFLICT (user_id) DO UPDATE SET
    birth_date = excluded.birth_date, birth_time = excluded.birth_time,
    birth_city = excluded.birth_city, birth_country = excluded.birth_country,
    latitude = excluded.latitude, longitude = excluded.longitude, timezone = excluded.timezone,
    planets = excluded.planets, houses = excluded.houses, aspects = excluded.aspects,
    ascendant = excluded.ascendant, midheaven = excluded.midheaven,
    calculated_at = excluded.calculated_at, updated_at = now()
  RETURNING id INTO saved_id;

  UPDATE public.profiles SET
    sun_sign = (SELECT p->>'sign' FROM jsonb_array_elements(chart.planets) p WHERE p->>'name' = 'Sol' LIMIT 1),
    moon_sign = (SELECT p->>'sign' FROM jsonb_array_elements(chart.planets) p WHERE p->>'name' = 'Luna' LIMIT 1),
    rising_sign = chart.ascendant->>'sign',
    natal_chart_id = saved_id
  WHERE id = owner_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Profile unavailable' USING ERRCODE = '42501'; END IF;
  RETURN saved_id;
END $$;
REVOKE ALL ON FUNCTION public.save_natal_chart(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_natal_chart(jsonb) TO authenticated;
COMMIT;

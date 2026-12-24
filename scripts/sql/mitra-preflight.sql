-- Ejecutar como propietario de la base. Devuelve comprobaciones agregadas.
-- Las columnas de 0035 y las funciones de la nueva versión pueden faltar
-- antes de actualizar. Las dependencias y los datos deben estar listos.
BEGIN READ ONLY;
SET LOCAL statement_timeout = '15s';
WITH checks(stage, item, ok) AS (
  SELECT 'base', sig, to_regprocedure('public.' || sig) IS NOT NULL
  FROM unnest(ARRAY[
    'is_platform_admin()', 'save_lesson_progress(uuid,integer)', 'complete_lesson(uuid)',
    'start_direct_conversation(uuid)', 'mitra_is_conversation_participant(uuid,uuid)',
    'book_mentorship_session(uuid,timestamp with time zone,text)',
    'confirm_mentorship_payment(uuid,text)', 'admin_send_campaign(text,text,text,jsonb,uuid)'
  ]) sig
  UNION ALL
  SELECT 'base', name, to_regclass('public.' || name) IS NOT NULL
  FROM unnest(ARRAY['member_profiles','lesson_catalog','notifications','deletion_requests',
    'xp_awards','mentorship_requests','stripe_processed_events','natal_charts','one_time_purchases']) name
  UNION ALL
  SELECT 'base', 'reflections.category (0029)', EXISTS(
    SELECT 1 FROM information_schema.columns WHERE table_schema='public'
      AND table_name='reflections' AND column_name='category' AND data_type='text'
      AND is_nullable='NO' AND column_default IS NOT NULL)
  UNION ALL
  SELECT 'base', 'xp_awards_owner', EXISTS(
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='xp_awards' AND policyname='xp_awards_owner')
  UNION ALL
  SELECT 'base', 'Realtime', count(*)=4 FROM pg_publication_tables
    WHERE pubname='supabase_realtime' AND schemaname='public'
      AND tablename IN ('messages','notifications','conversation_participants','conversations')
  UNION ALL
  SELECT 'datos', 'una suscripción por cuenta', NOT EXISTS(
    SELECT user_id FROM public.subscriptions GROUP BY user_id HAVING count(*)>1)
  UNION ALL
  SELECT 'datos', 'estados compatibles', NOT EXISTS(
    SELECT 1 FROM public.subscriptions WHERE status NOT IN
      ('active','trialing','past_due','canceled','inactive','unpaid','incomplete','incomplete_expired','paused'))
  UNION ALL
  SELECT 'datos', 'identidades de cobro sin ambigüedad', NOT EXISTS(
    WITH links AS (
      SELECT id AS uid, stripe_customer_id AS customer FROM public.profiles
      UNION SELECT user_id, stripe_customer_id FROM public.subscriptions
      UNION SELECT user_id, stripe_customer_id FROM public.one_time_purchases
    ), ids AS (SELECT * FROM links WHERE nullif(customer,'') IS NOT NULL)
    SELECT 1 FROM ids GROUP BY uid HAVING count(*)>1
    UNION ALL SELECT 1 FROM ids GROUP BY customer HAVING count(*)>1)
  UNION ALL
  SELECT 'versión', t || '.' || c, EXISTS(SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name=t AND column_name=c)
  FROM (VALUES ('profiles','platform_tour_completed_at'),('profiles','admin_tour_completed_at'),
    ('profiles','daily_phrase_enabled'),('user_progress','updated_at')) AS cols(t,c)
  UNION ALL
  SELECT 'versión', 'subscriptions_one_per_user', EXISTS (
    SELECT 1 FROM pg_index WHERE indexrelid=to_regclass('public.subscriptions_one_per_user')
      AND indrelid='public.subscriptions'::regclass AND indisvalid AND indisunique)
  UNION ALL
  SELECT 'versión', sig, to_regprocedure('public.' || sig) IS NOT NULL
  FROM unnest(ARRAY['request_account_deletion(text)','deliver_daily_phrase(date,text)',
    'mitra_inbox_page(text,integer)','mitra_unread_messages()',
    'book_mentorship_checked(uuid,timestamp with time zone,text,numeric,integer)',
    'request_mentorship_once(uuid,text)','save_natal_chart(jsonb)']) sig
  UNION ALL
  SELECT 'versión', 'solo servidor · ' || sig,
    COALESCE(NOT has_function_privilege('anon', oid, 'EXECUTE')
      AND NOT has_function_privilege('authenticated', oid, 'EXECUTE')
      AND has_function_privilege('service_role', oid, 'EXECUTE'), false)
  FROM (SELECT sig, to_regprocedure('public.' || sig) AS oid
    FROM unnest(ARRAY['award_activity_xp(uuid,integer,text,text)',
      'confirm_mentorship_payment(uuid,text)']) sig) restricted
  UNION ALL
  SELECT 'versión', 'claim_practice_xp solo sesión',
    COALESCE(NOT has_function_privilege('anon', oid, 'EXECUTE')
      AND has_function_privilege('authenticated', oid, 'EXECUTE'), false)
  FROM (SELECT to_regprocedure('public.claim_practice_xp(text,uuid)') AS oid) practice
  UNION ALL
  SELECT 'versión', 'círculos temáticos y suscripciones privadas',
    EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='reflections' AND column_name='skill')
    AND EXISTS(SELECT 1 FROM pg_tables WHERE schemaname='public' AND tablename='circle_follows' AND rowsecurity)
    AND EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='circle_follows' AND policyname='own_circle_follows')
  UNION ALL
  SELECT 'versión', 'avisos de respuestas de círculos sin credencial administrativa',
    EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid=to_regclass('public.reflections')
      AND tgname='circle_reply_notice_insert' AND tgenabled='O'
      AND tgfoid=to_regprocedure('public.circle_reply_notice()'))
    AND COALESCE(NOT has_function_privilege('authenticated',to_regprocedure('public.circle_reply_notice()'),'EXECUTE'),false)
    AND NOT has_table_privilege('authenticated',to_regclass('public.notifications'),'INSERT')
  UNION ALL
  SELECT 'versión', 'baja sin bloqueo por avisos de otras cuentas',
    EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('public.notifications')
      AND conname='notifications_created_by_fkey' AND confrelid=to_regclass('public.profiles')
      AND confdeltype='n' AND convalidated)
  UNION ALL
  SELECT 'versión', 'retos diarios privados por titular',
    EXISTS(SELECT 1 FROM pg_tables WHERE schemaname='public' AND tablename='daily_challenges' AND rowsecurity)
    AND (SELECT count(*)=4 FROM pg_policies WHERE schemaname='public' AND tablename='daily_challenges'
      AND policyname IN ('challenge_read','challenge_plan','challenge_review','challenge_remove'))
    AND COALESCE(NOT has_table_privilege('anon',to_regclass('public.daily_challenges'),'SELECT'),false)
  UNION ALL
  SELECT 'versión', 'un reto por día y control de revisiones',
    EXISTS(SELECT 1 FROM pg_index WHERE indexrelid=to_regclass('public.challenge_one_per_day') AND indisvalid AND indisunique)
    AND EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid=to_regclass('public.daily_challenges') AND tgname='challenge_changed' AND tgenabled='O')
  UNION ALL
  SELECT 'versión', 'objetivos privados por titular',
    EXISTS(SELECT 1 FROM pg_tables WHERE schemaname='public' AND tablename='weekly_goals' AND rowsecurity)
    AND (SELECT count(*)=4 FROM pg_policies WHERE schemaname='public' AND tablename='weekly_goals'
      AND policyname IN ('goal_read','goal_create','goal_edit','goal_delete'))
    AND COALESCE(NOT has_table_privilege('anon',to_regclass('public.weekly_goals'),'SELECT'),false)
  UNION ALL
  SELECT 'versión', 'un objetivo activo y fechas del servidor',
    EXISTS(SELECT 1 FROM pg_index WHERE indexrelid=to_regclass('public.weekly_one_active') AND indisvalid AND indisunique)
    AND EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid=to_regclass('public.weekly_goals') AND tgname='weekly_goal_changed' AND tgenabled='O')
  UNION ALL
  SELECT 'versión', 'progreso personal sin privilegios elevados',
    EXISTS(SELECT 1 FROM pg_proc WHERE oid=to_regprocedure('public.get_skill_progress()') AND NOT prosecdef
      AND has_function_privilege('authenticated',oid,'EXECUTE') AND NOT has_function_privilege('anon',oid,'EXECUTE'))
  UNION ALL
  SELECT 'versión', 'días según la hora de cada persona',
    COALESCE(has_function_privilege('authenticated',to_regprocedure('public.claim_practice_xp(text,uuid,date)'),'EXECUTE')
      AND NOT has_function_privilege('anon',to_regprocedure('public.claim_practice_xp(text,uuid,date)'),'EXECUTE')
      AND has_function_privilege('authenticated',to_regprocedure('public.get_skill_progress(text)'),'EXECUTE'),false)
    AND EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='daily_challenges'
      AND policyname='challenge_plan' AND with_check LIKE '%is_local_today%')
  UNION ALL
  SELECT 'versión', 'guardado de carta por revisión',
    EXISTS(SELECT 1 FROM pg_proc WHERE oid=to_regprocedure('public.save_chart_revision(jsonb,timestamptz)') AND NOT prosecdef
      AND has_function_privilege('authenticated',oid,'EXECUTE') AND NOT has_function_privilege('anon',oid,'EXECUTE'))
  UNION ALL
  SELECT 'versión', 'registro emocional privado y reportes', (
    SELECT count(*) = 2 FROM pg_tables WHERE schemaname='public' AND rowsecurity
    AND tablename IN ('emotional_records','reflection_reports'))
    AND EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='emotional_records' AND policyname='emotional_owner')
    AND EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='reflections' AND column_name='support_kind')
  UNION ALL
  SELECT 'versión', 'sin privilegios administrativos de tabla para clientes', NOT EXISTS (
    SELECT FROM pg_class c CROSS JOIN pg_roles r
    WHERE c.relnamespace='public'::regnamespace AND c.relkind IN ('r','p')
      AND r.rolname IN ('anon','authenticated')
      AND has_table_privilege(r.oid,c.oid,'TRUNCATE,TRIGGER,REFERENCES,MAINTAIN'))
  UNION ALL
  SELECT 'versión', 'sin escritura anónima en tablas públicas', NOT EXISTS (
    SELECT FROM pg_class c WHERE c.relnamespace='public'::regnamespace AND c.relkind IN ('r','p')
      AND (has_any_column_privilege('anon',c.oid,'INSERT,UPDATE') OR has_table_privilege('anon',c.oid,'DELETE')))
  UNION ALL
  SELECT 'versión', 'permisos futuros de tablas creadas por postgres', NOT EXISTS (
    SELECT FROM pg_default_acl d CROSS JOIN LATERAL aclexplode(d.defaclacl) a
    WHERE d.defaclrole='postgres'::regrole AND d.defaclobjtype='r'
      AND d.defaclnamespace IN (0,'public'::regnamespace)
      AND a.grantee IN (0,'anon'::regrole,'authenticated'::regrole)
      AND (a.privilege_type IN ('TRUNCATE','REFERENCES','TRIGGER','MAINTAIN')
        OR (a.grantee <> 'authenticated'::regrole AND a.privilege_type IN ('INSERT','UPDATE','DELETE'))))
  UNION ALL
  SELECT 'versión', 'catálogo sin lectura general de borradores',
    EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='formations'
      AND policyname='formations_select_published')
    AND NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='formations'
      AND cmd IN ('ALL','SELECT') AND permissive='PERMISSIVE' AND qual='true')
)
SELECT stage, item, ok FROM checks ORDER BY stage, item;
COMMIT;

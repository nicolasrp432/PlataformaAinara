-- PostgreSQL 17+. Aplicar como propietario de las tablas de Mitra.
-- Limitar al esquema de aplicación y al rol que crea las tablas.
BEGIN;
SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '15s';
SET LOCAL search_path = pg_catalog;

DO $check$
DECLARE
  t record;
  client text;
  privilege_list constant text := 'TRUNCATE, REFERENCES, TRIGGER, MAINTAIN';
BEGIN
  IF current_setting('server_version_num')::integer < 170000
     OR to_regprocedure('public.claim_practice_xp(text,uuid)') IS NULL
     OR to_regclass('public.xp_awards') IS NULL
     OR to_regclass('public.daily_challenges') IS NULL
     OR to_regclass('public.circle_follows') IS NULL
     OR to_regclass('public.weekly_goals') IS NULL
     OR to_regclass('public.emotional_records') IS NULL
     OR to_regclass('public.reflection_reports') IS NULL THEN
    RAISE EXCEPTION 'Verificar versión, esquema e historial de Mitra antes de cambiar los permisos';
  END IF;

  FOR t IN
    SELECT c.oid, c.relname, c.relowner, c.relrowsecurity
    FROM pg_class c
    WHERE c.relnamespace='public'::regnamespace AND c.relkind IN ('r','p')
      AND NOT EXISTS (
        SELECT FROM pg_depend d WHERE d.classid='pg_class'::regclass
          AND d.objid=c.oid AND d.deptype='e')
    ORDER BY c.relname
  LOOP
    IF t.relowner <> current_user::regrole OR NOT t.relrowsecurity THEN
      RAISE EXCEPTION 'Revisar el propietario y RLS de %', t.relname;
    END IF;
    EXECUTE format('REVOKE %s ON TABLE public.%I FROM PUBLIC, anon, authenticated',
      privilege_list, t.relname);
    EXECUTE format('REVOKE INSERT, UPDATE, DELETE ON TABLE public.%I FROM PUBLIC, anon', t.relname);
    FOREACH client IN ARRAY ARRAY['anon','authenticated'] LOOP
      IF has_table_privilege(client,t.oid,privilege_list) THEN
        RAISE EXCEPTION 'Permiso administrativo heredado en % para %', t.relname, client;
      END IF;
    END LOOP;
    IF has_any_column_privilege('anon',t.oid,'INSERT, UPDATE')
      OR has_table_privilege('anon',t.oid,'DELETE') THEN
      RAISE EXCEPTION 'Revisar permisos de escritura anónima en %', t.relname;
    END IF;
  END LOOP;
END
$check$;

-- Solo afecta al rol creador actual, nunca cambia los roles de plataforma.
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON TABLES FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE INSERT, UPDATE, DELETE ON TABLES FROM PUBLIC, anon;

DO $verify$
BEGIN
  IF EXISTS (
    SELECT FROM pg_default_acl d CROSS JOIN LATERAL aclexplode(d.defaclacl) a
    WHERE d.defaclrole=current_user::regrole AND d.defaclobjtype='r'
      AND d.defaclnamespace IN (0,'public'::regnamespace)
      AND a.grantee IN (0,'anon'::regrole,'authenticated'::regrole)
      AND (a.privilege_type IN ('TRUNCATE','REFERENCES','TRIGGER','MAINTAIN')
        OR (a.grantee <> 'authenticated'::regrole AND a.privilege_type IN ('INSERT','UPDATE','DELETE')))
  ) THEN
    RAISE EXCEPTION 'Revisar concesiones globales o por esquema del rol creador';
  END IF;
END
$verify$;
COMMIT;

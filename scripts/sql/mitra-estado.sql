-- Solo metadatos e indicadores agregados. No obtiene textos de consultas,
-- registros de cuentas ni valores de configuración de autenticación.
BEGIN READ ONLY;
SET LOCAL statement_timeout = '10s';
SET LOCAL lock_timeout = '2s';

SELECT 'motor', current_setting('server_version'), current_setting('transaction_read_only'),
  pg_postmaster_start_time(), current_setting('max_connections');

SELECT 'sesiones', count(*) AS conexiones_cliente,
  count(*) FILTER (WHERE usename = 'authenticator') AS api,
  count(*) FILTER (WHERE state = 'idle in transaction') AS transacciones_abiertas,
  count(*) FILTER (WHERE wait_event_type = 'Lock') AS espera_bloqueo,
  count(*) FILTER (WHERE state = 'active' AND query_start < now()-interval '30s') AS largas
FROM pg_stat_activity WHERE datname=current_database() AND backend_type='client backend';

SELECT 'acumulado', stats_reset, deadlocks, conflicts, temp_files, temp_bytes,
  sessions_fatal, sessions_abandoned, sessions_killed
FROM pg_stat_database WHERE datname=current_database();

SELECT 'api', rolcanlogin, rolconnlimit, has_database_privilege(oid,current_database(),'CONNECT'),
  pg_has_role(oid,'anon','MEMBER'), pg_has_role(oid,'authenticated','MEMBER'),
  pg_has_role(oid,'service_role','MEMBER')
FROM pg_roles WHERE rolname='authenticator';

SELECT 'tablas', count(*), count(*) FILTER (WHERE rowsecurity)
FROM pg_tables WHERE schemaname='public';

SELECT 'historial', version, name FROM supabase_migrations.schema_migrations ORDER BY version;

SELECT 'rpc', sig, has_function_privilege('anon',fn,'EXECUTE'),
  has_function_privilege('authenticated',fn,'EXECUTE'),
  has_function_privilege('service_role',fn,'EXECUTE')
FROM (SELECT sig,to_regprocedure('public.'||sig) AS fn FROM unnest(ARRAY[
  'award_activity_xp(uuid,integer,text,text)','confirm_mentorship_payment(uuid,text)',
  'claim_practice_xp(text,uuid)'
]) sig) AS r ORDER BY sig;

SELECT 'catalogo', count(*) FILTER (WHERE policyname='Public read formations'),
  count(*) FILTER (WHERE policyname='formations_select_published')
FROM pg_policies WHERE schemaname='public' AND tablename='formations';

SELECT 'roles', rolname, has_schema_privilege(oid,'public','USAGE'),
  has_table_privilege(oid,'public.formations','SELECT'),
  has_table_privilege(oid,'public.formations','TRUNCATE'),
  has_table_privilege(oid,'public.profiles','TRUNCATE'),
  has_table_privilege(oid,'public.xp_awards','INSERT')
FROM pg_roles WHERE rolname IN ('anon','authenticated','service_role') ORDER BY rolname;

SELECT 'integridad', (SELECT count(*) FROM pg_index i JOIN pg_class c ON c.oid=i.indrelid
  WHERE c.relnamespace='public'::regnamespace AND NOT i.indisvalid),
  (SELECT count(*) FROM pg_constraint WHERE connamespace='public'::regnamespace AND NOT convalidated);

SELECT 'permisos', r.rolname, count(*) AS tablas,
  count(*) FILTER (WHERE has_table_privilege(r.oid,c.oid,'TRUNCATE')) AS truncar,
  count(*) FILTER (WHERE has_table_privilege(r.oid,c.oid,'TRIGGER')) AS disparador,
  count(*) FILTER (WHERE has_table_privilege(r.oid,c.oid,'REFERENCES')) AS referencias,
  count(*) FILTER (WHERE has_table_privilege(r.oid,c.oid,'MAINTAIN')) AS mantenimiento,
  count(*) FILTER (WHERE has_table_privilege(r.oid,c.oid,'INSERT,UPDATE,DELETE')) AS alguna_escritura
FROM pg_roles r CROSS JOIN pg_class c
WHERE r.rolname IN ('anon','authenticated')
  AND c.relnamespace='public'::regnamespace AND c.relkind IN ('r','p')
GROUP BY r.rolname ORDER BY 2;

SELECT 'futuros', pg_get_userbyid(d.defaclrole),
  CASE WHEN d.defaclnamespace=0 THEN '*' ELSE 'public' END,
  COALESCE(r.rolname,'PUBLIC'), string_agg(a.privilege_type,',' ORDER BY a.privilege_type)
FROM pg_default_acl d CROSS JOIN LATERAL aclexplode(d.defaclacl) a
LEFT JOIN pg_roles r ON r.oid=a.grantee
WHERE d.defaclobjtype='r' AND d.defaclnamespace IN (0,'public'::regnamespace)
  AND (a.grantee=0 OR r.rolname IN ('anon','authenticated'))
GROUP BY 2,3,4 ORDER BY 2,3,4;

ROLLBACK;

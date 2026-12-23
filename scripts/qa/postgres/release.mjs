import { moderationPage } from "../../../lib/admin-comments.ts"
import { readFileSync } from "node:fs"
import { checkRoutes } from "./routes.mjs"
import assert from "node:assert/strict"
import { randomUUID } from "node:crypto"
import { withGateway } from "./gateway.mjs"

const [a, b, c, staff, mentor, course, unit, lesson] = Array.from({ length: 8 }, () => randomUUID())
export async function release(db, files, apply, host, { rehearsePermissions = false } = {}) {
  assert.deepEqual(
    files.map((f) => Number(f.split("_")[0])),
    [35, 36, 37, 38, 39, 40, 41, 42, 20261221023133, 20261221024129, 20261221122352, 20261221125436, 20261221134725, 20261221141010, 20261221143900, 20261221170600, 20261223150000],
  )
  await db.query(`
    INSERT INTO auth.users(id,email,raw_user_meta_data)
      VALUES ('${a}','a@example.test','{"full_name":"Alba"}'),('${b}','b@example.test','{"full_name":"Bea"}'),
      ('${c}','c@example.test','{}'), ('${staff}','admin@example.test','{}');
    UPDATE profiles SET access_status='approved' WHERE id IN ('${a}','${b}');
    UPDATE profiles SET role='admin' WHERE id='${staff}';
    UPDATE profiles SET has_lifetime_access=true WHERE id='${c}';
    INSERT INTO mentors(id,user_id,name,is_active,session_price,session_duration_minutes)
      VALUES ('${mentor}','${staff}','QA',true,150,60);
    INSERT INTO mentor_availability(mentor_id,day_of_week,start_time,end_time,is_active)
      SELECT '${mentor}',day,'09:00','18:00',true FROM generate_series(0,6) day;
    INSERT INTO formations(id,title,slug,is_published) VALUES ('${course}','QA','qa',true);
    INSERT INTO modules(id,title,slug,formation_id,is_published) VALUES ('${unit}','QA','qa-modulo','${course}',true);
    INSERT INTO lessons(id,title,slug,module_id,is_published,duration_seconds,xp_reward)
      VALUES ('${lesson}','Lección','qa','${unit}',true,600,50);
    INSERT INTO subscriptions(user_id,stripe_customer_id,stripe_subscription_id)
      VALUES ('${a}','cus_test_a','sub_a'),('${a}','cus_test_dup','sub_dup');
    INSERT INTO one_time_purchases(user_id,stripe_customer_id,stripe_session_id)
      VALUES ('${c}','cus_test_c','cs_test_c');
  `)
  async function failures() {
    const report = await db.query(
      readFileSync(new URL("../../sql/mitra-preflight.sql", import.meta.url), "utf8"),
    )
    return report.find((r) => r.command === "SELECT").rows.filter((r) => !r.ok)
  }
  const missing = await failures()
  assert(missing.some((r) => r.item === "reflections.category (0029)"))
  await assert.rejects(db.query("SELECT category FROM reflections LIMIT 0"), { code: "42703" })
  await db.query("INSERT INTO reflections(user_id,content,is_public) VALUES ($1,'QA anterior',true)", [a])
  // Exercise the alternate SQL Editor installation path, then undo the whole
  // batch so we can independently verify the narrowly scoped repair.
  const activation = readFileSync(new URL("../../sql/ACTIVAR_ADMIN_Y_RUEDA.sql", import.meta.url), "utf8")
  assert.equal(activation.match(/^COMMIT;$/gm)?.length, 1)
  await db.query(activation.replace(/^COMMIT;$/m, ""))
  assert.deepEqual((await db.query("SELECT category FROM reflections")).rows, [{ category: "reflection" }])
  await db.query("ROLLBACK")
  await assert.rejects(db.query("SELECT category FROM reflections LIMIT 0"), { code: "42703" })
  await apply("0029_reflection_categories.sql")
  await apply("0029_reflection_categories.sql")
  assert.deepEqual((await db.query("SELECT category FROM reflections")).rows, [{ category: "reflection" }])
  console.log("OK · 42703 reproducido y corregido con 0029, publicación anterior conservada")
  const before = await failures()
  assert.deepEqual(
    before.filter((r) => r.stage !== "versión").map((r) => r.item),
    ["identidades de cobro sin ambigüedad", "una suscripción por cuenta"],
  )
  assert(before.some((r) => r.item === "profiles.admin_tour_completed_at"))
  await apply(files[0])
  await apply(files[1])
  await assert.rejects(apply(files[2]), /Reconcile duplicate subscriptions/)
  await db.query("ROLLBACK")
  assert.equal((await db.query("SELECT * FROM subscriptions")).rowCount, 2)
  await db.query("DELETE FROM subscriptions WHERE stripe_subscription_id='sub_dup'")
  // Reproduce explicit grants found in the schema snapshot.
  await db.query("GRANT EXECUTE ON FUNCTION public.award_activity_xp(uuid,integer,text,text), public.confirm_mentorship_payment(uuid,text) TO anon, authenticated")
  for (const migration of files.slice(2)) await apply(migration)
  for (const migration of files) await apply(migration)
  assert.deepEqual(await failures(), [])
  if (rehearsePermissions) {
    // The local runner initializes a disposable cluster without TCP listeners.
    assert.match(host, /^\/tmp\/mitra-pg-[a-zA-Z0-9]+$/)
    assert.equal(db.host, host)
    assert.equal((await db.query("SHOW listen_addresses")).rows[0].listen_addresses, "")
    const permissions = readFileSync(new URL("../../../migrations/" + files.find(file => file.endsWith("_client_table_permissions.sql")), import.meta.url), "utf8")
    assert.match(permissions, /COMMIT;\s*$/)
    const draft = permissions.replace(/COMMIT;\s*$/, "ROLLBACK;")
    const count = async () => (await db.query(`
      SELECT count(*)::int AS n FROM pg_class
      WHERE relnamespace='public'::regnamespace AND relkind IN ('r','p')
        AND (has_table_privilege('anon',oid,'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN')
          OR has_table_privilege('authenticated',oid,'TRUNCATE,REFERENCES,TRIGGER,MAINTAIN'))
    `)).rows[0].n
    assert.equal(await count(), 0)
    await db.query("GRANT MAINTAIN ON public.profiles TO authenticated")
    const before = await count()
    assert(before > 0)
    await db.query(draft)
    assert.equal(await count(), before)
    await db.query(permissions)
    assert.equal(await count(), 0)
    await db.query("BEGIN; CREATE TABLE public.mitra_future_test(id int)")
    assert.equal(await count(), 0)
    await db.query("ROLLBACK")
    assert.deepEqual(await failures(), [])
    console.log("OK · permisos, reversión, segunda ejecución y permisos de nuevas tablas")
  }
  assert.equal((await db.query("SELECT * FROM profiles WHERE stripe_customer_id IS NOT NULL")).rowCount, 2)
  assert.equal(
    (
      await db.query(
        "SELECT * FROM pg_publication_tables WHERE pubname='supabase_realtime' AND tablename IN ('messages','conversation_participants','conversations','notifications')",
      )
    ).rowCount,
    4,
  )
  console.log("OK · 0035–0042 y recompensas, rollback con duplicados, segunda ejecución, clientes y publicación Realtime")
  await withGateway(host, async (client) => {
    const [alice, bea, cris, admin, service, anon] = await Promise.all([
      client(a),
      client(b),
      client(c),
      client(staff),
      client(undefined, "service_role"),
      client(undefined, "anon"),
    ])
    const ok = async (request) => {
      const { data, error } = await request
      assert.equal(error, null, JSON.stringify(error))
      return data
    }
    const pair = (fn) => Promise.all([fn(), fn()])
    const draft = randomUUID()
    await db.query(
      "INSERT INTO formations(id,title,slug,is_published) VALUES ($1,'QA draft','qa-draft',false)",
      [draft],
    )
    for (const viewer of [anon, alice]) {
      const visible = await ok(viewer.from("formations").select("id").in("id", [course, draft]))
      assert.deepEqual(visible, [{ id: course }])
    }
    assert.deepEqual(await ok(admin.from("formations").select("id").eq("id", draft)), [{ id: draft }])
    await db.query("DELETE FROM formations WHERE id=$1", [draft])
    console.log("OK · catálogo público sin borradores y vista de administración")
    const topic = await ok(
      alice
        .from("reflections")
        .insert({
          user_id: a,
          content: "QA comunidad",
          is_public: true,
          category: "question",
        })
        .select("id")
        .single(),
    )
    const moment = {user_id:a,kind:'moment',payload:{word:'Calma'}}
    const chart = {birth_date:"1999-02-01",birth_time:"11:00",birth_city:"Madrid",planets:[{name:"Sol",sign:"Aries"}],houses:[],aspects:[],ascendant:{sign:"Aries"},midheaven:{sign:"Aries"}}
    const saveChart = () => alice.rpc("save_chart_revision",{p_chart:chart,p_previous:null})
    const races=await Promise.all([saveChart(),saveChart()])
    assert.equal(races.filter(x=>x.data).length,1,JSON.stringify(races.map(x=>x.error?.code)))
    assert.equal(races.filter(x=>x.error?.code==="PT409").length,1)
    assert.deepEqual(await ok(bea.from("natal_charts").select("id").eq("user_id",a)),[])
    await db.query("DELETE FROM natal_charts WHERE user_id=$1",[a])
    console.log("OK · guardado concurrente de carta por versión")
    const daily=api=>api.from("daily_challenges")
    const plan={user_id:a,skill:"apoyo",variant:4,brief:true}
    assert.ok((await daily(anon).select()).error)
    for (const invalid of [{day:"2001-01-01"},{day:"2100-05-04"},{variant:7},{skill:"none"},{status:"tried"}])
      assert.ok((await daily(alice).insert({...plan,...invalid})).error)
    const plans=await Promise.all([0,1].map(()=>daily(alice).insert(plan).select().single()))
    assert.equal(plans.filter(r=>r.error?.code==="23505").length,1)
    const today=plans.find(r=>r.data).data
    assert.equal(today.status,"planned")
    for(const other of [bea,admin]){
      assert.deepEqual(await ok(daily(other).select()),[])
      assert.deepEqual(await ok(daily(other).update({status:"tried"}).eq("id",today.id).select()),[])
      assert.deepEqual(await ok(daily(other).delete().eq("id",today.id).select()),[])
      assert.ok((await daily(other).insert(plan)).error)
    }
    const changeStatus=status=>daily(alice).update({status}).eq("id",today.id).eq("updated_at",today.updated_at).select()
    const reviewed=await Promise.all(["tried","difficult"].map(state=>ok(changeStatus(state))))
    assert.equal(reviewed.flat().length,1)
    assert.ok((await daily(alice).update({skill:"pausa"}).eq("id",today.id)).error)
    assert.equal((await ok(daily(alice).delete().eq("id",today.id).select())).length,1)
    console.log("OK · retos privados, fecha local, una elección diaria y edición concurrente")
    const goals=api=>api.from("weekly_goals")
    const proposal={user_id:a,area:"work",skill:"tiempo",step:"Dar un plazo",target:2}
    assert.ok((await goals(anon).select()).error)
    for (const invalid of [{target:8},{target:0},{area:"any"},{skill:"none"},{step:"   "},{started_at:new Date().toISOString()}])
      assert.ok((await goals(alice).insert({...proposal,...invalid})).error)
    const creates=await Promise.all([0,1].map(()=>goals(alice).insert(proposal).select().single()))
    assert.equal(creates.filter(r=>r.error?.code==="23505").length,1)
    const savedGoal=creates.find(r=>r.data).data
    for(const other of [bea,admin]){
      assert.deepEqual(await ok(goals(other).select()),[])
      assert.deepEqual(await ok(goals(other).update({target:3}).eq("id",savedGoal.id).select()),[])
      assert.deepEqual(await ok(goals(other).delete().eq("id",savedGoal.id).select()),[])
      assert.ok((await goals(other).insert(proposal)).error)
    }
    const changeGoal=patch=>goals(alice).update(patch).eq("id",savedGoal.id)
    const matches=await Promise.all([2,4].map(target=>ok(changeGoal({target}).eq("updated_at",savedGoal.updated_at).select())))
    assert.equal(matches.flat().length,1)
    assert.equal(matches.flat()[0].started_at,savedGoal.started_at)
    assert.notEqual((await ok(changeGoal({skill:"pausa"}).select().single())).started_at,savedGoal.started_at)
    await ok(changeGoal({status:"done"}).select().single())
    assert.deepEqual(await ok(changeGoal({status:"active"}).select()),[])
    await ok(goals(alice).insert(proposal))
    assert.equal((await ok(goals(alice).delete().eq("user_id",a).select())).length,2)
    console.log("OK · metas por titular, alta y edición concurrentes, cierre y eliminación")
    const follow={user_id:a,skill:"tiempo"}
    const follows=api=>api.from("circle_follows")
    await ok(follows(alice).insert(follow))
    assert.ok((await follows(alice).insert(follow)).error)
    for (const other of [bea,admin]){
      assert.deepEqual(await ok(follows(other).select()),[])
      assert.deepEqual(await ok(follows(other).delete().eq("user_id",a).select()),[])
      assert.ok((await follows(other).insert(follow)).error)
    }
    assert.equal((await ok(follows(alice).delete().eq("user_id",a).select())).length,1)
    assert.ok((await anon.rpc("get_skill_progress")).error)
    const practice={user_id:a,kind:"practice",payload:{type:"pausa",intention:"QA",review:"Me costó"}}
    await ok(alice.from("emotional_records").insert([practice,{...practice,payload:{...practice.payload,review:"Prefiero pasar"}}]))
    const totals=await ok(alice.rpc("get_skill_progress"))
    assert.equal(totals.length,1)
    assert.deepEqual([totals[0].skill,totals[0].attempts,totals[0].tried,totals[0].reviewed],["pausa",2,1,2])
    for(const other of [bea,admin])assert.deepEqual(await ok(other.rpc("get_skill_progress")),[])
    await ok(alice.from("emotional_records").delete().eq("kind","practice"))
    assert.deepEqual(await ok(alice.rpc("get_skill_progress")),[])
    console.log("OK · seguimiento privado y totales propios de habilidades")
    const diary = client => client.from('emotional_records')
    const first = await ok(diary(alice).insert(moment).select().single())
    const second = await ok(diary(alice).insert(moment).select().single())
    assert.notEqual(first.id, second.id)
    for (const other of [bea, admin]) {
      assert.deepEqual(await ok(diary(other).select()), [])
      assert.deepEqual(await ok(diary(other).update({payload:{note:"No"}}).eq("id", first.id).select()), [])
      assert.deepEqual(await ok(diary(other).delete().eq("id", first.id).select()), [])
      assert.ok((await diary(other).insert(moment)).error)
    }
    assert.ok((await diary(anon).select()).error)
    assert.ok((await diary(alice).update({user_id:b}).eq("id",first.id)).error)
    const changes = await pair(()=>ok(diary(alice).update({payload:{word:'Calma',note:'Ensayo'}})
        .eq('id', first.id).eq('updated_at',first.updated_at).select()))
    assert.equal(changes.flat().length,1)
    assert.notEqual(changes.flat()[0].updated_at,first.updated_at)
    assert.equal((await ok(diary(alice).delete().eq('id', second.id).select())).length, 1)
    const report={reflection_id:topic.id,reporter_id:b,reason:'advice'}
    const reports=client=>client.from('reflection_reports')
    await ok(reports(bea).insert(report))
    assert.ok((await reports(alice).insert(report)).error)
    assert.deepEqual(await ok(reports(alice).select()),[])
    assert.deepEqual(await ok(reports(bea).select()),[])
    assert.equal((await ok(reports(admin).select())).length,1)
    assert.equal((await ok(reports(admin).update({resolved_at:new Date().toISOString()}).eq("reflection_id",topic.id).select())).length,1)
    console.log("OK · momentos privados, concurrencia, aislamiento de administración y moderación")
    const topics = await ok(
      bea
        .from("reflections")
        .select("id,user_id,lesson_id,content,category,is_public,likes_count,created_at,parent_id")
        .eq("is_public", true)
        .is("parent_id", null)
        .is("lesson_id", null)
        .eq("category", "question")
        .order("created_at", { ascending: false })
        .limit(21),
    )
    assert.deepEqual(
      topics.map((row) => row.id),
      [topic.id],
    )
    await ok(
      bea.from("reflections").insert({
        user_id: b,
        content: "Respuesta QA",
        is_public: true,
        parent_id: topic.id,
      }),
    )
    const readAlert = api => api.from("notifications").select("kind,title,body,created_by").eq("link","/taberna?post="+topic.id)
    const expectedNotice = {kind:"comment_reply", title:"Han respondido a tu publicación", body:"Abre Círculos para leer la respuesta.",created_by:null}
    assert.deepEqual(await ok(readAlert(alice)), [expectedNotice])
    assert.deepEqual(await ok(readAlert(bea)), [])
    assert.ok((await bea.from("notifications").insert({...expectedNotice,user_id:a})).error)
    await ok(alice.from("reflections").insert({user_id:a,content:"Mi propio hilo",is_public:true,parent_id:topic.id}))
    await ok(bea.from("reflections").insert({user_id:b,content:"Nota no pública",is_public:false,parent_id:topic.id}))
    const searchComments = (field, search, start = 0) => moderationPage(admin, {
      field, search, start, size: 1, origin: "community",
    })
    const byAuthor = await searchComments("author", "bea")
    assert.equal(byAuthor.total, 1)
    assert.equal(byAuthor.comments[0].profiles.full_name, "Bea")
    assert.equal(byAuthor.comments[0].content, "Respuesta QA")
    assert.equal((await searchComments("author", "bea", 1)).comments.length, 0)
    assert.equal((await searchComments("author", "inexistente")).total, 0)
    assert.equal((await searchComments("content", "Nota no pública")).total, 0)
    assert.equal((await searchComments("content", "QA comunidad")).comments[0].id, topic.id)
    console.log("OK · moderación por autor y contenido sin relación directa con profiles")
    assert.deepEqual(await ok(readAlert(alice)),[expectedNotice])
    await db.query("DELETE FROM reflections WHERE parent_id=$1 AND (user_id=$2 OR NOT is_public)",[topic.id,a])
    const sender=randomUUID()
    await db.query("INSERT INTO auth.users(id,email) VALUES ($1,'sender@example.test')",[sender])
    await db.query("INSERT INTO notifications(user_id,kind,title,created_by) VALUES ($1,'comment_reply','Aviso anterior',$2)",[a,sender])
    await db.query("DELETE FROM auth.users WHERE id=$1",[sender])
    assert.deepEqual((await db.query("SELECT created_by FROM notifications WHERE title='Aviso anterior' AND user_id=$1",[a])).rows,[{created_by:null}])
    console.log("OK · aviso privado de respuesta pública y baja del autor sin bloquear otras cuentas")
    const replies = await ok(alice.from("reflections").select("category").eq("parent_id", topic.id))
    assert.deepEqual(replies, [{ category: "reflection" }])
    console.log("OK · La Taberna, publicación, filtro de categoría y respuesta entre dos cuentas")
    assert.equal((await ok(alice.from("profiles").select("id,deletion_requests(status)"))).length, 1)
    assert.equal((await ok(admin.from("profiles").select("id"))).length, 4)
    const campaignId = randomUUID()
    await db.query(
      "INSERT INTO notification_campaigns(id,created_by,audience,title,body) VALUES($1,$2,'{}','QA','QA')",
      [campaignId, staff],
    )
    const campaigns = (actor) => ok(actor.from("notification_campaigns").select("id").eq("id", campaignId))
    assert.deepEqual(await campaigns(admin), [{ id: campaignId }])
    assert.deepEqual(await campaigns(alice), [])
    await db.query("DELETE FROM notification_campaigns WHERE id=$1", [campaignId])
    console.log("OK · historial de campañas con sesión administrativa y aislamiento del alumnado")
    assert.equal((await anon.rpc("mitra_unread_messages")).error.code, "42501")
    const conv = await ok(alice.rpc("start_direct_conversation", { p_other_user_id: b }))
    await ok(alice.from("messages").insert({ conversation_id: conv, sender_id: a, body: "Prueba de Mitra" }))
    assert.equal((await ok(bea.rpc("mitra_inbox_page", { p_search: "mitra" })))[0].unread_count, 1)
    assert.equal((await ok(cris.rpc("mitra_inbox_page"))).length, 0)
    assert.equal(await ok(bea.rpc("mitra_unread_messages")), 1)
    await ok(
      bea
        .from("conversation_participants")
        .update({ last_read_at: new Date().toISOString() })
        .eq("user_id", b),
    )
    assert.equal(await ok(bea.rpc("mitra_unread_messages")), 0)
    console.log("OK · perfiles, roles, bandeja, búsqueda y lectura privada")
    const slot = (
      await db.query("SELECT (current_date+3+time '11:00') AT TIME ZONE 'Europe/Madrid' AS time")
    ).rows[0].time.toISOString()
    const book = (api, price) =>
      api.rpc("book_mentorship_checked", {
        p_mentor_id: mentor,
        p_scheduled_at: slot,
        p_notes: null,
        p_expected_price: price,
        p_expected_duration: 60,
      })
    assert.equal((await book(cris, 149)).error.code, "P0400")
    assert.equal((await db.query("SELECT * FROM mentorship_sessions")).rowCount, 0)
    const race = await Promise.all([book(alice, 0), book(bea, 0)])
    assert.deepEqual(race.map((r) => r.error?.code || "ok").sort(), ["23P01", "ok"])
    assert.equal((await db.query("SELECT * FROM mentorship_sessions")).rowCount, 1)
    const requests = await pair(() =>
      ok(
        alice.rpc("request_mentorship_once", { p_mentor_id: mentor, p_notes: "Consulta sobre mis sesiones" }),
      ),
    )
    assert.equal(requests[0], requests[1])
    console.log("OK · precio desactualizado, reserva simultánea y solicitud repetida")
    const holds = await pair(() => ok(cris.rpc("request_account_deletion", { p_reason: "QA" })))
    assert.equal(holds[0], holds[1])
    await ok(bea.from("profiles").update({ daily_phrase_enabled: false }).eq("id", b))
    assert.equal(
      (await alice.rpc("deliver_daily_phrase", { p_day: "2025-01-01", p_phrase: "QA" })).error.code,
      "42501",
    )
    const deliveries = await pair(() =>
      ok(service.rpc("deliver_daily_phrase", { p_day: "2025-01-01", p_phrase: "QA" })),
    )
    assert.deepEqual(deliveries.sort(), [0, 2])
    assert.deepEqual(
      (await db.query("SELECT user_id FROM notifications WHERE metadata->>'phrase_date'='2025-01-01'")).rows
        .map((r) => r.user_id)
        .sort(),
      [a, staff].sort(),
    )
    await checkRoutes({ db, alice, bea, admin, service, a, b, lesson, course, ok, pair })
    for (const fn of ["award_activity_xp(uuid,integer,text,text)", "confirm_mentorship_payment(uuid,text)"]) {
      for (const role of ["anon", "authenticated", "service_role"]) {
        const { rows } = await db.query("SELECT has_function_privilege($1, $2, 'execute') AS allowed", [role, fn])
        assert.equal(rows[0].allowed, role === "service_role")
      }
    }
    const claim = (client, source, entry) => client.rpc("claim_practice_xp", { p_source: source, p_entry: entry })
    const note = await ok(bea.from("daily_reflections").select("id").single())
    const wheel = await ok(bea.from("life_wheel_entries").insert({
      user_id: b, scores: { health: 1, relationships: 2, family: 3, work: 4, money: 5, growth: 6, leisure: 7, environment: 8 },
      focus: "health", intention: "Caminar",
    }).select("id").single())
    const post = await ok(bea.from("reflections").insert({ user_id: b, content: "QA", is_public: true }).select("id").single())
    for (const [source, row, amount] of [["daily_reflection", note, 25], ["life_wheel", wheel, 30], ["community_reflection", post, 20]]) {
      assert.equal((await claim(alice, source, row.id)).error?.code, "42501")
      const rewards = await pair(() => ok(claim(bea, source, row.id)))
      assert.deepEqual(rewards.map(r => r.xpEarned).sort(), [0, amount])
    }
    assert.equal((await claim(bea, "lesson", wheel.id)).error?.code, "42501")
    assert.equal((await ok(bea.from("profiles").select("xp").eq("id", b).single())).xp, 75)
    const streak = async () => (await ok(bea.from("profiles").select("streak_days").eq("id", b).single())).streak_days
    assert.equal(await streak(), 1)
    await db.query("UPDATE profiles SET streak_days = 0 WHERE id = $1", [b])
    await apply(files.find(file => file.endsWith("_first_activity_streak.sql")))
    assert.equal(await streak(), 1)
    assert.equal((await db.query("SELECT streak_days FROM profiles WHERE id=$1", [staff])).rows[0].streak_days, 0)
    for (const [days, expected] of [[1, 2], [3, 1]]) {
      await db.query("UPDATE profiles SET last_activity_date=now()-make_interval(days=>$1) WHERE id=$2", [days, b])
      const award = await ok(service.rpc("award_activity_xp", {
        p_user_id: b, p_source: "test", p_source_id: String(days), p_amount: 1,
      }))
      assert.equal(award.streakDays, expected)
    }
    console.log("OK · primera actividad, mismo día, reparación, día consecutivo y pausa")
    console.log("OK · 75 XP, titular, concurrencia y permisos de pago y recompensas")
    // Fechas locales: valen las que son hoy en algún lugar del mundo y cada una se premia una vez.
    const shifted = (hours) => new Date(Date.now() + hours * 3_600_000).toISOString().slice(0, 10)
    const claimOn = (client, source, entry, day) => client.rpc("claim_practice_xp", { p_source: source, p_entry: entry, p_day: day })
    const xp = async () => (await ok(bea.from("profiles").select("xp").eq("id", b).single())).xp
    const earlier = await xp()
    const utcDay = shifted(0)
    const otherDay = shifted(14) === utcDay ? shifted(-12) : shifted(14)
    assert.notEqual(otherDay, utcDay)
    assert.equal((await ok(claimOn(bea, "daily_reflection", note.id, utcDay))).xpEarned, 0)
    assert.equal((await claimOn(bea, "daily_reflection", note.id, otherDay)).error?.code, "42501")
    const night = await ok(bea.from("daily_reflections").insert({ user_id: b, mood: "neutral", content: "QA", entry_date: otherDay }).select("id").single())
    assert.equal((await claimOn(alice, "daily_reflection", night.id, otherDay)).error?.code, "42501")
    const nightly = await pair(() => ok(claimOn(bea, "daily_reflection", night.id, otherDay)))
    assert.deepEqual(nightly.map(r => r.xpEarned).sort(), [0, 25])
    assert.equal((await ok(claimOn(bea, "life_wheel", wheel.id, otherDay))).xpEarned, 0)
    assert.equal((await ok(claimOn(bea, "community_reflection", post.id, otherDay))).xpEarned, 20)
    assert.equal((await ok(claimOn(bea, "community_reflection", post.id, otherDay))).xpEarned, 0)
    for (const day of [shifted(-48), shifted(48), null])
      assert.equal((await claimOn(bea, "community_reflection", post.id, day)).error?.code, "42501")
    assert.ok((await claimOn(anon, "life_wheel", wheel.id, utcDay)).error)
    assert.equal(await xp(), earlier + 45)
    const dayPlan = (client, day) => client.from("daily_challenges").insert({ user_id: b, skill: "pausa", variant: 1, brief: true, day })
    await ok(dayPlan(bea, otherDay))
    assert.equal((await dayPlan(bea, otherDay)).error?.code, "23505")
    for (const day of [shifted(-48), shifted(48)]) assert.equal((await dayPlan(bea, day)).error?.code, "42501")
    // 23:30 y 00:30 en Madrid: un solo día en UTC y dos en su calendario.
    await db.query("INSERT INTO emotional_records(user_id,kind,payload,created_at) SELECT $1,'practice',$2,t::timestamptz FROM unnest(ARRAY['2026-01-10 22:30Z','2026-01-10 23:30Z']) t",
      [b, { type: "celebrar", intention: "QA" }])
    const skillDays = async (args) => (await ok(bea.rpc("get_skill_progress", args))).find(r => r.skill === "celebrar").practice_days
    assert.equal(await skillDays(), 1)
    assert.equal(await skillDays({ p_zone: "Europe/Madrid" }), 2)
    assert.equal(await skillDays({ p_zone: "America/Bogota" }), 1)
    assert.ok((await bea.rpc("get_skill_progress", { p_zone: "Marte/Olympus" })).error)
    assert.ok((await anon.rpc("get_skill_progress", { p_zone: "UTC" })).error)
    console.log("OK · días locales: un premio y un reto por fecha, sin fechas imposibles")
    console.log("OK · baja, preferencias y ejecución simultánea del cron")
  })
}

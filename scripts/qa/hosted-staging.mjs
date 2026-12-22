import { createClient } from "@supabase/supabase-js"
import { randomUUID, randomBytes } from "node:crypto"
import { setTimeout as delay } from "node:timers/promises"
import assert from "node:assert/strict"
import { pathToFileURL } from "node:url"
import { decodeJwt } from "jose"

const origin = "https://ofrhvanbsefnshxbjesb.supabase.co"
const pub = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const client = (key = pub) =>
  createClient(origin, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: (url, opts) => {
        assert.equal(new URL(url).origin, origin)
        return fetch(url, { ...opts, redirect: "error", signal: AbortSignal.timeout(16000) })
      },
    },
  })
async function ok(request) {
  const { data, error } = await request
  if (error) {
    console.error("API", error.status, error.code)
    throw error
  }
  return data
}
const ident = () => randomBytes(24).toString("base64url") + "aA9!"
export async function validateStaging(key) {
  if (process.env.NEXT_PUBLIC_SUPABASE_URL !== origin || !pub?.startsWith("sb_publishable_"))
    throw new Error("Destino de ensayo inválido")
  if (!key?.startsWith("sb_secret_")) {
    const claims = decodeJwt(key)
    if (claims.role !== "service_role" || claims.ref !== new URL(origin).hostname.split(".")[0])
      throw new Error("Clave de ensayo inválida")
  }
  const admin = client(key),
    anon = client(),
    run = randomUUID()
  const users = [],
    clients = [],
    cleanup = []
  const insert = async (table, row) => {
    const id = randomUUID()
    await ok(admin.from(table).insert({ ...row, id }))
    cleanup.push(() => ok(admin.from(table).delete().eq("id", id)))
    return id
  }
  async function account(name, role = "student") {
    const api = client()
    clients.push(api)
    const email = name + "-" + run + "@example.com",
      password = ident()
    const { user } = await ok(
      admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: "QA " + name },
      }),
    )
    users.push(user.id)
    await ok(
      admin
        .from("profiles")
        .update({ access_status: "approved", role })
        .eq("id", user.id)
        .select("id")
        .single(),
    )
    await ok(api.auth.signInWithPassword({ email, password }))
    assert.equal((await ok(api.auth.refreshSession())).user.id, user.id)
    assert.equal((await ok(api.auth.getUser())).user.id, user.id)
    return { api, id: user.id, email }
  }
  let phase = "inicio",
    cleanupErrors = 0
  const start = (name) => {
    phase = name
    console.log("Prueba", name)
  }
  try {
    start("API pública y conexión de servidor")
    await ok(anon.from("categories").select("id").limit(1))
    await ok(
      anon
        .from("public_testimonials")
        .select("id,subject_name,caption,testimonial_text,playback_url,thumbnail_url")
        .limit(1),
    )
    await ok(admin.storage.getBucket("public_assets"))
    start("Auth, renovación y perfiles")
    const { api: a, id: alice } = await account("alba")
    const { api: b, id: bea } = await account("bea")
    const { api: staff, id: teacher, email } = await account("staff", "admin")
    assert.equal((await ok(a.from("profiles").select("id"))).length, 1)
    assert.equal((await ok(staff.from("profiles").select("id").in("id", users))).length, 3)
    start("Catálogo publicado y borradores")
    const course = await insert("formations", { title: "QA", slug: run, is_published: true })
    const draft = await insert("formations", {
      title: "QA borrador",
      slug: run + "-draft",
      is_published: false,
    })
    const unit = await insert("modules", { title: "QA", formation_id: course, slug: run, is_published: true })
    const lesson = await insert("lessons", {
      title: "QA",
      module_id: unit,
      slug: run,
      is_published: true,
      is_free: true,
      duration_seconds: 600,
      xp_reward: 50,
    })
    for (const actor of [anon, a, staff]) {
      const rows = await ok(
        actor.from("formations").select("id,modules(id,lesson_catalog(id))").in("id", [course, draft]),
      )
      assert.equal(rows.length, actor === staff ? 2 : 1)
      assert.equal(rows.find((r) => r.id === course)?.modules[0]?.lesson_catalog[0]?.id, lesson)
    }
    start("Storage, URL firmada y lectura")
    const path = "avatars/" + alice + "-" + run + ".png"
    const buf = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
      "base64",
    )
    const bucket = admin.storage.from("public_assets")
    const signed = await ok(bucket.createSignedUploadUrl(path))
    await ok(
      a.storage
        .from("public_assets")
        .uploadToSignedUrl(path, signed.token, buf, { contentType: "image/png" }),
    )
    cleanup.push(() => ok(bucket.remove([path])))
    const publicUrl = bucket.getPublicUrl(path).data.publicUrl
    assert.equal(new URL(publicUrl).origin, origin)
    const object = await fetch(publicUrl, { redirect: "error", signal: AbortSignal.timeout(14000) })
    assert.ok(object.ok && buf.equals(Buffer.from(await object.arrayBuffer())))
    start("Comunidad, categoría y respuesta")
    const post = await ok(
      a
        .from("reflections")
        .insert({ user_id: alice, content: "QA", is_public: true, category: "question" })
        .select("id")
        .single(),
    )
    const reply = await ok(
      b
        .from("reflections")
        .insert({ user_id: bea, content: "Respuesta", parent_id: post.id, is_public: true })
        .select("id,category")
        .single(),
    )
    assert.equal(reply.category, "reflection")
    assert.equal(
      (await ok(b.from("reflections").select("id").eq("id", post.id).eq("category", "question"))).length,
      1,
    )
    start("Diario, rueda, comunidad y primera racha")
    const note = await ok(a.from("daily_reflections")
      .insert({ user_id: alice, mood: "neutral", content: "QA" }).select("id").single())
    const wheel = await ok(a.from("life_wheel_entries").insert({
      user_id: alice,
      scores: { health: 1, relationships: 2, family: 3, work: 4, money: 5, growth: 6, leisure: 7, environment: 8 },
      focus: "health", intention: "Caminar",
    }).select("id").single())
    for (const [source, row, amount] of [
      ["daily_reflection", note, 25], ["life_wheel", wheel, 30], ["community_reflection", post, 20],
    ]) {
      const claim = api => api.rpc("claim_practice_xp", { p_source: source, p_entry: row.id })
      assert.equal((await claim(b)).error?.code, "42501")
      const rewards = await Promise.all([ok(claim(a)), ok(claim(a))])
      assert.deepEqual(rewards.map(r => r.xpEarned).sort(), [0, amount])
    }
    assert.deepEqual(await ok(a.from("profiles").select("xp,streak_days").single()), { xp: 75, streak_days: 1 })
    start("Progreso, XP y certificado")
    await ok(a.from("enrollments").insert({ user_id: alice, formation_id: course, status: "active" }))
    await ok(a.rpc("save_lesson_progress", { p_lesson_id: lesson, p_seconds: 120 }))
    const completions = await Promise.all(
      [0, 1].map(() => ok(a.rpc("complete_lesson", { p_lesson_id: lesson }))),
    )
    assert.equal(
      completions.reduce((n, r) => n + r.xpEarned, 0),
      50,
    )
    assert.equal((await ok(a.from("certificates").select("id").eq("formation_id", course))).length, 1)
    assert.equal((await ok(b.from("certificates").select("id").eq("formation_id", course))).length, 0)
    start("Carta natal privada")
    await ok(
      a.rpc("save_natal_chart", {
        p_chart: {
          birth_date: "2000-01-01",
          birth_time: "11:00",
          birth_city: "Madrid",
          planets: [{ name: "Sol", sign: "Aries" }],
          houses: [],
          aspects: [],
          ascendant: { sign: "Aries" },
          midheaven: { sign: "Aries" },
        },
      }),
    )
    assert.equal((await ok(a.from("profiles").select("sun_sign").single())).sun_sign, "Aries")
    assert.equal((await ok(b.from("natal_charts").select("id").eq("user_id", alice))).length, 0)
    start("Mentorías simultáneas")
    const mentor = await insert("mentors", {
      user_id: teacher,
      name: "QA",
      is_active: true,
      session_price: 150,
      session_duration_minutes: 60,
    })
    for (let day = 0; day < 7; day++)
      await insert("mentor_availability", {
        mentor_id: mentor,
        day_of_week: day,
        start_time: "09:00",
        end_time: "18:00",
      })
    const slot = new Date(Date.now() + 3 * 86400000)
    slot.setUTCHours(10, 0, 0, 0)
    const book = (api) =>
      api.rpc("book_mentorship_checked", {
        p_mentor_id: mentor,
        p_scheduled_at: slot.toISOString(),
        p_notes: null,
        p_expected_price: 0,
        p_expected_duration: 60,
      })
    const race = await Promise.all([book(a), book(b)])
    assert.deepEqual(race.map((r) => r.error?.code || "ok").sort(), ["23P01", "ok"])
    start("Mensajería privada, Realtime y confirmación de lectura")
    const conv = await ok(a.rpc("start_direct_conversation", { p_other_user_id: bea }))
    cleanup.push(() => ok(admin.from("conversations").delete().eq("id", conv)))
    let typed = false,
      delivered = false,
      ready = false
    for (const peer of [a, b]) {
      assert.equal(await ok(peer.rpc("can_access_chat_topic", { topic: "chat:" + conv })), true)
      await peer.realtime.setAuth((await peer.auth.getSession()).data.session.access_token)
    }
    const channel = (api) =>
      api.channel("chat:" + conv, { config: { private: true, broadcast: { self: false } } })
    const receiver = channel(b)
      .on("system", {}, (e) => {
        console.log("Servicio", e.extension, e.status)
        if (e.extension === "postgres_changes") ready = e.status === "ok"
      })
      .on("broadcast", { event: "typing" }, (e) => {
        typed = e.payload.userId === alice
      })
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: "conversation_id=eq." + conv },
        (e) => {
          delivered = e.new.sender_id === alice
        },
      )
    const sender = channel(a)
    await Promise.all(
      [receiver, sender].map(
        (c) =>
          new Promise((resolve, reject) => {
            const timer = setTimeout(() => reject(new Error("Realtime timeout")), 14000)
            c.subscribe((status) => {
              if (status !== "CLOSED")
                console.log("Suscripción", c === sender ? "emisor" : "receptor", status)
              if (status === "SUBSCRIBED") {
                clearTimeout(timer)
                resolve()
              }
              if (["CHANNEL_ERROR", "TIMED_OUT"].includes(status)) {
                clearTimeout(timer)
                reject(new Error(status))
              }
            })
          }),
      ),
    )
    for (let i = 0; i < 60 && !ready; i++) await delay(200)
    assert.ok(ready, "Realtime no confirmó Postgres Changes")
    assert.equal(await sender.send({ type: "broadcast", event: "typing", payload: { userId: alice } }), "ok")
    await ok(a.from("messages").insert({ conversation_id: conv, sender_id: alice, body: "QA" }))
    for (let i = 0; i < 40 && (!typed || !delivered); i++) await delay(200)
    console.log("Broadcast", typed, "Postgres Changes", delivered)
    const eventOk = typed && delivered
    assert.equal(await ok(b.rpc("mitra_unread_messages")), 1)
    await ok(
      b
        .from("conversation_participants")
        .update({ last_read_at: new Date().toISOString() })
        .eq("conversation_id", conv)
        .eq("user_id", bea),
    )
    assert.equal(await ok(b.rpc("mitra_unread_messages")), 0)
    start("Recuperación sin envío de correo")
    const link = await ok(admin.auth.admin.generateLink({ type: "recovery", email }))
    const recovery = client()
    clients.push(recovery)
    await ok(recovery.auth.verifyOtp({ token_hash: link.properties.hashed_token, type: "recovery" }))
    await ok(recovery.auth.updateUser({ password: ident() }))
    start("Cierre de sesión")
    await ok(a.auth.signOut({ scope: "local" }))
    assert.equal((await a.auth.getSession()).data.session, null)
    assert.ok(eventOk)
    console.log("OK · integraciones de Supabase")
  } catch (e) {
    console.error("Fallo en", phase, e.code ?? e.name)
    throw e
  } finally {
    for (const api of clients) {
      await api.removeAllChannels()
      await api.realtime.disconnect()
    }
    for (const fn of cleanup.reverse())
      try {
        await fn()
      } catch {
        cleanupErrors++
      }
    for (const id of users.reverse())
      try {
        await ok(admin.auth.admin.deleteUser(id))
      } catch {
        cleanupErrors++
      }
    console.log("Limpieza de ensayo · errores", cleanupErrors)
    if (cleanupErrors) process.exitCode = 1
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const key = process.env.MITRA_STAGING_SECRET_KEY
  if (!key) {
    console.error("Falta MITRA_STAGING_SECRET_KEY. Inyectar solo la clave de servidor de mitra-staging.")
    process.exitCode = 1
  } else {
    try {
      await validateStaging(key)
    } catch {
      console.error(
        "Falló la validación. Comprueba el destino, la clave de ensayo y la última fase registrada.",
      )
      process.exitCode = 1
    }
  }
}

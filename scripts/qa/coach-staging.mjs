import assert from "node:assert/strict"
import { expect } from "@playwright/test"
import { join } from "node:path"

export async function verifyCoach({ p, a, b, admin, base, dir, phase, ok, check, shot }) {
  const home = "/entrenador",
    month = home + "/mes",
    circle = "/taberna?habilidad=tiempo&experiencia=1"
  const btn = (name) => p.getByRole("button", { name, exact: true }).first()
  const link = (name) => p.getByRole("link", { name, exact: true }).first()
  const daily = (api) => api.from("daily_challenges")
  const capture = async (selector, name) =>
    p.locator(selector).screenshot({ path: join(dir, name + ".png"), animations: "disabled" })
  const ready = async (path) => {
    await p.waitForURL(base + path)
    await p.waitForLoadState("networkidle")
    await check(path)
  }
  const open = async (path) => {
    await p.goto(base + path)
    await ready(path)
  }
  const click = async (locator) => {
    const item = typeof locator === "string" ? btn(locator) : locator
    await item.waitFor()
    await item.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }))
    await item.click()
  }
  phase("elección según rueda, objetivo y acceso gratuito")
  await click(link("Entrenador · Ejercicio y reto de hoy"))
  await ready(home)
  await expect(p.locator("#sesion")).toContainText("Volver al presente")
  await ok(
    a.api.from("life_wheel_entries").insert({
      user_id: a.id,
      focus: "work",
      scores: {
        health: 7,
        relationships: 8,
        family: 6,
        work: 5,
        money: 4,
        growth: 7,
        leisure: 5,
        environment: 8,
      },
      intention: "Privado de Alba",
    })
  )
  await open(home)
  await expect(p.locator("#sesion")).toContainText("En tu rueda")
  await ok(
    a.api.from("weekly_goals").insert({
      user_id: a.id,
      area: "work",
      skill: "tiempo",
      target: 2,
      step: "Proteger tiempo para elegir",
    })
  )
  await ok(
    a.api.from("emotional_records").insert([
      {
        user_id: a.id,
        kind: "moment",
        payload: { mood: "Calma", need: "Espacio", context: "Trabajo" },
      },
      {
        user_id: a.id,
        kind: "moment",
        payload: { mood: "Calma", need: "Espacio", context: "Trabajo" },
      },
    ])
  )
  await p.setViewportSize({ width: 1440, height: 1040 })
  await open(home)
  await expect(p.locator("#sesion")).toContainText("objetivo semanal")
  await shot("entrenador-escritorio")
  phase("ejercicio de límites y ensayo privado")
  await p.setViewportSize({ width: 390, height: 844 })
  await click(link("Empezar ensayo breve"))
  await ready(home + "/ejercicio?habilidad=tiempo&modo=breve")
  await click("Revisar mi agenda")
  await p.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }))
  await shot("ejercicio-movil")
  await click("Ensayar este paso")
  await p.locator("main textarea").first().fill("Texto solo de ensayo")
  await click("Preparar mi intención")
  await p.locator("#coach-intention").fill("Quiero mirar mi agenda antes de responder.")
  await click("Guardar mi ensayo")
  await link("Ver mi reto").waitFor()
  const practice = await ok(
    a.api.from("emotional_records").select("payload").eq("kind", "practice").single()
  )
  assert.equal(practice.payload.coach, true)
  assert.equal(practice.payload.type, "tiempo")
  assert.ok(!JSON.stringify(practice).includes("Texto solo de ensayo"))
  assert.deepEqual(await ok(daily(a.api).select()), [])
  await click(link("Ver mi reto"))
  await ready(home + "?habilidad=tiempo#reto")
  phase("reto real y privacidad entre cuentas")
  const change = async (name) =>
    Promise.all([p.waitForNavigation({ waitUntil: "networkidle" }), click(name)])
  await change("Elegir este reto")
  await btn("Lo probé").waitFor()
  const challenge = await ok(daily(a.api).select().single())
  assert.equal(challenge.skill, "tiempo")
  assert.deepEqual(await ok(daily(b.api).select()), [])
  assert.deepEqual(
    await ok(daily(b.api).update({ status: "tried" }).eq("id", challenge.id).select()),
    []
  )
  assert.deepEqual(await ok(daily(b.api).delete().eq("id", challenge.id).select()), [])
  assert.ok(
    (await daily(b.api).insert({ user_id: a.id, skill: "pausa", brief: true, variant: 0 })).error
  )
  await capture("#reto", "reto-movil")
  await change("Me costó")
  await expect(p.locator("#reto")).toContainText("Respuesta guardada", { timeout: 16000 })
  await expect(p.locator("#sesion")).toContainText("Un paso pequeño")
  await p.waitForLoadState("networkidle")
  await click("Cambiar respuesta")
  await change("Lo probé")
  await expect(p.locator("#sesion")).toContainText("Ensayar con un obstáculo", { timeout: 15000 })
  await expect(p.locator("#reto")).toContainText("Lo probé · Respuesta guardada")
  await open(home)
  await expect(p.locator("#sesion")).toContainText("habilidad de tu reto")
  await shot("entrenador-movil")
  await open(home + "?habilidad=apoyo")
  await expect(p.locator("#reto")).toContainText("Tu reto se conserva")
  await p.setViewportSize({ width: 320, height: 780 })
  await open(home)
  await click(link("Hacer mi revisión mensual"))
  await ready(month)
  phase("mes, comparación y reflexión privada")
  await expect(p.locator('#balance a[href="#retos"]').last()).toContainText(/Retos? intentado/i)
  await click(link("Mes anterior"))
  await ready(month + "?mes=1")
  await click(link("Mes siguiente"))
  await ready(month)
  await p.setViewportSize({ width: 1440, height: 1080 })
  await p.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }))
  await shot("mes-escritorio")
  await click(p.locator("#balance summary"))
  await expect(p.locator("#balance tbody tr")).toHaveCount(3)
  await capture("#balance", "comparacion-escritorio")
  await click(p.locator("#retos summary").first())
  await expect(p.locator("#retos")).toContainText("Lo probé")
  await capture("#retos", "balance-escritorio")
  await p.locator("#revision textarea").fill("Mi conclusión privada de este mes.")
  await click("Guardar reflexión en el diario")
  await expect(p.locator("#revision")).toContainText("Reflexión mensual guardada.", {
    timeout: 15000,
  })
  const res = await p.request.get(base + "/api/account/export")
  assert.equal(res.status(), 200)
  const exported = await res.json()
  assert.deepEqual(
    exported.retos_cotidianos.map((row) => row.status),
    ["tried"]
  )
  assert.ok(JSON.stringify(exported.entrenamiento_emocional).includes("Mi conclusión privada"))
  assert.deepEqual(await ok(b.api.from("emotional_records").select()), [])
  assert.deepEqual(await ok(b.api.from("reflections").select()), [])
  phase("círculo semanal y publicación voluntaria")
  await open(home)
  await click(link("Ver la experiencia del círculo"))
  await ready(circle)
  const input = p.getByLabel("Tu publicación en la comunidad")
  const step = p.getByLabel("Mi siguiente paso")
  await expect(input).toHaveValue("")
  await expect(step).toHaveValue("")
  await shot("circulo-escritorio")
  await input.fill("Me ayudó darme tiempo para elegir.")
  await step.fill("Quiero seguir probando esta semana.")
  await click("Solo escucha")
  await click("Revisar publicación")
  assert.deepEqual(await ok(b.api.from("reflections").select()), [])
  await click("Publicar en Círculos")
  const shared = () =>
    ok(b.api.from("reflections").select("id,content,category,skill").eq("user_id", a.id))
  await expect.poll(async () => (await shared()).length, { timeout: 15000 }).toBe(1)
  const [post] = await shared()
  assert.equal(post.skill, "tiempo")
  assert.equal(post.category, "practice")
  assert.equal(
    post.content.replaceAll("\r\n", "\n"),
    "Me ayudó darme tiempo para elegir.\n\nQuiero seguir probando esta semana."
  )
  phase("respuesta de otro miembro")
  const other = await p
    .context()
    .browser()
    .newPage({ viewport: { width: 390, height: 844 }, locale: "es-ES" })
  try {
    other.setDefaultTimeout(16000)
    await other.route("**/*", (route) =>
      [base, "https://ofrhvanbsefnshxbjesb.supabase.co"].includes(
        new URL(route.request().url()).origin
      )
        ? route.continue()
        : route.abort()
    )
    await other.addInitScript(() => localStorage.setItem("mitra:cookie-notice", "1"))
    await other.goto(base + "/login")
    await other.fill("#email", b.email)
    await other.fill("#password", b.password)
    await other.click("form button[type=submit]")
    await other.waitForURL("**/dashboard")
    await other.goto(base + circle, { waitUntil: "networkidle" })
    const respond = (name) => other.getByRole("button", { name, exact: true }).first().click()
    await respond("Responder")
    await other.getByLabel("Tu respuesta a Alba").fill("Gracias por compartir tu experiencia.")
    await respond("Revisar respuesta")
    await respond("Publicar respuesta")
    await expect
      .poll(
        async () =>
          (await ok(a.api.from("reflections").select("id").eq("parent_id", post.id))).length,
        { timeout: 16000 }
      )
      .toBe(1)
    const alerts = () =>
      ok(
        a.api
          .from("notifications")
          .select("title,body,created_by")
          .eq("link", "/taberna?post=" + post.id)
      )
    await expect.poll(async () => (await alerts()).length, { timeout: 10000 }).toBe(1)
    assert.deepEqual(await alerts(), [
      {
        title: "Han respondido a tu publicación",
        body: "Abre Círculos para leer la respuesta.",
        created_by: null,
      },
    ])
    await expect(
      other.getByText("Gracias por compartir tu experiencia.", { exact: true }).first()
    ).toBeVisible()
    await other
      .getByText("Gracias por compartir tu experiencia.", { exact: true })
      .first()
      .evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }))
    await other.screenshot({ path: join(dir, "respuesta-movil.png"), animations: "disabled" })
  } finally {
    await other.close()
  }
  phase("ejercicios completos y breves de las cuatro habilidades")
  const exercises = [
    ["tiempo", "Revisar mi agenda", "Mantener mi plazo"],
    ["apoyo", "Que me escuchen", "Buscar otro momento"],
    ["pausa", "En un objeto", "Volver al detalle"],
    ["celebrar", "Un detalle", "Ponerle un título"],
  ]
  for (const [skill, start, alternative] of exercises) {
    for (const mode of ["breve", "completo"]) {
      if (mode === "breve" && skill === "tiempo") continue
      await p.setViewportSize(
        mode === "completo" ? { width: 390, height: 844 } : { width: 1280, height: 930 }
      )
      await open(home + "/ejercicio?habilidad=" + skill + "&modo=" + mode)
      await click(start)
      await click("Ensayar este paso")
      if (mode === "completo") {
        await click("Probar con un obstáculo")
        await click(alternative)
      }
      await click("Preparar mi intención")
      await click("Guardar mi ensayo")
      await link("Ver mi reto").waitFor()
    }
  }
  const saved = await ok(a.api.from("emotional_records").select("payload").eq("kind", "practice"))
  assert.equal(saved.length, 8)
  for (const [skill] of exercises)
    for (const brief of [true, false])
      assert.equal(
        saved.filter(
          ({ payload }) =>
            payload.type === skill && payload.coach === true && payload.brief === brief
        ).length,
        1
      )
  await open(month)
  await expect(p.locator('#balance a[href="#retos"]').first().locator("strong")).toHaveText("1")
  await expect(p.locator('#balance a[href="#emociones"] strong')).toHaveText("2")
  phase("eliminación, historial y límites del plan gratuito")
  await open(home)
  await click("Eliminar reto")
  await change("Sí, eliminar reto")
  await btn("Elegir este reto").waitFor()
  assert.deepEqual(await ok(daily(a.api).select()), [])
  await ok(
    admin
      .from("profiles")
      .update({ access_status: "pending", has_lifetime_access: false })
      .eq("id", a.id)
  )
  await open(home)
  await expect(p.locator("#comunidad")).toHaveCount(0)
  await open(month)
  await p.goto(base + circle)
  await p.waitForURL("**/billing?**")
}

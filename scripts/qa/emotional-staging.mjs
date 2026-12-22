import { chromium, expect } from "@playwright/test"
import { createClient } from "@supabase/supabase-js"
import assert from "node:assert/strict"
import { randomBytes, randomUUID } from "node:crypto"
import { setTimeout as delay } from "node:timers/promises"
import { spawn } from "node:child_process"
import { parseEnv } from "node:util"
import { readFileSync } from "node:fs"
import { join } from "node:path"

const origin = "https://ofrhvanbsefnshxbjesb.supabase.co"
// Next normalizes loopback addresses to localhost on redirects. Use one host for session cookies.
const localBase = "http://localhost:47224"
const ok = async (query) => {
  const { error, data } = await query
  if (error) throw new Error(error.code || "API")
  return data
}

export async function testTraining(dir, secret, agePractice) {
  return runTraining(dir, secret, agePractice)
}

export async function testEvolution(dir, secret, dateExamples) {
  assert.equal(typeof dateExamples, "function")
  return runTraining(dir, secret, null, dateExamples)
}

export async function testCompanion(dir, secret) {
  return runTraining(dir, secret, null, null, true)
}

export async function testCoach(dir, secret, preview) {
  if (preview !== undefined) {
    // Refuse production, aliases, redirects or a deployment built against another project.
    assert.match(preview, /^https:\/\/v0-plataforma-ainara-[a-z0-9]{9}-nicolasrp432s-projects\.vercel\.app$/)
    const home = await fetch(preview, { redirect: "manual", signal: AbortSignal.timeout(30000) })
    assert.equal(home.status, 200, "Preview no accesible")
    assert.ok(home.headers.get("link")?.includes("<" + origin + ">"), "Preview sin mitra-staging")
    await home.body?.cancel()
  }
  return runTraining(dir, secret, null, null, false, true, preview)
}

async function runTraining(dir, secret, agePractice, dateExamples = null, companion = false, coach = false, base = localBase) {
  const env = parseEnv(readFileSync(join(dir, ".env.local"), "utf8"))
  assert.equal(env.NEXT_PUBLIC_SUPABASE_URL, origin)
  assert.ok(env.NEXT_PUBLIC_SUPABASE_ANON_KEY.startsWith("sb_publishable_"))
  assert.ok(
    Object.keys(env).every((k) =>
      ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "NEXT_PUBLIC_APP_URL"].includes(
        k
      )
    )
  )
  const client = (key = env.NEXT_PUBLIC_SUPABASE_ANON_KEY) =>
    createClient(origin, key, { auth: { persistSession: false, autoRefreshToken: false } })
  const admin = client(secret)
  const catalog = []
  const users = []
  const run = randomUUID()
  const account = async (name) => {
    const email = "mitra-" + name + "-" + run + "@example.com",
      password = randomBytes(30).toString("base64url") + "1aB!"
    const { user } = await ok(
      admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: name },
      })
    )
    users.push(user.id)
    await ok(
      admin
        .from("profiles")
        .update({
          access_status: "approved",
          platform_tour_completed_at:
            companion && name === "Alba" ? null : new Date().toISOString(),
        })
        .eq("id", user.id)
        .select("id")
        .single()
    )
    const api = client()
    await ok(api.auth.signInWithPassword({ email, password }))
    return { id: user.id, api, email, password }
  }
  let ready = base !== localBase,
    browser,
    step = "inicio",
    page,
    problem = false
  const next = ready ? null : spawn(
    process.execPath,
    [join(dir, "node_modules/next/dist/bin/next"), "start", "-H", "127.0.0.1", "-p", "47224"],
    {
      cwd: dir,
      env: {
        PATH: process.env.PATH,
        HOME: process.env.HOME,
        ...env,
        NEXT_PUBLIC_APP_URL: base,
        NEXT_TELEMETRY_DISABLED: "1",
        VERCEL_ENV: "preview",
      },
      stdio: ["ignore", "pipe", "pipe"],
    }
  )
  next?.stdout.on("data", (b) => {
    if (b.toString().includes("Ready")) ready = true
  })
  next?.stderr.on("data", (b) => {
    if (b.toString().includes("Error")) console.log("Next · error en", step)
  })
  const phase = (name) => {
    step = name
    console.log("Prueba", step)
  }
  try {
    for (let i = 0; i < 100 && !ready && next?.exitCode === null; i++) await delay(100)
    assert.ok(ready && (!next || next.exitCode === null))
    assert.deepEqual(await ok(admin.from("profiles").select("id").limit(1)), [])
    phase("dos cuentas ficticias")
    const a = await account("Alba"),
      b = await account("Bea")
    if (!dateExamples && !companion && !coach) {
      phase("material sintético de itinerario")
      for (const [table, row] of [
        ["formations", { title: "Entrenar límites", slug: run, is_published: true }],
        ["modules", { title: "Decidir", slug: run, is_published: true, formation_id: null }],
        [
          "lessons",
          {
            title: "Poner límites en el trabajo",
            slug: run,
            is_published: true,
            is_free: true,
            duration_seconds: 90,
            module_id: null,
          },
        ],
      ]) {
        if (table === "modules") row.formation_id = catalog[0].id
        if (table === "lessons") row.module_id = catalog[1].id
        const id = randomUUID()
        await ok(admin.from(table).insert({ ...row, id }))
        catalog.push({ id, table })
      }
    }
    const { exampleBirth, chartOrigins } = await import("./chart-provider.mts")
    const records = async () =>
      ok(a.api.from("emotional_records").select().order("created_at", { ascending: false }))
    browser = await chromium.launch()
    const p = (page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      locale: "es-ES",
      timezoneId: "Europe/Madrid",
      isMobile: true,
      hasTouch: true,
    }))
    const errors = []
    p.on("pageerror", (e) => errors.push(e.name))
    p.on("response", (r) => {
      if (r.status() >= 500) errors.push(new URL(r.url()).pathname)
    })
    await p.route("**/*", (route) =>
      [base, origin, ...chartOrigins].includes(new URL(route.request().url()).origin)
        ? route.continue()
        : route.abort()
    )
    await p.addInitScript(() => localStorage.setItem("mitra:cookie-notice", "1"))
    p.setDefaultTimeout(next ? 18000 : 35000)
    const click = (name) => p.getByRole("button", { name, exact: true }).first().click()
    const link = (name) => p.getByRole("link", { name, exact: true }).first().click()
    const check = async (route) => {
      assert.ok(p.url().startsWith(base + route))
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      assert.deepEqual(errors, [])
    }
    const shot = async (name) => {
      await p.evaluate(() => document.fonts.ready)
      await p.evaluate(() => window.scrollTo(0, 0))
      await p.screenshot({
        path: join(dir, name + ".png"),
        animations: "disabled",
        maskColor: "#f8f6ef",
        mask: [p.getByText(/@example.com/)],
      })
    }
    phase("acceso y Hoy")
    await p.goto(base + "/ayuda")
    await p.getByText("Necesito apoyo ahora").first().waitFor()
    await p.goto(base + "/login")
    await p.fill("#email", a.email)
    await p.fill("#password", a.password)
    await p.click("form button[type=submit]")
    await p.waitForURL("**/dashboard")
    if (!companion) await p.getByRole("button", { name: "Miedo", exact: true }).waitFor()
    await check("/dashboard")
    if (coach) {
      const { verifyCoach } = await import("./coach-staging.mjs")
      await verifyCoach({ p, a, b, admin, base, dir, phase, ok, check, shot })
      console.log("OK · entrenador emocional en mitra-staging")
    } else if (companion) {
      const { verifyCompanion } = await import("./companion-staging.mjs")
      await verifyCompanion({ p, a, b, admin, base, dir, phase, ok, check, shot })
      console.log("OK · bienvenida, rueda, objetivo y acompañamiento")
    } else if (dateExamples) {
      const { verifyEvolution } = await import("./evolution-staging.mjs")
      await verifyEvolution({ dateExamples, p, a, b, admin, base, dir, phase, ok, check, shot })
      console.log("OK · perfil evolutivo en mitra-staging")
    } else {
      await shot("hoy-movil")
      await click("Elige tu intención")
      await click("Poner límites")
      await p.getByText("Tu intención · Poner límites").first().waitFor()
      phase("personalización y clase relacionada")
      await link("Ver mi itinerario")
      await click("Trabajo o estudios")
      await click("Con aprendizaje y reto")
      await click("Actualizar itinerario")
      await p
        .getByText(/Itinerario guardado/)
        .first()
        .waitFor()
      await p.reload()
      await expect(
        p.getByRole("button", { name: "Trabajo o estudios", exact: true }).first()
      ).toHaveAttribute("aria-pressed", "true")
      await expect(
        p.getByRole("button", { name: "Con aprendizaje y reto", exact: true }).first()
      ).toHaveAttribute("aria-pressed", "true")
      await check("/itinerario")
      await shot("itinerario-movil")
      await p
        .getByRole("button", { name: /Poner límites en el trabajo/ })
        .first()
        .click()
      await p.waitForURL("**/learn/" + run + "/" + catalog[2].id)
      await p.goto(base + "/dashboard")
      phase("momento y edición")
      await click("Miedo")
      await click("Inquietud")
      await click("Media")
      await click("Continuar")
      await click("Hombros")
      await click("Tensión")
      await shot("cuerpo-movil")
      await click("Continuar")
      await click("Tiempo")
      await click("Trabajo")
      await p.getByLabel(/Una nota para ti/).fill("QA privada")
      await click("Guardar en mi diario")
      await link("Ver mi diario")
      await p.locator("#momentos summary").first().click()
      await check("/reflexion")
      await click("Editar nota")
      await p.locator("#momentos textarea").fill("QA editada")
      await click("Guardar cambios")
      await expect.poll(async () => (await records())[0].payload.note).toBe("QA editada")
      const first = (await records())[0]
      assert.equal(first.payload.zone, "Hombros")
      phase("aislamiento, concurrencia y registro rápido")
      const other = b.api.from("emotional_records")
      assert.deepEqual(await ok(other.select()), [])
      assert.deepEqual(
        await ok(
          other
            .update({ payload: { note: "otra" } })
            .eq("id", first.id)
            .select()
        ),
        []
      )
      assert.deepEqual(await ok(other.delete().eq("id", first.id).select()), [])
      assert.ok(
        (await other.insert({ user_id: a.id, kind: "moment", payload: { note: "otro" } })).error
      )
      const edit = () =>
        ok(
          a.api
            .from("emotional_records")
            .update({ payload: first.payload })
            .eq("id", first.id)
            .eq("updated_at", first.updated_at)
            .select()
        )
      assert.equal((await Promise.all([edit(), edit()])).flat().length, 1)
      await p.goto(base + "/momento?modo=rapido")
      await click("Alegría")
      await click("Guardar en mi diario")
      await link("Ver mi diario")
      await p.waitForURL(base + "/reflexion#momentos")
      assert.equal((await records()).filter((r) => r.kind === "moment").length, 2)
      await expect(p.locator("#momentos summary")).toHaveCount(2, { timeout: 15000 })
      await p.locator("#momentos summary").first().click()
      await click("Eliminar momento")
      await click("Sí, eliminar")
      await expect(p.locator("#momentos summary")).toHaveCount(1)
      phase("Academia, práctica y seguimiento")
      await p.goto(base + "/library")
      await p.locator('a[href="/practicar?tipo=tiempo"]').first().click()
      await click("Ensayar mi frase")
      await p.getByRole("textbox").first().fill("Texto de ensayo efímero")
      await click("Simular una réplica")
      await click("Si necesitas decidir ahora, no cuentes conmigo esta vez.")
      await click("Cerrar la práctica")
      await click("Sí")
      await click("Guardar mi intención")
      await link("Ver mi jardín")
      await p.getByText("Lo que estás cultivando").waitFor()
      const practice = (await records())[0]
      assert.equal(practice.kind, "practice")
      assert.ok(!JSON.stringify(practice).includes("Texto de ensayo efímero"))
      await agePractice(practice.id, a.id)
      await p.goto(base + "/dashboard")
      await link("Contar cómo me fue")
      await click("Me costó")
      await click("Anotar cómo me fue")
      await p.getByText("Estás al día").waitFor()
      assert.equal((await records()).find((r) => r.id === practice.id).payload.review, "Me costó")
      await p.goto(base + "/itinerario")
      await p.getByText("Probar una versión más sencilla").first().waitFor()
      await p
        .getByText(/Lo miro y te aviso/)
        .first()
        .waitFor()
      await p
        .getByText(/1 ensayo · 1 intento fuera de Mitra/)
        .first()
        .waitFor()
      await shot("ajuste-movil")
      phase("Mi mapa y pregunta simbólica")
      await p.goto(base + "/mi-mapa?vista=personalidad")
      await expect(p.locator("#observation:visible")).toHaveCount(1)
      await click("A menudo")
      await p.locator("#observation:visible").fill("QA observación")
      await expect(p.locator("#observation")).toHaveCount(1)
      await click("Guardar observación")
      await p.getByText("Observación guardada").first().waitFor()
      await p.goto(base + "/mi-mapa?vista=carta")
      await click("No sé la hora")
      await p.getByText("Explorar sin hora", { exact: true }).first().waitFor()
      await expect(p.locator('iframe[title="Carta natal"]')).toHaveCount(0)
      await click("Guardar solo la pregunta")
      await p
        .getByText(/Pregunta guardada/)
        .first()
        .waitFor()
      const saved = await records()
      assert.deepEqual(saved.map((r) => r.kind).sort(), [
        "intention",
        "map",
        "moment",
        "moment",
        "practice",
      ])
      assert.equal(saved[0].payload.word, "Reflexión")
      await shot("carta-movil")
      phase("cálculo externo con datos ficticios y confirmación de carta")
      await click("Usar hora exacta")
      await click("Calcular mi carta natal")
      await exampleBirth(p.frameLocator('iframe[title="Carta natal"]'))
      await p.getByText("Revisa los datos de nacimiento").first().waitFor()
      assert.deepEqual(await ok(a.api.from("natal_charts").select("id")), [])
      await click("Confirmar y guardar")
      await p.getByText("Explorar mi carta", { exact: true }).first().waitFor()
      await p.reload()
      await p.getByText("Explorar mi carta", { exact: true }).first().waitFor()
      for (const [group, minimum] of [
        ["Planetas", 10],
        ["Casas", 12],
        ["Aspectos", 1],
      ]) {
        await click(group)
        const select = p.getByRole("combobox", { name: group, exact: true }).first()
        await select.waitFor()
        assert.ok((await select.locator("option").count()) >= minimum)
      }
      await shot("aspectos-movil")
      const fullChart = await ok(
        a.api.from("natal_charts").select("id,updated_at,timezone").single()
      )
      assert.equal(fullChart.timezone, "Europe/Madrid")
      assert.deepEqual(await ok(b.api.from("natal_charts").select("id").eq("user_id", a.id)), [])
      assert.equal(
        (await a.api.rpc("save_chart_revision", { p_previous: null, p_chart: {} })).error?.code,
        "PT409"
      )
      phase("cuerpo y temperamento")
      for (const [section, answer] of [
        ["cuerpo", "Bien"],
        ["temperamento", "Bastante"],
      ]) {
        await p.goto(base + "/mi-mapa?vista=" + section)
        await expect(p.locator("#observation:visible")).toHaveCount(1)
        await click(answer)
        await click("Guardar observación")
        await p.getByText("Observación guardada").first().waitFor()
        await p.reload()
        await expect(p.locator("#observation")).toHaveCount(1)
        assert.equal((await records())[0].payload.section, section)
      }
      phase("pausa, celebración y pedir apoyo")
      for (const skill of ["pausa", "celebrar", "apoyo"]) {
        await p.goto(base + "/practicar?tipo=" + skill)
        if (skill === "pausa") {
          await click("Siguiente paso")
          await click("Siguiente paso")
        }
        if (skill === "apoyo") {
          await click("Ensayar mi frase")
          await p.locator("main textarea:visible").first().fill("QA pedir compañía")
          await click("Simular una réplica")
          await click("Gracias, ahora solo necesito que me escuches.")
          await shot("ensayo-movil")
        }
        await click("Cerrar la práctica")
        await p
          .getByLabel(/Preguntarme cómo me fue/)
          .first()
          .uncheck()
        if (skill === "apoyo")
          await p.getByLabel("Guardar también mi frase de ensayo").first().check()
        await click("Guardar mi intención")
        await p.getByText("Tu intención está guardada").first().waitFor()
        const current = (await records())[0]
        assert.equal(current.payload.type, skill)
        assert.equal(current.payload.followup, false)
        if (skill === "apoyo") assert.equal(current.payload.phrase, "QA pedir compañía")
      }
      phase("distintivos y retos")
      const totals = await ok(a.api.rpc("get_skill_progress"))
      assert.equal(totals.length, 4)
      assert.equal(totals.find((t) => t.skill === "tiempo").tried, 1)
      assert.deepEqual(await ok(b.api.rpc("get_skill_progress")), [])
      await p.goto(base + "/practicar")
      await p.getByText("Distintivos privados", { exact: true }).first().waitFor()
      await p.goto(base + "/practicar?tipo=tiempo&reto=1")
      await p.getByText(/reto/i).first().waitFor()
      await p.goto(base + "/quest")
      await p.getByText("Tu jardín de habilidades").first().waitFor()
      phase("Círculos y moderación")
      await p.goto(base + "/taberna?habilidad=tiempo")
      await click("Seguir círculo")
      await p.getByRole("button", { name: "Dejar de seguir" }).first().waitFor()
      await p.reload()
      await p.getByRole("button", { name: "Dejar de seguir" }).first().waitFor()
      assert.deepEqual(await ok(a.api.from("circle_follows").select("skill")), [
        { skill: "tiempo" },
      ])
      assert.deepEqual(await ok(b.api.from("circle_follows").select("skill")), [])
      assert.ok(
        (await b.api.from("circle_follows").insert({ user_id: a.id, skill: "pausa" })).error
      )
      await shot("circulo-movil")
      await p
        .getByLabel("Tu publicación en la comunidad")
        .fill("Estoy aprendiendo a pedir un momento para pensar.")
      await click("Solo escucha")
      await click("Revisar publicación")
      await shot("circulos-movil")
      await click("Publicar en Círculos")
      const posted = () =>
        ok(b.api.from("reflections").select("id,support_kind,skill").eq("user_id", a.id))
      await expect.poll(async () => (await posted()).length, { timeout: 15000 }).toBe(1)
      const post = (await posted())[0]
      assert.equal(post.support_kind, "listen")
      assert.equal(post.skill, "tiempo")
      await p.goto(base + "/taberna?habilidad=pausa")
      await p.getByRole("button", { name: "Seguir círculo" }).first().waitFor()
      await expect(
        p.getByText("Estoy aprendiendo a pedir un momento para pensar.", { exact: true })
      ).toHaveCount(0)
      await p.goto(base + "/taberna?habilidad=tiempo")
      await p
        .getByText("Estoy aprendiendo a pedir un momento para pensar.", { exact: true })
        .first()
        .waitFor()
      const report = { reflection_id: post.id, reporter_id: b.id, reason: "advice" }
      await ok(b.api.from("reflection_reports").insert(report))
      assert.deepEqual(await ok(a.api.from("reflection_reports").select()), [])
      assert.deepEqual(await ok(b.api.from("reflection_reports").select()), [])
      await ok(admin.from("profiles").update({ role: "admin" }).eq("id", b.id))
      assert.deepEqual(await ok(b.api.from("emotional_records").select()), [])
      assert.equal(
        (
          await ok(
            b.api
              .from("reflection_reports")
              .update({ resolved_at: new Date().toISOString() })
              .eq("reflection_id", post.id)
              .select()
          )
        ).length,
        1
      )
      phase("exportación y comprobación de escritorio")
      const response = await p.request.get(base + "/api/account/export")
      assert.equal(response.status(), 200)
      const exported = await response.json()
      assert.equal(exported.entrenamiento_emocional.length, 10)
      assert.equal(exported.circulos_seguidos[0].skill, "tiempo")
      assert.equal(exported.carta_natal.id, fullChart.id)
      await click("Dejar de seguir")
      await p.getByRole("button", { name: "Seguir círculo" }).first().waitFor()
      assert.deepEqual(await ok(a.api.from("circle_follows").select("skill")), [])
      await p.setViewportSize({ width: 1440, height: 900 })
      for (const path of [
        "/dashboard",
        "/itinerario",
        "/reflexion",
        "/practicar",
        "/mi-mapa",
        "/library",
        "/taberna",
      ]) {
        await p.goto(base + path)
        await p.locator("main h1").first().waitFor()
        await check(path)
        await shot(path.slice(1) + "-escritorio")
      }
      await p.goto(base + "/mi-mapa?vista=carta")
      await p.getByText("Explorar mi carta", { exact: true }).first().waitFor()
      await click("Planetas")
      await shot("carta-escritorio")
      phase("Acceso con plan gratuito")
      await ok(
        admin
          .from("profiles")
          .update({ access_status: "pending", has_lifetime_access: false })
          .eq("id", a.id)
      )
      for (const path of [
        "/itinerario",
        "/momento",
        "/practicar",
        "/mi-mapa",
        "/reflexion",
        "/library",
      ]) {
        await p.goto(base + path)
        await p.locator("main h1").first().waitFor()
        await check(path)
      }
      assert.ok(
        (await a.api.from("circle_follows").insert({ user_id: a.id, skill: "pausa" })).error
      )
      await p.goto(base + "/taberna")
      assert.equal(new URL(p.url()).pathname, "/billing")
      assert.equal(new URL(p.url()).searchParams.get("from"), "/taberna")
      assert.equal(new URL(p.url()).searchParams.get("reason"), "access")
      console.log("OK · recorrido de entrenamiento en mitra-staging")
    }
  } catch (e) {
    console.log(
      "Fallo",
      step,
      e.name,
      e.message
        .split("\n")
        .slice(0, 3)
        .join(" ")
        .replace(/[^ ]+@[^ ]+/g, "[qa]")
        .slice(0, 210),
      e.stack
        ?.split("\n")
        .find((x) => /\b(emotional|evolution|companion|coach)-staging\.mjs/.test(x))
        ?.trim()
    )
    if (page) {
      console.log("Ruta", new URL(page.url()).pathname)
      console.log(
        "Alertas",
        (await page.getByRole("alert").allTextContents()).join(" ").slice(0, 180)
      )
      console.log("Momentos visibles", await page.locator("#momentos summary").count())
    }
    problem = true
  } finally {
    next?.kill()
    if (browser) await browser.close().catch(() => {})
    for (const id of users.reverse()) {
      const { error } = await admin.auth.admin.deleteUser(id)
      if (error) {
        console.log("Error al limpiar cuenta de ensayo", error.code)
        problem = true
      }
    }
    for (const { table, id } of catalog.reverse()) {
      const { error } = await admin.from(table).delete().eq("id", id)
      if (error) {
        console.log("Error al limpiar material de prueba", table, error.code)
        problem = true
      }
    }
    // Private tables are checked separately via read-only SQL, not by granting the API broader access.
    for (const table of ["profiles", "reflections", ...(coach ? ["notifications", "life_wheel_entries"] : [])]) {
      const { count, error } = await admin.from(table).select("*", { head: true, count: "exact" })
      console.log("Restantes", table, count)
      if (error || count) problem = true
    }
  }
  if (problem) throw Error("Fallo en el ensayo")
}

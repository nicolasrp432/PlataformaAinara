import assert from "node:assert/strict"
import { expect } from "@playwright/test"
import { join } from "node:path"

export async function verifyCompanion({ p, a, b, admin, base, dir, phase, ok, check, shot }) {
  const path = "/acompanamiento"
  const button = (name) => p.getByRole("button", { name, exact: true })
  const link = (name) => p.getByRole("link", { name, exact: true })
  const click = async (locator) => {
    const item = locator.first()
    await item.waitFor()
    await item.evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" }))
    await item.click()
  }
  const capture = async (locator, name) => {
    await p.evaluate(() => document.fonts.ready)
    await locator.screenshot({ path: join(dir, name + ".png"), animations: "disabled" })
  }
  const getGoals = (client) => ok(client.from("weekly_goals").select())
  const load = async (href) => {
    await p.waitForURL(base + href)
    await expect(p.locator("main h1")).toHaveCount(1, { timeout: 15000 })
    await p.waitForLoadState("networkidle")
    await check(href.split("#")[0])
  }
  phase("primera bienvenida, elección y persistencia")
  const welcome = p.getByRole("dialog", { name: "¿Por dónde te gustaría empezar?" })
  await welcome.waitFor()
  await p.getByRole("radio", { name: "Revisar mi Rueda de la Vida" }).check()
  await shot("bienvenida-movil")
  await click(button("Empezar mi recorrido"))
  await load(path + "?inicio=equilibrio")
  await expect
    .poll(
      async () =>
        !!(
          await ok(
            a.api.from("profiles").select("platform_tour_completed_at").eq("id", a.id).single()
          )
        ).platform_tour_completed_at,
      { timeout: 15000 }
    )
    .toBe(true)
  await click(link("Revisar mi rueda"))
  await load("/rueda-de-la-vida")
  phase("ocho valoraciones y paso elegido")
  const values = [7, 8, 6, 4, 5, 7, 5, 8]
  for (const [i, n] of values.entries()) {
    const group = p.getByRole("group", { name: /Puntuación para/ })
    await click(group.getByRole("button", { name: String(n), exact: true }))
    await click(button(i < 7 ? "Siguiente área" : "Elegir mi foco"))
  }
  await click(
    p
      .getByRole("group", { name: "Área de foco" })
      .getByRole("button", { name: "Trabajo y propósito" })
  )
  await click(button("Usar sugerencia"))
  const step = await p.locator("#wheel-intention").inputValue()
  assert.ok(step.length > 10)
  await click(button("Guardar rueda · +30 XP"))
  await link("Preparar mi objetivo").first().waitFor()
  const wheel = await ok(a.api.from("life_wheel_entries").select().single())
  assert.equal(wheel.focus, "work")
  assert.equal(wheel.scores.work, 4)
  assert.equal(wheel.intention, step)
  assert.deepEqual(await ok(b.api.from("life_wheel_entries").select()), [])
  assert.equal((await ok(a.api.from("profiles").select("xp").eq("id", a.id).single())).xp, 30)
  await p.setViewportSize({ width: 1440, height: 940 })
  await capture(p.locator('section[aria-labelledby="wheel-next-step"]'), "puente-escritorio")
  await click(link("Preparar mi objetivo"))
  await load(path + "?area=work&origen=rueda#objetivo")
  phase("crear una meta a partir de la rueda")
  const goal = p.locator("#objetivo")
  await expect(goal.getByRole("combobox").nth(0)).toHaveValue("work")
  await expect(goal.getByRole("combobox").nth(1)).toHaveValue("tiempo")
  await expect(goal.locator("textarea")).toHaveValue("")
  await click(button("Usar mi paso de la rueda"))
  await expect(goal.locator("textarea")).toHaveValue(step)
  await capture(goal, "crear-escritorio")
  await click(button("Crear objetivo"))
  await load(path + "#sugerencia")
  await button("Ajustar objetivo").waitFor()
  const [saved] = await getGoals(a.api)
  assert.equal(saved.target, 2)
  assert.equal(saved.step, step)
  assert.deepEqual(await getGoals(b.api), [])
  assert.deepEqual(
    await ok(b.api.from("weekly_goals").update({ step: "Otra" }).eq("id", saved.id).select()),
    []
  )
  assert.deepEqual(await ok(b.api.from("weekly_goals").delete().eq("id", saved.id).select()), [])
  assert.ok(
    (
      await b.api
        .from("weekly_goals")
        .insert({ user_id: a.id, area: "work", skill: "tiempo", target: 1, step: "Otro" })
    ).error
  )
  await p.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }))
  await shot("guia-escritorio")
  await capture(p.locator("#rueda"), "rueda-escritorio")
  await click(button("Ajustar objetivo"))
  const oneDay = goal.getByRole("button", { name: "1 día", exact: true })
  await click(oneDay)
  await expect(oneDay).toHaveAttribute("aria-pressed", "true")
  await click(button("Guardar cambios"))
  await expect.poll(async () => (await getGoals(a.api))[0]?.target, { timeout: 15000 }).toBe(1)
  phase("reflejar el cambio de frecuencia")
  await expect(goal).toContainText("0 de 1 día", { timeout: 18000 })
  assert.equal((await getGoals(a.api))[0].started_at, saved.started_at)
  assert.deepEqual(
    await ok(
      a.api
        .from("weekly_goals")
        .update({ target: 5 })
        .eq("id", saved.id)
        .eq("updated_at", saved.updated_at)
        .select()
    ),
    []
  )
  await p.setViewportSize({ width: 320, height: 780 })
  await check(path)
  phase("práctica real y cambio de recomendación")
  await click(p.locator('#sugerencia a[href="/practicar?tipo=tiempo"]'))
  await load("/practicar?tipo=tiempo")
  for (const name of [
    "Ensayar mi frase",
    "Simular una réplica",
    "Si necesitas decidir ahora, no cuentes conmigo esta vez.",
    "Cerrar la práctica",
    "Sí",
    "Guardar mi intención",
  ]) {
    if (name === "Simular una réplica")
      await p.locator("main textarea:visible").first().fill("Te respondo cuando lo haya pensado.")
    await click(button(name))
  }
  await click(link("Revisar mi objetivo"))
  await load(path + "#sugerencia")
  await expect(goal).toContainText("Meta alcanzada")
  await p.setViewportSize({ width: 390, height: 844 })
  await p.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }))
  await shot("guia-movil")
  phase("comparación de las dos ruedas")
  await ok(
    a.api.from("life_wheel_entries").insert({
      user_id: a.id,
      scores: { ...wheel.scores, work: 3, family: 7 },
      focus: "family",
      intention: "Reservar un momento en familia.",
      created_at: new Date(Date.parse(wheel.created_at) - 8 * 86400000).toISOString(),
    })
  )
  await click(p.locator('#sugerencia a[href="/mi-mapa/evolucion#revision"]'))
  await load("/mi-mapa/evolucion#revision")
  await expect(p.locator("#rueda h3")).toContainText("trabajo y propósito", { timeout: 15000 })
  await click(p.locator("#rueda summary"))
  await expect(p.locator("#rueda li")).toHaveCount(8)
  await expect(p.locator("#rueda li").filter({ hasText: "Trabajo y propósito" })).toContainText(
    "+1 punto"
  )
  await p.setViewportSize({ width: 1440, height: 1040 })
  await capture(p.locator("#rueda"), "evolucion-escritorio")
  phase("recorrido conectado con Mi mapa")
  await p.goto(base + path + "?inicio=conocer")
  await click(link("Ver mi recorrido"))
  await click(p.locator('#recorrido a[href="/mi-mapa?vista=personalidad"]'))
  await load("/mi-mapa?vista=personalidad")
  await click(button("A menudo"))
  await click(button("Guardar observación"))
  await click(link("Continuar mi recorrido"))
  await load(path + "#recorrido")
  await expect(p.locator("#recorrido")).toContainText("Guardado")
  await capture(p.locator("#recorrido"), "recorrido-escritorio")
  phase("exportar, cerrar, acceso gratuito y eliminar")
  const response = await p.request.get(base + "/api/account/export")
  assert.equal(response.status(), 200)
  const data = await response.json()
  assert.deepEqual(
    data.objetivos_semanales.map((g) => g.id),
    [saved.id]
  )
  assert.equal(data.rueda_de_la_vida.length, 2)
  await click(button("Marcar como logrado"))
  await click(button("Confirmar cierre"))
  await button("Crear objetivo").waitFor()
  assert.equal((await getGoals(a.api))[0].status, "done")
  await ok(
    admin
      .from("profiles")
      .update({ access_status: "pending", has_lifetime_access: false })
      .eq("id", a.id)
  )
  await p.goto(base + path)
  await p.waitForLoadState("networkidle")
  await check(path)
  await expect(p.locator('nav[aria-label="Herramientas"] a[href^="/taberna"]')).toHaveCount(0)
  await click(goal.locator("summary"))
  await click(button("Eliminar del historial"))
  await Promise.all([
    p.waitForNavigation({ url: base + path + "#objetivo", waitUntil: "networkidle" }),
    click(button("Sí, eliminar")),
  ])
  await expect(goal.locator("summary")).toHaveCount(0)
  await expect.poll(async () => (await getGoals(a.api)).length, { timeout: 15000 }).toBe(0)
  await p.goto(base + "/dashboard?bienvenida=1")
  await welcome.waitFor()
  await p.waitForLoadState("networkidle")
  await click(button("Ahora no"))
  await expect(welcome).toHaveCount(0)
  await check("/dashboard")
}

import assert from "node:assert/strict"
import { expect } from "@playwright/test"
import { join } from "node:path"

// Runs inside the same two-account harness as the academy. Its finally block deletes both accounts.
export async function verifyEvolution({
  dateExamples,
  p,
  a,
  b,
  admin,
  base,
  dir,
  phase,
  ok,
  check,
  shot,
}) {
  p.on("pageerror", (e) => console.log("JS", e.name, String(e.message).slice(0, 100)))
  const path = "/mi-mapa/evolucion"
  const link = (name) => p.getByRole("link", { name, exact: true })
  const title = (name) => p.getByRole("heading", { name, exact: true })
  const button = (name) => p.getByRole("button", { name, exact: true })
  const section = async (id, name) => {
    await p.evaluate(() => document.fonts.ready)
    await p.locator("#" + id).screenshot({ animations: "disabled", path: join(dir, name + ".png") })
  }
  phase("perfil sin actividad y navegación desde Hoy")
  await p
    .locator('a[href="' + path + '"]')
    .first()
    .click()
  await title("Mi evolución").waitFor()
  await p.getByText("0 días con registros").waitFor()
  await check(path)
  await shot("vacio-movil")
  const row = (days, kind, payload) => ({
    user_id: a.id,

    kind,
    payload: { ...payload, qaDays: days, note: "TEXTO-PRIVADO-ALBA" },
  })
  const calm = {
    mood: "Calma",
    context: "En casa",
    zone: "Pecho",
    sensation: "Ligereza",
    need: "Descanso",
  }
  const work = {
    mood: "Miedo",
    context: "Trabajo",
    zone: "Hombros",
    sensation: "Tensión",
    need: "Compañía",
  }
  const practice = {
    type: "apoyo",
    intention: "INTENCION-PRIVADA",
    phrase: "FRASE-PRIVADA",
    review: "Me costó",
  }
  phase("dos semanas, privacidad y fechas")
  await ok(
    a.api
      .from("emotional_records")
      .insert([
        row(9, "map", { section: "personalidad", openness: "A veces", planning: "A menudo" }),
        row(8, "map", { section: "temperamento", attention: "Bastante" }),
        row(7, "map", { section: "cuerpo", rest: "A ratos", sensation: "Cansancio" }),
        row(3, "map", { section: "personalidad", openness: "A menudo", planning: "A menudo" }),
        row(2, "map", { section: "temperamento", attention: "Algo", recovery: "Moverme" }),
        row(0, "map", { section: "cuerpo", rest: "Bien", sensation: "Ligereza" }),
        row(8, "moment", calm),
        row(7, "moment", calm),
        row(6, "moment", work),
        row(3, "moment", work),
        row(0, "moment", calm),
        row(7, "practice", { ...practice, review: "No se dio la ocasión" }),
        row(5, "practice", practice),
        row(0, "practice", { type: "pausa", intention: "INTENCION-PRIVADA", followup: false }),
        row(0, "moment", { word: "Reflexión" }),
      ])
  )
  await ok(
    b.api.from("emotional_records").insert({
      user_id: b.id,
      kind: "moment",
      payload: { mood: "Enfado", note: "TEXTO-PRIVADO-BEA" },
    })
  )
  await dateExamples(a.id)
  assert.equal((await ok(b.api.from("emotional_records").select("id"))).length, 1)
  assert.deepEqual(await ok(b.api.from("emotional_records").select("id").eq("user_id", a.id)), [])
  const res = await p.goto(base + path)
  assert.equal(res.status(), 200)
  assert.doesNotMatch(await res.text(), /TEXTO-PRIVADO-|FRASE-PRIVADA|INTENCION-PRIVADA/)
  await check(path)
  for (const name of [
    "Personalidad",
    "Temperamento",
    "Cuerpo",
    "Patrones emocionales",
    "Práctica semanal",
    "Mi reflexión semanal",
  ])
    await title(name).waitFor()
  await expect(p.locator("#observaciones")).toHaveCount(1, { timeout: 10000 })
  await expect(p.locator("main h1")).toHaveCount(1)
  await expect(p.locator("#observaciones")).toContainText("Tu respuesta cambió")
  await expect(p.locator("#patrones")).toContainText("2 de 3 registros con contexto")
  await expect(p.locator("#patrones")).toContainText("2 de 3 registros con sensación")
  await expect(p.locator("#patrones")).not.toContainText("Enfado")
  await expect(p.locator("#practica")).toContainText("1 ensayo · 1 intento real")
  await expect(
    p.locator("#practica tr").filter({ hasText: "Ensayos guardados" }).locator("td")
  ).toHaveText(["1", "2"])
  const days = p.getByRole("group", { name: "Elige un día" }).getByRole("button")
  await expect(days).toHaveCount(7)
  await days.nth(3).click()
  await expect(days.nth(3)).toHaveAttribute("aria-pressed", "true")
  await expect(p.locator('[aria-label="Actividad diaria"]')).toContainText("Miedo")
  await shot("evolucion-movil")
  await p.setViewportSize({ width: 390, height: 1440 })
  await section("patrones", "patrones-movil")
  await section("practica", "practica-movil")
  phase("historial y sugerencia de itinerario")
  await p.setViewportSize({ width: 390, height: 844 })
  await p.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }))
  await p.waitForFunction(() => window.scrollY === 0)
  await link("Anterior").click()
  await p.waitForURL(base + path + "?semana=1")
  await link("Siguiente").waitFor()
  await expect(
    p.locator("#practica tr").filter({ hasText: "Ensayos guardados" }).locator("td")
  ).toHaveText(["0", "1"])
  await expect(p.locator("#patrones")).not.toContainText("Miedo")
  await link("Siguiente").click()
  await p.waitForURL(base + path)
  phase("recomendación y enlaces del mapa")
  const suggested = p.locator('#patrones a[href="/itinerario?habilidad=apoyo"]')
  await expect(suggested).toHaveCount(1, { timeout: 10000 })
  await suggested.evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" }))
  await suggested.click()
  await p.waitForURL(base + "/itinerario?habilidad=apoyo")
  await title("Mi itinerario").waitFor()
  phase("entrada desde Mi mapa")
  await p.goto(base + "/mi-mapa")
  await expect(p.locator('a[href="' + path + '"]')).toHaveCount(1)
  await title("Mi mapa").waitFor()
  const evolutionLink = p.locator('a[href="' + path + '"]')
  await p.evaluate(() => document.fonts.ready)
  await evolutionLink.evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" }))
  await evolutionLink.click()
  await p.waitForURL(base + path, { timeout: 20000 })
  await title("Mi evolución").waitFor()
  await expect(p.locator("#patrones summary")).toHaveCount(1, { timeout: 12000 })
  await p
    .locator("#patrones summary")
    .evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" }))
  await p.locator("#patrones summary").click()
  await expect(p.locator("#patrones table:visible")).toHaveCount(5)
  await p.setViewportSize({ width: 320, height: 760 })
  await check(path)
  await p.setViewportSize({ width: 1440, height: 900 })
  await p.locator("#patrones summary").click()
  await check(path)
  await p.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }))
  await shot("evolucion-escritorio")
  for (const id of ["observaciones", "patrones", "practica"]) await section(id, id + "-escritorio")
  phase("reflexión privada, guardado y exportación")
  await p
    .locator("#revision")
    .evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" }))
  const field = p.locator("#revision textarea")
  await field.fill("En el trabajo pude pedir tiempo para decidir.")
  await button("Una excepción").click()
  await expect(field).toHaveValue("")
  await field.fill("Con una amiga pude decir lo que necesitaba.")
  await section("revision", "revision-escritorio")
  await button("Guardar reflexión en el diario").click()
  await p.getByText("Revisión guardada en tu diario.").waitFor()
  await link("Ver mi diario").click()
  await p.waitForURL(/\/reflexion/)
  await p.locator("#momentos summary").filter({ hasText: "Revisión semanal" }).first().click()
  await expect(p.locator("#momentos details[open]")).toContainText("Con una amiga")
  const exportResponse = await p.request.get(base + "/api/account/export")
  assert.equal(exportResponse.status(), 200)
  const rows = (await exportResponse.json()).entrenamiento_emocional
  assert.equal(rows.length, 16)
  assert.ok(rows.some((r) => r.payload.note?.includes("Con una amiga")))
  assert.doesNotMatch(JSON.stringify(rows), /pude pedir tiempo para decidir|TEXTO-PRIVADO-BEA/)
  assert.equal((await ok(b.api.from("emotional_records").select("id"))).length, 1)
  phase("acceso gratuito, revisión sin doble conteo y borrado reflejado")
  await ok(
    admin
      .from("profiles")
      .update({ access_status: "pending", has_lifetime_access: false })
      .eq("id", a.id)
  )
  await link("Comparar mis semanas →").click()
  await p.waitForURL(base + path + "#patrones")
  await check(path)
  await expect(p.locator("#patrones")).toHaveCount(1)
  await expect(p.locator("#patrones")).toContainText("2 de 3 registros con contexto")
  const remove = rows.find((r) => r.payload.mood === "Miedo")
  assert.equal(
    (await ok(a.api.from("emotional_records").delete().eq("id", remove.id).select("id"))).length,
    1
  )
  await p.reload()
  await expect(p.locator("#patrones")).toHaveCount(1)
  await expect(p.locator("#patrones")).not.toContainText("2 de 3 registros con contexto")
  await expect(p.locator("#patrones a[href*='itinerario']")).toHaveCount(0)
  await check(path)
}

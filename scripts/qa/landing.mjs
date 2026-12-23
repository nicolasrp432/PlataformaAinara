import { chromium, expect } from "@playwright/test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"

const baseURL = process.env.MITRA_BASE_URL || "http://localhost:47227"
const at = (path) => new URL("../../" + path, import.meta.url)
const chapters = JSON.parse(readFileSync(at("app/_landing/vsl-chapters.json"), "utf8"))
const cues = readFileSync(at("public/videos/vsl.vtt"), "utf8").match(/-->/g).length
// PLAYWRIGHT_EXECUTABLE: para usar otro Chromium. Tiene que traer H.264.
const browser = await chromium.launch(
  process.env.PLAYWRIGHT_EXECUTABLE
    ? { executablePath: process.env.PLAYWRIGHT_EXECUTABLE }
    : { channel: "chrome" }
)
try {
  for (const width of [390, 1440, 320, 768, 1024]) {
    const page = await browser.newPage({
      baseURL,
      viewport: { width, height: width < 500 ? 844 : 960 },
      reducedMotion: "reduce",
    })
    page.setDefaultTimeout(7500)
    const errors = []
    let streams = 0
    page.on("pageerror", (e) => errors.push(e.name))
    page.on("request", (r) => {
      if (new URL(r.url()).pathname.endsWith(".mp4")) streams++
    })
    await page.route("https://*.supabase.co/**", (route) => {
      const host = new URL(route.request().url()).hostname
      if (host.endsWith(".supabase.co") && host !== "ofrhvanbsefnshxbjesb.supabase.co") {
        errors.push("Supabase ajeno al ensayo")
        return route.abort()
      }
      return route.continue()
    })
    await page.goto("/")
    await page.evaluate(() => document.fonts.ready)
    const cookieBtn = page.getByRole("region", { name: "Aviso de cookies" }).getByRole("button").last()
    if (await cookieBtn.isVisible().catch(() => false)) {
      await cookieBtn.click()
    }
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Entiende lo que sientes")
    if (process.env.MITRA_CAPTURES)
      await page.screenshot({ path: process.env.MITRA_CAPTURES + "/portada-" + width + ".png" })
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
    assert.equal(streams, 0)
    console.log("Portada", width)

    // VSL: reproducción, subtítulos, capítulos y texto
    const trigger = page.getByRole("button", { name: /Ver cómo funciona Mitra/ })
    await trigger.focus()
    await page.keyboard.press("Enter")
    const video = page.locator("video").first()
    await expect(video).toBeVisible()
    await expect
      .poll(() => video.evaluate((v) => v.currentTime), { timeout: 10000 })
      .toBeGreaterThan(0.1)
    assert.equal(await video.evaluate((v) => Math.floor(v.duration)), 93)
    await video.evaluate((v) => {
      v.currentTime = 50
      v.textTracks[0].mode = "showing"
    })
    await expect.poll(() => video.evaluate((v) => v.textTracks[0].cues?.length)).toBe(cues)
    await page.getByRole("button", { name: chapters[4].title, exact: true }).click()
    await expect.poll(() => video.evaluate((v) => v.currentTime)).toBeGreaterThanOrEqual(chapters[4].start)
    await video.evaluate((v) => v.pause())
    console.log("Reproducción VSL correcta", width)

    await page.getByText("Leer lo que dice el vídeo").click()
    await expect(page.getByText(chapters[7].text)).toBeVisible()

    // Entrar y crear cuenta, a un toque desde la primera pantalla
    const signup = page.locator("main").getByRole("link", { name: "Crear cuenta gratis" }).first()
    await expect(signup).toHaveAttribute("href", "/register")
    await expect(page.locator("header").getByRole("link", { name: "Entrar", exact: true }).first()).toBeVisible()
    await signup.click()
    await page.waitForURL("**/register")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Crea tu cuenta")
    const submit = page.getByRole("button", { name: "Crear cuenta gratis" })
    await submit.click() // si algo lo tapara, el clic no llegaría
    for (const text of ["Escribe tu nombre.", "Escribe tu email.", "Escribe tu contraseña."])
      await expect(page.getByText(text)).toBeVisible()
    await expect(page.getByLabel("Nombre")).toBeFocused()
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
    await page.getByRole("link", { name: "Ya tengo cuenta" }).click()
    await page.waitForURL("**/login")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hola de nuevo")
    await page.goto("/")

    // Interactive emotional rehearsal (#practica)
    const practice = page.locator("#practica")
    for (const [i, phrase] of ["Déjame", "Gracias", "diez minutos"].entries()) {
      await practice.getByRole("button").nth(i).click()
      await expect(practice.locator("blockquote")).toContainText(phrase)
    }

    // Un vídeo por herramienta (#dentro)
    const tools = page.locator("#dentro")
    await expect(tools.getByRole("tab")).toHaveCount(7)
    for (const tab of await tools.getByRole("tab").all()) {
      await tab.click()
      await expect(tab).toHaveAttribute("aria-selected", "true")
      await expect(tools.getByRole("tabpanel").getByRole("button", { name: /Reproducir/ })).toBeVisible()
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
    }

    // Pricing matrix (#precios) + FAQ (#preguntas)
    await expect(page.locator("#precios article")).toHaveCount(3)
    const secondFaq = page.locator("#preguntas button").nth(1)
    await secondFaq.click()
    await expect(secondFaq).toHaveAttribute("aria-expanded", "true")

    if (width === 390) {
      const manifest = await (await page.request.get("/manifest.webmanifest")).json()
      assert.equal(manifest.icons.length, 3)
      for (const { src, sizes } of manifest.icons) {
        const res = await page.request.get(src)
        const buf = await res.body()
        assert.equal(res.headers()["content-type"], "image/png")
        assert.equal(buf.readUInt32BE(16) + "x" + buf.readUInt32BE(20), sizes)
      }
      for (const path of [
        "/favicon.ico",
        await page.locator('link[rel="apple-touch-icon"]').first().getAttribute("href"),
      ]) {
        assert((await page.request.get(path)).ok())
      }
      assert.equal((await page.request.get("/api/cron/daily-phrase")).status(), 401)
    }
    assert.deepEqual(errors, [])
    console.log("OK", width, "VSL, accesibilidad, registro, ejercicio, herramientas, precios y FAQ")
    await page.context().close()
  }
} finally {
  await browser.close()
}

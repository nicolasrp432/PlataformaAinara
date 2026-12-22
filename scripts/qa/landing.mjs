import { chromium, expect } from "@playwright/test"
import assert from "node:assert/strict"

const baseURL = process.env.MITRA_BASE_URL || "http://localhost:47227"
const browser = await chromium.launch({ channel: "chrome" })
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
      if (r.url().endsWith("/recorrido.mp4")) streams++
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

    // Inline VSL playback + Spanish captions + 6-chapter scrubber + transcript
    const trigger = page.getByRole("button", { name: /Ver cómo funciona Mitra/ })
    await trigger.focus()
    await page.keyboard.press("Enter")
    const video = page.locator("video").first()
    await expect(video).toBeVisible()
    await expect
      .poll(() => video.evaluate((v) => v.currentTime), { timeout: 10000 })
      .toBeGreaterThan(0.1)
    assert.equal(await video.evaluate((v) => Math.round(v.duration)), 42)
    await video.evaluate((v) => {
      v.currentTime = 31
      v.textTracks[0].mode = "showing"
    })
    await expect.poll(() => video.evaluate((v) => v.textTracks[0].cues?.length)).toBe(6)
    await video.evaluate((v) => v.pause())
    console.log("Reproducción VSL correcta", width)

    await page.getByText("Leer el recorrido completo").click()
    await expect(page.getByText("¿Qué se repite?", { exact: true }).first()).toBeVisible()

    // Registration sheet + focus return
    const primaryCta = page
      .locator("main")
      .getByRole("button", { name: /Empezar gratis/ })
      .first()
    await primaryCta.click()
    await expect(page.getByRole("dialog")).toContainText("Crea tu cuenta")
    await expect
      .poll(() => page.getByRole("dialog").evaluate((d) => d.contains(document.activeElement)))
      .toBe(true)
    await page.keyboard.press("Escape")
    await expect(page.getByRole("dialog")).toHaveCount(0)
    await expect(primaryCta).toBeFocused()

    // Interactive emotional rehearsal (#practica)
    const practice = page.locator("#practica")
    for (const [i, phrase] of ["Déjame", "Gracias", "diez minutos"].entries()) {
      await practice.getByRole("button").nth(i).click()
      await expect(practice.locator("blockquote")).toContainText(phrase)
    }

    // Interactive platform workspace (#dentro)
    await page.getByText("Explorar por dentro").click()
    for (const tab of await page.locator("#dentro").getByRole("tab").all()) {
      await tab.click()
      await expect(tab).toHaveAttribute("aria-selected", "true")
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

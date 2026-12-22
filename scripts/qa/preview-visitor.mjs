import { chromium, expect } from "@playwright/test"
import assert from "node:assert/strict"

const base = new URL("http://localhost:47224")
const project = "https://ofrhvanbsefnshxbjesb.supabase.co"
const browser = await chromium.launch()
try {
  for (const width of [390, 1440]) {
    const page = await browser.newPage({
      viewport: { width, height: width === 390 ? 844 : 900 },
      locale: "es-ES",
      isMobile: width === 390,
      hasTouch: width === 390,
    })
    page.setDefaultTimeout(9000)
    const errors = []
    page.on("pageerror", e => errors.push(e.name))
    page.on("response", r => {
      if (r.url().startsWith(base.origin + "/") && r.status() >= 500) errors.push(r.status())
    })
    await page.route("**/*", route => {
      const url = new URL(route.request().url())
      if (url.hostname.endsWith(".supabase.co") && url.origin !== project) {
        errors.push("Supabase ajeno al ensayo")
        return route.abort()
      }
      return route.continue()
    })
    async function check(path) {
      await page.waitForLoadState("load")
      await page.evaluate(() => document.fonts.ready)
      assert.equal(new URL(page.url()).origin, base.origin)
      assert.equal(new URL(page.url()).pathname, path)
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, path)
      await expect(page.locator("body")).not.toContainText(/Application error|This page could not be found|Internal Server Error/)
      assert.deepEqual(errors, [], path)
      console.log(width, path, "OK")
    }
    async function visit(path, expected = path) {
      const response = await page.goto(new URL(path, base).href)
      assert.equal(response.status(), 200, path)
      if (path === "/") assert(response.headers().link?.includes(project), "Revisar el proyecto de Preview")
      await check(expected)
    }
    await visit("/")
    for (const path of ["/terms", "/privacy", "/legal", "/cookies", "/forgot-password", "/auth/error"]) await visit(path)
    await visit("/dashboard", "/login")
    assert.equal(new URL(page.url()).searchParams.get("redirect"), "/dashboard")
    await page.locator("#email").fill("correo-invalido")
    await page.locator("#password").fill("prueba-ficticia")
    await page.locator("form button[type=submit]").click()
    await expect(page.locator("#email:invalid")).toHaveCount(1)
    await page.locator('a[href^="/register"]').first().click()
    await page.waitForURL(u => u.pathname === "/register")
    await check("/register")
    await expect(page.locator("#confirmPassword")).toBeVisible()
    await visit("/admin", "/login")
    await visit("/messages", "/login")
    await visit("/profile/settings", "/login")
    await page.context().close()
  }
} finally {
  await browser.close()
}

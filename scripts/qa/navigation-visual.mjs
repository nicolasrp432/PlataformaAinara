import { expect } from "@playwright/test"
import { join } from "node:path"

// Run against a signed-in disposable account in an isolated browser context.
export async function inspectNavigation(p, base, dir) {
  for (const width of [320, 390, 768, 1440]) {
    const mobile = width < 768
    await p.setViewportSize({ width, height: mobile ? 844 : 900 })
    await p.goto(base + "/dashboard")
    const nav = p.getByRole("navigation", { name: "Navegación principal", exact: true })
    await expect(nav.getByRole("link")).toHaveCount(4)
    await expect(nav.locator('[aria-current="page"]')).toHaveText("Hoy")
    const button = nav.getByRole("button", { name: "Explorar" })
    const panel = p.getByRole("dialog", { name: "Explorar" })
    await button.click()
    await expect(panel).toBeVisible()
    await expect(panel.locator('a[href="/rueda-de-la-vida"]')).toHaveCount(1)
    await expect(panel.locator('a[href="/taberna"]')).toHaveCount(1)
    await expect(panel.locator('a[href="/mi-mapa"]')).toHaveCount(1)
    await expect(panel.locator('a[href="/logout"]')).toHaveCount(1)
    await expect.poll(() => panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
    await expect
      .poll(() =>
        panel.evaluate((el) =>
          Math.round(
            Math.abs(el.getBoundingClientRect().left) +
              Math.abs(el.getBoundingClientRect().bottom - innerHeight),
          ),
        ),
      )
      .toBe(0)
    await p.screenshot({
      path: join(dir, "menu-" + width + ".jpeg"),
      quality: 90,
      animations: "disabled",
    })
    await p.keyboard.press("Escape")
    await expect(panel).toHaveCount(0)
    await expect(button).toBeFocused()
    await button.click()
    await panel.locator('a[href="/mi-mapa"]').click()
    await p.waitForURL(base + "/mi-mapa")
    await expect(panel).toHaveCount(0)
    await expect(button).toHaveClass(/mitra-current/)
    await nav.locator('a[href="/dashboard"]').click()
    await p.waitForURL(base + "/dashboard")
    await p.getByRole("button", { name: "Miedo", exact: true }).click()
    const detail = p.getByLabel("O usa tu propia palabra")
    await detail.pressSequentially("Inquietud por el viaje")
    await expect(detail).toHaveValue("Inquietud por el viaje")
    if (!mobile) {
      await p.getByRole("button", { name: "Colapsar menú" }).click()
      await expect(nav.getByRole("link", { name: "Entrenador" })).toBeVisible()
      await p.keyboard.press("Control+k")
      await expect(p.getByRole("dialog", { name: "Buscar exploradores" })).toBeVisible()
      await p.keyboard.press("Escape")
      await p.getByRole("button", { name: "Expandir menú" }).click()
    }
    console.log("OK · navegación y matiz", width)
  }
}

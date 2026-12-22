import { expect } from "@playwright/test"

// Read-only checks. The caller supplies an authenticated admin page and synthetic
// fixtures already published from the classroom and the community.
export async function inspectModeration(page, base, { author, community, lesson, privateNote }) {
  const view = async (filters) => {
    await page.goto(base + "/admin/comments?" + new URLSearchParams(filters))
    await expect(page.getByRole("heading", { name: "Comentarios", exact: true })).toBeVisible()
    await expect(page.locator("main")).not.toContainText(privateNote)
    await expect(page.locator("main")).not.toContainText("No se pudo consultar la bandeja")
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
  const post = page.getByText(community, { exact: true })
  const comment = page.getByText(lesson, { exact: true })
  await view({})
  await expect(post).toBeVisible()
  await expect(comment).toBeVisible()
  await expect(page.locator("main time").first()).toContainText("UTC")
  await view({ field: "author", q: author, origin: "community" })
  await expect(post).toBeVisible()
  await expect(comment).toHaveCount(0)
  await expect(page.getByRole("button", { name: "Eliminar comentario de " + author })).toBeVisible()
  await expect(page.getByRole("navigation", { name: "Comentarios", exact: true })).toHaveText("1 resultado")
  await view({ field: "content", q: lesson, origin: "lessons" })
  await expect(comment).toBeVisible()
  await expect(post).toHaveCount(0)
  await view({ field: "author", q: "SinCoincidenciasMitraQA" })
  await expect(page.getByText("No se encontraron comentarios")).toBeVisible()
  await expect(comment).toHaveCount(0)
  await expect(post).toHaveCount(0)
}

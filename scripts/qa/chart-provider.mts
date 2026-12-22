/** Integration probe. No account, no database, no stored inputs. Only the fictitious example below. */
import { chromium } from "@playwright/test"
import { natalChartMessageSchema } from "../../lib/validations/natal-chart.ts"
import { pathToFileURL } from "node:url"

const provider = "https://carta-natal-sand.vercel.app"
const origin = "http://localhost:47226"
export const chartOrigins = new Set([
  provider,
  "https://nominatim.openstreetmap.org",
  "https://timeapi.io",
])

export async function exampleBirth(frame: import("@playwright/test").FrameLocator) {
  await frame.locator("#birth-name").fill("Ejemplo Mitra")
  await frame.locator("#birth-date").fill("1996-05-12")
  await frame.locator("#birth-time").fill("08:30")
  await frame.locator("#birth-city").fill("Madrid")
  await frame
    .getByRole("option")
    .filter({ hasText: /Madrid/i })
    .first()
    .click()
  await frame.locator("#submit-chart").click()
  await frame
    .getByRole("button", { name: /guardar en mi perfil/i })
    .first()
    .click({ timeout: 26000 })
}
async function run() {
  const browser = await chromium.launch()
  try {
    const p = await browser.newPage({ locale: "es-ES", timezoneId: "Europe/Madrid" })
    p.setDefaultTimeout(15500)
    const codes: string[] = []
    p.on("response", (r) => {
      const url = new URL(r.url())
      if (["fetch", "xhr", "document"].includes(r.request().resourceType()))
        codes.push(url.hostname + " " + url.pathname + " " + r.status())
    })
    await p.route("**/*", (route) => {
      const url = new URL(route.request().url())
      if (url.origin === origin && url.pathname === "/") {
        return route.fulfill({
          contentType: "text/html",
          body: `<iframe src="${provider}/?embedded=true&origin=${encodeURIComponent(origin)}" style="width:100%;height:100vh"></iframe><script>window.addEventListener("message",e=>{if(e.origin==="${provider}"&&e.source===document.querySelector("iframe").contentWindow&&e.data?.type==="natal-chart-calculated")document.body.dataset.result=JSON.stringify(e.data)})</script>`,
        })
      }
      return chartOrigins.has(url.origin) ? route.continue() : route.abort()
    })
    try {
      await p.goto(origin)
      await exampleBirth(p.frameLocator("iframe"))
      await p.locator("body[data-result]").waitFor({ state: "attached", timeout: 6000 })
      const payload = await p.locator("body").getAttribute("data-result")
      const parsed = natalChartMessageSchema.safeParse(JSON.parse(payload ?? "null"))
      if (!parsed.success) {
        console.error(
          "Contrato incompatible",
          parsed.error.issues.map((i) => [i.path, i.code]).slice(0, 5)
        )
        process.exitCode = 1
      } else {
        const data = parsed.data.data
        console.log(
          "Contrato válido",
          data.planets.length,
          data.houses.length,
          data.aspects.length,
          data.subject.timezone
        )
      }
    } catch (e) {
      console.log("Interrupción", String(e).split("\n").slice(0, 3).join(" ").slice(0, 175))
      const f = p.frames().find((frame) => frame.url().startsWith(provider))
      if (f)
        console.log(
          "Estado del formulario",
          (await f.locator("body").innerText({ timeout: 2000 })).slice(-260)
        )
      process.exitCode = 1
    } finally {
      console.log(codes.slice(-10))
    }
  } finally {
    await browser.close()
  }
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) await run()

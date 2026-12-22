// Run with node tests/onboarding-ui.cjs. The dialog, styles and tour are real.
// Routing, completion and browser storage stay in memory, with no network.
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const esbuild = require("esbuild")
const { chromium, expect } = require("@playwright/test")

const root = path.resolve(__dirname, "..")
const fixture = `
import React from "react"
import {createRoot} from "react-dom/client"
import {PlatformOnboardingGate} from "@/components/onboarding/platform-onboarding-gate"
import {PLATFORM_TOUR_OPEN_EVENT, DEFAULT_WELCOME_MESSAGE} from "@/lib/onboarding"
const app = createRoot(document.querySelector("main"))
window.guide = () => window.dispatchEvent(new CustomEvent(PLATFORM_TOUR_OPEN_EVENT))
window.show = ({query="",fresh=true,paid=false,name="Alba",route="/dashboard"}={}) => {
  window.query=query
  window.route=route
  window.destination=null
  window.instance=(window.instance||0)+1
  app.render(<PlatformOnboardingGate key={window.instance} userId="user-1" firstName={name}
    welcomeMessage={DEFAULT_WELCOME_MESSAGE} shouldAutoStart={fresh} hasFullAccess={paid}/>)
}
`
async function run() {
  const bundle = await esbuild.build({
    stdin: { contents: fixture, loader: "tsx", resolveDir: root },
    bundle: true,
    write: false,
    platform: "browser",
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: [
      {
        name: "offline",
        setup(build) {
          const mocks = {
            "next/navigation": `
        const router={push:href=>window.destination=href}
        export const useRouter=()=>router
        export const usePathname=()=>window.route
        export const useSearchParams=()=>new URLSearchParams(window.query)`,
            "next/dynamic": `import React from "react"; export default loader=>React.lazy(()=>loader().then(v=>({default:v})))`,
            "next/image": `import React from "react";export default function Image({src,alt,width,height,className}){return React.createElement("img",{src:window.assets[src],alt,width,height,className})}`,
            "@/app/(platform)/onboarding-actions": `export async function completePlatformTourAction(...args){window.completed.push(args);return {success:true}}`,
          }
          build.onResolve(
            {
              filter:
                /^(next\/(navigation|image|dynamic)|@\/app\/\(platform\)\/onboarding-actions)$/,
            },
            ({ path }) => ({ path, namespace: "mock" })
          )
          build.onLoad({ filter: /.*/, namespace: "mock" }, ({ path }) => ({
            contents: mocks[path],
            resolveDir: root,
          }))
        },
      },
    ],
  })
  const file = path.join(root, "app/globals.css")
  const { css } = await require("postcss")([require("@tailwindcss/postcss")()]).process(
    fs.readFileSync(file, "utf8"),
    { from: file }
  )
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ offline: true, reducedMotion: "reduce" })
    const errors = []
    page.on("pageerror", (error) => errors.push(error.message))
    page.setDefaultTimeout(4500)
    await page.setContent('<!doctype html><html lang="es"><body><main></main></body></html>')
    await page.addStyleTag({ content: css })
    await page.evaluate(
      (assets) => {
        window.assets = assets
        window.completed = []
        window.saved = {}
        Object.defineProperty(window, "localStorage", {
          value: { getItem: (k) => window.saved[k], setItem: (k, v) => (window.saved[k] = v) },
        })
      },
      Object.fromEntries(
        [8, 9, 11].map((id) => {
          const src = "/mitra/" + id + ".webp"
          return [
            src,
            "data:image/webp;base64," +
              fs.readFileSync(path.join(root, "public", src)).toString("base64"),
          ]
        })
      )
    )
    await page.addScriptTag({ content: bundle.outputFiles[0].text })
    const show = (args) => page.evaluate((args) => window.show(args), args)
    const button = (name) => page.getByRole("button", { name, exact: true })
    const dialog = page.getByRole("dialog")
    const first = page.getByRole("radio", { name: "Conocerme mejor" })
    const start = button("Empezar mi recorrido")
    const check = async () => {
      await expect(dialog).toBeVisible()
      assert.equal(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth), true)
      const box = await dialog.boundingBox()
      const view = page.viewportSize()
      assert.ok(
        box.x >= -1 &&
          box.x + box.width <= view.width + 1 &&
          box.y >= -1 &&
          box.y + box.height <= view.height + 1
      )
    }
    await page.setViewportSize({ width: 320, height: 568 })
    await show()
    await first.waitFor()
    await check()
    await expect(start).toBeDisabled()
    await first.focus()
    await page.keyboard.press("Space")
    await page.keyboard.press("ArrowRight")
    await expect(page.getByRole("radio", { name: "Revisar mi Rueda de la Vida" })).toBeChecked()
    await expect(page.getByRole("status")).toContainText("ocho áreas")
    await check()
    await start.click()
    await expect(dialog).toHaveCount(0)
    assert.equal(await page.evaluate(() => window.destination), "/acompanamiento?inicio=equilibrio")
    assert.deepEqual(await page.evaluate(() => window.completed), [[]])
    const values = await page.evaluate(() => window.saved)
    assert.deepEqual(Object.keys(values), ["mitra:platform-tour:v2:user-1"])
    assert.ok(Number.isFinite(Date.parse(Object.values(values)[0])))
    await show()
    await page.waitForTimeout(500)
    await expect(dialog).toHaveCount(0)
    for (const [name, key] of [
      ["Conocerme mejor", "conocer"],
      ["Practicar una habilidad", "practicar"],
      ["Registrar cómo me siento", "registrar"],
    ]) {
      await show({ query: "bienvenida=1", fresh: false })
      await first.waitFor()
      await expect(start).toBeDisabled()
      await page.getByRole("radio", { name, exact: true }).check()
      await start.click()
      await expect(dialog).toHaveCount(0)
      assert.equal(await page.evaluate(() => window.destination), "/acompanamiento?inicio=" + key)
    }
    await show({ query: "bienvenida=1", fresh: false })
    await button("Ver guía de Mitra").click()
    await button("Siguiente").waitFor()
    await check()
    await button("Siguiente").focus()
    await page.keyboard.press("Tab")
    await expect(button("Cerrar recorrido guiado")).toBeFocused()
    await page.keyboard.press("Shift+Tab")
    await expect(button("Siguiente")).toBeFocused()
    await button("Inicio").click()
    await first.waitFor()
    await button("Ahora no").click()
    await expect(dialog).toHaveCount(0)
    await page.evaluate(() => window.guide())
    await button("Siguiente").waitFor()
    await page.getByRole("tab", { name: /Elige una prioridad/ }).click()
    await expect(
      page.getByRole("heading", { name: "Elige una prioridad para esta semana" })
    ).toBeVisible()
    await check()
    await button("Siguiente").click()
    await expect(page.getByText("Acceso completo", { exact: true })).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(dialog).toHaveCount(0)
    await page.setViewportSize({ width: 1440, height: 900 })
    await show({ query: "tour=1", fresh: false, paid: true })
    await button("Siguiente").waitFor()
    await page.getByRole("tab").last().click()
    await expect(page.getByText("Acceso completo", { exact: true })).toHaveCount(0)
    await button("Finalizar").click()
    await page.getByText("Preparar mi semana").waitFor()
    await check()
    await page.getByText("Preparar mi semana").click()
    await expect(dialog).toHaveCount(0)
    assert.equal(await page.evaluate(() => window.destination), "/acompanamiento")
    assert.deepEqual(await page.evaluate(() => window.completed), [[]])
    await show({ query: "bienvenida=1", fresh: false, name: "N".repeat(75) })
    await first.waitFor()
    await check()
    await page.keyboard.press("Escape")
    await expect(dialog).toHaveCount(0)
    await page.evaluate(() => (window.saved = {}))
    await show({ route: "/learn/course/lesson" })
    await page.waitForTimeout(500)
    await expect(dialog).toHaveCount(0)
    await show()
    await button("Ahora no").click()
    assert.deepEqual(await page.evaluate(() => window.completed), [[], []])
    assert.deepEqual(errors, [])
    console.log(
      "Bienvenida · 4 recorridos, omisión, guía, planes, teclado, persistencia y vistas 320 / 1440 OK"
    )
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})

// Local React component checks. No sockets, Supabase calls or real Stripe sessions.
const assert = require("node:assert/strict")
const fs = require("node:fs/promises")
const path = require("node:path")
const esbuild = require("esbuild")
const { chromium, expect } = require("@playwright/test")
const root = path.resolve(__dirname, "../..")

async function main() {
  const bundle = await esbuild.build({
    stdin: {
      resolveDir: root, loader: "tsx",
      contents: `
        import {createRoot} from "react-dom/client"
        import {BillingClient} from "@/app/(billing)/billing/billing-client"
        import {MentorHero} from "@/components/mentorship/mentor-hero"
        import {MentorshipWorkspace} from "@/components/mentorship/mentorship-workspace"
        import {MentorSettings} from "@/app/(admin)/admin/mentorship/settings"
        const root = createRoot(document.querySelector("#root"))
        const slots = [{startsAt:"2028-04-04T08:00:00Z",date:"2028-04-04",label:"10:00"}]
        const mentor = {id:"mentor",name:"Ainara",session_price:150,session_duration_minutes:60,timezone:"Europe/Madrid"}
        window.calls = []
        window.fetch = async (path,options) => {
          window.calls.push({path,body:JSON.parse(options.body ?? "{}")})
          if (path.includes("slots")) return Response.json({slots,timezone:mentor.timezone})
          if (path.includes("/request")) return Response.json({success:true})
          return Response.json({error:"Error simulado"},{status:503})
        }
        window.show = (view,props) => root.render(view === "billing"
          ? <BillingClient key={JSON.stringify(props)} from="/taberna" reason="access" {...props}/>
          : view === "admin"
            ? <MentorshipWorkspace admin data={{sessions:[],requests:[]}}
                settings={<MentorSettings mentors={[]} staff={[]}/>} />
            : <MentorHero key={view} mentor={view === "request" ? {...mentor,id:"default-mentor"} : mentor}
                nextSlot={view === "request" ? undefined : slots[0].startsAt} includedInMembership={view === "included"} />)
      `,
    },
    write: false, bundle: true, platform: "browser", jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: [{
      name: "test-boundaries",
      setup(build) {
        build.onResolve({ filter: /^(next\/(navigation|link|image)|.*mentorship\/actions|\.\/actions)$/ },
          args => ({ namespace: "mock", path: args.path }))
        build.onLoad({ filter: /.*/, namespace: "mock" }, args => ({
          resolveDir: root, loader: "tsx",
          contents: args.path === "next/link"
            ? 'export default function Link({href,...props}){return <a href={href.pathname||href} {...props}/>}'
            : args.path === "next/image" ? 'export default function Image(){return null}'
              : 'export function useRouter(){return {refresh(){}}};export const saveMentor=()=>({}), updateMentorshipSession=saveMentor, updateMentorshipRequest=saveMentor, closeMentorship=saveMentor',
        }))
      },
    }],
  })
  const from = path.join(root, "app/globals.css")
  const { css } = await require("postcss")([require("@tailwindcss/postcss")({ base: root })])
    .process(await fs.readFile(from, "utf8"), { from })
  const browser = await chromium.launch({ headless: true })
  try {
    for (const width of [320, 390, 768, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 800 } })
      page.setDefaultTimeout(4000)
      const errors = []
      page.on("pageerror", error => errors.push(error.message))
      await page.route("**/*", route => route.abort())
      await page.setContent('<!DOCTYPE html><html lang="es"><meta charset="utf-8"><body class="bg-background"><div id="root"></div></body></html>')
      await page.addStyleTag({ content: css })
      await page.addScriptTag({ content: bundle.outputFiles[0].text })
      const show = (view, props = {}) => page.evaluate(([view, props]) => window.show(view, props), [view, props])
      const button = name => page.getByRole("button", { name })
      const checkWidth = async () => {
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth))
        assert.deepEqual(await page.locator("button:visible").evaluateAll(buttons =>
          buttons.filter(b => b.scrollWidth > b.clientWidth + 1).map(b => b.textContent)), [])
      }
      await show("billing")
      await expect(page.getByRole("heading", { name: /Comunidad/ })).toBeVisible()
      await expect(button("Comprar acceso permanente")).toBeVisible()
      assert.equal(await page.evaluate(() => window.calls.length), 0)
      await checkWidth()
      await button("Suscribirme al mes").click()
      await expect(page.getByRole("alert")).toBeVisible()
      assert.deepEqual(await page.evaluate(() => window.calls[0].body), { plan: "membership", from: "/taberna" })
      await show("billing", { checkout: "pending" })
      await expect(page.getByRole("status")).toContainText("confirmando tu pago")
      await expect(button("Suscribirme al mes")).toHaveCount(0)
      await show("billing", { included: true })
      await expect(page.getByText("Acompañamiento incluido")).toBeVisible()
      await expect(button("Suscribirme al mes")).toHaveCount(0)
      await expect(button("Gestionar suscripción y pagos")).toHaveCount(0)
      await expect(page.getByRole("link", { name: "Volver a Comunidad" })).toHaveAttribute("href", "/taberna")
      await checkWidth()
      await show("billing", { hasLifetimeAccess: true, subscription: { status: "active" } })
      await button("Gestionar suscripción y pagos").click()
      assert.equal(await page.evaluate(() => window.calls.at(-1).path), "/api/checkout/portal")
      await checkWidth()
      await show("request")
      await button("Solicitar sesión").click()
      await page.getByRole("textbox").fill("Quiero organizar mi tiempo.")
      await button("Enviar solicitud").click()
      await expect(page.getByRole("status")).toContainText("Solicitud recibida")
      await button("Entendido").click()
      await expect(page.getByRole("dialog")).toHaveCount(0)
      for (const view of ["paid", "included"]) {
        await show(view)
        await button("Elegir día y hora").click()
        await button(/1 horario/).click()
        await button("10:00").click()
        await checkWidth()
        await button(view === "paid" ? /Continuar al pago/ : /Confirmar sesión incluida/).click()
        await expect(page.getByRole("alert")).toContainText("Error simulado")
        const body = await page.evaluate(() => window.calls.at(-1).body)
        assert.equal(body.expectedPrice, view === "paid" ? 150 : 0)
        assert.equal(body.expectedDuration, 60)
        await page.keyboard.press("Escape")
        await expect(page.getByRole("dialog")).toHaveCount(0)
      }
      await show("admin")
      await page.getByRole("tab", { name: "Disponibilidad" }).click()
      await button("Nueva agenda").click()
      await button("Añadir franja").click()
      await checkWidth()
      await page.getByRole("tab", { name: /Solicitudes/ }).click()
      await page.getByRole("tab", { name: "Disponibilidad" }).click()
      await expect(page.getByLabel("Inicio de la franja 1")).toHaveValue("09:00")
      assert.deepEqual(errors, [])
      await page.close()
      console.log("Billing and mentoring UI checked at", width)
    }
  } finally {
    await browser.close()
  }
}
main().catch(error => { console.error(error); process.exitCode = 1 })

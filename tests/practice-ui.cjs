// node tests/practice-ui.cjs — real components and CSS, in-memory actions, no network.
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const esbuild = require("esbuild")
const { chromium, expect } = require("@playwright/test")

const root = path.resolve(__dirname, "..")
const fixture = `
import {createRoot} from "react-dom/client"
import {PracticeSession} from "@/components/practice/practice-session"
import {PracticeHistory} from "@/components/practice/practice-history"
import {QuestGarden} from "@/components/practice/garden"
const app = createRoot(document.querySelector("main"))
window.saved = []
window.records = []
window.show = (view) => app.render(view === "quest" ? <QuestGarden progress={window.totals}/> :
  ["seguimiento","jardin"].includes(view) ?
  <PracticeHistory key={view} owner="self" view={view} records={window.records} progress={window.totals}
    focus={window.reviewFocus} asOf="2026-03-10T12:00:00Z"/> :
  <PracticeSession key={view} owner="self" type={view} challenge={window.challenge} />)
`

async function run() {
  const bundle = await esbuild.build({
    stdin: { contents: fixture, loader: "tsx", resolveDir: root },
    write: false, bundle: true, platform: "browser", jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: [{
      name: "test-boundaries",
      setup(build) {
        const mocks = {
          "next/navigation": 'export function useRouter(){return {refresh(){}}}',
          "next/link": 'import React from "react"; export default function Link({prefetch,...p}){return React.createElement("a",p)}',
          "next/image": 'import React from "react"; export default function Image({fill,src,...p}){return React.createElement("img",{...p,style:fill?{position:"absolute",inset:0,width:"100%",height:"100%"}:{},src:window.assets[src]})}',
          "@/lib/emotional/actions": `
            export async function saveEmotionalRecord(...args){
              if(window.offline) throw Error("offline")
              window.saved.push(args)
              return {record:{id:"saved"}}
            }
            export async function deleteEmotionalRecord(...args){window.deleted=args;return {}}
          `,
        }
        build.onResolve({ filter: /^(next\/(link|image|navigation)|@\/lib\/emotional\/actions)$/ },
          ({path}) => ({path, namespace:"mock"}))
        build.onLoad({filter:/.*/,namespace:"mock"}, ({path}) => ({contents:mocks[path], resolveDir:root}))
      },
    }],
  })
  const file = path.join(root,"app/globals.css")
  const { css } = await require("postcss")([require("@tailwindcss/postcss")()])
    .process(fs.readFileSync(file,"utf8"), {from:file})
  const browser = await chromium.launch({headless:true})
  try {
    const page = await browser.newPage({offline:true})
    const errors = []
    page.on("pageerror", e => errors.push(e.message))
    page.setDefaultTimeout(4000)
    await page.setContent('<html lang="es"><body><main class="mx-auto max-w-5xl space-y-5 p-4 text-[#193f38] [overflow-wrap:anywhere]"></main></body></html>')
    await page.addStyleTag({content:css})
    await page.evaluate(assets => { window.assets = assets }, Object.fromEntries(
      [0,1,9,10,11,"colinas"].map(id => {
        const src = "/mitra/" + id + ".webp"
        return [src,"data:image/webp;base64,"+fs.readFileSync(path.join(root,"public",src)).toString("base64")]
      })))
    await page.addScriptTag({content:bundle.outputFiles[0].text})
    const click = name => page.getByRole("button",{name,exact:true}).click()
    const show = name => page.evaluate(view => window.show(view),name)
    const widthCheck = async () => assert.ok(await page.evaluate(() =>
      document.documentElement.scrollWidth <= document.documentElement.clientWidth))
    for (const width of [320,1280]) {
      await page.setViewportSize({width,height:800})
      await page.evaluate(() => {window.saved=[]; window.challenge=false; window.reviewFocus=undefined; window.totals=null})
      for (const type of ["tiempo","apoyo"]) {
        await show(type)
        await click("Ensayar mi frase")
        await page.getByRole("textbox").fill("x".repeat(450))
        await click("Simular una réplica")
        await widthCheck()
        await page.getByRole("button",{pressed:false}).first().click()
        await expect(page.getByRole("status")).not.toBeEmpty()
        await click("Cerrar la práctica")
        await click("Sí")
        if (type === "apoyo") await page.getByLabel("Guardar también mi frase de ensayo").check()
        await page.evaluate(() => {window.offline=true})
        await click("Guardar mi intención")
        await expect(page.getByRole("alert")).toBeVisible()
        await page.evaluate(() => {window.offline=false})
        await click("Guardar mi intención")
        await expect(page.getByText("Tu intención está guardada")).toBeVisible()
        await widthCheck()
      }
      await show("pausa")
      await click("Siguiente paso")
      await click("Siguiente paso")
      await click("Cerrar la práctica")
      await page.getByLabel(/Preguntarme cómo me fue/).uncheck()
      await click("Guardar mi intención")
      await expect(page.getByText("Tu intención está guardada")).toBeVisible()
      await show("celebrar")
      await click("Cerrar la práctica")
      await expect(page.getByText("Cómo me voy")).toBeVisible()
      const calls = await page.evaluate(() => window.saved)
      assert.equal(calls.length,3)
      assert.equal(calls[0][2].phrase,undefined)
      assert.equal(calls[1][2].phrase.length,450)
      assert.equal(calls[2][2].followup,false)
      await page.evaluate(() => {
        window.records = window.saved.map(([user_id,kind,payload],i) =>
          ({id:"attempt-"+i,user_id,kind,payload,created_at:"2026-03-08T12:00:00Z",updated_at:"v1"}))
        window.records.push({...window.records[0], user_id:"other",payload:{type:"tiempo",intention:"another account"}})
      })
      await show("jardin")
      await expect(page.getByText("Lo que estás cultivando")).toBeVisible()
      await expect(page.getByText(/No pudimos consultar los totales/)).toBeVisible()
      const plant = page.getByRole("article",{name:"Poner límites"})
      await expect(plant.getByRole("link",{name:"Ir a Círculos"})).toHaveAttribute("href","/taberna?habilidad=tiempo")
      await expect(plant.getByRole("link",{name:"Ver itinerario"})).toHaveAttribute("href","/itinerario?habilidad=tiempo")
      await expect(plant.getByRole("link",{name:"Probar reto"})).toHaveAttribute("href","/practicar?tipo=tiempo&reto=1")
      await expect(plant.getByRole("link",{name:"Revisar esta práctica"})).toHaveAttribute("href","/practicar?tipo=seguimiento&habilidad=tiempo")
      await expect(page.locator("details")).toHaveCount(3)
      assert.equal(await page.getByText("another account").count(),0)
      await widthCheck()
      await page.locator("summary").first().click()
      await click("Eliminar ensayo")
      await click("Cancelar")
      assert.equal(await page.evaluate(() => window.deleted),undefined)
      await show("seguimiento")
      await expect(page.getByText("¿Pudiste probarlo?")).toBeVisible()
      await expect(page.locator("details")).toHaveCount(2)
      await click("Pude probarlo")
      await click("Me ayudó")
      await click("Anotar cómo me fue")
      await click("Me costó")
      await widthCheck()
      await click("Anotar cómo me fue")
      await expect(page.getByText("Estás al día")).toBeVisible()
      const final = await page.evaluate(() => window.saved)
      assert.deepEqual(final[3][3],{id:"attempt-0",updated_at:"v1"})
      assert.equal(final[3][2].feedback,"Me ayudó")
      assert.equal(final[4][2].feedback,undefined)
      assert.equal(final[4][2].review,"Me costó")
      await page.evaluate(() => {
        window.totals = [{skill:"tiempo",attempts:88,tried:32,reviewed:42,practice_days:15}]
        window.challenge=true
      })
      await show("jardin")
      await expect(plant.getByText("88 ensayos · 32 intentos reales")).toBeVisible()
      await expect(plant.getByText("En flor")).toBeVisible()
      await show("quest")
      await expect(page.getByText("Tu jardín de habilidades")).toBeVisible()
      await expect(page.getByText(/42 revisiones/)).toBeVisible()
      await expect(page.getByText("Raíces")).toBeVisible()
      await widthCheck()
      await show("celebrar")
      await expect(page.getByText("Reto opcional")).toBeVisible()
      await click("Cerrar la práctica")
      await expect(page.getByRole("textbox")).toHaveValue(/^Antes de dormir/)
      await click("Guardar mi intención")
      await expect(page.getByText(/Reto preparado/)).toBeVisible()
      assert.equal(await page.evaluate(()=>window.saved.at(-1)[2].challenge),true)
      await page.evaluate(()=>{window.reviewFocus="apoyo"})
      await show("seguimiento")
      await expect(page.getByRole("heading",{name:"Pedir que me escuchen"})).toBeVisible()
      assert.deepEqual(errors,[])
      console.log("Academia privada OK",width)
    }
  } finally { await browser.close() }
}
run().catch(error => { console.error(error); process.exitCode = 1 })

// Isolated UI test. All requests are intercepted in Playwright. No user data or remote accounts.
const assert = require("node:assert/strict")
const path = require("node:path")
const fs = require("node:fs")
const { chromium, expect } = require("@playwright/test")
const root = path.resolve(__dirname, "../..")
const fixture = `
import React from "react"
import {createRoot} from "react-dom/client"
import {Toaster} from "sonner"
import {UserStoreProvider} from "@/lib/store/user-store"
import {TabernaFeed} from "@/app/(platform)/taberna/taberna-feed"
import {MessagesThread} from "@/app/(platform)/messages/[conversationId]/messages-thread"
import {ConversationsInbox} from "@/app/(platform)/messages/conversations-inbox"
const name = location.pathname === "/taberna" ? "feed" : location.search.slice(1)
window.skill = new URLSearchParams(location.search).get("habilidad") ?? undefined
window.pages = []
window.owner = name === "second" ? "b" : "a"
const peer = {id: owner === "a" ? "b" : "a", full_name:"Ada",avatar_url:null}
window.row = n => ({id:"post-"+n,skill:window.skill,content:"Pregunta "+n,support_kind:"listen",profiles:peer,category:"question",likes_count:0,created_at:new Date().toISOString()})
window.sent = []
window.posts = []
window.reports = []
window.receipts = []
window.incoming = []
const inbox = <ConversationsInbox currentUserId={owner} initialConversations={[]} initialMore={false} initialFailed={false} />
const thread = <MessagesThread conversationId="chat" currentUserId={owner} canViewProfile={true} otherUser={peer} initialMessages={[]} />
const feed = <TabernaFeed circlesReady skillsReady skill={window.skill} initialFollows={JSON.parse(sessionStorage.getItem("test-follows") || "[]")} currentUser={{id:owner,full_name:"Ana",avatarUrl:null}} initialReflections={[row(1)]} initialCursor={{id:1}} />
createRoot(document.getElementById("root")).render(<UserStoreProvider>
<main className={name==="feed" ? "p-4 max-w-3xl mx-auto" : "messaging-workspace overflow-hidden"}>{name==="feed" ? feed : name==="inbox" ? inbox : thread}</main>
<Toaster position="top-center" duration={900}/></UserStoreProvider>)
`
const boundaries = `
import React from "react"
export default function Link({children,prefetch,...p}){return React.createElement("a",p,children)}
export function useRouter(){return {refresh(){},push(){}}}
export function useNotifications(){return {refresh:noop}}
const noop=()=>{}
export function createClient(){
  return {removeChannel(){},channel(){
    return {on(event,filter,fn){if(filter.table==="messages") window.receive=fn;return this},
      subscribe(fn){fn?.("SUBSCRIBED");return this}, track(){},send(){}}
  }}
}
export async function listConversationsAction(id,q,offset){
  if(window.fail) throw new Error()
  const items = Array.from({length:34},(_,n)=>({conversationId:"chat"+n,otherUser:{id:"peer"+n,full_name:"Ada "+n},unreadCount:n}))
  const matches = items.filter(item=>item.otherUser.full_name.includes(q))
  return {conversations:matches.slice(offset,offset+30),more:matches.length>offset+30}
}
export async function sendMessageAction(conversation_id,form){
  const message = {conversation_id,body:form.get("body"),id:form.get("id"),created_at:new Date().toISOString(),sender_id:form.get("owner")}
  window.sent.push(message)
  if(window.fail)throw new Error()
  window.receive({new:message})
  return {message}
}
export async function getLatestMessagesAction(){return {messages:window.incoming}}
export async function markConversationReadAction(id,date){window.receipts.push(date);return {success:true}}
export async function getOlderMessagesAction(){return {messages:[]}}
export async function startConversationAction(){}
export async function resonarReflection(){return {count:1}}
export async function readFollowedCircles(){ return { skills: [] } }
export async function setCircleFollow({skill,owner,follow}){
  if(window.fail || owner !== window.owner) return {error:"No se guardó la preferencia"}
  sessionStorage.setItem("test-follows", JSON.stringify(follow ? [skill] : []))
  return {following:follow}
}
export async function readCommunityPage({before,parent,skill,category}){
  window.pages.push({before,parent,skill,category})
  if(parent)return {items:[{...row(100),skill:null,parent_id:parent}],next:null}
  const index = before?.id ?? 0
  return {items:Array.from({length:20},(_,i)=>row(index+i+1)),next:index<40?{id:index+20}:null}
}
export async function createReflection(form){
  if(window.fail)throw new Error()
  window.posts.push(Object.fromEntries(form))
  return {inserted:{id:"saved"+window.posts.length,created_at:new Date().toISOString()}}
}
export async function reportReflection(data){
  if(window.fail) return {error:"Aviso no enviado"}
  window.reports.push(data)
  return {success:true}
}
`
;(async () => {
  const bundle = await require("esbuild").build({
    stdin:{contents: fixture,loader:"tsx",resolveDir:root}, platform:"browser", bundle:true, write:false,
    define:{"process.env.NODE_ENV":'"production"'}, jsx:"automatic",
    plugins: [{name:"isolated",setup(build){
      build.onResolve({filter: /\/actions$|^next\/(navigation|link)$|supabase\/client$|notifications-provider$/},()=>({path:"mock",namespace:"isolated"}))
      build.onLoad({filter:/.*/,namespace:"isolated"},()=>({contents:boundaries,resolveDir:root}))
    }}],
  })
  const from = path.join(root,"app/globals.css")
  const {css} = await require("postcss")([require("@tailwindcss/postcss")()]).process(fs.readFileSync(from,"utf8"),{from})
  const browser = await chromium.launch()
  try {
    const context = await browser.newContext({viewport:{width:320,height:680}})
    const errors = []
    const origin = "https://mitra.test/"
    await context.route("**/*",route => {
      const url = route.request().url()
      if (!url.startsWith(origin)) return route.abort()
      if (url.endsWith("app.js")) return route.fulfill({contentType:"text/javascript",body:bundle.outputFiles[0].text})
      if (url.endsWith("app.css")) return route.fulfill({contentType:"text/css",body:css})
      return route.fulfill({contentType:"text/html",body:'<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/app.css"><div id="root"></div><script src="/app.js"></script>'})
    })
    const page = await context.newPage()
    page.setDefaultTimeout(4500)
    page.on("pageerror",error=>errors.push(error.message))
    const button = name => page.getByRole("button",{name,exact:true})
    const fits = async () => assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth))
    await page.goto(origin+"?feed")
    await page.evaluate(() => {
      sessionStorage.setItem("mitra:journal:b:share", JSON.stringify({content:"Copia de otra cuenta"}))
      sessionStorage.setItem("mitra:journal:a:share", JSON.stringify({content:"Copia para revisar"}))
    })
    await page.reload()
    const editor = page.getByLabel("Tu publicación en la comunidad")
    await expect(button("Abrir borrador")).toBeVisible()
    await expect(editor).toHaveValue("")
    await button("Abrir borrador").click()
    await expect(editor).toHaveValue("Copia para revisar")
    await editor.fill("Una frase que practiqué")
    await button("Práctica").click()
    await button("Busco ideas").click()
    await button("Revisar publicación").click()
    const dialog = page.getByRole("dialog")
    await expect(dialog).toContainText("Toda la comunidad con acceso")
    await expect(dialog).toContainText("Ana")
    await expect(dialog).toContainText("Una frase que practiqué")
    await expect(dialog).toContainText("Busco ideas")
    await fits()
    await button("Seguir editando").click()
    assert.deepEqual(await page.evaluate(()=>window.posts),[])
    await expect(editor).toHaveValue("Una frase que practiqué")
    await button("Revisar publicación").click()
    await button("Publicar en Círculos").click()
    await expect(editor).toHaveValue("")
    assert.deepEqual(await page.evaluate(()=>window.posts),[{
      category:"practice",owner:"a",audience:"community",support_kind:"ideas",content:"Una frase que practiqué",
    }])
    await page.reload()
    await expect(button("Abrir borrador")).toHaveCount(0)
    await button("Responder").click()
    await expect(page.getByText(/Ha pedido escucha/)).toBeVisible()
    await page.getByLabel("Tu respuesta a Ada").fill("Borrador de respuesta")
    await button("Cancelar").click()
    await button("Continuar respuesta").click()
    await expect(page.getByLabel("Tu respuesta a Ada")).toHaveValue("Borrador de respuesta")
    await page.evaluate(()=>window.fail=true)
    await button("Revisar respuesta").click()
    await expect(dialog).toContainText("En respuesta a Ada")
    await button("Publicar respuesta").click()
    await expect(page.getByText(/No se pudo confirmar/)).toBeVisible()
    await expect(page.getByLabel("Tu respuesta a Ada")).toHaveValue("Borrador de respuesta")
    await page.evaluate(()=>window.fail=false)
    await button("Revisar respuesta").click()
    await button("Publicar respuesta").click()
    await expect(page.getByText("Borrador de respuesta",{exact:true})).toHaveCount(1)
    await button("Ver respuestas").click()
    await expect(page.getByText("Pregunta 100")).toBeVisible()
    await fits()
    await button("Reportar respuesta de Ada o silenciar").click()
    await expect(button("Enviar aviso")).toBeDisabled()
    await page.getByLabel("Información personal expuesta").check()
    await page.evaluate(()=>window.fail=true)
    await button("Enviar aviso").click()
    await expect(dialog.getByRole("alert")).toBeVisible()
    await page.evaluate(()=>window.fail=false)
    await button("Enviar aviso").click()
    await expect(dialog).toHaveCount(0)
    assert.deepEqual(await page.evaluate(()=>window.reports),[{reflectionId:"post-100",owner:"a",reason:"privacy"}])
    await button("Reportar publicación de Ada o silenciar").click()
    await button("Silenciar en esta página").click()
    await expect(page.getByText("Pregunta 1",{exact:true})).toHaveCount(0)
    await button("Volver a mostrar a quienes silenciaste (1)").click()
    await expect(page.getByText("Pregunta 1",{exact:true})).toBeVisible()
    assert.equal(await page.evaluate(()=>window.reports.length),1)
    await page.getByRole("button",{name:/Filtrar por Preguntas/}).click()
    await button("Más publicaciones").click()
    await button("Más publicaciones").click()
    await expect(page.getByText("Pregunta 60",{exact:true})).toBeVisible()
    const nav = page.getByRole("navigation", {name:"Círculos por habilidad"})
    const link = name => nav.getByRole("link", {name, exact:true})
    for (const [skill, label] of [["tiempo","Poner límites"],["pausa","Hacer una pausa"],["celebrar","Reconocer la alegría"],["apoyo","Buscar compañía"]]) {
      await expect(link(label)).toHaveAttribute("href", "/taberna?habilidad="+skill)
    }
    await page.evaluate(() => sessionStorage.setItem("mitra:journal:a:share", JSON.stringify({content:"Copia entre temas"})))
    await page.reload()
    await expect(button("Abrir borrador")).toBeVisible()
    await link("Buscar compañía").click()
    await button("Abrir borrador").click()
    await expect(editor).toHaveValue("Copia entre temas")
    page.once("dialog", dialog => dialog.dismiss())
    await link("Poner límites").click()
    await expect(editor).toHaveValue("Copia entre temas")
    await editor.fill("")
    await expect(link("Buscar compañía")).toHaveAttribute("aria-current","page")
    await expect(editor).toHaveAttribute("placeholder", /Me cuesta pedir compañía/)
    await page.evaluate(()=>window.fail=true)
    await button("Seguir círculo").click()
    await expect(page.getByText("No se guardó la preferencia")).toBeVisible()
    await page.evaluate(()=>window.fail=false)
    await button("Seguir círculo").click()
    await expect(button("Dejar de seguir")).toBeVisible()
    await page.reload()
    await expect(button("Dejar de seguir")).toBeVisible()
    await expect(nav.getByRole("link").nth(1)).toHaveText("Buscar compañía")
    await fits()
    await editor.fill("Una frase para pedir compañía")
    await button("Revisar publicación").click()
    await expect(dialog).toContainText("Buscar compañía")
    await expect(dialog).toContainText("Toda la comunidad con acceso")
    await button("Publicar en Círculos").click()
    await expect(page.getByText("Una frase para pedir compañía",{exact:true})).toHaveCount(1)
    assert.equal(await page.evaluate(()=>window.posts[0].skill),"apoyo")
    await button("Ver respuestas").last().click()
    await expect(page.getByText("Pregunta 100")).toBeVisible()
    assert.equal(await page.evaluate(()=>window.pages.at(-1).skill),undefined)
    await page.getByRole("button",{name:/Filtrar por Preguntas/}).click()
    await button("Más publicaciones").click()
    assert.deepEqual(await page.evaluate(()=>window.pages.at(-1)),{skill:"apoyo",category:"question",parent:undefined,before:{id:20}})
    await expect(page.getByText("Pregunta 40",{exact:true})).toBeVisible()
    await button("Dejar de seguir").click()
    await expect(button("Seguir círculo")).toBeVisible()
    await page.reload()
    await expect(button("Seguir círculo")).toBeVisible()
    await link("Toda la comunidad").click()
    await expect(link("Toda la comunidad")).toHaveAttribute("aria-current","page")
    await expect(button("Seguir círculo")).toHaveCount(0)
    await page.goto(origin+"?inbox")
    await button("Más conversaciones").click()
    await expect(page.getByText("Ada 33",{exact:true})).toBeVisible()
    await page.getByLabel("Buscar conversaciones").fill("Ada 31")
    await expect(page.getByRole("link")).toHaveCount(1)
    await fits()
    await page.goto(origin+"?thread")
    const field = page.getByLabel("Escribe un mensaje")
    await field.fill("Texto privado")
    await page.reload()
    await expect(field).toHaveValue("Texto privado")
    await page.evaluate(()=>window.fail=true)
    await button("Enviar mensaje privado").click()
    await expect(field).toHaveValue("Texto privado")
    await expect(page.getByRole("alert")).toBeVisible()
    await page.evaluate(()=>window.fail=false)
    await button("Reintentar envío").click()
    await expect(page.getByText("Texto privado",{exact:true})).toHaveCount(1)
    const sent = await page.evaluate(()=>window.sent)
    assert.equal(sent[0].id,sent[1].id)
    const other = await context.newPage()
    other.on("pageerror",error=>errors.push(error.message))
    await other.goto(origin+"?second")
    await other.evaluate(message=>{
      Object.defineProperty(document,"visibilityState",{configurable:true,value:"hidden"})
      window.incoming=[message]
      window.receive({new:message})
    },sent[1])
    await expect(other.getByText("Texto privado",{exact:true})).toHaveCount(1)
    assert.equal(await other.evaluate(()=>window.receipts.length),0)
    await other.evaluate(()=>{
      Object.defineProperty(document,"visibilityState",{configurable:true,value:"visible"})
      document.dispatchEvent(new Event("visibilitychange"))
      window.dispatchEvent(new Event("online"))
    })
    await expect.poll(()=>other.evaluate(()=>window.receipts.length)).toBe(1)
    await expect(other.getByText("Texto privado",{exact:true})).toHaveCount(1)
    await fits()
    assert.deepEqual(errors,[])
    console.log("Community and messaging UI passed: skill filters, follows, scoped draft, audience preview, support choice, report retry, mute, reply recovery, pagination, private drafts, retry, duplicate events, visibility, reconnect and 320px layout.")
  } finally { await browser.close() }
})().catch(error=>{console.error(error);process.exitCode=1})

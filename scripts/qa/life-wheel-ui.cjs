// Exercise the actual client with isolated persistence: no remote accounts or data.
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const assert = require("node:assert/strict");
const esbuild = require("esbuild");
const { chromium, expect } = require("@playwright/test");
const root = path.resolve(__dirname, "../..");
const dir = path.join(root, ".next", `qa-wheel-${process.pid}`);
fs.mkdirSync(dir, { recursive: true });
const fixture = `
import React from 'react';import {createRoot} from 'react-dom/client';import {Toaster} from 'sonner';
import {UserStoreProvider} from '@/lib/store/user-store';
import {EntryEditor} from '@/app/(platform)/reflexion/entry-editor';
import {LifeWheelClient} from '@/app/(platform)/rueda-de-la-vida/wheel-client';
const scores={health:3,relationships:6,family:7,work:4,money:5,growth:6,leisure:2,environment:7};
const baseline={id:'first',scores,focus:'health',intention:'Salir a caminar tres días.',created_at:'2025-01-01T12:00:00Z'};
const recent={...baseline,id:'recent',scores:{...scores,health:7,work:3,leisure:5},created_at:'2026-10-09T12:00:00Z'};
const fresh=location.search.includes('new');
window.__saved=[];window.__fail=false;
const has = value => location.search.includes(value);
const entry = { mood:"en_calma", content:"Mi nota personal", updated_at:"2026-10-10T12:00:00Z" };
createRoot(document.getElementById('root')).render(<UserStoreProvider><main className="mx-auto max-w-6xl p-5 sm:p-8">
  {has("journal") ?
    <EntryEditor userId={has("other")?"other":"own"} date={has("tomorrow")?"2026-10-11":"2026-10-10"} isToday entry={has("saved")?entry:null} canShare={!has("free")}/> :
    <LifeWheelClient userId="own" entries={fresh?[]:[recent]} baseline={fresh?null:baseline} unavailable={has("unavailable")}/>}
  <Toaster/>
</main></UserStoreProvider>);
`;
(async () => {
  let browser, server;
  try {
    await esbuild.build({
      stdin: { contents: fixture, loader: "tsx", resolveDir: root },
      outfile: path.join(dir, "app.js"),
      bundle: true,
      platform: "browser",
      jsx: "automatic",
      define: { "process.env.NODE_ENV": '"production"', "process.env": "{}" },
      plugins: [
        {
          name: "isolated-boundaries",
          setup(build) {
            build.onResolve({ filter: /^\.\/actions$/ }, (args) =>
              args.importer.includes("/rueda-de-la-vida/") || args.importer.includes("/reflexion/")
                ? { path: args.path, namespace: "mock-action" }
                : undefined,
            );
            build.onLoad({ filter: /.*/, namespace: "mock-action" }, () => ({
              contents: `
              export async function upsertDailyReflection(data){if(window.__fail)throw Error('offline');window.__saved.push(Object.fromEntries(data));return {success:true}}
              export async function deleteDailyReflection(){return {success:true}}
              export async function saveLifeWheel(input){if(window.__fail)throw Error('offline');window.__saved.push(input);return {entry:{...input,id:'new',created_at:'2026-10-10T12:00:00Z'}}}`,
            }));
            build.onResolve({ filter: /next\/(link|image|navigation)$/ }, (args) => ({
              path: args.path,
              namespace: "mock-next",
            }));
            build.onLoad({ filter: /.*/, namespace: "mock-next" }, (args) => ({
              contents: args.path.endsWith("navigation")
                ? `export function useRouter(){return {refresh(){},push(url){window.__nav=url}}}`
                : args.path.endsWith("link")
                ? `import React from 'react';export default function Link({children,...p}){return React.createElement('a',p,children)}`
                : `import React from 'react';export default function Image({fill,priority,...p}){return React.createElement('img',p)}`,
              resolveDir: root,
            }));
          },
        },
      ],
    });
    const cssPath = path.join(root, "app/globals.css");
    const { css } = await require("postcss")([require("@tailwindcss/postcss")()])
      .process(fs.readFileSync(cssPath,"utf8"), {from:cssPath});
    server = http.createServer((req, res) => {
      if (req.url === "/app.js") {
        res.setHeader("Content-Type", "text/javascript");
        res.end(fs.readFileSync(path.join(dir, "app.js")));
      } else if (req.url === "/style.css") {
        res.setHeader("Content-Type", "text/css");
        res.end(css);
      } else {
        res.setHeader("Content-Type", "text/html");
        res.end(
          '<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/style.css"><body class="bg-background text-foreground"><div id="root"></div><script src="/app.js"></script></body></html>',
        );
      }
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const url = `http://127.0.0.1:${server.address().port}`;
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({
      viewport: { width: 1440, height: 1000 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(5000);
    const button = name => page.getByRole("button", { name, exact: true });
    const checkWidth = async (width, height) => {
      await page.setViewportSize({ width, height });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(overflow <= 0, "Horizontal overflow at " + width + "px by " + overflow);
    };
    const progress = page.getByRole("progressbar", { name: "Áreas valoradas" });
    const history = page.getByRole("combobox", { name: "Abrir informe guardado" });
    const score = n => page.getByRole("group", { name: /Puntuación para/ })
      .getByRole("button", { name: String(n), exact: true });
    async function rateAreas(start = 0) {
      for (let i = start; i < 8; i++) {
        await expect(progress).toHaveAttribute("aria-valuenow", String(i));
        await expect(button("Siguiente área")).toBeDisabled();
        await expect(page.getByRole("slider")).toHaveCount(0);
        await score(5).click();
        await button(i < 7 ? "Siguiente área" : "Elegir mi foco").click();
      }
      await expect(progress).toHaveAttribute("aria-valuenow", "8");
      await expect(page.getByRole("heading", { name: "Tu foco esta semana" })).toBeFocused();
    }
    const intention = page.getByLabel("Un paso pequeño y posible", { exact: true });
    const save = button("Guardar rueda · +30 XP");
    await page.goto(url);
    await expect(page.getByRole("heading", { name: "Rueda de la vida", exact: true })).toBeVisible();
    // La rueda guardada es lo primero: se ve dibujada y sin formulario delante.
    await expect(page.locator("svg[role=img] desc").first()).toContainText("Salud y energía: 7");
    await expect(progress).toHaveCount(0);
    await expect(page.getByText(/de 3 a 7\. \+4 puntos/).first()).toBeAttached();
    await expect(page.getByText(/−1 punto/).first()).toBeAttached();
    await history.click();
    await page.getByRole("option", { name: /Inicio/ }).click();
    await expect(page.locator(".life-wheel-report-scores").getByText("3/10", {exact:true})).toBeVisible();
    await button("Volver a mi rueda").click();
    await button("Hacer otra rueda").click();
    await expect(button("Siguiente área")).toBeDisabled();
    await expect(page.getByText("Sin puntuar")).toBeVisible();
    await score(5).click();
    const input = page.getByRole("slider", { name: "Salud y energía" });
    await input.focus();
    await page.keyboard.press("ArrowRight");
    await expect(input).toHaveValue("6");
    await button("Siguiente área").click();
    await expect(page.getByRole("heading", { name: "Amor y vínculos" })).toBeFocused();
    await rateAreas(1);
    await expect(save).toBeDisabled();
    await intention.fill("Pasear veinte minutos los lunes y los miércoles.");
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({path: "/tmp/ainara-wheel-desktop.png", fullPage: true});
    await checkWidth(768, 1024);
    await checkWidth(390, 844);
    await page.screenshot({path: "/tmp/ainara-wheel-mobile.png", fullPage: true});
    await checkWidth(320,680);
    await page.evaluate(() => { window.__fail = true; });
    await save.click();
    await expect(page.getByText(/No se pudo conectar/)).toBeVisible();
    await expect(intention).toHaveValue("Pasear veinte minutos los lunes y los miércoles.");
    await page.evaluate(() => { window.__fail = false; });
    await save.click();
    await expect(button("Imprimir o guardar PDF")).toBeVisible();
    await checkWidth(320, 680);
    assert.equal(await page.evaluate(() => window.__saved[0].scores.health), 6);
    await button("Volver a mi rueda").click();
    await button("Hacer otra rueda").click();
    await expect(progress).toHaveAttribute("aria-valuenow", "0");
    await page.goto(url + "?new");
    await expect(history).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Crea tu primera rueda en dos minutos" })).toBeVisible();
    await button("Crear mi rueda").click();
    await expect(page.locator("svg[role=img] desc")).toContainText("Salud y energía: por valorar");
    await rateAreas();
    await intention.fill("Descansar sin pantalla el domingo.");
    await save.click();
    await button("Volver a mi rueda").click();
    await expect(history).toBeVisible();
    await page.goto(url + "?new&unavailable");
    await button("Crear mi rueda").click();
    await rateAreas();
    await button("Usar sugerencia").click();
    await expect(intention).not.toHaveValue("");
    await expect(save).toBeDisabled();

    const journal = url + "?journal";
    const priority = page.locator("#daily-priority");
    const note = page.getByLabel("Nota libre del diario");
    const journalSave = button("Guardar mi día · +25 XP");
    await page.goto(journal);
    await checkWidth(320,680);
    await button("Bien").click();
    await priority.fill("Dar un paseo.");
    await button("Nota libre").click();
    await expect(note).toHaveValue("Prioridad de hoy: Dar un paseo.");
    await button("Prioridades").click();
    await expect(priority).toHaveValue("Dar un paseo.");
    await page.goto(journal + "&other");
    await expect(priority).toHaveValue("");
    await page.goto(journal + "&tomorrow");
    await expect(priority).toHaveValue("");
    await page.goto(journal);
    await expect(priority).toHaveValue("Dar un paseo.");
    await expect(button("Bien")).toHaveAttribute("aria-pressed","true");
    await page.locator("#daily-note").fill("a".repeat(2000));
    await expect(journalSave).toBeDisabled();
    await expect(page.getByRole("alert")).toContainText("Acorta");
    await page.locator("#daily-note").fill("Otra frase");
    await page.evaluate(() => { window.__fail = true; });
    await journalSave.click();
    await expect(page.getByText(/No se pudo confirmar/)).toBeVisible();
    await page.reload();
    await expect(priority).toHaveValue("Dar un paseo.");
    await journalSave.click();
    await expect.poll(() => page.evaluate(() => window.__saved.length)).toBe(1);
    await expect.poll(() => page.evaluate(() => sessionStorage.length)).toBe(0);
    await page.goto(journal + "&saved");
    await button("Compartir en Comunidad").click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByLabel("Texto para Comunidad").fill("Solo esto.");
    await button("Llevar a Comunidad").click();
    await expect.poll(() => page.evaluate(() => window.__nav)).toBe("/taberna");
    assert.equal(await page.evaluate(() => JSON.parse(sessionStorage.getItem("mitra:journal:own:share")).content), "Solo esto.");
    await page.goto(journal + "&saved&free");
    await expect(button("Compartir en Comunidad")).toHaveCount(0);
    assert.deepEqual(errors, []);
    console.log("Wheel and journal UI passed: explicit ratings, keyboard, history, private draft recovery, sharing preview, failed saves and responsive layout.");
  } finally {
    await browser?.close();
    if (server) await new Promise((resolve) => server.close(resolve));
    fs.rmSync(dir, { recursive: true, force: true });
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

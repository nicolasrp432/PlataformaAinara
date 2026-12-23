// node scripts/video/producir.mjs <id> [--fotos t1,t2…|--hoja] : sin opciones produce vídeo, audio, subtítulos y portada.
import { createServer } from "node:http"
import { readFile, writeFile, mkdir, rm } from "node:fs/promises"
import { spawn, execFileSync } from "node:child_process"
import { extname, join } from "node:path"
import { createRequire } from "node:module"
import { fileURLToPath } from "node:url"
import { linea, vtt } from "./linea.mjs"
import { mezclar } from "./mezcla.mjs"
const { chromium } = createRequire(import.meta.url)("playwright")
const here = fileURLToPath(new URL("./", import.meta.url)), repo = join(here, "../..")
const [id, mode, arg] = process.argv.slice(2), FPS = 30, WORKERS = 4
const out = process.env.SALIDA || join(here, "salida"); await mkdir(out, { recursive: true })
const line = linea(id)
const mime = { ".js": "text/javascript", ".html": "text/html", ".css": "text/css", ".webp": "image/webp", ".woff2": "font/woff2", ".png": "image/png", ".jpg": "image/jpeg" }
const server = createServer(async (q, r) => {
  const p = decodeURIComponent(q.url.split("?")[0])
  try {
    if (p.startsWith("/linea/")) { r.setHeader("content-type", "application/json"); return r.end(JSON.stringify(linea(p.slice(7)))) }
    const f = p.startsWith("/public/") ? join(repo, p) : join(here, p === "/" ? "index.html" : p)
    if (!f.startsWith(repo)) throw 0
    r.setHeader("content-type", mime[extname(f)] || "application/octet-stream"); r.end(await readFile(f))
  } catch { r.statusCode = 404; r.end() }
}).listen(0)
const base = `http://localhost:${server.address().port}`
const open = async b => { const p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); await p.goto(`${base}/?id=${id}`); await p.waitForFunction(() => window.ready || window.failed, null, { timeout: 60000 }); const f = await p.evaluate(() => window.failed); if (f) throw new Error(f); return p }
const shot = async (p, t, o) => { await p.evaluate(t => window.film.seek(t), t); return p.screenshot({ type: "jpeg", quality: 94, ...o }) }

if (mode && mode !== "--sonido") {
  const b = await chromium.launch(), p = await open(b), dir = join(out, id + "-fotos"); await rm(dir, { recursive: true, force: true }); await mkdir(dir)
  const ts = mode === "--hoja" ? line.scenes.flatMap(s => [0.42, 0.93].map(k => [s.id, s.start + s.dur * k])) : arg.split(",").map(t => [t, +t])
  for (const [i, [n, t]] of ts.entries()) await writeFile(join(dir, `${String(i).padStart(3, "0")}-${n}-${t.toFixed(1)}.jpg`), await shot(p, t))
  await b.close()
} else {
  const t0 = Date.now(), N = Math.round(line.duration * FPS), per = Math.ceil(N / WORKERS), tmp = join(out, "." + id); await mkdir(tmp, { recursive: true })
  let sounds, plan, musica
  // --sonido: reutiliza la imagen ya producida y solo rehace la mezcla
  const segs = mode ? await (async () => { const b = await chromium.launch(), p = await open(b); [sounds, plan, musica] = await p.evaluate(() => [window.film.sounds, window.film.plan, window.film.musica]); await b.close(); return [...Array(WORKERS)].map((_, w) => join(tmp, `${w}.mp4`)) })() : await Promise.all([...Array(WORKERS)].map(async (_, w) => {
    const b = await chromium.launch(), p = await open(b), seg = join(tmp, `${w}.mp4`)
    if (!w) { sounds = await p.evaluate(() => window.film.sounds); plan = await p.evaluate(() => window.film.plan); musica = await p.evaluate(() => window.film.musica) }
    const ff = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-c:v", "mjpeg", "-r", FPS, "-i", "-", "-vf", "scale=1920:1080:in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", process.env.CRF || "23", "-maxrate", "5M", "-bufsize", "10M", "-g", 60, "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", seg], { stdio: ["pipe", "inherit", "inherit"] })
    for (let n = w * per; n < Math.min(N, (w + 1) * per); n++) if (!ff.stdin.write(await shot(p, n / FPS))) await new Promise(r => ff.stdin.once("drain", r))
    ff.stdin.end(); await new Promise((r, j) => ff.on("close", c => c ? j(new Error("ffmpeg " + c)) : r())); await b.close(); return seg
  }))
  await writeFile(join(tmp, "l.txt"), segs.map(s => `file '${s}'`).join("\n"))
  const wav = join(tmp, "mezcla.wav"); mezclar(line, sounds, wav, musica)
  const mp4 = join(out, id + ".mp4")
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", join(tmp, "l.txt"), "-i", wav, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", mp4])
  await writeFile(join(out, id + ".vtt"), vtt(line)); await writeFile(join(tmp, "plan.json"), JSON.stringify(plan, null, 1))
  console.log(id, line.duration.toFixed(1) + " s", ((Date.now() - t0) / 1000 | 0) + " s de render")
}
server.close()

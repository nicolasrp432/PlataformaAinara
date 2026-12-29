// Versión web de un vídeo ya producido y, con --subir, publicación en Cloudflare R2.
//   node publicar.mjs <id> …           comprime a salida/web/
//   node publicar.mjs --subir <id> …   además lo sube y comprueba que llegó igual
// MITRA_URL es la web en producción. VIDEO_UPLOAD_TOKEN es la misma contraseña que
// tiene el servidor; se omite si la red del entorno ya la añade a la petición.
import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync } from "node:fs"
import { fileURLToPath } from "node:url"

const out = process.env.SALIDA || fileURLToPath(new URL("./salida", import.meta.url))
const web = `${out}/web`
mkdirSync(web, { recursive: true })
const args = process.argv.slice(2)
const ids = args.filter((arg) => !arg.startsWith("--"))
const api = process.env.MITRA_URL && new URL("/api/upload", process.env.MITRA_URL)
const auth = process.env.VIDEO_UPLOAD_TOKEN ? { Authorization: `Bearer ${process.env.VIDEO_UPLOAD_TOKEN}` } : {}
const sha = (data) => createHash("sha256").update(data).digest("hex")

async function ask(url, init) {
  const response = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...auth } })
  const body = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(`${response.status} ${body.error || "sin detalle"}`)
  return body
}

async function upload(path, fileName) {
  const data = readFileSync(path)
  const ticket = await ask(api, { method: "POST", body: JSON.stringify({ fileName }) })
  const sent = await fetch(ticket.uploadUrl, { method: "PUT", body: data, headers: { "Content-Type": ticket.contentType } })
  if (!sent.ok) throw new Error(`${fileName}: Cloudflare respondió ${sent.status}`)
  const { url } = await ask(`${api}?file=${fileName}`)
  const back = await fetch(url)
  if (!back.ok || sha(Buffer.from(await back.arrayBuffer())) !== sha(data)) throw new Error(`${fileName}: lo guardado no coincide`)
  console.log(fileName, "publicado y comprobado")
}

if (args.includes("--subir") && !api) throw new Error("Falta MITRA_URL")
for (const id of ids) {
  const mp4 = `${web}/${id}.mp4`
  if (existsSync(`${out}/${id}.mp4`)) {
    // Las clases largas suben la compresión hasta caber en 48 MB: así van bien también con datos móviles.
    for (let crf = 27; ; crf += 2) {
      execFileSync("ffmpeg", ["-v", "error", "-y", "-i", `${out}/${id}.mp4`, "-c:v", "libx264", "-profile:v", "high", "-preset", "slow", "-crf", String(crf), "-g", "90", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", mp4], { stdio: "inherit" })
      if (statSync(mp4).size < 48e6) break
    }
    copyFileSync(`${out}/${id}.vtt`, `${web}/${id}.vtt`)
  } else if (!existsSync(mp4)) throw new Error(`${id}: no está en ${out} ni en ${web}`)
  console.log(id, (statSync(mp4).size / 1e6).toFixed(1) + " MB")
  if (args.includes("--subir")) for (const type of ["mp4", "vtt"]) await upload(`${web}/${id}.${type}`, `${id}.${type}`)
}

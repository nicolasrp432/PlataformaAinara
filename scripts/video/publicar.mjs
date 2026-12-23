// Versión web de un vídeo ya producido: node publicar.mjs <id> …
import { execFileSync } from "node:child_process"
import { copyFileSync, mkdirSync, statSync } from "node:fs"
import { fileURLToPath } from "node:url"
const out = process.env.SALIDA || fileURLToPath(new URL("./salida", import.meta.url))
const web = fileURLToPath(new URL("../../public/videos", import.meta.url)); mkdirSync(web, { recursive: true })
for (const id of process.argv.slice(2)) {
  const to = `${web}/${id}.mp4`
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", `${out}/${id}.mp4`, "-c:v", "libx264", "-profile:v", "high", "-preset", "slow", "-crf", "27", "-g", "90", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", to], { stdio: "inherit" })
  copyFileSync(`${out}/${id}.vtt`, `${web}/${id}.vtt`)
  console.log(id, (statSync(to).size / 1e6).toFixed(1) + " MB")
}

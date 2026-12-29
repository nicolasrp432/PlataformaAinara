// Vuelca capítulos del VSL y storyboards a la web y a la documentación. Uso: node scripts/video/exportar.mjs
// Las clases de pago (emocional-2 en adelante) no van en la lista: escribiría su guion completo en un repositorio público.
import { writeFileSync, readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { linea } from "./linea.mjs"
const at = p => fileURLToPath(new URL("../../" + p, import.meta.url))
const l = linea("vsl"), ch = []
for (const s of l.scenes) {
  if (s.chapter && ch.at(-1)?.title !== s.chapter) ch.push({ start: Math.floor(s.start), title: s.chapter, text: s.text })
  else ch.at(-1).text += " " + s.text
}
ch[0].start = 0
writeFileSync(at("app/_landing/vsl-chapters.json"), JSON.stringify(ch, null, 2) + "\n")
const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`
for (const id of ["vsl", "momentos", "diario", "rueda", "entrenador", "mapa", "comunidad", "academia", "conocerte-1", "emocional-1"]) {
  const g = JSON.parse(readFileSync(at(`scripts/video/guiones/${id}.json`))), t = linea(id), src = readFileSync(at(`scripts/video/escenas/${id}.js`), "utf8")
  const plan = Object.fromEntries([...src.matchAll(/(?:f\.scene|aire)\("([^"]+)", "((?:[^"\\]|\\.)*)"/g)].map(m => [m[1], m[2]]))
  const rows = t.scenes.map(s => `| ${clock(s.start)} | ${s.quien ? `**${s.quien}:** ` : ""}${s.text.replaceAll("|", "/")} | ${plan[s.id] || "Pregunta del ejercicio y un silencio real para pensar, con un círculo que marca el tiempo."} |`)
  writeFileSync(at(`docs/videos/${id}.md`), `# ${g.title}\n\nDuración: ${clock(t.duration)} · Dónde se ve: ${g.where || "—"}\n\n| Tiempo | Voz | Imagen, movimiento y sonido |\n| --- | --- | --- |\n${rows.join("\n")}\n${g.fuentes?.length ? `\n## Fuentes\n\n${g.fuentes.map(([n, u]) => `- [${n}](${u})`).join("\n")}\n` : ""}`)
}

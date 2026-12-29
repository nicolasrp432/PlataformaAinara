// Línea de tiempo: coloca cada escena según la voz real (transcripción por palabra).
import { readFileSync } from "node:fs"
const dir = new URL("./", import.meta.url)
const json = p => JSON.parse(readFileSync(new URL(p, dir), "utf8"))
export const TAIL = { vsl: 3.2, "conocerte-1": 3.4, "emocional-1": 3.6, "emocional-2": 3.6 }
const LEAD = 0.5

export function linea(id) {
  const g = json(`guiones/${id}.json`)
  if (g.scenes[0].voz) return tomas(id, g)
  const parts = [...new Set(g.scenes.map(s => s.part || 0))]
  let t = LEAD
  const scenes = [], cuts = []
  for (const part of parts) {
    const file = part ? `${id}${"abc"[part - 1]}` : id
    const words = json(`recursos/voz/${file}.json`)
    let i = 0
    const own = g.scenes.filter(s => (s.part || 0) === part)
    const need = own.reduce((n, s) => n + s.text.split(/\s+/).length, 0)
    if (need !== words.length) throw new Error(`${file}: ${need} palabras en el guion, ${words.length} en la voz`)
    own.forEach(s => {
      const n = s.text.split(/\s+/).length
      const ws = words.slice(i, i + n), prev = words[i - 1], next = words[i + n]
      i += n
      const a = prev ? Math.max((prev.end + ws[0].start) / 2, ws[0].start - 0.12) : Math.max(0, ws[0].start - 0.12)
      const b = next ? Math.max(ws.at(-1).end, Math.min((ws.at(-1).end + next.start) / 2 + 0.05, ws.at(-1).end + 0.3)) : ws.at(-1).end + 0.45
      const start = t, dur = b - a + (s.gap ?? 0.45)
      cuts.push({ file, a, b, at: start })
      scenes.push({ id: s.id, chapter: s.chapter, text: s.text, start, dur, words: ws.map(w => ({ w: w.text, s: start + w.start - a, e: start + w.end - a })) })
      t += dur
    })
  }
  const duration = Math.round((t + (TAIL[id] ?? 2.6)) * 30) / 30
  return { id, title: g.title, scenes, cuts, duration }
}

// Con diálogo: cada voz es una toma propia (`voz`) y las escenas las van alternando en el orden del guion.
// `repite` vuelve a usar la frase de otra escena; `nivel` ajusta a cuánto suena esa frase, en LUFS.
function tomas(id, g) {
  const n = s => s.text.split(/\s+/).length, takes = {}, hecho = {}, scenes = [], cuts = []
  for (const voz of new Set(g.scenes.map(s => s.voz))) {
    const words = json(`recursos/voz/${id}-${voz}.json`), need = g.scenes.reduce((k, s) => k + (s.voz === voz && !s.repite ? n(s) : 0), 0)
    if (need !== words.length) throw new Error(`${id}-${voz}: ${need} palabras en el guion, ${words.length} en la voz`)
    takes[voz] = { words, i: 0 }
  }
  let t = LEAD
  for (const s of g.scenes) {
    const k = takes[s.voz]
    if (!s.repite) {
      const ws = k.words.slice(k.i, k.i + n(s)), prev = k.words[k.i - 1], next = k.words[k.i + n(s)]; k.i += n(s)
      const a = Math.max(prev ? (prev.end + ws[0].start) / 2 : 0, ws[0].start - 0.12), z = ws.at(-1).end
      hecho[s.id] = { a, b: next ? Math.max(z, Math.min((z + next.start) / 2 + 0.05, z + 0.3)) : z + 0.45, ws }
    }
    const { a, b, ws } = hecho[s.repite || s.id], dur = b - a + (s.gap ?? 0.45)
    cuts.push({ file: `${id}-${s.voz}`, a, b, at: t, nivel: s.nivel ?? -16.5 })
    scenes.push({ id: s.id, chapter: s.chapter, quien: s.quien, text: s.text, start: t, dur, words: ws.map(w => ({ w: w.text, s: t + w.start - a, e: t + w.end - a })) })
    t += dur
  }
  return { id, title: g.title, scenes, cuts, duration: Math.round((t + (TAIL[id] ?? 2.6)) * 30) / 30 }
}

const stamp = t => { const m = Math.floor(t / 60), s = t - m * 60; return `${String(m).padStart(2, "0")}:${s.toFixed(3).padStart(6, "0")}` }
export function vtt(l) {
  const cues = []
  for (const s of l.scenes) {
    let line = [], quien = s.quien ? `${s.quien}: ` : ""
    const flush = () => { if (line.length) { cues.push([line[0].s, line.at(-1).e + 0.25, quien + line.map(w => w.w).join(" ")]); line = []; quien = "" } }
    for (const w of s.words) {
      line.push(w)
      const chars = line.map(x => x.w).join(" ").length
      if (/[.?!…]»?$/.test(w.w) || chars > 62 || (chars > 34 && /[,:;]$/.test(w.w))) flush()
    }
    flush()
  }
  return ["WEBVTT", "", ...cues.flatMap(([a, b, t], i) => [`${stamp(a)} --> ${stamp(Math.min(b, (cues[i + 1]?.[0] ?? 1e9) - 0.02))}`, t, ""])].join("\n")
}

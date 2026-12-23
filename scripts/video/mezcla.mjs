// Mezcla: voz al centro, música que se aparta cuando alguien habla y efectos normalizados uno a uno.
import { execFileSync, spawnSync } from "node:child_process"
import { rmSync, writeFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
const rec = p => fileURLToPath(new URL("./recursos/" + p, import.meta.url))
export const loud = f => { const m = [...spawnSync("ffmpeg", ["-hide_banner", "-i", f, "-af", "ebur128", "-f", "null", "-"]).stderr.toString().matchAll(/I:\s+(-?[\d.]+) LUFS/g)]; return m.length ? +m.at(-1)[1] : -30 }
const peak = f => +(spawnSync("ffmpeg", ["-hide_banner", "-i", f, "-af", "volumedetect", "-f", "null", "-"]).stderr.toString().match(/max_volume: (-?[\d.]+)/)?.[1] ?? 0)
const secs = f => +execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f])
// pico objetivo en dB de cada efecto con ganancia 1
const TARGET = { whoosh: -20, pop: -19, lapiz: -23, cuenco: -15, tetera: -17, pajaros: -26, hoguera: -24, lluvia: -27, mercado: -27 }
const LONG = new Set(["pajaros", "hoguera", "lluvia", "mercado"])
const MUSIC = { vsl: "vsl", "conocerte-1": "clase" }

const RATE = 48000
const ff = (args, opts = {}) => execFileSync("ffmpeg", ["-v", "error", "-y", ...args], { maxBuffer: 1 << 30, timeout: 240000, killSignal: "SIGKILL", ...opts })
// Cualquier audio, como muestras estéreo de 32 bits, con filtros lineales opcionales.
const pcm = (f, af = "anull") => { const b = ff(["-i", f, "-af", af, "-f", "f32le", "-ac", "2", "-ar", String(RATE), "-"]); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)) }
const db = x => 10 ** (x / 20)

// La suma se hace aquí, muestra a muestra: el amix de ffmpeg 6.1 a veces cerraba la mezcla
// antes de tiempo o no la cerraba nunca. ffmpeg solo decodifica, comprime y limita.
export function mezclar(line, sounds, out) {
  const D = line.duration, N = Math.round(D * RATE), tmp = n => `${out}.${n}.wav`, bus = () => new Float32Array(N * 2)
  const put = (to, from, at, { a = 0, b = Infinity, gain = 1, fin = 0.02, fout = 0.05 } = {}) => {
    const s0 = Math.round(a * RATE), n = Math.min(Math.round(b * RATE), from.length / 2) - s0, t0 = Math.round(at * RATE), i1 = fin * RATE, i2 = fout * RATE
    for (let i = 0; i < n && t0 + i < N; i++) { const g = gain * Math.min(1, i / i1, (n - i) / i2); to[(t0 + i) * 2] += from[(s0 + i) * 2] * g; to[(t0 + i) * 2 + 1] += from[(s0 + i) * 2 + 1] * g }
  }
  const wav = (b, n) => { writeFileSync(tmp(n) + ".raw", Buffer.from(b.buffer)); ff(["-f", "f32le", "-ac", "2", "-ar", String(RATE), "-i", tmp(n) + ".raw", "-c:a", "pcm_f32le", tmp(n)]); rmSync(tmp(n) + ".raw"); return tmp(n) }

  const crudo = bus(), src = {}
  for (const c of line.cuts) { const p = rec(`voz/${c.file}.mp3`); src[c.file] ??= { s: pcm(p, "highpass=f=75"), g: db(-16.5 - loud(p)) }; put(crudo, src[c.file].s, c.at, { a: c.a, b: c.b, gain: src[c.file].g }) }
  const voz = pcm(wav(crudo, "voz"), "acompressor=threshold=-20dB:ratio=2.2:attack=8:release=160:makeup=1.5")

  // La música se repite lo que haga falta y se aparta cuando alguien habla.
  const m = rec(`musica/${MUSIC[line.id] || "corto"}.mp3`), mus = pcm(m), gm = db(-22 - loud(m)), sum = bus()
  let env = 0; const up = Math.exp(-1 / (0.06 * RATE)), down = Math.exp(-1 / (0.65 * RATE))
  for (let i = 0; i < N; i++) {
    const v = Math.max(Math.abs(voz[i * 2] || 0), Math.abs(voz[i * 2 + 1] || 0)); env = v > env ? v + (env - v) * up : v + (env - v) * down
    const duck = env > 0.03 ? (env / 0.03) ** -0.8 : 1, t = i / RATE, g = gm * Math.max(duck, 0.22) * Math.min(1, t / 1.2, (D - t) / 3), j = (i * 2) % mus.length
    sum[i * 2] = (voz[i * 2] || 0) + mus[j] * g; sum[i * 2 + 1] = (voz[i * 2 + 1] || 0) + mus[j + 1] * g
  }
  const fx = {}
  for (const s of sounds) { const p = rec(`sfx/${s.name}.mp3`), long = LONG.has(s.name); fx[s.name] ??= { s: pcm(p), g: db(TARGET[s.name] - peak(p)) }; put(sum, fx[s.name].s, s.t, { gain: fx[s.name].g * (s.gain || 1), fin: long ? 1.2 : 0.002, fout: long ? 3 : 0.02 }) }

  const l = loud(wav(sum, "suma")), chain = `volume=${(-15.5 - l).toFixed(2)}dB,alimiter=limit=0.84:level=0`
  ff(["-i", tmp("suma"), "-af", chain, "-ar", String(RATE), "-t", String(D), out])
  if (Math.abs(secs(out) - D) > 0.1) throw new Error(`${line.id}: la mezcla dura ${secs(out)} s y no ${D}`)
  console.log(`${line.id}: ${loud(out)} LUFS, pico ${peak(out)} dB, ${secs(out)} s`)
  for (const n of ["voz", "suma"]) rmSync(tmp(n), { force: true })
}

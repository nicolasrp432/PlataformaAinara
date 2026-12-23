// Motor de animación: cada fotograma es una función pura del tiempo (seek), así el render es exacto.
export const W = 1920, H = 1080
export const C = { cream: "#FBF7EC", paper: "#F4EFE2", gold: "#F5CF5B", forest: "#1B4D3E", ink: "#17302B", deep: "#0E2823", coral: "#E8765C", lav: "#B9A4E0", teal: "#7FB3A6", blue: "#7FA6D8" }
export const E = {
  lin: p => p, out: p => 1 - (1 - p) ** 3, soft: p => 1 - (1 - p) ** 5, io: p => p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2, sine: p => 0.5 - Math.cos(Math.PI * p) / 2,
  back: p => 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2,
}
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const norm = w => w.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "")
const rnd = seed => { let s = seed; return () => ((s = Math.imul(s ^ (s >>> 15), 1 | s) + 0x6d2b79f5 | 0) >>> 0) / 4294967296 }
export const lerp = (a, b, p) => a + (b - a) * p

export class Film {
  constructor(root, line) {
    this.root = root; this.line = line; this.sounds = []; this.scenes = []; this.plan = []; this.musica = []; this.cine = []
    this.canvas = document.createElement("canvas"); this.canvas.width = W; this.canvas.height = H
    this.canvas.style.cssText = "position:absolute;inset:0;z-index:900;pointer-events:none"
    root.append(this.canvas); this.ctx = this.canvas.getContext("2d")
    const v = document.createElement("div"); v.style.cssText = "position:absolute;inset:0;z-index:901;background:radial-gradient(120% 100% at 50% 45%,transparent 62%,rgba(6,18,15,.34))"; root.append(v)
    this.black = document.createElement("div"); this.black.style.cssText = `position:absolute;inset:0;z-index:950;background:${C.deep}`; root.append(this.black)
  }
  scene(id, plan, build, opt = {}) {
    const i = this.line.scenes.findIndex(s => s.id === id)
    if (i < 0) throw new Error("escena desconocida " + id)
    const s = new Scene(this, this.line.scenes[i], i, opt)
    this.plan.push({ id, plan, start: s.t0, dur: s.dur, text: s.data.text })
    build(s); this.scenes.push(s)
  }
  sound(name, t, gain = 1, len, from) { this.sounds.push({ name, t: Math.max(0, t), gain, len, from }) }
  // Barras de cine: separan la historia de la explicación. Tramos [desde, hasta] en segundos
  barras(a, b, h = 84) {
    if (!this.cine.length) for (const k of ["top", "bottom"]) { const d = document.createElement("div"); d.style.cssText = `position:absolute;left:0;right:0;${k}:0;height:0;z-index:940;background:#050D0B`; this.root.append(d); (this.bar ??= []).push(d) }
    this.cine.push([a, b, h])
  }
  done() {
    const ids = this.line.scenes.map(s => s.id), have = this.scenes.map(s => s.data.id)
    const miss = ids.filter(x => !have.includes(x)); if (miss.length) throw new Error("faltan escenas " + miss)
  }
  seek(t) {
    this.ctx.clearRect(0, 0, W, H)
    for (const s of this.scenes) s.seek(t)
    if (this.cine.length) { const h = Math.max(...this.cine.map(([a, b, h]) => h * E.io(clamp((t - a) / 0.9)) * (1 - E.io(clamp((t - b) / 0.9))))); for (const d of this.bar) d.style.height = h + "px" }
    const D = this.line.duration
    this.black.style.opacity = Math.max(1 - clamp(t / 0.5), clamp((t - (D - 0.7)) / 0.6))
  }
}

class Scene {
  constructor(film, data, i, opt) {
    this.film = film; this.data = data; this.i = i; this.opt = opt; this.anims = []; this.loops = []; this.parts = []
    this.t0 = data.start; this.dur = data.dur; const L = film.line.scenes
    this.last = i === L.length - 1; this.end = this.last ? film.line.duration : this.t0 + this.dur
    this.tr = opt.tr || (i ? "fade" : "cut"); this.td = opt.td ?? (this.tr === "iris" ? 1.1 : this.tr === "cut" && i ? 0 : 0.7)
    this.el = document.createElement("div"); this.el.className = "scene"; this.el.style.zIndex = i + 1; film.root.append(this.el)
    if (i && this.tr !== "hold" && this.tr !== "cut") film.sound("whoosh", this.t0 - 0.45, opt.quiet ? 0.3 : 0.6)
    this.cursor = 0
  }
  // «palabra», «palabra#2», «palabra+0.4» o segundos desde el inicio de la escena
  at(q) {
    if (q == null) return this.t0 + 0.15
    if (typeof q === "number") return this.t0 + q
    const m = q.match(/^(.*?)(?:#(\d+))?([+-][\d.]+)?$/), k = norm(m[1]), n = +(m[2] || 1) - 1, ws = this.data.words
    const w = ws.filter(w => norm(w.w) === k)[n] || ws.filter(w => norm(w.w).startsWith(k))[n]
    if (!w) throw new Error(`${this.data.id}: no encuentro «${q}»`)
    return w.s + (+(m[3] || 0))
  }
  anim(fn, at, dur = 0.7, ease = "out") { this.anims.push({ fn, t: typeof at === "object" ? at.abs : this.at(at), dur, ease: E[ease] || ease }); return this }
  loop(fn) { this.loops.push(fn); return this }
  sfx(name, at, gain, len, from) { this.film.sound(name, this.at(at), gain, len, from); return this }
  el_(html, o = {}, parent = this.el) {
    const d = document.createElement("div"); d.innerHTML = html
    d.style.cssText = `position:absolute;${/inset:/.test(o.css || "") ? "" : `left:${o.x ?? 0}px;top:${o.y ?? 0}px;`}${o.w ? `width:${o.w}px;` : ""}${o.h ? `height:${o.h}px;` : ""}${o.css || ""}`
    parent.append(d); return d
  }
  add(html, o = {}) { // elemento con entrada y salida
    const d = this.el_(html, o)
    if (o.at !== false) this.enter(d, o)
    return d
  }
  enter(d, o = {}) {
    const base = o.tf || "", dy = o.dy ?? 26, sc = o.sc
    d.style.opacity = 0
    this.anim(p => { d.style.opacity = p; d.style.transform = `${base} translateY(${(1 - p) * dy}px)${sc ? ` scale(${lerp(sc, 1, p)})` : ""}` }, o.at, o.dur ?? 0.7, o.ease || "soft")
    if (o.out != null) this.leave(d, o.out, o.outDur)
    if (o.pop) this.sfx("pop", o.at, o.pop === true ? 0.55 : o.pop)
  }
  leave(d, at, dur = 0.45) { const t = this.at(at); this.anims.push({ late: true, t, dur, ease: E.io, fn: p => { if (p > 0) d.style.opacity = Math.min(+d.style.opacity, 1 - p) } }) }
  bg(name, o = {}) {
    const d = this.el_("", { css: `inset:-2px;width:auto;height:auto;overflow:hidden;` })
    const im = document.createElement("img"); im.src = `/recursos/img/${name}.webp`
    im.style.cssText = `position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transform-origin:${o.o || "68% 50%"};${o.flip ? "scale:-1 1;" : ""}${o.filter ? `filter:${o.filter};` : ""}`
    d.append(im)
    const pin = document.createElement("div"); pin.style.cssText = `position:absolute;inset:0;transform-origin:${o.o || "68% 50%"}`
    const z = o.z || [1.04, 1.13], x = o.x || [0, 0], y = o.y || [0, 0]
    const a = o.at == null ? this.t0 - 0.5 : this.at(o.at), b = o.to != null ? this.at(o.to) : this.end + 0.5
    this.loop(t => { const p = E.sine(clamp((t - a) / (b - a))); pin.style.transform = im.style.transform = `translate(${lerp(...x, p)}px,${lerp(...y, p)}px) scale(${lerp(...z, p)})` })
    const g = { l: "linear-gradient(90deg,rgba(7,24,20,.84),rgba(7,24,20,.6) 34%,transparent 64%)", t: "linear-gradient(180deg,rgba(7,24,20,.82),rgba(7,24,20,.45) 30%,transparent 58%)", b: "linear-gradient(0deg,rgba(7,24,20,.85),transparent 60%)", f: "rgba(7,24,20,.52)", F: "rgba(7,24,20,.72)", ll: "linear-gradient(90deg,rgba(251,247,236,.95),rgba(251,247,236,.8) 36%,transparent 66%)" }[o.scrim]
    if (g) this.el_("", { css: `inset:0;background:${g}` }, d)
    if (o.at != null) { d.style.opacity = 0; this.anim(p => { d.style.opacity = p }, o.at, o.fade ?? 0.8, "sine") }
    d.append(pin); d.pin = pin; return d // pin: capa que se mueve con la imagen
  }
  // Fotogramas de stop-motion: [imagen, instante, {z, o, habla, tiembla}]. Corta de uno a otro en seco,
  // como una cámara real; `vivo` dice qué imágenes tienen versión con ojos (b) o boca (m) cerrados.
  poses(list, o = {}) {
    const d = this.el_("", { css: "inset:0;overflow:hidden" }), cam = this.el_("", { css: "inset:0;will-change:transform" }, d), ims = {}
    const vivo = o.vivo || { b: [], m: [] }
    const load = n => { if (ims[n]) return; const im = document.createElement("img"); im.src = `/recursos/img/${n}.webp`; im.style.cssText = "position:absolute;inset:0;width:100%;height:100%;object-fit:cover"; cam.append(im); ims[n] = im }
    const P = list.map(([n, at, k = {}]) => { load(n); for (const v of "bm") if (vivo[v].includes(n)) load(n + v); return { n, t: at == null ? -1e9 : typeof at === "object" ? at.abs : this.at(at), k } })
    const luz = o.luz && this.el_("", { css: `inset:0;mix-blend-mode:screen;background:radial-gradient(${o.luz[2] || 620}px ${(o.luz[2] || 620) * 0.8}px at ${o.luz[0]}px ${o.luz[1]}px,rgba(255,178,84,.34),transparent 72%)` }, cam)
    const z = o.z || [1.02, 1.08], x = o.x || [0, 0], y = o.y || [0, 0], a = this.t0 - 0.3, b = this.end + 0.3
    const boca = t => { const w = this.data.words.find(w => w.s <= t && t < w.e); if (!w) return false; const n = (w.w.match(/[aeiouáéíóú]+/gi) || [1]).length; return ((t - w.s) / (w.e - w.s) * n) % 1 < 0.6 }
    this.loop(t => {
      let i = 0; while (i < P.length - 1 && t >= P[i + 1].t) i++
      const { n, t: t1, k } = P[i], q = Math.floor(t * 15 + 1e-6) / 15, u = q - Math.max(t1, this.t0), c = (u + (i * 0.7)) % 2.9
      let show = n; if (k.habla && ims[n + "m"] && !boca(q + 0.03)) show = n + "m"; if (ims[n + "b"] && u > 0.4 && c > 2.45 && c < 2.6) show = n + "b"
      for (const m in ims) ims[m].style.visibility = m === show ? "visible" : "hidden"
      const p = E.sine(clamp((t - a) / (b - a))), g = Math.floor(t * 12), r = Math.sin(g * 12.9898) * 43758.5453 % 1, mano = o.mano ?? 3
      const v = t - t1, te = k.tiembla ? k.tiembla * Math.max(0, 1 - v / 0.7) : 0
      const X = lerp(...x, p) + mano * (Math.sin(t * 0.9) + 0.5 * Math.sin(t * 2.3 + 1)) + te * Math.sin(v * 71), Y = lerp(...y, p) + mano * 0.7 * Math.sin(t * 1.3 + 2) + te * Math.cos(v * 59)
      const s = lerp(...z, p) * (k.z ? lerp(k.z, k.z * 1.035, clamp(v / 3)) : 1)
      cam.style.transformOrigin = k.o || o.o || "50% 50%"; cam.style.transform = `translate(${X}px,${Y}px) rotate(${(o.vaiven || 0) * Math.sin(t * 1.25)}deg) scale(${s})`
      if (luz) luz.style.opacity = 0.62 + 0.28 * Math.abs(r)
    })
    const g = { l: "linear-gradient(90deg,rgba(5,18,15,.88),rgba(5,18,15,.62) 34%,transparent 62%)", r: "linear-gradient(270deg,rgba(5,18,15,.88),rgba(5,18,15,.6) 34%,transparent 62%)", b: "linear-gradient(0deg,rgba(5,18,15,.88),rgba(5,18,15,.4) 32%,transparent 58%)", f: "rgba(5,18,15,.55)" }[o.velo]
    if (g) this.el_("", { css: `inset:0;background:${g}` }, d)
    d.cam = cam; return d
  }
  filtro(d, fn, at, dur = 0.8) { this.anim(p => { d.cam.style.filter = p > 0 ? fn(p) : "none" }, at, dur, "sine") } // color que cambia con el tiempo
  plain(kind = "paper") {
    const f = { paper: `radial-gradient(90% 90% at 70% 30%,#FFFDF6,${C.paper} 70%,#E9E2D0)`, forest: `radial-gradient(90% 100% at 65% 35%,#24604E,${C.forest} 45%,#0F2F27)`, night: "radial-gradient(90% 100% at 65% 30%,#1D4A3F,#102F28 55%,#091D18)" }[kind]
    return this.el_("", { css: `inset:0;background:${f}` })
  }
  // Texto cinético: cada palabra entra cuando la voz la dice. *acento*, | salto de línea
  text(str, o = {}) {
    const size = o.size || 104, dark = o.dark, col = o.color || (dark ? C.forest : C.cream), acc = o.accent || (dark ? "#A9680A" : C.gold)
    const box = this.el_("", { x: o.x ?? 130, w: o.w ?? 860, css: `${o.cy != null || o.y == null ? `top:${o.cy ?? 540}px;transform:translateY(-50%);` : `top:${o.y}px;`}font:${o.weight || 460} ${size}px/${o.lh || 1.1} Fraunces;letter-spacing:-.022em;color:${col};text-align:${o.align || "left"};text-wrap:balance;${dark ? "" : "text-shadow:0 2px 26px rgba(4,16,13,.5);"}${o.css || ""}` })
    if (o.y != null) box.style.top = o.y + "px"
    const spoken = this.data.words.map(w => norm(w.w))
    const toks = []; let em = false
    str.split("|").forEach((ln, li) => { if (li) toks.push(null); ln.trim().split(/\s+/).forEach(w => { const a = w.startsWith("*") || /^[«¿¡(]\*/.test(w); if (a) em = true; toks.push({ w: w.replace(/\*/g, ""), em }); if (/\*[^\wáéíóúñ]*$/.test(w) && (w.match(/\*/g).length > 1 || !a)) em = false }) })
    let cur = o.at != null ? this.data.words.findIndex(w => w.s >= this.at(o.at) - 0.02) : 0, t = this.at(o.at)
    const start = t
    for (const k of toks) {
      if (!k) { box.append(document.createElement("br")); continue }
      let i = -1; if (!o.free && cur >= 0) for (let j = cur; j < Math.min(spoken.length, cur + 14); j++) if (spoken[j] === norm(k.w)) { i = j; break }
      if (i >= 0) { t = this.data.words[i].s - 0.06; cur = i + 1 } else t = Math.max(t, start) + (o.step ?? 0.09)
      const s = document.createElement("span"); s.textContent = k.w; s.style.cssText = `display:inline-block;opacity:0;${k.em ? `color:${acc};font-style:italic;` : ""}`
      box.append(s, " ")
      this.anim(p => { s.style.opacity = p; s.style.transform = `translateY(${(1 - p) * size * 0.32}px)` }, { abs: t }, 0.62, "soft")
    }
    if (o.out != null) this.leave(box, o.out)
    return box
  }
  eyebrow(str, o = {}) { return this.add(str, { x: 134, y: 200, dy: 12, ...o, css: `font:700 34px/1.2 "Plus Jakarta Sans";letter-spacing:.16em;text-transform:uppercase;color:${o.dark ? "#80560F" : C.gold};white-space:nowrap;${o.css || ""}` }) }
  body(str, o = {}) { return this.add(str, { x: 134, w: 760, ...o, css: `font:500 ${o.size || 44}px/1.38 "Plus Jakarta Sans";color:${o.dark ? "#3C4F4A" : "rgba(251,247,236,.9)"};${o.css || ""}` }) }
  source(str, o = {}) { return this.add(`<span style="opacity:.75">Fuente</span>&ensp;${str}`, { x: 134, y: 905, dy: 10, dur: 0.8, ...o, css: `font:600 31px/1.3 "Plus Jakarta Sans";color:${o.dark ? "#4D5F59" : "rgba(251,247,236,.85)"};` }) }
  num(from, to, o = {}) {
    const f = o.fmt || (n => Math.round(n).toLocaleString("es-ES", { useGrouping: "always" }))
    const d = this.add(f(from), { x: 124, y: 300, ...o, css: `font:420 ${o.size || 300}px/.95 Fraunces;letter-spacing:-.045em;font-variant-numeric:lining-nums;color:${o.color || (o.dark ? C.forest : C.gold)};white-space:nowrap;${o.css || ""}` })
    this.anim(p => { d.textContent = f(lerp(from, to, p)) }, o.at, o.cdur || 1.3, "soft"); return d
  }
  // Ventana con la plataforma real y cámara dentro
  ui(name, o = {}) {
    const w = o.w || 1010, h = o.h || 760, x = o.x ?? 800, y = o.y ?? 160
    const f = this.el_("", { x, y, w, h, css: `border-radius:34px;overflow:hidden;background:#F9F8F4;box-shadow:0 60px 120px -30px rgba(20,40,34,.5),0 0 0 10px rgba(255,255,255,.55);` })
    this.enter(f, { at: o.at ?? 0.1, dy: 90, dur: 1.1, sc: 0.95, out: o.out })
    const im = document.createElement("img"); im.src = `/recursos/ui/${name}.webp`; im.style.cssText = "position:absolute;left:0;top:0;width:2200px;transform-origin:0 0"; f.append(im)
    const cams = o.cam || [[0, 0, 2200, 0]] // [x, y, ancho visible, instante]
    const ts = cams.map(c => this.at(c[3] ?? 0))
    this.loop(t => { let k = 0; while (k < cams.length - 1 && t >= ts[k + 1]) k++; const a = cams[Math.max(0, k - 1)], b = cams[k], p = k ? E.io(clamp((t - ts[k]) / 1.15)) : 1
      const s = w / lerp(a[2], b[2], p), cx = Math.min(lerp(a[0], b[0], p), 2200 - w / s), cy = Math.min(lerp(a[1], b[1], p), im.naturalHeight - h / s); im.style.transform = `scale(${s}) translate(${-cx}px,${-cy}px)`; f.dataset.s = s; f._m = [cx, cy, s] })
    f.ring = (r, at, out) => { const d = this.el_("", { css: "border:7px solid #E0A21C;border-radius:30px;box-shadow:0 0 0 9px rgba(245,207,91,.3)" }, f); this.loop(() => { const [cx, cy, s] = f._m; Object.assign(d.style, { left: (r[0] - cx) * s + "px", top: (r[1] - cy) * s + "px", width: r[2] * s + "px", height: r[3] * s + "px" }) }); this.enter(d, { at, dy: 0, sc: 1.12, dur: 0.5, ease: "back", out, pop: 0.45 }) }
    return f
  }
  svg(inner, o = {}) {
    const d = this.el_(`<svg viewBox="0 0 ${o.w || W} ${o.h || H}" width="${o.w || W}" height="${o.h || H}" style="overflow:visible;display:block">${inner}</svg>`, { x: o.x || 0, y: o.y || 0, w: o.w || W, h: o.h || H })
    return d.firstChild
  }
  draw(path, at, dur = 1.2, ease = "io") { const L = path.getTotalLength(); path.style.strokeDasharray = L + 1; path.style.strokeDashoffset = L + 1; this.anim(p => { path.style.strokeDashoffset = (L + 1) * (1 - p); path.style.opacity = p > 0 ? 1 : 0 }, at, dur, ease) }
  list(items, o = {}) { // [texto, instante]
    items.forEach(([tx, at], i) => this.add(`<span style="flex:none;display:grid;place-items:center;width:68px;height:68px;border-radius:50%;background:${o.dark ? C.forest : C.gold};color:${o.dark ? C.cream : C.ink};font:600 34px Fraunces">${i + 1}</span><span>${tx}</span>`, { x: o.x ?? 134, y: (o.y ?? 420) + i * (o.gap || 116), w: o.w || 640, at, pop: true, css: `display:flex;gap:28px;align-items:center;font:600 ${o.size || 44}px/1.2 "Plus Jakarta Sans";color:${o.dark ? C.ink : C.cream};` })); return this
  }
  dust(kind = "dust", n = 34) { this.parts.push({ kind, n, seed: 7 + this.i * 31 }); return this }
  particles(t, a) {
    const c = this.film.ctx, k = t - this.t0 + 40
    for (const { kind, n, seed } of this.parts) { const r = rnd(seed)
      for (let i = 0; i < n; i++) { const u = r(), v = r(), q = r(), z = r()
        if (kind === "dust") { const x = (u * W + k * (6 + q * 14)) % W, y = ((v * H - k * (4 + z * 12)) % H + H) % H; c.fillStyle = `rgba(255,236,190,${a * (0.1 + 0.32 * z) * (0.6 + 0.4 * Math.sin(k * 0.9 + i))})`; c.beginPath(); c.arc(x, y, 1.5 + q * 3.5, 0, 7); c.fill() }
        else if (kind === "rain") { const x = u * W, y = ((v * H + k * (900 + q * 500)) % (H + 200)) - 100; c.strokeStyle = `rgba(200,220,245,${a * 0.16})`; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 9, y + 54); c.stroke() }
        else if (kind === "embers") { const life = (k * (0.12 + q * 0.12) + u) % 1; const x = 960 + (v - 0.5) * 260 + Math.sin(k + i) * 40 * life, y = 860 - life * 640; c.fillStyle = `rgba(255,${150 + 60 * z | 0},70,${a * (1 - life) * 0.8})`; c.beginPath(); c.arc(x, y, 2 + z * 3, 0, 7); c.fill() }
        else if (kind === "steam") { const life = (k * 0.16 + u) % 1; const x = 1600 + (v - 0.5) * 130 + life * 90 * (q - 0.3), y = 340 - life * 330; const g = c.createRadialGradient(x, y, 0, x, y, 40 + 90 * life); g.addColorStop(0, `rgba(255,245,230,${a * 0.13 * Math.sin(life * Math.PI)})`); g.addColorStop(1, "rgba(255,245,230,0)"); c.fillStyle = g; c.fillRect(x - 140, y - 140, 280, 280) } } }
  }
  seek(t) {
    const pre = this.i ? this.td / 2 : 0, next = this.film.scenes[this.i + 1]
    const on = t >= this.t0 - pre && t <= (this.last ? this.end + 1 : this.end + (next ? next.td / 2 : 0.5) + 0.02)
    this.el.style.display = on ? "block" : "none"; if (!on) return
    let a = 1
    if (this.tr === "iris") { const p = E.io(clamp((t - this.t0 + pre) / this.td)); this.el.style.clipPath = p < 1 ? `circle(${p * 1250}px at ${this.opt.iris || "50% 50%"})` : "none" }
    else if (this.tr === "slide") { const p = E.io(clamp((t - this.t0 + pre) / this.td)); this.el.style.transform = p < 1 ? `translateX(${(1 - p) * W}px)` : "none" }
    else if (this.tr !== "cut" && this.i) { a = E.sine(clamp((t - this.t0 + pre) / this.td)); this.el.style.opacity = a }
    for (const f of this.loops) f(t)
    for (const n of this.anims) if (!n.late) n.fn(n.ease(clamp((t - n.t) / n.dur)))
    for (const n of this.anims) if (n.late) n.fn(n.ease(clamp((t - n.t) / n.dur)))
    const out = this.last ? 1 : 1 - clamp((t - this.end + 0.35) / 0.35)
    if (this.parts.length && out > 0) this.particles(t, a * out)
  }
}

// Piezas de motion graphics compartidas por todos los vídeos.
import { C, E, lerp } from "/motor.js"
export const AREAS = [["Salud", 7, "#3E8E7E"], ["Vínculos", 6, "#C75B7A"], ["Familia", 8, "#C9702E"], ["Trabajo", 9, "#4E6DB3"], ["Economía", 6, "#5E8C3A"], ["Crecimiento", 7, "#8B63B8"], ["Descanso", 3, "#D9A21B"], ["Hogar", 7, "#3C86A3"]]
const pt = (cx, cy, r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)].map(n => n.toFixed(2)).join(" ")
const wedge = (cx, cy, r, a, b) => `M${cx} ${cy}L${pt(cx, cy, r, a)}A${r} ${r} 0 0 1 ${pt(cx, cy, r, b)}Z`

export function wheel(s, { x = 1000, y = 130, r = 380, at = 0.2, focus, dark = true, step = 0.12, labels = true, vals, from } = {}) {
  const c = r + 90, line = dark ? "#1B4D3E" : "#FBF7EC", n = AREAS.length, off = -Math.PI / 2
  const v = vals || AREAS.map(a => a[1])
  const svg = s.svg(`${[1, 2, 3, 4, 5].map(k => `<circle cx="${c}" cy="${c}" r="${r * k / 5}" fill="none" stroke="${line}" stroke-opacity="${k === 5 ? 0.4 : 0.15}" stroke-width="2.5"/>`).join("")}${AREAS.map((_, i) => { const a = off + i * 2 * Math.PI / n; return `<path d="M${c} ${c}L${pt(c, c, r, a)}" stroke="${line}" stroke-opacity=".15" stroke-width="2.5"/>` }).join("")}${AREAS.map(a => `<path class="w" fill="${a[2]}"/>`).join("")}${labels ? AREAS.map((a, i) => { const m = off + (i + 0.5) * 2 * Math.PI / n, [X, Y] = [c + (r + 52) * Math.cos(m), c + (r + 42) * Math.sin(m)]; return `<text class="l" x="${X}" y="${Y + 10}" text-anchor="${Math.cos(m) > 0.2 ? "start" : Math.cos(m) < -0.2 ? "end" : "middle"}" font-family="Plus Jakarta Sans" font-weight="650" font-size="32" fill="${dark ? "#17302B" : "#FBF7EC"}">${a[0]}</text>` }).join("") : ""}`, { x, y, w: 2 * c, h: 2 * c })
  s.enter(svg.parentNode, { at, dy: 30, sc: 0.92, dur: 0.9 })
  const ws = [...svg.querySelectorAll(".w")], ls = [...svg.querySelectorAll(".l")], t0 = s.at(at) + 0.35
  const f = focus && s.at(focus.at)
  s.loop(t => ws.forEach((w, i) => {
    const p = E.back(Math.min(1, Math.max(0, (t - t0 - i * step) / 0.7))), q = f ? E.sine(Math.min(1, Math.max(0, (t - f) / 0.6))) : 0, me = focus && i === focus.i
    let val = v[i]; if (focus?.to && me) val = lerp(val, focus.to, E.io(Math.min(1, Math.max(0, (t - s.at(focus.grow ?? focus.at)) / 1.1))))
    if (from) val = lerp(from[i], v[i], p)
    const a = off + i * 2 * Math.PI / n + 0.025, b = off + (i + 1) * 2 * Math.PI / n - 0.025, pulse = me && q ? 1 + 0.02 * Math.sin((t - f) * 4) : 1
    w.setAttribute("d", wedge(c, c, Math.max(0.1, r * (val / 10) * (from ? 1 : p) * pulse), a, b)); w.style.opacity = me ? 1 : lerp(0.92, 0.22, q)
    if (ls[i]) ls[i].style.opacity = me ? 1 : lerp(p > 0 ? Math.min(1, p) : 0, 0.35, q)
  }))
  return svg
}

export function bars(s, rows, o = {}) { // [etiqueta, valor, color, instante]
  const x = o.x ?? 960, y = o.y ?? 300, w = o.w ?? 780, max = o.max || 100, h = o.h || 104, gap = o.gap || 236
  rows.forEach(([label, val, color, at], i) => {
    const yy = y + i * gap
    s.add(label, { x, y: yy, at, css: `font:600 36px/1.2 "Plus Jakarta Sans";color:${o.dark ? C.ink : C.cream}` })
    const tr = s.add("", { x, y: yy + 62, w, h, at, css: `border-radius:22px;background:${o.dark ? "rgba(27,77,62,.1)" : "rgba(255,255,255,.12)"};overflow:hidden` })
    const b = s.el_("", { w: 0, h, css: `border-radius:22px;background:${color}` }, tr)
    const n = s.add("0 %", { x: x + w + 30, y: yy + 50, at, css: `font:460 104px/1.1 Fraunces;letter-spacing:-.03em;font-variant-numeric:lining-nums;color:${o.dark ? C.forest : C.cream}` })
    s.anim(p => { b.style.width = w * val / max * p + "px"; n.textContent = Math.round(val * p) + " %" }, at, 1.4, "soft").sfx("pop", at, 0.4)
  })
}

export function faces(s, list, o = {}) { // [índice de ilustración, nombre, instante]
  const size = o.size || 250, cols = o.cols || 3, gap = o.gap || 28, col = ["#DDEFE4", "#FFF0C2", "#FFE1DE", "#DCE9FA", "#EDE3FA", "#FFE0D1"]
  return list.map(([i, name, at], k) => s.add(`<img src="/public/mitra/${i}.webp" style="width:78%;margin:4% auto 0;display:block;mix-blend-mode:multiply"><div style="font:650 ${size * 0.125}px/1 'Plus Jakarta Sans';text-align:center;color:${C.ink}">${name}</div>`, { x: (o.x ?? 960) + (k % cols) * (size + gap), y: (o.y ?? 230) + (k / cols | 0) * (size * 1.05 + gap), w: size, h: size * 1.05, at, sc: 0.8, ease: "back", dur: 0.6, pop: o.pop ?? 0.4, css: `background:${col[i] || "#F1ECDD"};border-radius:44px;` }))
}

export function people(s, n, o = {}) { // malla de personas: cada punto, una fracción
  const cols = o.cols || 26, r = o.r || 9, g = o.gap || 30, x = o.x || 960, y = o.y || 220, rows = Math.ceil(n / cols)
  const svg = s.svg([...Array(n)].map((_, i) => `<g class="p" transform="translate(${(i % cols) * g + r} ${(i / cols | 0) * g + r})"><circle r="${r}" fill="${o.color || C.gold}"/></g>`).join(""), { x, y, w: cols * g, h: rows * g })
  const ps = [...svg.querySelectorAll("circle")], t0 = s.at(o.at), d = o.dur || 1.6
  s.loop(t => ps.forEach((p, i) => { const q = Math.min(1, Math.max(0, (t - t0 - (i / n) * d) / 0.35)); p.setAttribute("r", r * E.back(q)); p.style.opacity = o.lit && t > s.at(o.lit[0]) ? (i < n * o.lit[1] ? 1 : 0.35) : 0.95 })); return svg
}

export const chip = (s, tx, o) => s.add(tx, { sc: 0.85, ease: "back", dur: 0.5, pop: 0.4, ...o, css: `padding:20px 34px;border-radius:999px;background:${o.bg || C.cream};color:${o.col || C.ink};font:650 ${o.size || 38}px/1.15 "Plus Jakarta Sans";white-space:nowrap;box-shadow:0 18px 44px -14px rgba(0,0,0,.4);${o.css || ""}` })
export const logo = (s, o = {}) => s.add(`<img src="/public/mitra/icon-512.png" style="width:${o.size || 150}px;border-radius:50%"><span>Mitra</span>`, { at: 0, sc: 0.9, dur: 0.9, ...o, css: `display:flex;align-items:center;gap:${(o.size || 150) * 0.24}px;font:480 ${(o.size || 150) * 1.05}px/1 Fraunces;letter-spacing:-.03em;color:${o.dark ? C.forest : C.cream};${o.css || ""}` })
export function strike(s, tx, y, at, cut, o = {}) {
  const d = s.add(`<span style="position:relative">${tx}<i style="position:absolute;left:-10px;top:54%;height:7px;width:0;border-radius:9px;background:${C.coral}"></i></span>`, { x: o.x ?? 134, y, at, css: `font:460 ${o.size || 78}px/1.15 Fraunces;letter-spacing:-.02em;color:${C.cream};white-space:nowrap;text-shadow:0 2px 26px rgba(4,16,13,.5)` })
  const i = d.querySelector("i"); s.anim(p => { i.style.width = `calc(${p * 100}% + ${p * 20}px)`; d.firstChild.style.opacity = 1 - 0.45 * p }, cut, 0.5, "io")
}
// Cierre común: marca y una sola invitación
export const signoff = (s, tx, o = {}) => { logo(s, { x: o.x ?? 134, y: o.y ?? 800, size: 74, at: o.at }); if (tx) s.body(tx, { x: (o.x ?? 134) + 330, y: (o.y ?? 800) + 16, at: o.at, size: 34, w: 700 }) }

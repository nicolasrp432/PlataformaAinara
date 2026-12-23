import { C } from "/motor.js"
import { wheel, chip, logo, strike } from "./piezas.js"
export default f => {
  f.scene("hook", "Noche. El brote, sentado en la cama, finge que todo va bien. Cámara que se acerca muy despacio.", s => {
    s.bg("cama", { scrim: "l", z: [1.0, 1.1] }); s.dust(); s.sfx("lluvia", 0, 0.8)
    s.text("¿Cuántas veces has dicho *«estoy bien»*…| cuando no lo estabas?", { size: 108, w: 900 })
  })
  f.scene("escuela", "Aula vacía con luz de tarde. Las tres cosas que sí nos enseñaron se escriben en la pizarra; la cuarta ocupa su sitio.", s => {
    s.bg("aula", { z: [1.02, 1.1], scrim: "l" }); s.dust()
    ;[["Leer", "leer"], ["Sumar", "sumar"], ["Conducir", "conducir"]].forEach(([w, a], i) => s.add(w, { x: 134, y: 270 + i * 130, at: a, out: "Casi", css: `font:460 104px/1 Fraunces;letter-spacing:-.02em;color:${C.cream}` }))
    s.sfx("lapiz", "leer", 1)
    s.text("¿Y qué hacer con lo que *sentimos*?", { at: "Casi", size: 104, w: 820 })
  })
  f.scene("reaccion", "La tetera rompe a hervir: metáfora de lo que se traga hasta que estalla.", s => {
    s.bg("tetera", { z: [1.0, 1.14], o: "85% 40%", scrim: "l" }); s.dust("steam", 14)
    const st = `font:460 112px/1 Fraunces;letter-spacing:-.02em;color:${C.cream}`
    s.add("Tragar.", { x: 134, y: 300, at: "tragar", css: st }); s.add("Estallar.", { x: 134, y: 460, at: "estallar", css: st + ";color:" + C.coral, sc: 1.25, ease: "back", dur: 0.5 }); s.sfx("tetera", "estallar-0.35", 0.9)
    s.add(`Decir <i style="color:${C.gold}">sí</i> cuando era <i style="color:${C.gold}">no</i>.`, { x: 134, y: 620, at: "decir", css: st.replace("112", "84"), w: 900 })
  })
  f.scene("intentos", "Torre de libros a medio leer. Cada intento aparece y se tacha solo.", s => {
    s.bg("libros", { z: [1.05, 1.12], x: [0, -20], scrim: "l" }); s.dust()
    strike(s, "Un libro a medias", 330, "libro", "medias+0.5"); strike(s, "Un curso sin terminar", 480, "curso", "terminar+0.5"); strike(s, "Un vídeo que te inspiró", 630, "vídeo", "diez")
    s.add("diez minutos", { x: 134, y: 745, at: "diez", css: `font:italic 460 78px/1.1 Fraunces;color:${C.gold}` })
  })
  f.scene("giro", "Silencio visual. Texto solo sobre verde; el invernadero se abre en la palabra «lugar».", s => {
    s.plain("night"); s.text("No te falta *información*.", { w: 1660, x: 130, align: "center", size: 128, out: "falta#2-0.25" })
    s.bg("invernadero", { at: "falta#2", fade: 1, z: [1.0, 1.06], o: "50% 60%", scrim: "f" })
    s.text("Te falta un lugar| donde *practicar*.", { at: "Te#2", w: 1660, x: 130, align: "center", size: 128 })
  }, { td: 1 })
  f.scene("marca", "El brote entra en el invernadero. Aparece la marca.", s => {
    s.bg("invernadero", { z: [1.06, 1.12], o: "50% 60%", scrim: "f", filter: "brightness(1.12)" }); s.dust("dust", 60)
    logo(s, { x: 0, y: 440, w: 1920, size: 190, at: 0.05, css: "justify-content:center;" }); s.sfx("cuenco", 0.05, 0.9)
  }, { tr: "fade", quiet: true })
  f.scene("nombrar", "Pantalla real de «Un momento para ti»: elegir emoción, matizarla, y verla en el diario.", s => {
    s.plain(); s.eyebrow("Momentos", { dark: true, y: 300 })
    s.text("Ponle *nombre*| a lo que sientes.", { dark: true, cy: 480, size: 96, w: 640 })
    s.body("Un minuto. Solo lo ves tú.", { y: 640, dark: true, at: "Eliges", size: 46, w: 600 })
    s.ui("momento", { x: 800, y: 150, w: 1010, h: 780, at: 0.1, out: "anotas", cam: [[420, 60, 1380, 0], [520, 240, 1160, "Eliges"]] }).ring([912, 729, 349, 257], "emoción", null)
    s.ui("momento2", { x: 800, y: 150, w: 1010, h: 780, at: "anotas-0.1", out: "queda", cam: [[440, 200, 1300, "anotas-0.1"]] })
    s.ui("diario", { x: 800, y: 150, w: 1010, h: 780, at: "queda-0.1", cam: [[300, 0, 1560, "queda-0.1"], [300, 330, 1560, "queda+1.1"]] })
  }, { tr: "slide" })
  f.scene("mirar", "La rueda se dibuja área a área; todo se apaga menos la que pide atención. Después, Mi mapa.", s => {
    s.plain(); s.eyebrow("Rueda y Mi mapa", { dark: true, y: 300 })
    s.text("Mira el *conjunto*.", { dark: true, cy: 480, size: 96, w: 640 })
    s.body("Qué área pide atención.<br>Qué se repite.", { y: 620, dark: true, at: "área", size: 46, w: 600 })
    const w = wheel(s, { x: 850, y: 80, r: 350, at: "rueda-0.5", step: 0.09, focus: { i: 6, at: "área" } }); s.leave(w.parentNode, "Y-0.1")
    s.ui("mapa", { x: 800, y: 150, w: 1010, h: 780, at: "Y", cam: [[0, 0, 2200, "Y"], [24, 300, 1290, "repite-0.4"]] })
  }, { tr: "fade" })
  f.scene("ensayar", "El Entrenador: elegir «Poner límites» y ensayar la situación paso a paso.", s => {
    s.plain(); s.eyebrow("Entrenador", { dark: true, y: 300 })
    s.text("*Ensaya* antes| de la conversación.", { dark: true, cy: 500, size: 90, w: 660, free: true, at: 0.4, step: 0.14 })
    const u = s.ui("entrenador1", { x: 830, y: 150, w: 980, h: 780, at: 0.1, out: "pedir", cam: [[0, 0, 2200, 0], [24, 420, 1240, "límite-0.6"]] }); u.ring([62, 1062, 514, 164], "límite")
    s.ui("entrenador2", { x: 830, y: 270, w: 980, h: 480, at: "pedir-0.1", cam: [[60, 40, 1960, "pedir-0.1"], [120, 70, 1840, "Antes"]] })
  }, { tr: "fade" })
  f.scene("aprender", "La Academia: una clase abierta, con su temario.", s => {
    s.plain(); s.eyebrow("Academia", { dark: true, y: 300 })
    s.text("Entiende| el *porqué*.", { dark: true, cy: 480, size: 104, w: 640 })
    s.body("Clases breves y un ejercicio para tu día.", { y: 640, dark: true, at: "clases", size: 46, w: 580 })
    s.ui("clase", { x: 800, y: 150, w: 1010, h: 780, at: 0.1, cam: [[0, 0, 2200, 0], [0, 80, 1560, "clases-0.4"]] })
  }, { tr: "fade" })
  f.scene("ainara", "Fotografía real de Ainara; después, la hoguera con la comunidad.", s => {
    s.plain("forest"); s.text("Y no lo haces *a solas*.", { size: 110, w: 800, out: "comunidad-0.5" })
    s.add(`<img src="/public/ainara-retrato.jpg" style="width:100%;height:100%;object-fit:cover;object-position:50% 20%">`, { x: 1060, y: 200, w: 640, h: 640, at: "acompaña-0.3", sc: 0.92, dur: 1, css: `border-radius:50%;overflow:hidden;box-shadow:0 0 0 14px rgba(245,207,91,.35),0 60px 120px -30px rgba(0,0,0,.6)` })
    s.add("Ainara", { x: 1060, y: 872, w: 640, at: "Ainara", css: `text-align:center;font:italic 460 56px/1 Fraunces;color:${C.gold}` })
    s.bg("hoguera", { at: "comunidad-0.4", fade: 0.7, z: [1.0, 1.08], o: "50% 70%", scrim: "t" }); s.sfx("hoguera", "comunidad-0.6", 1)
    s.text("Una comunidad que también está *practicando*.", { at: "comunidad", x: 210, w: 1500, y: 130, align: "center", size: 84 })
  })
  f.scene("honesto", "Luz de mañana. Lo que Mitra no es, dicho sin rodeos; y lo que sí es.", s => {
    s.bg("regar", { z: [1.0, 1.08], scrim: "ll" })
    const st = `font:460 74px/1.15 Fraunces;letter-spacing:-.02em;color:#4D5F59;white-space:nowrap`
    s.add("No es terapia.", { x: 134, y: 290, at: "terapia-0.4", css: st }); s.add("No promete cambiarte<br>la vida en siete días.", { x: 134, y: 400, at: "promete", css: st })
    s.text("Es *práctica*.", { at: "Es#2", y: 610, size: 150, dark: true, w: 900 }); s.body("Un poco, cada día.", { y: 800, at: "poco", dark: true, size: 50 })
  })
  f.scene("semilla", "La misma semilla en tres momentos: noche, amanecer, día. Fundidos largos.", s => {
    s.bg("semilla1", { z: [1.0, 1.05], o: "50% 55%", scrim: "t" }); s.bg("semilla2", { at: "ves-0.5", fade: 1.5, z: [1.0, 1.05], o: "50% 55%", scrim: "t" }); s.bg("semilla3", { at: "un", fade: 1.6, z: [1.0, 1.05], o: "50% 55%", scrim: "l" })
    s.text("Como una *semilla*.", { x: 210, w: 1500, y: 110, align: "center", size: 104, out: "Hasta-0.2" }); s.sfx("pajaros", "Hasta", 1)
    s.text("Hasta que un día…| respondes *distinto*.", { at: "Hasta", x: 130, w: 700, cy: 330, size: 92 }); s.sfx("cuenco", "distinto", 0.7)
  }, { td: 1.1 })
  f.scene("cta", "El sendero al amanecer. Promesa, oferta y marca.", s => {
    s.bg("sendero", { z: [1.0, 1.1], o: "80% 60%", scrim: "l" }); s.dust("dust", 50)
    s.text("Entiende lo que *sientes*.| Elige cómo *responder*.", { w: 980, cy: 420, size: 100 })
    chip(s, "Tu primera clase es gratis", { x: 134, y: 640, at: "Tu", bg: C.gold, size: 46, css: "padding:28px 46px" }); logo(s, { x: 134, y: 800, size: 88, at: "Empieza" })
  }, { td: 1.1 })
}

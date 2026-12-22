import type { LifeAreaKey, LifeWheelInput } from "./life-wheel"

// Each area offers one doable action, a smaller alternative and an existing Mitra tool.
export const wheelSteps = {
  health: {
    step: "Al terminar de comer, reservar cinco minutos para descansar sin pantallas.",
    tiny: "Al cerrar el portátil, notar dónde siento tensión durante unos segundos.",
    question: "¿Qué señal me ayuda a saber cuándo necesito parar?",
    tool: "Observar mi cuerpo",
    href: "/mi-mapa?vista=cuerpo",
  },
  relationships: {
    step: "Antes de responder a la próxima invitación, darme un minuto para decidir.",
    tiny: "Ensayar en voz baja «Lo pienso y te aviso».",
    question: "¿Cuándo pude expresar lo que necesitaba?",
    tool: "Ensayar cómo poner límites",
    href: "/practicar?tipo=tiempo",
  },
  family: {
    step: "Después de comer, proponer una llamada breve a alguien de confianza.",
    tiny: "Elegir a quién me gustaría pedir un rato de compañía.",
    question: "¿A quién me gustaría escuchar o pedir apoyo esta semana?",
    tool: "Practicar cómo pedir apoyo",
    href: "/practicar?tipo=apoyo",
  },
  work: {
    step: "Antes de empezar mañana, reservar diez minutos para una tarea que me importa.",
    tiny: "Al acabar el día, anotar una tarea que tuvo sentido para mí.",
    question: "¿Qué quiero proteger en mi próxima jornada?",
    tool: "Preparar una petición de tiempo",
    href: "/itinerario?habilidad=tiempo",
  },
  money: {
    step: "Al revisar mis gastos esta semana, parar cinco minutos y anotar qué siento.",
    tiny: "Antes de abrir una factura, nombrar una emoción.",
    question: "¿Qué me gustaría sentir al hablar de dinero?",
    tool: "Registrar lo que siento",
    href: "/momento",
  },
  growth: {
    step: "Al terminar la próxima clase, dedicar cinco minutos a probar una idea.",
    tiny: "Antes de dormir, recordar una cosa que aprendí hoy.",
    question: "¿En qué situación probé algo nuevo?",
    tool: "Elegir una clase",
    href: "/library",
  },
  leisure: {
    step: "Después de comer este sábado, reservar diez minutos para algo que disfruto.",
    tiny: "Al final del día, recordar un detalle agradable si lo hubo.",
    question: "¿Qué momento me gustaría repetir, aunque fuera breve?",
    tool: "Saborear un buen momento",
    href: "/practicar?tipo=celebrar",
  },
  environment: {
    step: "Al llegar a casa, dedicar cinco minutos a preparar un rincón para descansar.",
    tiny: "Antes de sentarme, apartar una distracción de mi entorno.",
    question: "¿En qué lugar me resulta más fácil descansar?",
    tool: "Practicar una pausa",
    href: "/practicar?tipo=pausa",
  },
} satisfies Record<
  LifeAreaKey,
  { step: string; tiny: string; question: string; tool: string; href: string }
>

export function wheelGoalHref(area: LifeAreaKey) {
  return "/acompanamiento?area=" + area + "&origen=rueda#objetivo"
}

export function wheelExtremes(scores: LifeWheelInput["scores"]) {
  const keys = Object.keys(wheelSteps) as LifeAreaKey[]
  const values = keys.map((key) => scores[key])
  const min = Math.min(...values)
  const max = Math.max(...values)
  return {
    lowest: keys.filter((key) => scores[key] === min),
    highest: keys.filter((key) => scores[key] === max),
  }
}

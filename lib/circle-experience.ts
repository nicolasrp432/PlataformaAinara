import type { Skill } from "./practice"

type Prompt = { title: string; exercise: string; starter: string }

const invitations = {
  tiempo: [
    {
      title: "Una respuesta sin prisa",
      exercise: "Piensa en una invitación de última hora. Ensaya una frase que te permita decidir más tarde.",
      starter: "Me daría tiempo decir… Al probar esa frase noté…",
    },
    {
      title: "Elegir cuánto ofrecer",
      exercise: "Imagina que solo tienes diez minutos para ayudar. Prueba a decir cuánto tiempo puedes dedicar.",
      starter: "Para explicar lo que sí puedo ofrecer, diría…",
    },
    {
      title: "Cambiar un sí",
      exercise: "Recuerda un compromiso que ya no te cabe en la agenda. Practica cómo propondrías otro momento.",
      starter: "Una forma de cambiar de plan con respeto sería…",
    },
    {
      title: "Sostener un límite",
      exercise: "Imagina que, después de pedir tiempo, insisten. Repite tu petición con palabras sencillas.",
      starter: "Para mantener mi decisión, me ayudaría repetir…",
    },
  ],
  pausa: [
    {
      title: "Un detalle que suele pasar de largo",
      exercise: "Elige un objeto cercano y dedica unos segundos a observar una forma, un color o una textura.",
      starter: "Al mirar más despacio me fijé en…",
    },
    {
      title: "Entre dos tareas",
      exercise: "Al terminar algo, espera un momento antes de empezar lo siguiente. Elige a qué quieres prestar atención.",
      starter: "Hice una pausa al cambiar de tarea y noté…",
    },
    {
      title: "Escuchar lo que hay cerca",
      exercise: "Si te apetece, escucha un sonido cercano y otro lejano. También puedes buscar dos colores a tu alrededor.",
      starter: "Durante este momento de atención descubrí…",
    },
    {
      title: "Un gesto que me recuerda parar",
      exercise: "Elige una acción cotidiana, como abrir una puerta, e imagina que te recuerda hacer una pausa.",
      starter: "Me gustaría recordar que puedo parar cuando…",
    },
  ],
  celebrar: [
    {
      title: "Un pequeño disfrute",
      exercise: "Recuerda un instante agradable de esta semana, si lo hubo. Elige un detalle que quieras conservar.",
      starter: "Un detalle de ese momento que me gustaría recordar es…",
    },
    {
      title: "Reconocer un intento",
      exercise: "Piensa en algo que probaste aunque quedara a medias. Dale un nombre al esfuerzo que hiciste.",
      starter: "Hoy reconozco que me animé a…",
    },
    {
      title: "Una alegría que se comparte",
      exercise: "Ensaya cómo contarías algo que disfrutaste a alguien que sabe escuchar tus buenas noticias.",
      starter: "Me hizo ilusión… y quiero contarlo porque…",
    },
    {
      title: "Hacer sitio a lo que disfruto",
      exercise: "Recuerda una actividad sencilla que te gusta. Piensa en la versión más corta que te apetecería repetir.",
      starter: "Un pequeño disfrute al que quiero hacer espacio es…",
    },
  ],
  apoyo: [
    {
      title: "Pedir cinco minutos",
      exercise: "Prueba a pedir un rato de compañía dejando espacio para que la otra persona elija cuándo puede.",
      starter: "Podría empezar la conversación diciendo…",
    },
    {
      title: "Contar qué necesito",
      exercise: "Imagina una conversación en la que solo necesitas que te escuchen. Busca una forma de pedirlo.",
      starter: "Cuando solo quiero que me escuchen, me ayuda decir…",
    },
    {
      title: "Recibir una mano",
      exercise: "Imagina que alguien ofrece ayuda. Practica cómo aceptarías una parte concreta de su propuesta.",
      starter: "Si me ofrecieran ayuda, probaría a responder…",
    },
    {
      title: "Preguntar antes de aconsejar",
      exercise: "Piensa en alguien que te cuenta algo difícil. Ensaya una pregunta para saber cómo quiere que le acompañes.",
      starter: "Para saber qué necesita la otra persona, preguntaría…",
    },
  ],
} satisfies Record<Skill, Prompt[]>

const day = 86400000
const monday = Date.UTC(2024, 0, 1)
const week = day * 7
const date = new Intl.DateTimeFormat("es", { day: "numeric", month: "short", timeZone: "UTC" })

// The same invitation is shown to all members, regardless of location or personal activity.
export function circleExperience(skill: Skill, now: number) {
  const index = Math.floor((now - monday) / week)
  const start = monday + week * index
  const options = invitations[skill]
  return {
    ...options[((index % options.length) + options.length) % options.length],
    start: new Date(start).toISOString(),
    until: new Date(start + week).toISOString(),
    label: date.format(start) + " – " + date.format(start + day * 6) + " · UTC",
  }
}

export type CircleExperience = ReturnType<typeof circleExperience>

export function experienceText(share: string, next: string) {
  return [share.trim(), next.trim()].filter(Boolean).join("\n\n")
}

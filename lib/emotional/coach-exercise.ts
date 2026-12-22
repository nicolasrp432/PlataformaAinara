import type { LIFE_AREAS } from "../life-wheel"
import type { Skill } from "../practice"

type Setting = (typeof LIFE_AREAS)[number]["label"] | "Tu día a día"

// Each situation is authored. Neither notes nor a URL parameter become a prompt.
const situations: Record<Setting, Record<Skill, string>> = {
  "Tu día a día": {
    tiempo: "Te llega un mensaje con un favor para hoy. Aún no sabes si tienes tiempo.",
    pausa: "Estás a punto de responder a un mensaje que te ha sorprendido.",
    apoyo: "Te gustaría contar cómo te ha ido el día a alguien de confianza.",
    celebrar: "Estás por terminar el día. Quizá hubo un instante que te gustaría recordar.",
  },
  "Salud y energía": {
    tiempo: "Habías reservado una pausa y alguien te pide un favor para ahora.",
    pausa: "Vas de una tarea a otra y notas que llevas mucho rato sin parar.",
    apoyo: "Tienes poca energía y te gustaría que alguien te escuchara un rato.",
    celebrar: "Has encontrado un momento para descansar. ¿Qué pequeño detalle te gustó?",
  },
  "Amor y vínculos": {
    tiempo: "Alguien que quieres te propone un plan. Te gustaría pensarlo antes de contestar.",
    pausa: "Acabas de leer algo inesperado en una conversación importante para ti.",
    apoyo: "Hay algo que quieres contarle a alguien cercano y te cuesta empezar.",
    celebrar: "Recuerdas un gesto de cariño que casi pasó desapercibido.",
  },
  "Familia y amistad": {
    tiempo: "Tu grupo de amistades te propone organizar la próxima reunión.",
    pausa: "La conversación del grupo avanza más rápido de lo que puedes seguir.",
    apoyo: "Quisieras llamar a una amistad para hablar de algo que te preocupa.",
    celebrar: "En medio de una conversación hubo un instante de complicidad.",
  },
  "Trabajo y propósito": {
    tiempo: "Te piden otra tarea para hoy y ya habías reservado tiempo para una entrega.",
    pausa: "Sales de una reunión y enseguida tienes que empezar otra tarea.",
    apoyo: "Después de una jornada intensa te vendría bien hablar con alguien de confianza.",
    celebrar: "Acabas de terminar una tarea. Antes de abrir la siguiente, mira qué has logrado.",
  },
  Economía: {
    tiempo: "Te invitan a un plan con un gasto imprevisto y te piden que confirmes ahora.",
    pausa: "Vas a abrir una factura y notas que te estás dando prisa.",
    apoyo: "Quisieras hablar de una preocupación económica sin entrar en cifras.",
    celebrar: "Has hecho una pequeña gestión que tenías pendiente. ¿Qué te gustó de ese paso?",
  },
  "Crecimiento personal": {
    tiempo: "Te invitan a otra actividad y quieres proteger tu tiempo de aprendizaje.",
    pausa: "Un ejercicio te está costando. Vas a empezar otro intento.",
    apoyo: "Te gustaría hablar de algo que estás aprendiendo y aún te cuesta.",
    celebrar: "Hoy algo te ha salido un poco más fácil que la primera vez.",
  },
  "Disfrute y descanso": {
    tiempo: "Te proponen un compromiso justo en la tarde que querías dejar libre.",
    pausa: "Empieza tu rato libre y sigues pensando en lo que queda por hacer.",
    apoyo: "Para poder desconectar te gustaría contarle a alguien cómo ha ido tu día.",
    celebrar: "Estás disfrutando de algo sencillo, como una canción o un rato al sol.",
  },
  "Entorno y hogar": {
    tiempo: "Te piden que te ocupes de una tarea de casa que no tenías prevista.",
    pausa: "Llegas a casa y ves varias cosas pendientes a la vez.",
    apoyo: "Quieres hablar con alguien de cómo te sientes en tu espacio.",
    celebrar: "Ves un rincón de casa que te resulta agradable o familiar.",
  },
}

export function coachScene(skill: Skill, context: string) {
  const setting = Object.hasOwn(situations, context) ? (context as Setting) : "Tu día a día"
  return { setting, scene: situations[setting][skill] }
}

type Choice = { label: string; example: string; insight: string; intention: string }
type Exercise = {
  prompt: string
  rehearsal: string
  paths: [Choice, Choice]
  obstacle: string
  alternatives: [Choice, Choice]
}

export const coachExercises: Record<Skill, Exercise> = {
  tiempo: {
    prompt: "¿Qué necesitas antes de responder?",
    rehearsal: "Di la frase para ti. Cambia el plazo por uno que puedas cumplir.",
    paths: [
      {
        label: "Revisar mi agenda",
        example: "Voy a mirar qué tengo pendiente. Te respondo esta tarde.",
        insight: "Das una hora de respuesta y dejas abierta tu decisión.",
        intention:
          "Antes de aceptar un compromiso, revisaré mi agenda y diré cuándo puedo responder.",
      },
      {
        label: "Pensarlo a solas",
        example: "Necesito pensarlo con calma. ¿Te puedo contestar mañana?",
        insight:
          "Pides un espacio para pensar y compruebas si a la otra persona le sirve el plazo.",
        intention: "Cuando me pidan una respuesta rápida, pediré un rato para pensarlo a solas.",
      },
    ],
    obstacle: "Te contestan «Es urgente. ¿No podrías decirme ya que sí?»",
    alternatives: [
      {
        label: "Mantener mi plazo",
        example: "Entiendo que corre prisa. Sigo necesitando ese tiempo para decidir.",
        insight: "Puedes reconocer la urgencia de la otra persona y mantener tu plazo.",
        intention: "Si me insisten, repetiré cuándo puedo responder sin adelantar mi decisión.",
      },
      {
        label: "Declinar la propuesta",
        example: "Si hace falta decidirlo ya, esta vez voy a pasar.",
        insight: "Das una respuesta clara cuando los tiempos no encajan.",
        intention: "Si el plazo no me sirve, diré que esta vez prefiero pasar.",
      },
    ],
  },
  apoyo: {
    prompt: "¿Qué clase de compañía te vendría bien?",
    rehearsal:
      "Imagina a alguien de confianza. Prueba la frase sin tener que explicar qué te pasa.",
    paths: [
      {
        label: "Que me escuchen",
        example:
          "¿Tienes cinco minutos para escucharme? Por ahora prefiero hablar sin buscar soluciones.",
        insight: "Acotas el tiempo y explicas qué tipo de escucha te serviría.",
        intention: "Cuando quiera hablar, preguntaré si tienen un rato para escucharme.",
      },
      {
        label: "Estar en compañía",
        example: "Me vendría bien estar contigo un rato. ¿Te apetece dar una vuelta?",
        insight: "Pedir una actividad concreta permite buscar compañía sin contar detalles.",
        intention: "Cuando quiera compañía, propondré un paseo corto a alguien de confianza.",
      },
    ],
    obstacle: "La otra persona dice «Me gustaría, pero ahora no puedo».",
    alternatives: [
      {
        label: "Buscar otro momento",
        example: "Gracias por decírmelo. ¿Cuándo te vendría bien?",
        insight: "Respetas su disponibilidad y mantienes abierta tu petición.",
        intention: "Si ahora no es buen momento, preguntaré cuándo podemos retomarlo.",
      },
      {
        label: "Acudir a otra persona",
        example: "Gracias por avisar. Voy a preguntar a otra persona.",
        insight: "Piensa en una segunda persona de confianza a quien te apetecería acudir.",
        intention: "Si la primera persona no está disponible, probaré a pedir compañía a otra.",
      },
    ],
  },
  pausa: {
    prompt: "¿Dónde te gustaría poner la atención un momento?",
    rehearsal: "Hazlo ahora, a tu ritmo. Si algo te incomoda, puedes cambiar de opción o parar.",
    paths: [
      {
        label: "En un objeto",
        example: "Elige un objeto cercano. Sigue su contorno y nombra un detalle.",
        insight: "Una forma o un color puede servirte de referencia al cambiar de tarea.",
        intention: "Cuando note que voy con prisa, miraré un objeto y nombraré un detalle.",
      },
      {
        label: "En una textura",
        example: "Si te apetece, toca una tela cercana. ¿Qué palabra describe su tacto?",
        insight: "Basta con describir lo que notas, aunque sigas sintiendo lo mismo.",
        intention: "Al cambiar de actividad, dedicaré un instante a notar una textura.",
      },
    ],
    obstacle: "A mitad de la pausa vuelves a pensar en lo que tienes pendiente.",
    alternatives: [
      {
        label: "Volver al detalle",
        example: "Elige una sola palabra para el detalle que habías notado.",
        insight: "Volver a un detalle también forma parte de la práctica.",
        intention: "Si me distraigo al hacer una pausa, volveré a nombrar un detalle cercano.",
      },
      {
        label: "Probar en otra transición",
        example: "Elige una señal cotidiana, como cerrar una puerta, para recordártelo.",
        insight: "Vincular la pausa a una acción conocida te da otra ocasión para practicar.",
        intention: "La próxima vez que cierre una puerta, me daré un instante para observar.",
      },
    ],
  },
  celebrar: {
    prompt: "¿Qué te gustaría conservar de ese momento?",
    rehearsal:
      "Trae el instante a la memoria sin forzarlo. También puedes elegir un detalle neutro.",
    paths: [
      {
        label: "Un detalle",
        example: "Recuerda un sonido, una palabra o un color. Completa «Me quedo con…».",
        insight: "Una imagen concreta te da una pista para volver a ese momento.",
        intention: "Al acabar el día, recordaré un detalle de un momento que me gustó.",
      },
      {
        label: "Algo que hice",
        example: "Completa «Hoy me di tiempo para…». Un gesto pequeño también vale.",
        insight: "Nombrar tu parte te ayuda a identificar qué podrías repetir.",
        intention: "Cuando algo me guste, me preguntaré qué hice para que fuera posible.",
      },
    ],
    obstacle: "Aparece la idea «Fue algo tan pequeño que casi no cuenta».",
    alternatives: [
      {
        label: "Ponerle un título",
        example: "Imagina una foto de ese momento. Dale un título de tres palabras.",
        insight: "Un título te permite conservar el instante sin medir su importancia.",
        intention: "Si algo agradable parece insignificante, le pondré un título breve.",
      },
      {
        label: "Dejar espacio a la mezcla",
        example: "Completa «También hubo…» con un detalle que puedas reconocer hoy.",
        insight: "Puedes recordar algo agradable aunque el día haya sido difícil.",
        intention: "Al repasar un día difícil, dejaré espacio para un detalle distinto si aparece.",
      },
    ],
  },
}

export function coachRecord(type: Skill, brief: boolean, intention: string, followup: boolean) {
  const text = intention.trim()
  if (!text || text.length > 500) return null
  return {
    type,
    coach: true,
    brief,
    intention: text,
    followup,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
  }
}

export type MapSection = "personalidad" | "temperamento" | "cuerpo"

type Prompt = { id: string; label: string; question: string; choices: readonly string[] }
type Exercise = {
  title: string
  guide: string
  art: number
  fields: Prompt[]
  note: string
  hint: string
  privacy: string
  next: { href: string; label: string }
}

const frequency = ["Casi nunca", "A veces", "A menudo", "Casi siempre", "Depende"]

export const exercises: Record<MapSection, Exercise> = {
  personalidad: {
    title: "Mis tendencias",
    guide: "Piensa en un entorno concreto, como tu casa o tu trabajo. ¿Con qué frecuencia te reconoces en estas situaciones?",
    art: 11,
    fields: [
      { id: "openness", label: "Apertura", question: "Me interesa probar una manera nueva de hacer las cosas.", choices: frequency },
      { id: "planning", label: "Organización", question: "Antes de empezar algo, preparo un plan.", choices: frequency },
      { id: "social", label: "Sociabilidad", question: "Busco ocasiones para conversar con otras personas.", choices: frequency },
      { id: "cooperation", label: "Cooperación", question: "Cuando hay desacuerdos, intento entender a la otra persona.", choices: frequency },
      { id: "sensitivity", label: "Sensibilidad emocional", question: "Una preocupación sigue conmigo una vez que pasa la situación.", choices: frequency },
    ],
    note: "¿Cuándo fue diferente?",
    hint: "Anota el entorno que elegiste y una excepción. Por ejemplo, en el trabajo suelo hacer un plan y en casa me gusta improvisar.",
    privacy: "Inspirado en el modelo de los cinco grandes rasgos. Es una reflexión personal, sin puntuación ni diagnóstico.",
    next: { href: "/mi-mapa?vista=temperamento", label: "Explorar mi temperamento" },
  },
  temperamento: {
    title: "Mi ritmo de reacción",
    guide: "Recuerda una conversación en un lugar ruidoso. ¿Qué pasó en los primeros minutos y después?",
    art: 4,
    fields: [
      { id: "attention", label: "Atención", question: "¿Cuánto te costó seguir la conversación?", choices: ["Poco", "Algo", "Bastante", "Mucho", "No lo sé"] },
      { id: "intensity", label: "Intensidad", question: "¿Cómo sentiste tu reacción al ruido?", choices: ["Suave", "Moderada", "Intensa", "Cambió con el tiempo"] },
      { id: "recovery", label: "Recuperación", question: "¿Qué te gustaría probar para recuperar el foco?", choices: ["Un rato a solas", "Moverme", "Hablar", "Bajar el ruido", "No lo sé"] },
    ],
    note: "Mi próximo experimento",
    hint: "Piensa dónde podrías probarlo y qué te indicaría que te sirvió. Vuelve luego para anotar cómo te fue.",
    privacy: "Una situación aislada no define tu temperamento. Puedes repetir el ejercicio en otro contexto.",
    next: { href: "/practicar?tipo=tiempo", label: "Practicar una pausa" },
  },
  cuerpo: {
    title: "Señales del cuerpo",
    guide: "¿Cómo llegas a este momento? Observa qué notas ahora y cómo coincide con lo que sientes.",
    art: 8,
    fields: [
      { id: "rest", label: "Descanso", question: "¿Cómo descansaste?", choices: ["Poco", "A ratos", "Bien", "No lo sé"] },
      { id: "energy", label: "Energía", question: "¿Cuánta energía sientes ahora?", choices: ["Poca", "Intermedia", "Mucha", "Va cambiando"] },
      { id: "sensation", label: "Sensaciones", question: "¿Qué llama tu atención?", choices: ["Tensión", "Ligereza", "Cansancio", "Inquietud", "Otra sensación", "Nada en particular"] },
    ],
    note: "Lo que noté",
    hint: "Compara dos días con tareas parecidas y distinto descanso. ¿Qué cambió en tu forma de responder?",
    privacy: "Sin fotos ni medidas. Tu aspecto físico no se utiliza para inferir rasgos de personalidad ni hacer diagnósticos.",
    next: { href: "/momento?paso=cuerpo", label: "Ubicar una sensación y registrar mi emoción" },
  },
}

export function isSection(value: unknown): value is MapSection {
  return typeof value === "string" && Object.hasOwn(exercises, value)
}

export function mapAnswers(section: MapSection, data: Record<string, unknown>) {
  const values: Record<string, string> = {}
  for (const { id, choices } of exercises[section].fields) {
    const value = data[id]
    if (typeof value === "string" && choices.includes(value)) values[id] = value
  }
  if (typeof data.note === "string" && data.note.trim()) values.note = data.note.trim().slice(0, 1000)
  return values
}

export const practices = {
  tiempo: "Practicar cómo pedir tiempo",
  pausa: "Practicar una pausa",
  apoyo: "Practicar cómo pedir apoyo",
  celebrar: "Practicar cómo celebrar un avance",
}

// Solo estas preguntas editoriales pueden pasar al diario. El texto enviado
// por el proveedor no se interpola en ninguna pregunta ni ruta.
function prompt(focus: string, question: string, skill: keyof typeof practices) {
  return { focus, question, skill }
}

export const themes = {
  Sol: prompt("Lo que quiero cuidar", "¿Qué me gustaría sostener aunque cambien mis planes?", "celebrar"),
  Luna: prompt("Lo que me da calma", "¿Dónde me permito bajar la guardia y qué me ayuda a hacerlo?", "apoyo"),
  Ascendente: prompt("Cómo me presento", "¿Qué parte de mí muestro cuando llego a un grupo nuevo?", "pausa"),
  Mercurio: prompt("Mi forma de hablar", "¿Qué me gustaría poder explicar sin tener que responder de inmediato?", "tiempo"),
  Venus: prompt("Afecto", "¿Cómo me gustaría recibir cariño cuando tengo un día difícil?", "apoyo"),
  Marte: prompt("Impulso", "¿Qué noto justo antes de actuar por impulso?", "pausa"),
  Júpiter: prompt("Curiosidad", "¿Qué descubrí al probar algo nuevo esta semana?", "celebrar"),
  Saturno: prompt("Límites", "¿Qué compromiso quiero revisar antes de volver a decir que sí?", "tiempo"),
  Urano: prompt("Cambios", "¿Qué necesito para afrontar un cambio que no elegí?", "apoyo"),
  Neptuno: prompt("Imaginación", "¿Qué parte de esta historia imaginé y qué parte observé?", "pausa"),
  Plutón: prompt("Transformaciones", "¿Qué cambio pequeño me costó más de lo que parece?", "celebrar"),
  Otro: prompt("Una mirada distinta", "¿Qué he aprendido sobre mí al mirar esta situación con más calma?", "pausa"),
  casa1: prompt("Inicios", "¿Qué hago cuando llego a un lugar en el que aún no conozco a nadie?", "pausa"),
  casa2: prompt("Recursos", "¿Qué recurso personal me ayudó esta semana?", "celebrar"),
  casa3: prompt("Conversaciones", "¿Qué conversación pendiente me gustaría preparar con tiempo?", "tiempo"),
  casa4: prompt("Hogar", "¿Qué gesto me ayuda a sentirme en casa?", "apoyo"),
  casa5: prompt("Creatividad", "¿Cuándo fue la última vez que hice algo por el placer de hacerlo?", "celebrar"),
  casa6: prompt("Rutinas", "¿En qué momento de mi día me vendría bien parar un minuto?", "pausa"),
  casa7: prompt("Acuerdos", "¿Qué necesito pedir antes de comprometerme con otra persona?", "tiempo"),
  casa8: prompt("Confianza", "¿Qué me haría sentir seguridad al compartir una preocupación?", "apoyo"),
  casa9: prompt("Aprendizaje", "¿Qué idea nueva cambió mi manera de ver una situación?", "celebrar"),
  casa10: prompt("Metas", "¿Qué avance quiero reconocer, aunque aún me quede camino?", "celebrar"),
  casa11: prompt("Comunidad", "¿Con quién me gustaría contar para un próximo paso?", "apoyo"),
  casa12: prompt("Descanso", "¿Qué podría dejar para mañana para cuidar mi descanso?", "tiempo"),
  Conjunction: prompt("Encuentros", "¿Qué dos necesidades aparecieron juntas en mi última decisión?", "pausa"),
  Sextile: prompt("Colaboración", "¿Qué se me hizo más fácil en compañía?", "apoyo"),
  Square: prompt("Fricción", "¿En qué situación me gustaría darme tiempo antes de responder?", "tiempo"),
  Trine: prompt("Facilidad", "¿Qué me salió bien sin darme cuenta?", "celebrar"),
  Opposition: prompt("Dos perspectivas", "¿Qué parte de la otra postura puedo entender sin renunciar a lo que necesito?", "pausa"),
}

export type Theme = keyof typeof themes

export function questionMoment(theme: Theme) {
  return { word: "Reflexión", note: themes[theme].question, context: "Diario" }
}

export function practicePath(theme: Theme) {
  return `/itinerario?habilidad=${themes[theme].skill}`
}

/**
 * Vídeos propios de Mitra. Fuente única: la usan la portada, el botón
 * «Por qué esta herramienta» de cada herramienta y la página /como-funciona.
 *
 * Se producen con `scripts/video` (guion, storyboard y render) y se guardan en
 * un depósito privado de Cloudflare R2. La dirección es siempre
 * `/videos/<id>.mp4`: `app/videos/[file]` comprueba el acceso y firma el enlace.
 */

export type ToolVideoId =
  | "momentos"
  | "diario"
  | "rueda"
  | "entrenador"
  | "mapa"
  | "academia"
  | "comunidad"

export interface MitraVideo {
  id: string
  title: string
  /** Una frase: qué se entiende al terminar de verlo. */
  summary: string
  seconds: number
  sources: { label: string; url: string }[]
}

export interface ToolVideo extends MitraVideo {
  id: ToolVideoId
  tool: string
  href: string
}

export const TOOL_VIDEOS: ToolVideo[] = [
  {
    id: "momentos",
    tool: "Momentos",
    href: "/momento",
    title: "Ponerle nombre a lo que sientes",
    summary: "Qué cambia cuando pasas de notar una emoción a nombrarla.",
    seconds: 50,
    sources: [
      { label: "Lieberman y otros, 2007", url: "https://pubmed.ncbi.nlm.nih.gov/17576282/" },
    ],
  },
  {
    id: "diario",
    tool: "Diario",
    href: "/reflexion",
    title: "Escribir para entender",
    summary: "De dónde viene la escritura expresiva y qué puedes esperar de ella.",
    seconds: 53,
    sources: [
      { label: "Pennebaker y Beall, 1986", url: "https://pubmed.ncbi.nlm.nih.gov/3745650/" },
      { label: "Frattaroli, 2006", url: "https://pubmed.ncbi.nlm.nih.gov/17073523/" },
    ],
  },
  {
    id: "rueda",
    tool: "Rueda de la vida",
    href: "/rueda-de-la-vida",
    title: "La Rueda de la Vida, sin exagerar",
    summary: "Qué es, qué no es, y por qué lo útil es volver a hacerla.",
    seconds: 54,
    sources: [
      { label: "Origen de la rueda", url: "https://positivepsychology.com/wheel-of-life/" },
      { label: "Harkin y otros, 2016", url: "https://eprints.whiterose.ac.uk/87431" },
    ],
  },
  {
    id: "entrenador",
    tool: "Entrenador",
    href: "/entrenador",
    title: "Ensayar antes de la conversación",
    summary: "Por qué practicar una frase en frío ayuda a decirla en caliente.",
    seconds: 52,
    sources: [
      {
        label: "Gollwitzer y Sheeran, 2006",
        url: "https://kops.uni-konstanz.de/entities/publication/2e749bfb-8533-437c-8203-7e788c910c5f",
      },
    ],
  },
  {
    id: "mapa",
    tool: "Mi mapa",
    href: "/mi-mapa",
    title: "El cuerpo también da pistas",
    summary: "Dónde se sienten las emociones y qué hacer con esa información.",
    seconds: 51,
    sources: [
      { label: "Nummenmaa y otros, 2014", url: "https://pubmed.ncbi.nlm.nih.gov/24379370/" },
    ],
  },
  {
    id: "academia",
    tool: "Academia",
    href: "/library",
    title: "Aprender para que se quede",
    summary: "Por qué cada clase termina con algo que tienes que recordar o hacer.",
    seconds: 49,
    sources: [
      { label: "Roediger y Karpicke, 2006", url: "https://pubmed.ncbi.nlm.nih.gov/16507066/" },
    ],
  },
  {
    id: "comunidad",
    tool: "Círculos",
    href: "/taberna",
    title: "Por qué practicar en compañía",
    summary: "Qué se sabe sobre los vínculos, y qué no promete un grupo.",
    seconds: 52,
    sources: [
      {
        label: "Holt-Lunstad y otros, 2010",
        url: "https://journals.plos.org/plosmedicine/article?id=10.1371/journal.pmed.1000316",
      },
    ],
  },
]

/** Presentación de la portada. Los capítulos coinciden con el montaje. */
export const VSL = { id: "vsl", seconds: 93 } as const

export const toolVideo = (id: ToolVideoId) => TOOL_VIDEOS.find((video) => video.id === id)!

/** Los que ve cualquiera, sin cuenta: la portada y el porqué de cada herramienta. */
export const isPublicVideo = (id: string) => id === VSL.id || TOOL_VIDEOS.some((video) => video.id === id)

export const videoFiles = (id: string) => ({
  src: `/videos/${id}.mp4`,
  captions: `/videos/${id}.vtt`,
  poster: `/videos/${id}.webp`,
})

export function videoLength(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, "0")}`
}

/** Los que se suben desde el panel empiezan así: no traen subtítulos ni portada. */
export const UPLOAD_PREFIX = "subida-"

/** Vídeos producidos aquí y guardados en una clase como «/videos/<id>.mp4»: traen subtítulos y portada. */
export function ownVideo(src: string) {
  const id = src.match(/^\/videos\/(?!subida-)([a-z0-9-]+)\.mp4$/)?.[1]
  return id ? videoFiles(id) : null
}

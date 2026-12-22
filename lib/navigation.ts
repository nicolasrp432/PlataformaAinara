import {
  Sun,
  Signpost,
  Footprints,
  Route,
  ChartNoAxesCombined,
  CalendarRange,
  Compass,
  LifeBuoy,
  Sprout,
  createLucideIcon,
  CalendarDays,
  User,
  UsersRound,
  MessagesSquare,
  Bot,
  Trophy,
  ChartPie,
  type LucideIcon,
} from "lucide-react"

// The two open leaves repeat the seed in the Mitra wordmark.
const BookOpen = createLucideIcon("MitraBook", [
  ["path", { d: "M12 12Q8 9 2 10v10q6-1 10 2 4-3 10-2V10q-6-1-10 2v10", key: "pages" }],
  ["path", { d: "M12 12V8Q12 2 19 2q0 6-7 6M12 9Q6 9 6 4q6 0 6 5", key: "sprout" }],
])
const NotebookPen = createLucideIcon("MitraJournal", [
  [
    "path",
    { d: "M19 11v9q0 2-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h6M2 8h4m-4 5h4m-4 5h4", key: "binding" },
  ],
  ["path", { d: "M10 15l6-7m-4 5Q10 4 22 2q-1 11-10 11", key: "quill" }],
])

export interface NavItem {
  name: string
  href: string
  icon: LucideIcon
  /** Etiqueta corta para la barra inferior móvil, donde el ancho es escaso */
  shortName?: string
  /**
   * Requiere acceso completo. Debe coincidir con `CONTENT_PREFIXES` de
   * `lib/access.ts`, que es quien lo hace cumplir en el middleware. Se marca
   * aquí para poder pintar el candado: un usuario gratuito que pulsa y acaba
   * en facturación sin aviso vive el redirect como un fallo, no como un
   * límite del plan.
   */
  requiresMembership?: boolean
}

/**
 * Navegación principal de la plataforma. Fuente única para el sidebar de
 * escritorio y para la barra inferior + hoja "Más" de móvil.
 */
export const PLATFORM_NAV: NavItem[] = [
  { name: "Hoy", href: "/dashboard", icon: Sun },
  { name: "Diario", href: "/reflexion", icon: NotebookPen },
  { name: "Academia", href: "/library", icon: BookOpen },
  { name: "Círculos", href: "/taberna", icon: UsersRound, requiresMembership: true },
  { name: "Mi mapa", href: "/mi-mapa", icon: Compass },
  { name: "Mi guía", href: "/acompanamiento", icon: Signpost },
  { name: "Entrenador", shortName: "Entrenar", href: "/entrenador", icon: Footprints },
  { name: "Mi jardín", href: "/practicar", icon: Sprout },
  { name: "Rueda de la vida", href: "/rueda-de-la-vida", icon: ChartPie, shortName: "Mi rueda" },
  {
    name: "Rutina y logros",
    href: "/quest",
    icon: Trophy,
    shortName: "Logros",
    requiresMembership: true,
  },
  { name: "Mensajes", href: "/messages", icon: MessagesSquare, shortName: "Mensajes" },
  { name: "Mentoría", href: "/mentorship", icon: CalendarDays, requiresMembership: true },
  { name: "Asistente IA", href: "/assistant", icon: Bot, requiresMembership: true },
  { name: "Perfil", href: "/profile", icon: User },
  { name: "Mi evolución", href: "/mi-mapa/evolucion", icon: ChartNoAxesCombined },
  { name: "Mi itinerario", href: "/itinerario", icon: Route },
  { name: "Revisión mensual", href: "/entrenador/mes", icon: CalendarRange },
  { name: "Ayuda", href: "/ayuda", icon: LifeBuoy },
]

function destinations(...paths: string[]) {
  return paths.map((path) => PLATFORM_NAV.find((item) => item.href === path)!)
}

export const PRIMARY_NAV = destinations("/dashboard", "/entrenador", "/reflexion", "/library")

export const EXPLORE_GROUPS = [
  {
    title: "Conocerme",
    tone: "bg-[#f9edcc] text-[#77521b]",
    items: destinations("/mi-mapa", "/rueda-de-la-vida", "/mi-mapa/evolucion", "/entrenador/mes"),
  },
  {
    title: "Seguir practicando",
    tone: "bg-[#e2f1e8] text-[#265646]",
    items: destinations("/acompanamiento", "/practicar", "/itinerario", "/quest"),
  },
  {
    title: "En compañía",
    tone: "bg-[#eee9f7] text-[#594280]",
    items: destinations("/taberna", "/messages", "/mentorship", "/assistant"),
  },
]

export function activePrimary(pathname: string | null) {
  return PRIMARY_NAV.find((item) => isNavItemActive(pathname, item.href))?.href
}

export function isNavItemActive(pathname: string | null, href: string) {
  if (!pathname) return false
  if (pathname === "/mi-mapa/evolucion" && href === "/mi-mapa") return false
  if (pathname?.startsWith("/mensajes") && href === "/messages") return true
  if (pathname === "/momento" && href === "/reflexion") return true
  if (href === "/library" && pathname === "/itinerario") return true
  if (href === "/library" && /^\/(formations|learn)(\/|$)/.test(pathname)) return true
  return pathname === href || pathname.startsWith(href + "/")
}

/**
 * Rutas inmersivas: ocupan toda la pantalla y traen su propia navegación
 * (el visor de lección ya tiene barra inferior propia con Contenido /
 * Comentarios / IA). Ahí se ocultan la cabecera y la barra global de móvil.
 */
export function isImmersiveRoute(pathname: string | null) {
  return Boolean(pathname?.startsWith("/learn/"))
}

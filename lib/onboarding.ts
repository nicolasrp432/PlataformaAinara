/**
 * Lógica pura de los recorridos de bienvenida de Mitra (plataforma y panel admin).
 *
 * Regla principal:
 * - Cada usuario ve el tour de plataforma **una sola vez** si aún no lo ha
 *   completado u omitido (incluidos usuarios ya creados que nunca lo vieron).
 * - Cada administrador ve el tour del panel de administración **una sola vez**
 *   al entrar en `/admin` si aún no lo ha completado u omitido.
 */

export const PLATFORM_TOUR_VERSION = "v2"
export const PLATFORM_TOUR_STORAGE_PREFIX = `mitra:platform-tour:${PLATFORM_TOUR_VERSION}:`
export const PLATFORM_TOUR_OPEN_EVENT = "mitra:open-platform-tour"

export const ADMIN_TOUR_VERSION = "v1"
export const ADMIN_TOUR_STORAGE_PREFIX = `mitra:admin-tour:${ADMIN_TOUR_VERSION}:`
export const ADMIN_TOUR_OPEN_EVENT = "mitra:open-admin-tour"

export const DEFAULT_WELCOME_MESSAGE =
  "Elige lo que te serviría hoy. Tu recorrido se adapta a lo que quieras practicar."

export const WELCOME_OPTIONS = [
  {
    key: "conocer",
    title: "Conocerme mejor",
    art: 11,
    prompt: "Piensa en una situación en la que reaccionaste de forma inesperada. En Mi mapa podrás observar qué cambió.",
  },
  {
    key: "equilibrio",
    title: "Revisar mi Rueda de la Vida",
    art: null,
    prompt: "Recorre ocho áreas de tu vida. Elige una que quieras cuidar y un paso pequeño para esta semana.",
  },
  {
    key: "practicar",
    title: "Practicar una habilidad",
    art: 9,
    prompt: "¿Te gustaría pedir tiempo antes de decir que sí? Puedes ensayar esa frase o elegir otra habilidad.",
  },
  {
    key: "registrar",
    title: "Registrar cómo me siento",
    art: 8,
    prompt: "Empieza por lo que notas en tu cuerpo. Si te cuesta ponerle nombre a la emoción, puedes indicarlo.",
  },
] as const

export const DEFAULT_ADMIN_WELCOME_MESSAGE =
  "¿Quieres hacer un recorrido rápido para ubicar todas las herramientas de gestión del panel?"

export interface OnboardingEligibilityInput {
  role?: string | null
  /** Valor explícito de `profiles.platform_tour_completed_at` (migración 0035). */
  platformTourCompletedAt?: string | null
  /** Metadatos de Supabase Auth (`user.user_metadata`). */
  userMetadata?: Record<string, unknown> | null
}

export interface AdminOnboardingEligibilityInput {
  role?: string | null
  /** Valor explícito de `profiles.admin_tour_completed_at` (migración 0035). */
  adminTourCompletedAt?: string | null
  /** Metadatos de Supabase Auth (`user.user_metadata`). */
  userMetadata?: Record<string, unknown> | null
}

/**
 * Decide si debe mostrarse automáticamente la bienvenida + tour de plataforma.
 */
export function shouldAutoStartPlatformTour(
  input: OnboardingEligibilityInput
): boolean {
  if (input.platformTourCompletedAt) return false

  const metadata = input.userMetadata ?? {}
  const completedInMetadata =
    typeof metadata.platform_tour_completed_at === "string" &&
    metadata.platform_tour_completed_at.length > 0

  return !completedInMetadata
}

/**
 * Decide si debe mostrarse automáticamente la bienvenida + tour del panel admin.
 */
export function shouldAutoStartAdminTour(
  input: AdminOnboardingEligibilityInput
): boolean {
  if (input.role !== "admin") return false
  if (input.adminTourCompletedAt) return false

  const metadata = input.userMetadata ?? {}
  const completedInMetadata =
    typeof metadata.admin_tour_completed_at === "string" &&
    metadata.admin_tour_completed_at.length > 0

  return !completedInMetadata
}

export function tourStorageKey(userId: string): string {
  return `${PLATFORM_TOUR_STORAGE_PREFIX}${userId}`
}

export function adminTourStorageKey(userId: string): string {
  return `${ADMIN_TOUR_STORAGE_PREFIX}${userId}`
}

export interface SpotlightRect {
  top: number
  left: number
  width: number
  height: number
}

export interface PopoverLayout {
  left: number
  top: number
  width: number
  maxHeight: number
}

const VIEWPORT_MARGIN = 16
const SPOTLIGHT_GAP = 18

/**
 * Calcula una posición 100 % contenida dentro del viewport para la tarjeta del
 * tour, usando la altura real medida de la tarjeta para que los botones nunca
 * se recorten ni salgan de la pantalla en ordenador ni en móvil.
 */
export function computeSafePopoverLayout(params: {
  rect: SpotlightRect | null
  viewportW: number
  viewportH: number
  cardHeight: number
  maxCardWidth?: number
}): PopoverLayout {
  const { rect, viewportW, viewportH, cardHeight, maxCardWidth = 388 } = params
  const width = Math.min(maxCardWidth, Math.max(280, viewportW - VIEWPORT_MARGIN * 2))
  const maxHeight = Math.max(240, viewportH - VIEWPORT_MARGIN * 2)
  const effectiveHeight = Math.min(Math.max(cardHeight, 260), maxHeight)

  const clampX = (x: number) =>
    Math.max(VIEWPORT_MARGIN, Math.min(x, viewportW - width - VIEWPORT_MARGIN))
  const clampY = (y: number) =>
    Math.max(VIEWPORT_MARGIN, Math.min(y, viewportH - effectiveHeight - VIEWPORT_MARGIN))

  if (!rect) {
    return {
      left: clampX((viewportW - width) / 2),
      top: clampY((viewportH - effectiveHeight) / 2),
      width,
      maxHeight,
    }
  }

  const isDesktop = viewportW >= 768

  if (isDesktop) {
    // 1. Elemento en sidebar izquierdo → colocar a su derecha, centrado en vertical
    const rightSpace = viewportW - (rect.left + rect.width) - VIEWPORT_MARGIN
    if (rect.left < 290 && rightSpace >= width + SPOTLIGHT_GAP) {
      return {
        left: clampX(rect.left + rect.width + SPOTLIGHT_GAP),
        top: clampY(rect.top + rect.height / 2 - effectiveHeight / 2),
        width,
        maxHeight,
      }
    }

    // 2. Espacio suficiente debajo del elemento
    const belowTop = rect.top + rect.height + SPOTLIGHT_GAP
    if (belowTop + effectiveHeight <= viewportH - VIEWPORT_MARGIN) {
      return {
        left: clampX(rect.left + rect.width / 2 - width / 2),
        top: belowTop,
        width,
        maxHeight,
      }
    }

    // 3. Espacio suficiente encima del elemento
    const aboveTop = rect.top - effectiveHeight - SPOTLIGHT_GAP
    if (aboveTop >= VIEWPORT_MARGIN) {
      return {
        left: clampX(rect.left + rect.width / 2 - width / 2),
        top: aboveTop,
        width,
        maxHeight,
      }
    }

    // 4. Espacio a la derecha o a la izquierda de la tarjeta resaltada
    if (rightSpace >= width + SPOTLIGHT_GAP) {
      return {
        left: clampX(rect.left + rect.width + SPOTLIGHT_GAP),
        top: clampY(rect.top),
        width,
        maxHeight,
      }
    }
    const leftSpace = rect.left - VIEWPORT_MARGIN
    if (leftSpace >= width + SPOTLIGHT_GAP) {
      return {
        left: clampX(rect.left - width - SPOTLIGHT_GAP),
        top: clampY(rect.top),
        width,
        maxHeight,
      }
    }
  } else {
    // Móvil: priorizar espacio por encima de la barra inferior o por debajo del elemento
    const aboveTop = rect.top - effectiveHeight - SPOTLIGHT_GAP
    if (rect.top > viewportH * 0.5 && aboveTop >= VIEWPORT_MARGIN) {
      return {
        left: clampX((viewportW - width) / 2),
        top: aboveTop,
        width,
        maxHeight,
      }
    }
    const belowTop = rect.top + rect.height + SPOTLIGHT_GAP
    if (belowTop + effectiveHeight <= viewportH - VIEWPORT_MARGIN) {
      return {
        left: clampX((viewportW - width) / 2),
        top: belowTop,
        width,
        maxHeight,
      }
    }
  }

  // Respaldo garantizado: centrado dentro de los márgenes seguros
  return {
    left: clampX((viewportW - width) / 2),
    top: clampY((viewportH - effectiveHeight) / 2),
    width,
    maxHeight,
  }
}

export type TourStepIcon =
  | "dashboard"
  | "library"
  | "journal"
  | "wheel"
  | "quest"
  | "community"
  | "mentorship"
  | "assistant"

export interface PlatformTourStep {
  id: string
  icon: TourStepIcon
  eyebrow: string
  title: string
  description: string
  tip: string
  /** Selectores CSS en orden de prioridad para resaltar en escritorio / móvil. */
  targets: string[]
  /** Destino sugerido para explorar esa sección al terminar. */
  href: string
  ctaLabel: string
  /** Si true, en plan gratuito se añade una nota transparente sobre suscripción. */
  requiresMembership?: boolean
}

export const PLATFORM_TOUR_STEPS: readonly PlatformTourStep[] = [
  {
    id: "dashboard-progress",
    icon: "dashboard",
    eyebrow: "1 · Hoy",
    title: "Empieza por cómo te sientes",
    description:
      "Elige una emoción, anota lo que necesitas o entra directamente a una pausa de un minuto.",
    tip: "Puedes pasar si aún no encuentras la palabra. El registro de momentos no suma puntos.",
    targets: ['[data-tour="dashboard-header"]', '[data-tour="nav-dashboard"]'],
    href: "/dashboard",
    ctaLabel: "Volver a Hoy",
  },
  {
    id: "library",
    icon: "library",
    eyebrow: "2 · Academia",
    title: "Ensaya algo que puedas usar hoy",
    description:
      "Prueba una conversación, practica una pausa o sigue una formación. En Mi jardín puedes revisar cómo te fue.",
    tip: "Incluso con cuenta gratuita puedes ver completa la 1ª clase de cada formación.",
    targets: [
      '[data-tour="nav-library"]',
      '[data-tour="mobile-nav-library"]',
      '[data-tour="dashboard-continue"]',
    ],
    href: "/library",
    ctaLabel: "Explorar Academia",
  },
  {
    id: "journal",
    icon: "journal",
    eyebrow: "3 · Mi diario",
    title: "Un día puede tener muchos momentos",
    description:
      "Guarda un momento rápido o añade contexto y sensaciones. Tu reflexión del día sigue en el calendario.",
    tip: "Tus notas no se publican en Círculos. Puedes editarlas o eliminarlas.",
    targets: [
      '[data-tour="nav-reflexion"]',
      '[data-tour="mobile-nav-reflexion"]',
      '[data-tour="dashboard-reflexion"]',
    ],
    href: "/reflexion",
    ctaLabel: "Abrir mi diario",
  },
  {
    id: "life-wheel",
    icon: "wheel",
    eyebrow: "4 · Mi mapa",
    title: "Explora tus tendencias",
    description:
      "Observa cómo reaccionas, qué notas en el cuerpo y qué cambia según la situación.",
    tip: "Abre Explorar y elige Mi evolución para comparar tus respuestas y ensayos semana a semana.",
    targets: [
      '[data-tour="nav-map"]',
      '[data-tour="mobile-nav-map"]',
      '[data-tour="nav-more"]', '[data-tour="mobile-nav-more"]',
    ],
    href: "/mi-mapa",
    ctaLabel: "Explorar mi mapa",
  },
  {
    id: "wheel-focus",
    icon: "wheel",
    eyebrow: "5 · Rueda de la Vida",
    title: "Elige una prioridad para esta semana",
    description:
      "Puntúa ocho áreas según cómo te sientes hoy. Decide cuál quieres cuidar y escribe un paso concreto.",
    tip: "Puedes convertir esa prioridad en un objetivo y volver para comparar tus ruedas.",
    targets: ['[data-tour="nav-wheel"]', '[data-tour="nav-more"]', '[data-tour="mobile-nav-more"]'],
    href: "/rueda-de-la-vida",
    ctaLabel: "Abrir mi rueda",
  },
  {
    id: "quest",
    icon: "quest",
    eyebrow: "6 · Logros",
    title: "Misiones e insignias",
    description:
      "Desbloquea insignias y cumple misiones conforme avanzas en tus clases y prácticas diarias.",
    tip: "Tu nivel y barra de experiencia se actualizan al instante en el menú.",
    targets: [
      '[data-tour="nav-quest"]',
      '[data-tour="nav-more"]', '[data-tour="mobile-nav-more"]',
      '[data-tour="dashboard-stats"]',
    ],
    href: "/quest",
    ctaLabel: "Ver mis logros",
    requiresMembership: true,
  },
  {
    id: "community",
    icon: "community",
    eyebrow: "7 · Círculos y Mensajes",
    title: "Decide qué apoyo buscas",
    description:
      "Puedes pedir escucha, ideas o experiencias similares. Verás quién podrá leer tu texto antes de publicarlo.",
    tip: "Abre Explorar para ir a Círculos. Usa la lupa para buscar personas por nombre.",
    targets: [
      '[data-tour="nav-taberna"]',
      '[data-tour="nav-more"]', '[data-tour="mobile-nav-more"]',
      '[data-tour="nav-messages"]',
    ],
    href: "/taberna",
    ctaLabel: "Visitar Círculos",
    requiresMembership: true,
  },
  {
    id: "mentorship",
    icon: "mentorship",
    eyebrow: "8 · Mentoría 1 a 1",
    title: "Sesiones personales con Ainara",
    description:
      "Elige fecha y horario disponible para reservar tu acompañamiento 1 a 1 y consulta tus citas.",
    tip: "El enlace de videollamada aparecerá en tu calendario al confirmarse la sesión.",
    targets: [
      '[data-tour="nav-mentorship"]',
      '[data-tour="nav-more"]', '[data-tour="mobile-nav-more"]',
      '[data-tour="dashboard-quick-actions"]',
    ],
    href: "/mentorship",
    ctaLabel: "Ver Mentoría",
    requiresMembership: true,
  },
  {
    id: "assistant",
    icon: "assistant",
    eyebrow: "9 · Asistente IA y Perfil",
    title: "Mitra IA y tu carta natal",
    description:
      "Resuelve dudas y resume clases con el Asistente IA, y personaliza tu perfil o calcula tu carta natal.",
    tip: "El Asistente IA también está disponible dentro de cada lección.",
    targets: [
      '[data-tour="nav-assistant"]',
      '[data-tour="nav-profile"]',
      '[data-tour="dashboard-quick-actions"]',
      '[data-tour="nav-more"]', '[data-tour="mobile-nav-more"]',
    ],
    href: "/assistant",
    ctaLabel: "Probar el Asistente",
    requiresMembership: true,
  },
] as const

export type AdminTourStepIcon =
  | "overview"
  | "content"
  | "users"
  | "mentorship"
  | "community"
  | "settings"

export interface AdminTourStep {
  id: string
  icon: AdminTourStepIcon
  eyebrow: string
  title: string
  description: string
  tip: string
  targets: string[]
  href: string
  ctaLabel: string
}

export const ADMIN_TOUR_STEPS: readonly AdminTourStep[] = [
  {
    id: "admin-overview",
    icon: "overview",
    eyebrow: "1 · Resumen",
    title: "El pulso de tu plataforma",
    description:
      "Consulta en tiempo real usuarios registrados, inscripciones, formaciones publicadas y lecciones completadas.",
    tip: "Debajo verás las últimas cuentas creadas y el contenido editado recientemente.",
    targets: ['[data-tour="admin-stats"]', '[data-tour="admin-header"]'],
    href: "/admin",
    ctaLabel: "Quedarme en Resumen",
  },
  {
    id: "admin-content",
    icon: "content",
    eyebrow: "2 · Contenido",
    title: "Formaciones, Módulos, Lecciones y Quizzes",
    description:
      "Crea programas, reordena lecciones arrastrando, sube vídeos, añade recursos y configura quizzes.",
    tip: "Usa la vista previa en cada formación o lección antes de publicarla.",
    targets: [
      '[data-tour="admin-nav-formations"]',
      '[data-tour="admin-recent-formations"]',
      '[data-tour="admin-daily-actions"]',
    ],
    href: "/admin/content/formations",
    ctaLabel: "Ir a Formaciones",
  },
  {
    id: "admin-users",
    icon: "users",
    eyebrow: "3 · Usuarios",
    title: "Roles, suscripciones y accesos",
    description:
      "Busca cuentas, cambia roles, concede acceso permanente manual sin Stripe o restablece contraseñas.",
    tip: "Los filtros por rol y estado se guardan en la URL para trabajar sin perder tu búsqueda.",
    targets: [
      '[data-tour="admin-nav-users"]',
      '[data-tour="admin-recent-users"]',
      '[data-tour="admin-daily-actions"]',
    ],
    href: "/admin/users",
    ctaLabel: "Gestionar usuarios",
  },
  {
    id: "admin-mentorship",
    icon: "mentorship",
    eyebrow: "4 · Mentoría y Certificados",
    title: "Agenda 1 a 1 y diplomas PDF",
    description:
      "Configura horarios disponibles, gestiona reservas y emite certificados descargables en PDF.",
    tip: "Al cancelar una cita se libera el hueco automáticamente y se avisa al usuario.",
    targets: [
      '[data-tour="admin-nav-mentorship"]',
      '[data-tour="admin-nav-certificates"]',
      '[data-tour="admin-header"]',
    ],
    href: "/admin/mentorship",
    ctaLabel: "Abrir Agenda de mentoría",
  },
  {
    id: "admin-community",
    icon: "community",
    eyebrow: "5 · Comunidad y Avisos",
    title: "Comentarios, Testimonios y Notificaciones",
    description:
      "Modera comentarios de lecciones, aprueba testimonios en vídeo y envía campañas de notificaciones.",
    tip: "Las campañas se pueden dirigir a inscritos de una formación concreta sin duplicados.",
    targets: [
      '[data-tour="admin-nav-comments"]',
      '[data-tour="admin-nav-notifications"]',
      '[data-tour="admin-nav-testimonials"]',
    ],
    href: "/admin/comments",
    ctaLabel: "Revisar comunidad",
  },
  {
    id: "admin-analytics-settings",
    icon: "settings",
    eyebrow: "6 · Analíticas y Ajustes",
    title: "Métricas y configuración general",
    description:
      "Revisa tasas de progreso, formaciones más activas y personaliza el nombre o mensaje de bienvenida.",
    tip: "El mensaje guardado en Configuración se refleja en vivo en la plataforma.",
    targets: [
      '[data-tour="admin-nav-analytics"]',
      '[data-tour="admin-nav-settings"]',
      '[data-tour="admin-daily-actions"]',
    ],
    href: "/admin/settings",
    ctaLabel: "Ir a Configuración",
  },
] as const

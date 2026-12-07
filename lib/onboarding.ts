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
  "Este es tu espacio de calma, claridad y crecimiento personal. En menos de un minuto te mostramos dónde está cada herramienta y las novedades para que te sientas como en casa desde hoy."

export const DEFAULT_ADMIN_WELCOME_MESSAGE =
  "Desde aquí gobiernas todo el ecosistema de Mitra: formaciones, usuarios, mentorías, certificados, comunidad y analíticas. En un minuto te mostramos cómo moverte con agilidad."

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
 *
 * Devuelve `true` para cualquier usuario que todavía NO haya completado ni
 * omitido el tour (ya sea nuevo o existente). Una vez registrado en
 * `user_metadata.platform_tour_completed_at` o `profiles.platform_tour_completed_at`,
 * devuelve `false` de forma permanente.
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
 *
 * Solo aplica a cuentas con rol `admin` que aún no hayan completado u omitido
 * el tour administrativo.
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

export type TourStepIcon =
  | "dashboard"
  | "library"
  | "journal"
  | "wheel"
  | "community"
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
    eyebrow: "1 · Tu punto de partida",
    title: "Tu progreso y ritmo diario",
    description:
      "Aquí ves tu racha diaria, tus puntos de experiencia (XP), tu nivel y tus formaciones activas de un vistazo.",
    tip: "Cada clase terminada y cada reflexión en tu diario suman XP y mantienen viva tu racha.",
    targets: ['[data-tour="dashboard-stats"]', '[data-tour="dashboard-header"]'],
    href: "/dashboard",
    ctaLabel: "Quedarme en Mi espacio",
  },
  {
    id: "library",
    icon: "library",
    eyebrow: "2 · Aprende a tu ritmo",
    title: "Biblioteca de formaciones",
    description:
      "Encuentra todos los programas con vídeos, lecturas, ejercicios prácticos, cuestionarios y certificados al completarlos.",
    tip: "Incluso en el plan gratuito puedes abrir y ver completa la primera clase de cada formación.",
    targets: [
      '[data-tour="nav-library"]',
      '[data-tour="mobile-nav-library"]',
      '[data-tour="dashboard-continue"]',
    ],
    href: "/library",
    ctaLabel: "Explorar Biblioteca",
  },
  {
    id: "journal",
    icon: "journal",
    eyebrow: "3 · Tu pausa privada",
    title: "Mi diario de reflexión",
    description:
      "Un espacio íntimo para elegir cómo te sientes hoy y escribir una breve reflexión con tu frase semilla del día.",
    tip: "Es 100 % privado: nadie más puede leer lo que escribes en tu diario.",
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
    eyebrow: "4 · Claridad visual",
    title: "Tu Rueda de la Vida",
    description:
      "Evalúa las 8 áreas clave de tu vida en un gráfico interactivo, elige tu foco prioritario y guarda tu evolución con el tiempo.",
    tip: "Puedes repetir la evaluación cada mes para comparar cómo avanza tu equilibrio personal.",
    targets: [
      '[data-tour="dashboard-wheel"]',
      '[data-tour="nav-wheel"]',
      '[data-tour="mobile-nav-more"]',
    ],
    href: "/rueda-de-la-vida",
    ctaLabel: "Explorar mi rueda",
  },
  {
    id: "community-mentorship",
    icon: "community",
    eyebrow: "5 · Camino acompañado",
    title: "Comunidad, Mensajes y Mentoría",
    description:
      "Comparte tus avances en La Taberna, conversa en privado con otros exploradores y reserva sesiones 1 a 1 con Ainara.",
    tip: "Usa el buscador rápido (⌘K en escritorio o la lupa en móvil) para encontrar personas y perfiles.",
    targets: [
      '[data-tour="nav-taberna"]',
      '[data-tour="mobile-nav-taberna"]',
      '[data-tour="nav-mentorship"]',
    ],
    href: "/taberna",
    ctaLabel: "Visitar Comunidad",
    requiresMembership: true,
  },
  {
    id: "assistant",
    icon: "assistant",
    eyebrow: "6 · Ayuda siempre disponible",
    title: "Asistente de aprendizaje IA",
    description:
      "Mitra IA te ayuda a resumir clases, resolver dudas y transformar cada aprendizaje en pasos concretos para tu día a día.",
    tip: "También aparece dentro de cada lección para acompañarte con el contexto exacto de esa clase.",
    targets: [
      '[data-tour="nav-assistant"]',
      '[data-tour="dashboard-quick-actions"]',
      '[data-tour="mobile-nav-more"]',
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
    eyebrow: "1 · Visión en tiempo real",
    title: "El pulso de tu plataforma",
    description:
      "Consulta de un vistazo usuarios registrados, inscripciones activas, formaciones publicadas y lecciones completadas.",
    tip: "Desde este resumen también ves las últimas personas registradas y el contenido actualizado recientemente.",
    targets: ['[data-tour="admin-stats"]', '[data-tour="admin-header"]'],
    href: "/admin",
    ctaLabel: "Quedarme en Resumen",
  },
  {
    id: "admin-content",
    icon: "content",
    eyebrow: "2 · Estudio de contenido",
    title: "Formaciones, Módulos, Lecciones y Quizzes",
    description:
      "Crea programas completos, organiza módulos arrastrando lecciones, sube vídeos, adjunta recursos y configura quizzes evaluables.",
    tip: "Usa el botón de vista previa dentro de cada formación o lección para verla exactamente como un estudiante antes de publicar.",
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
    eyebrow: "3 · Control de accesos",
    title: "Gestión de usuarios y permisos",
    description:
      "Busca cuentas por nombre o email, ajusta roles, concede acceso permanente manual sin pasar por Stripe o restablece contraseñas.",
    tip: "Todos los filtros por rol y estado se conservan en la URL para que puedas revisar listas largas sin perder tu sitio.",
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
    eyebrow: "4 · Acompañamiento y logros",
    title: "Agenda de mentoría y certificados",
    description:
      "Define franjas disponibles y días bloqueados para sesiones 1 a 1, gestiona reservas y emite certificados PDF descargables.",
    tip: "Al cancelar una mentoría se libera el horario automáticamente y la persona recibe una notificación en su cuenta.",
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
    eyebrow: "5 · Comunidad cuidada",
    title: "Comentarios, Testimonios y Notificaciones",
    description:
      "Modera conversaciones de las lecciones, aprueba vídeos de testimonios con consentimiento y envía campañas de avisos a tus alumnos.",
    tip: "Las campañas de notificaciones pueden segmentarse por formación inscrita y evitan envíos duplicados automáticamente.",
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
    eyebrow: "6 · Datos y personalización",
    title: "Analíticas y configuración general",
    description:
      "Analiza tasas de finalización y formaciones más activas, y edita el nombre de la plataforma o el mensaje de bienvenida del tour.",
    tip: "El mensaje que guardes en Configuración se actualiza en vivo dentro de la bienvenida que ven los usuarios al entrar.",
    targets: [
      '[data-tour="admin-nav-analytics"]',
      '[data-tour="admin-nav-settings"]',
      '[data-tour="admin-daily-actions"]',
    ],
    href: "/admin/settings",
    ctaLabel: "Ir a Configuración",
  },
] as const

/**
 * Lógica pura del recorrido de bienvenida de Mitra.
 *
 * Regla principal: el mensaje de bienvenida y el tour se abren de forma
 * automática **solo para usuarios nuevos** (nunca para cuentas previas,
 * administradores ni personas que ya lo vieron o saltaron).
 */

export const PLATFORM_TOUR_VERSION = "v1"
export const PLATFORM_TOUR_STORAGE_PREFIX = `mitra:platform-tour:${PLATFORM_TOUR_VERSION}:`
export const PLATFORM_TOUR_OPEN_EVENT = "mitra:open-platform-tour"

export const DEFAULT_WELCOME_MESSAGE =
  "Este es tu espacio de calma, claridad y crecimiento personal. En menos de un minuto te mostramos dónde está cada herramienta para que te sientas como en casa desde hoy."

export interface OnboardingEligibilityInput {
  role?: string | null
  /** Valor de `profiles.onboarding_completed_at` si la migración 0034 está aplicada. */
  onboardingCompletedAt?: string | null
  /** true cuando el perfil incluye la columna `onboarding_completed_at` (aunque sea null). */
  hasOnboardingColumn?: boolean
  /** Metadatos de Supabase Auth (`user.user_metadata`). */
  userMetadata?: Record<string, unknown> | null
  /** Salvaguarda extra: cuentas con XP o racha previa no son nuevas. */
  xp?: number | null
  streakDays?: number | null
}

/**
 * Decide en el servidor si debe lanzarse automáticamente la bienvenida + tour.
 *
 * Funciona de forma consistente tanto antes como después de aplicar la
 * migración `0034_platform_onboarding_tour.sql`:
 *
 *  1. Nunca se lanza automáticamente a administradores ni a quien ya lo completó.
 *  2. Quien se registra a partir de ahora recibe `platform_tour_pending: true`
 *     en `user_metadata` → elegible de inmediato incluso sin migración SQL.
 *  3. Con la migración 0034 aplicada, los usuarios existentes tienen
 *     `onboarding_completed_at` rellenado (no-null) y nunca lo ven; los nuevos
 *     nacen con `onboarding_completed_at = null` y sin actividad previa → elegibles.
 *  4. Sin migración 0034 aplicada y sin `platform_tour_pending === true` →
 *     se asume cuenta preexistente → NO se muestra.
 */
export function shouldAutoStartPlatformTour(input: OnboardingEligibilityInput): boolean {
  const role = input.role ?? "student"
  if (role === "admin") return false

  const metadata = input.userMetadata ?? {}
  const completedInMetadata =
    typeof metadata.platform_tour_completed_at === "string" &&
    metadata.platform_tour_completed_at.length > 0

  if (completedInMetadata) return false
  if (input.onboardingCompletedAt) return false

  // Señal explícita grabada al registrarse desde hoy en adelante
  if (metadata.platform_tour_pending === true) {
    return true
  }

  // Si la migración 0034 ya existe en BD: solo cuentas realmente nuevas (null + sin historial)
  if (input.hasOnboardingColumn && input.onboardingCompletedAt === null) {
    const hasPriorActivity = (input.xp ?? 0) > 0 || (input.streakDays ?? 0) > 0
    return !hasPriorActivity
  }

  // Cuentas antiguas anteriores a esta versión: nunca mostrar automáticamente
  return false
}

export function tourStorageKey(userId: string): string {
  return `${PLATFORM_TOUR_STORAGE_PREFIX}${userId}`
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

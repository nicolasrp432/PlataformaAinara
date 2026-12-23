import { PrivateDrafts } from "@/components/providers/private-drafts"
import { redirect } from "next/navigation"
import { Suspense } from "react"
import { PlatformSidebar } from "@/components/layout/platform-sidebar"
import { MobileBottomNav } from "@/components/layout/mobile-bottom-nav"
import { getAuthUser, getUserProfile, getPracticeMonth, getAccessTier } from "@/lib/data-access"
import { hasFullAccess } from "@/lib/access"
import { UserStoreProvider } from "@/lib/store/user-store"
import { HydrateStore } from "@/lib/store/hydrate-store"
import { NotificationsProvider } from "@/components/notifications/notifications-provider"
import { PlatformOnboardingGate } from "@/components/onboarding/platform-onboarding-gate"
import { shouldAutoStartPlatformTour } from "@/lib/onboarding"
import { getPlatformWelcomeMessage } from "@/lib/onboarding-server"
import { ZoneProvider } from "@/components/layout/zone"
import { getZone } from "@/lib/zone"

/** Esqueleto genérico mientras la página resuelve sus datos. */
function PageFallback() {
  return (
    <div className="space-y-6" aria-hidden>
      <div className="h-9 w-64 max-w-full shimmer rounded-lg" />
      <div className="h-4 w-80 max-w-full shimmer rounded" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="h-40 shimmer rounded-xl border border-border/30"
          />
        ))}
      </div>
    </div>
  )
}

export default async function PlatformLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const user = await getAuthUser()

  // Redirect to login if not authenticated
  if (!user) {
    redirect("/login")
  }

  // Consultas independientes en paralelo y deduplicadas por React.cache / unstable_cache.
  const [profile, tier, welcomeMessage, practice, zone] = await Promise.all([
    getUserProfile(user.id),
    getAccessTier(user.id),
    getPlatformWelcomeMessage(),
    getPracticeMonth(user.id),
    getZone(),
  ])

  const isMember = hasFullAccess(tier)
  const platformTourCompletedAt =
    profile && "platform_tour_completed_at" in profile
      ? ((profile as Record<string, unknown>).platform_tour_completed_at as string | null)
      : undefined
  const shouldAutoStartTour = shouldAutoStartPlatformTour({
    role: profile?.role,
    platformTourCompletedAt,
    userMetadata: user.user_metadata,
  })

  // El middleware ya maneja la protección de rutas por nivel de acceso.
  // El layout solo se encarga de componer la UI para todos los usuarios autenticados.

  const userData = {
    id: user.id,
    full_name: profile?.full_name || user.user_metadata?.full_name || "Usuario",
    email: user.email || "",
    avatarUrl: profile?.avatar_url || user.user_metadata?.avatar_url,
    role: profile?.role || "student",
    level: profile?.level || 1,
    xp: profile?.xp ?? 0,
  }

  const firstName =
    user.user_metadata?.first_name ||
    userData.full_name.trim().split(/\s+/)[0] ||
    user.email?.split("@")[0] ||
    "viajero"

  return (
    <ZoneProvider zone={zone}>
    <UserStoreProvider key={user.id}>
      <PrivateDrafts userId={user.id} />
      {/* Hydrate client store with server-fetched user data */}
      <HydrateStore
        xp={profile?.xp ?? 0}
        level={profile?.level ?? 1}
      />
      {/* Una sola suscripción Realtime a `notifications` para todo el layout:
          la campana y el badge de Mensajes se renderizan por duplicado entre
          sidebar y navegación móvil. */}
      <NotificationsProvider userId={user.id}>
        <div className="ainara-platform min-h-screen bg-background">
          <PlatformSidebar user={userData} practiceDays={practice?.days ?? null} hasFullAccess={isMember} />
          <MobileBottomNav user={userData} practiceDays={practice?.days ?? null} hasFullAccess={isMember} />
          {/* --sidebar-w lo escribe el sidebar al colapsar; en móvil siempre 0 */}
          <main className="transition-[padding] duration-300 md:pl-[var(--sidebar-w,16rem)]">
            <div className="mx-auto w-full max-w-7xl px-4 pb-28 pt-6 md:px-8 md:pb-12 md:pt-10 lg:px-10">
              {/* Frontera de streaming: el cascarón (sidebar, cabecera y barra
                  inferior) se pinta sin esperar a los datos de la página. */}
              <Suspense fallback={<PageFallback />}>{children}</Suspense>
            </div>
          </main>
          {/* Bienvenida + tour guiado: solo automático para nuevos usuarios */}
          <Suspense fallback={null}>
            <PlatformOnboardingGate
              userId={user.id}
              firstName={firstName}
              welcomeMessage={welcomeMessage}
              hasFullAccess={isMember}
              shouldAutoStart={shouldAutoStartTour}
            />
          </Suspense>
        </div>
      </NotificationsProvider>
    </UserStoreProvider>
    </ZoneProvider>
  )
}

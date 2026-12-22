"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import { usePathname, useSearchParams } from "next/navigation"
import { PLATFORM_TOUR_OPEN_EVENT, tourStorageKey } from "@/lib/onboarding"
import { isImmersiveRoute } from "@/lib/navigation"

// Carga diferida: los usuarios recurrentes no descargan el código del tour
// salvo que lo abran manualmente desde su menú de cuenta.
const PlatformOnboardingTour = dynamic(
  () => import("./platform-onboarding-tour").then((mod) => mod.PlatformOnboardingTour),
  { ssr: false }
)

interface PlatformOnboardingGateProps {
  userId: string
  firstName: string
  welcomeMessage: string
  hasFullAccess: boolean
  shouldAutoStart: boolean
}

export function PlatformOnboardingGate({
  userId,
  firstName,
  welcomeMessage,
  hasFullAccess,
  shouldAutoStart,
}: PlatformOnboardingGateProps) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const requested =
    searchParams.get("bienvenida") === "1"
      ? "welcome"
      : searchParams.get("tour") === "1"
        ? "tour"
        : null
  const [mode, show] = React.useState<"welcome" | "tour" | null>(null)
  const checked = React.useRef(false)

  React.useEffect(() => {
    if (requested) {
      checked.current = true
      show(requested)
    }
  }, [requested])

  React.useEffect(() => {
    const handleManualOpen = () => {
      checked.current = true
      show("tour")
    }
    window.addEventListener(PLATFORM_TOUR_OPEN_EVENT, handleManualOpen)
    return () => window.removeEventListener(PLATFORM_TOUR_OPEN_EVENT, handleManualOpen)
  }, [])

  React.useEffect(() => {
    if (!shouldAutoStart || checked.current || isImmersiveRoute(pathname)) return
    try {
      if (localStorage.getItem(tourStorageKey(userId))) return
    } catch {
      // La marca del servidor funciona también sin almacenamiento local.
    }

    // Marcar al dispararse permite reprogramar el temporizador si StrictMode lo cancela.
    const timer = setTimeout(() => {
      if (checked.current) return
      checked.current = true
      show("welcome")
    }, 350)
    return () => clearTimeout(timer)
  }, [shouldAutoStart, userId, pathname])

  const handleClose = React.useCallback(() => {
    show(null)
    if (!requested) return
    const url = new URL(window.location.href)
    url.searchParams.delete("bienvenida")
    url.searchParams.delete("tour")
    window.history.replaceState(null, "", url)
  }, [requested])

  if (!mode) return null

  return (
    <PlatformOnboardingTour
      userId={userId}
      firstName={firstName}
      welcomeMessage={welcomeMessage}
      hasFullAccess={hasFullAccess}
      initialStage={mode}
      firstVisit={shouldAutoStart}
      open
      onClose={handleClose}
    />
  )
}

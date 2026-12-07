"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import { usePathname, useSearchParams } from "next/navigation"
import {
  PLATFORM_TOUR_OPEN_EVENT,
  tourStorageKey,
} from "@/lib/onboarding"
import { isImmersiveRoute } from "@/lib/navigation"

// Carga diferida: los usuarios recurrentes no descargan el código del tour
// salvo que lo abran manualmente desde su menú de cuenta.
const PlatformOnboardingTour = dynamic(
  () =>
    import("./platform-onboarding-tour").then(
      (mod) => mod.PlatformOnboardingTour
    ),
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
  const [open, setOpen] = React.useState(false)
  const [isAutoLaunch, setIsAutoLaunch] = React.useState(false)
  const autoCheckedRef = React.useRef(false)
  const queryTriggeredRef = React.useRef(false)

  // Apertura automática EXCLUSIVA para usuarios nuevos (y fuera del visor inmersivo)
  React.useEffect(() => {
    if (autoCheckedRef.current) return
    if (!shouldAutoStart) return
    if (isImmersiveRoute(pathname)) return

    autoCheckedRef.current = true
    try {
      if (localStorage.getItem(tourStorageKey(userId))) {
        return
      }
    } catch {
      // Continuar con el valor del servidor si localStorage no está disponible
    }

    const timer = setTimeout(() => {
      setIsAutoLaunch(true)
      setOpen(true)
    }, 350)

    return () => clearTimeout(timer)
  }, [shouldAutoStart, userId, pathname])

  // Apertura manual desde el menú de cuenta (replay) o ?tour=1 para vista previa
  React.useEffect(() => {
    const handleManualOpen = () => {
      setIsAutoLaunch(false)
      setOpen(true)
    }
    window.addEventListener(PLATFORM_TOUR_OPEN_EVENT, handleManualOpen)
    return () =>
      window.removeEventListener(PLATFORM_TOUR_OPEN_EVENT, handleManualOpen)
  }, [])

  React.useEffect(() => {
    const wantsPreview = searchParams.get("tour") === "1"
    if (wantsPreview && !queryTriggeredRef.current) {
      queryTriggeredRef.current = true
      setIsAutoLaunch(false)
      setOpen(true)
    } else if (!wantsPreview) {
      queryTriggeredRef.current = false
    }
  }, [searchParams])

  const handleClose = React.useCallback(() => {
    setOpen(false)
  }, [])

  if (!open) return null

  return (
    <PlatformOnboardingTour
      userId={userId}
      firstName={firstName}
      welcomeMessage={welcomeMessage}
      hasFullAccess={hasFullAccess}
      isAutoLaunch={isAutoLaunch}
      open={open}
      onClose={handleClose}
    />
  )
}

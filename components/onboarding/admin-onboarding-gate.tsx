"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import { useSearchParams } from "next/navigation"
import {
  ADMIN_TOUR_OPEN_EVENT,
  adminTourStorageKey,
} from "@/lib/onboarding"

const AdminOnboardingTour = dynamic(
  () =>
    import("./admin-onboarding-tour").then((mod) => mod.AdminOnboardingTour),
  { ssr: false }
)

interface AdminOnboardingGateProps {
  userId: string
  firstName: string
  shouldAutoStart: boolean
}

export function AdminOnboardingGate({
  userId,
  firstName,
  shouldAutoStart,
}: AdminOnboardingGateProps) {
  const searchParams = useSearchParams()
  const [open, setOpen] = React.useState(false)
  const [isAutoLaunch, setIsAutoLaunch] = React.useState(false)
  const autoCheckedRef = React.useRef(false)
  const queryTriggeredRef = React.useRef(false)

  // Apertura automática una sola vez para administradores que aún no lo vieron
  React.useEffect(() => {
    if (autoCheckedRef.current) return
    if (!shouldAutoStart) return

    autoCheckedRef.current = true
    try {
      if (localStorage.getItem(adminTourStorageKey(userId))) {
        return
      }
    } catch {
      // Continuar con el valor del servidor
    }

    const timer = setTimeout(() => {
      setIsAutoLaunch(true)
      setOpen(true)
    }, 350)

    return () => clearTimeout(timer)
  }, [shouldAutoStart, userId])

  // Apertura manual desde «Guía del panel» en el sidebar de administración
  React.useEffect(() => {
    const handleManualOpen = () => {
      setIsAutoLaunch(false)
      setOpen(true)
    }
    window.addEventListener(ADMIN_TOUR_OPEN_EVENT, handleManualOpen)
    return () =>
      window.removeEventListener(ADMIN_TOUR_OPEN_EVENT, handleManualOpen)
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
    <AdminOnboardingTour
      userId={userId}
      firstName={firstName}
      isAutoLaunch={isAutoLaunch}
      open={open}
      onClose={handleClose}
    />
  )
}

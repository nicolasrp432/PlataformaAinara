"use client"

import { createContext, useContext, useEffect, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { DEFAULT_ZONE, isZone, localDay, ZONE_COOKIE } from "@/lib/local-day"

const Zone = createContext(DEFAULT_ZONE)
/** La misma zona en el servidor y en el navegador, para que ambos pinten la misma fecha. */
export const useZone = () => useContext(Zone)

/** Una entrada del diario a medias sigue abierta en su día hasta que se guarda. */
function hasDraft(day: string) {
  try {
    return Object.keys(sessionStorage).some((key) => key.startsWith("mitra:journal:") && key.endsWith(`:${day}`))
  } catch {
    return false
  }
}

/** Guarda la zona del navegador y renueva la página cuando empieza otro día. */
export function ZoneProvider({ zone, children }: { zone: string; children: ReactNode }) {
  const { refresh } = useRouter()

  useEffect(() => {
    const actual = Intl.DateTimeFormat().resolvedOptions().timeZone
    if (!isZone(actual)) return
    const value = `${ZONE_COOKIE}=${encodeURIComponent(actual)}`
    const known = document.cookie.split("; ").includes(value)
    const secure = window.location.protocol === "https:" ? "; secure" : ""
    document.cookie = `${value}; path=/; max-age=31536000; samesite=lax${secure}`
    // Si el navegador no guarda cookies, renovar no serviría de nada.
    if (!known && actual !== zone && document.cookie.includes(value)) refresh()
  }, [zone, refresh])

  useEffect(() => {
    let day = localDay(Date.now(), zone)
    const check = () => {
      const today = localDay(Date.now(), zone)
      if (document.hidden || today === day || hasDraft(day)) return
      day = today
      refresh()
    }
    const timer = window.setInterval(check, 60_000)
    document.addEventListener("visibilitychange", check)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", check)
    }
  }, [zone, refresh])

  return <Zone.Provider value={zone}>{children}</Zone.Provider>
}

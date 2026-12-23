import "server-only"
import { cache } from "react"
import { cookies, headers } from "next/headers"
import { DEFAULT_ZONE, isZone, localDay, ZONE_COOKIE } from "./local-day"

/** Zona horaria de quien visita: la de su navegador o, la primera vez, la de su conexión. */
export const getZone = cache(async () => {
  const saved = (await cookies()).get(ZONE_COOKIE)?.value
  if (isZone(saved)) return saved
  const nearby = (await headers()).get("x-vercel-ip-timezone")
  return isZone(nearby) ? nearby : DEFAULT_ZONE
})

export const getToday = async () => localDay(Date.now(), await getZone())

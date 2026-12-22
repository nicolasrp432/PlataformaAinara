/** Mismo origen autorizado para el cálculo, la vista externa y postMessage. */
export function natalChartEndpoint() {
  try {
    const url = new URL(process.env.NEXT_PUBLIC_CARTA_NATAL_URL || "https://carta-natal-sand.vercel.app")
    if (url.protocol !== "https:" && !(process.env.NODE_ENV === "development" && url.protocol === "http:" && url.hostname === "localhost")) return null
    if (url.username || url.password) return null
    return url
  } catch {
    return null
  }
}

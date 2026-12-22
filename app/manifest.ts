import type { MetadataRoute } from "next"
import symbol from "@/lib/mitra-symbol.json"

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    lang: "es",
    name: "Mitra · Academia emocional",
    short_name: "Mitra",
    description: "Practica con tu entrenador emocional, registra cómo te sientes y descubre tus patrones.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#FBF9F2",
    theme_color: symbol.base,
    icons: [
      { src: "/mitra/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/mitra/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/mitra/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  }
}

import type { MetadataRoute } from "next"
import symbol from "@/lib/mitra-symbol.json"

// Los móviles y los navegadores guardan el icono por su dirección. Al cambiar
// el dibujo hay que subir este número para que pidan el nuevo.
const ICONS = "?v=2"

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    lang: "es",
    name: "Mitra · Academia emocional",
    short_name: "Mitra",
    description: "Practica con tu entrenador emocional, registra cómo te sientes y descubre tus patrones.",
    // La app instalada abre la plataforma, no la portada. Sin sesión, pide entrar.
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#FBF9F2",
    theme_color: symbol.base,
    icons: [
      { src: "/mitra/icon-192.png" + ICONS, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/mitra/icon-512.png" + ICONS, sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/mitra/maskable-512.png" + ICONS, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  }
}

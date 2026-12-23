import type { Metadata, Viewport } from "next"
import { Fraunces, Plus_Jakarta_Sans } from "next/font/google"
import { AppToaster } from "@/components/ui/app-toaster"
import { CookieNotice } from "@/components/legal/cookie-notice"
import { MotionProvider } from "@/components/providers/motion-provider"
import "./globals.css"

// Cuerpo: Plus Jakarta Sans. Humanista geométrica, con formas abiertas que
// aguantan bien los tamaños pequeños de un texto de venta largo. Sustituye a
// Inter, que es la sans por defecto de medio internet y no aporta carácter.
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans-brand",
  display: "swap",
  preload: true,
})

// Titulares: Fraunces. Serif variable con carácter propio y, sobre todo, con
// eje óptico (`opsz`): a tamaño grande afina los remates y a tamaño pequeño
// los engorda, que es justo lo que le faltaba a Cormorant Garamond —a 6rem y
// en peso ligero se deshacía y perdía contraste contra el marfil del fondo.
//
// `SOFT` redondea los vértices lo justo para que no resulte severa.
const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-heading-brand",
  display: "swap",
  axes: ["SOFT", "opsz"],
  preload: true,
})

// JetBrains Mono se retiró: se descargaba en cada visita y nunca se usaba
// (globals.css define --font-mono como ui-monospace, sin referenciarla).

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.VERCEL_ENV === "preview" && process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : process.env.NEXT_PUBLIC_APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000"),
  ),
  title: {
    default: "Mitra | Desde la raíz",
    template: "%s | Mitra",
  },
  description:
    "Entrena tu gestión emocional con Ainara. Prueba una clase gratis, lleva un diario privado y practica conversaciones difíciles con Mitra.",
  keywords: [
    "desarrollo personal",
    "gestión emocional",
    "autoconocimiento",
    "espiritualidad",
    "formación online",
    "mentoría",
    "crecimiento personal",
    "coaching",
  ],
  authors: [{ name: "Mitra" }],
  creator: "Mitra",
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", type: "image/x-icon", sizes: "16x16 32x32 48x48" },
    ],
    apple: [{ url: "/apple-icon.png", type: "image/png", sizes: "180x180" }],
  },
  openGraph: {
    type: "website",
    locale: "es_ES",
    siteName: "Mitra",
    title: "Mitra | Desde la raíz",
    description:
      "Entrena tu gestión emocional con clases, ejercicios y un diario privado. Descubre Mitra con una clase gratis.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Mitra | Desde la raíz",
    description:
      "Entrena tu gestión emocional con clases, ejercicios y un diario privado. Descubre Mitra con una clase gratis.",
  },
  robots: {
    index: true,
    follow: true,
  },
}

export const viewport: Viewport = {
  themeColor: "#193f38",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  // Permite pintar bajo el notch/barra de gestos; las utilidades .safe-* del
  // globals.css se encargan del padding real.
  viewportFit: "cover",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="es"
      suppressHydrationWarning
      // En <html> y no en <body>: los tokens --font-* de globals.css viven en :root
      // y solo pueden leer estas variables si están definidas ahí.
      className={`${jakarta.variable} ${fraunces.variable}`}
    >
      <body
        className="font-sans antialiased"
      >
        <MotionProvider>
          {children}
          <AppToaster />
          <CookieNotice />
        </MotionProvider>
      </body>
    </html>
  )
}

"use client"

import * as React from "react"
import Link from "next/link"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { Cookie, X } from "lucide-react"

const STORAGE_KEY = "mitra:cookie-notice"

/**
 * Aviso informativo de cookies, no bloqueante.
 *
 * La plataforma solo usa cookies técnicas (sesión de Supabase y la caché de rol
 * y acceso del middleware), exentas de consentimiento previo según el art. 22.2
 * de la LSSI-CE. No hay analítica ni publicidad, así que no procede un banner
 * de consentimiento con bloqueo: basta con informar y enlazar la política.
 */
export function CookieNotice() {
  const [visible, setVisible] = React.useState(false)
  const reduced = useReducedMotion()

  React.useEffect(() => {
    try {
      if (!localStorage.getItem(STORAGE_KEY)) setVisible(true)
    } catch {
      /* navegador sin almacenamiento: no insistimos */
    }
  }, [])

  const dismiss = () => {
    try {
      localStorage.setItem(STORAGE_KEY, "1")
    } catch {
      /* ignorar */
    }
    setVisible(false)
  }

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="region"
          aria-label="Aviso de cookies"
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.98 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="mitra-notice pointer-events-none fixed inset-x-0 bottom-0 z-50 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2 sm:px-6 sm:pb-6"
        >
          <div className="pointer-events-auto relative mx-auto max-w-2xl overflow-hidden rounded-2xl border border-[#123F39]/15 bg-[#FFFDF9]/95 shadow-[0_22px_54px_-16px_rgba(14,46,42,0.28)] backdrop-blur-xl">
            <div
              aria-hidden="true"
              className="h-[2px] w-full bg-gradient-to-r from-transparent via-[#E8C544]/85 to-transparent"
            />

            <div className="relative flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:gap-5 sm:px-6 sm:py-5">
              <div className="flex min-w-0 flex-1 items-start gap-3.5 pr-9 sm:pr-0">
                <div
                  aria-hidden="true"
                  className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#B8902E]/30 bg-[#FAF3DE] text-[#7A5F0C]"
                >
                  <Cookie className="h-5 w-5" />
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#7A5F0C]">
                    Privacidad y sesión
                  </p>
                  <p className="text-sm leading-relaxed text-[#123F39]">
                    Solo usamos cookies técnicas esenciales para tu sesión y acceso, sin rastreadores ni publicidad.{" "}
                    <Link
                      href="/cookies"
                      className="font-semibold text-[#123F39] underline decoration-[#B8902E]/70 underline-offset-4 transition-colors hover:text-[#236C58]"
                    >
                      Política de cookies
                    </Link>
                    .
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 sm:shrink-0">
                <button
                  type="button"
                  onClick={dismiss}
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-[#123F39] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#236C58] sm:w-auto cursor-pointer"
                >
                  Entendido
                </button>
                <button
                  type="button"
                  onClick={dismiss}
                  aria-label="Cerrar aviso"
                  className="absolute right-3.5 top-3.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#4D5E57] transition-colors hover:bg-[#123F39]/8 hover:text-[#123F39] sm:static cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

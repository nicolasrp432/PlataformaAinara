"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"

const STORAGE_KEY = "mitra:cookie-notice"
// En un móvil taparía el botón de entrar o de crear la cuenta. Es solo
// informativo, así que espera a la página siguiente.
const QUIET = ["/login", "/register", "/forgot-password", "/reset-password", "/auth/error"]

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
  const quiet = QUIET.includes(usePathname())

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
      {visible && !quiet && (
        <motion.div
          role="region"
          aria-label="Aviso de cookies"
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.98 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="mitra-notice pointer-events-none fixed inset-x-0 bottom-0 z-50 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2 sm:px-6 sm:pb-6"
        >
          <div className="pointer-events-auto mx-auto flex max-w-xl items-center gap-4 rounded-3xl border border-[#193f38]/12 bg-[#FFFDF9]/95 py-3 pl-5 pr-3 shadow-[0_18px_44px_-16px_rgba(14,46,42,0.3)] backdrop-blur-xl">
            <p className="min-w-0 flex-1 text-sm leading-snug text-[#193f38]">
              Solo usamos cookies técnicas, sin publicidad.{" "}
              <Link href="/cookies" className="whitespace-nowrap font-semibold underline underline-offset-4">
                Saber más
              </Link>
            </p>
            <button
              type="button"
              onClick={dismiss}
              className="min-h-11 shrink-0 cursor-pointer rounded-full bg-[#193f38] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#236C58]"
            >
              Entendido
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

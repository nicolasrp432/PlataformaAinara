"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { safeRedirectTarget } from "@/lib/access"
import { cn } from "@/lib/utils"

/** Conserva la página a la que se quería llegar al pasar de entrar a registrarse. */
export function authHref(path: "/login" | "/register", redirectTo: string) {
  return redirectTo === "/dashboard" ? path : `${path}?redirect=${encodeURIComponent(redirectTo)}`
}

const TABS = [
  { href: "/register", label: "Crear cuenta" },
  { href: "/login", label: "Ya tengo cuenta" },
] as const

export function AuthTabs({ active }: { active: "/login" | "/register" }) {
  const redirectTo = safeRedirectTarget(useSearchParams().get("redirect"))
  return (
    <nav aria-label="Entrar o crear cuenta" className="grid grid-cols-2 gap-1 rounded-full bg-[#ebe8dc] p-1">
      {TABS.map(({ href, label }) => (
        <Link
          key={href}
          href={authHref(href, redirectTo)}
          replace
          aria-current={active === href ? "page" : undefined}
          className={cn(
            "flex min-h-11 items-center justify-center whitespace-nowrap rounded-full px-1 text-sm font-semibold transition-colors",
            active === href ? "bg-white text-[#193f38] shadow-sm" : "text-[#55645e] hover:text-[#193f38]",
          )}
        >
          {label}
        </Link>
      ))}
    </nav>
  )
}

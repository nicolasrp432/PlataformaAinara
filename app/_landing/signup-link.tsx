"use client"

import { useSyncExternalStore } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"

/**
 * La portada se sirve igual para todo el mundo, así que solo mira si existe la
 * cookie de sesión: sirve para poner el botón adecuado, no para dar acceso.
 */
const hasSession = () => /(?:^|; )sb-[^=]+-auth-token(?:\.\d+)?=/.test(document.cookie)
const noChanges = () => () => {}

export function useHasSession() {
  return useSyncExternalStore(noChanges, hasSession, () => false)
}

/** Botón de alta de la portada. Con la sesión abierta lleva directo a la plataforma. */
export function SignupLink({
  children,
  className,
  size = "lg",
  redirect,
}: {
  children: React.ReactNode
  className?: string
  size?: "sm" | "lg"
  /** Página que se abre después del alta, si no es Hoy. */
  redirect?: string
}) {
  const inside = useHasSession()
  return (
    <Button asChild size={size} className={className}>
      {inside ? (
        <Link href={redirect ?? "/dashboard"} prefetch={false}>{redirect ? "Elegir mi plan" : "Ir a mi espacio"}</Link>
      ) : (
        <Link href={redirect ? `/register?redirect=${encodeURIComponent(redirect)}` : "/register"}>{children}</Link>
      )}
    </Button>
  )
}

/** «Entrar», para quien ya tiene cuenta. Sobra si ya está dentro. */
export function LoginLink({ children, className }: { children: React.ReactNode; className?: string }) {
  if (useHasSession()) return null
  return <Link href="/login" className={className}>{children}</Link>
}

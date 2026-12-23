"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { AuthField, focusFirstError } from "@/components/auth/auth-field"
import { AuthNotice } from "@/components/auth/auth-notice"
import { authButton } from "@/components/auth/auth-layout"
import { createClient } from "@/lib/supabase/client"
import { safeRedirectTarget } from "@/lib/access"
import {
  checkAuthFields,
  describeAuthError,
  normalizeEmail,
  supabaseEnvIsPlaceholder,
  SUPABASE_ENV_MESSAGE,
  type AuthErrorKind,
  type AuthField as FieldName,
} from "@/lib/auth-errors"

export function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  // El middleware manda aquí con `?redirect=` cuando alguien intenta abrir una
  // página privada. Respetarlo devuelve a la persona justo donde iba en vez de
  // soltarla en el dashboard y obligarla a volver a navegar.
  const redirectTo = safeRedirectTarget(searchParams.get("redirect"))
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<{ kind: AuthErrorKind; message: string } | null>(null)
  const [fieldErrors, setFieldErrors] = React.useState<Partial<Record<FieldName, string>>>({})
  const [email, setEmail] = React.useState("")
  const [resend, setResend] = React.useState<"idle" | "sending" | "sent">("idle")

  // Lo que Supabase añade detrás de `#` no llega al servidor: ni el aviso de
  // enlace caducado, ni las llaves de un enlace reenviado. El aviso se enseña y
  // las llaves se borran de la dirección; para entrar se pide la contraseña.
  React.useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1))
    if (hash.has("error")) {
      setError({
        kind: "unknown",
        message: "Ese enlace ha caducado o ya se usó. Prueba a entrar: si tu email sigue sin confirmar, podrás pedir otro.",
      })
    }
    if (hash.has("error") || hash.has("access_token")) {
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search)
    }
  }, [])

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const address = normalizeEmail(String(data.get("email")))
    const password = String(data.get("password"))
    const errors = checkAuthFields({ email: address, password }, false)
    setFieldErrors(errors)
    setError(null)
    setEmail(address)
    setResend("idle")
    if (Object.keys(errors).length) return focusFirstError(form, errors)
    if (supabaseEnvIsPlaceholder()) return setError({ kind: "unknown", message: SUPABASE_ENV_MESSAGE })

    setLoading(true)
    try {
      const { error: authError } = await createClient().auth.signInWithPassword({ email: address, password })
      if (authError) throw authError
      // El destino final lo decide el middleware según el nivel de acceso;
      // aquí solo respetamos a dónde quería ir la persona. El botón sigue
      // ocupado hasta que se abre la plataforma.
      router.push(redirectTo)
      router.refresh()
    } catch (err) {
      setError(describeAuthError(err as { message?: string }))
      setLoading(false)
    }
  }

  async function resendConfirmation() {
    setResend("sending")
    try {
      const { error: sendError } = await createClient().auth.resend({
        type: "signup",
        email,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(redirectTo)}`,
        },
      })
      if (sendError) throw sendError
      setResend("sent")
    } catch (err) {
      setError({ kind: "email_not_confirmed", message: describeAuthError(err as { message?: string }).message })
      setResend("idle")
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {searchParams.has("confirmado") && !error && (
        <AuthNotice tone="success">Tu email está confirmado. Entra con tu contraseña.</AuthNotice>
      )}
      {redirectTo.startsWith("/learn/") && (
        <p className="text-sm text-[#55645e]">Al entrar abrirás la clase que elegiste.</p>
      )}
      {error && (
        <AuthNotice>
          <p>{error.message}</p>
          {error.kind === "email_not_confirmed" && (
            <button
              type="button"
              className="min-h-11 font-semibold underline underline-offset-4 disabled:no-underline"
              disabled={resend !== "idle"}
              onClick={resendConfirmation}
            >
              {{ idle: "Enviar otro enlace", sending: "Enviando…", sent: "Enlace enviado. Mira tu correo." }[resend]}
            </button>
          )}
          {error.kind === "invalid_credentials" && (
            <Link href="/forgot-password" className="inline-block font-semibold underline underline-offset-4">
              Cambiar mi contraseña
            </Link>
          )}
        </AuthNotice>
      )}
      <AuthField
        id="email"
        label="Email"
        placeholder="tu@email.com"
        type="email"
        inputMode="email"
        autoCapitalize="none"
        autoComplete="email"
        autoCorrect="off"
        spellCheck={false}
        disabled={loading}
        error={fieldErrors.email}
        required
      />
      <AuthField
        id="password"
        label="Contraseña"
        type="password"
        autoComplete="current-password"
        disabled={loading}
        error={fieldErrors.password}
        aside={
          <Link href="/forgot-password" className="-my-3 py-3 text-sm text-[#55645e] underline-offset-4 hover:underline">
            ¿La olvidaste?
          </Link>
        }
        required
      />
      <Button type="submit" className={authButton} disabled={loading}>
        {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
        {loading ? "Entrando…" : "Entrar"}
      </Button>
    </form>
  )
}

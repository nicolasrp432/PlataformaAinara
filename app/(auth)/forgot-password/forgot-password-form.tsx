"use client"

import * as React from "react"
import Link from "next/link"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { AuthField, focusFirstError } from "@/components/auth/auth-field"
import { AuthNotice } from "@/components/auth/auth-notice"
import { authButton } from "@/components/auth/auth-layout"
import { createClient } from "@/lib/supabase/client"
import { checkAuthFields, describeAuthError, normalizeEmail } from "@/lib/auth-errors"

export function ForgotPasswordForm() {
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [fieldError, setFieldError] = React.useState<string>()
  const [sent, setSent] = React.useState(false)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const email = normalizeEmail(String(new FormData(form).get("email")))
    const errors = checkAuthFields({ email }, false)
    setFieldError(errors.email)
    setError(null)
    if (errors.email) return focusFirstError(form, errors)

    setLoading(true)
    try {
      // El callback intercambia el código por sesión en el servidor antes
      // de llegar al formulario de nueva contraseña.
      const { error: resetError } = await createClient().auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      })
      if (resetError) throw resetError
      setSent(true)
    } catch (err) {
      setError(describeAuthError(err as { message?: string }).message)
    }
    setLoading(false)
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {error && <AuthNotice>{error}</AuthNotice>}
      {sent ? (
        <AuthNotice tone="success">
          <p>Si hay una cuenta con ese email, te llegará un enlace en unos minutos.</p>
          <p>Ábrelo en este mismo navegador.</p>
        </AuthNotice>
      ) : (
        <>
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
            error={fieldError}
            required
          />
          <Button type="submit" className={authButton} disabled={loading}>
            {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
            Enviar enlace
          </Button>
        </>
      )}
      <Link href="/login" className="mx-auto flex min-h-11 w-fit items-center text-sm font-semibold underline underline-offset-4">
        Volver a entrar
      </Link>
    </form>
  )
}

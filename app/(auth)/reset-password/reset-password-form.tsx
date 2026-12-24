"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { AuthField, focusFirstError } from "@/components/auth/auth-field"
import { AuthNotice } from "@/components/auth/auth-notice"
import { authButton } from "@/components/auth/auth-layout"
import { createClient } from "@/lib/supabase/client"
import { checkAuthFields, describeAuthError, MIN_PASSWORD_LENGTH } from "@/lib/auth-errors"

export function ResetPasswordForm() {
  const router = useRouter()
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [fieldError, setFieldError] = React.useState<string>()
  const [done, setDone] = React.useState(false)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const password = String(new FormData(form).get("password"))
    const errors = checkAuthFields({ password }, true)
    setFieldError(errors.password)
    setError(null)
    if (errors.password) return focusFirstError(form, errors)

    setLoading(true)
    try {
      const { error: updateError } = await createClient().auth.updateUser({ password })
      if (updateError) throw updateError
      setDone(true)
      router.push("/dashboard")
      router.refresh()
    } catch (err) {
      setError(describeAuthError(err as { message?: string }).message)
      setLoading(false)
    }
  }

  if (done) return <AuthNotice tone="success">Contraseña cambiada. Abriendo tu espacio…</AuthNotice>

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {error && <AuthNotice>{error}</AuthNotice>}
      <AuthField
        id="password"
        label="Nueva contraseña"
        type="password"
        autoComplete="new-password"
        disabled={loading}
        error={fieldError}
        hint={`Mínimo ${MIN_PASSWORD_LENGTH} caracteres`}
        required
      />
      <Button type="submit" className={authButton} disabled={loading}>
        {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
        Guardar y entrar
      </Button>
    </form>
  )
}

"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Loader2, MailCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { AuthField, focusFirstError } from "@/components/auth/auth-field"
import { AuthNotice } from "@/components/auth/auth-notice"
import { authButton } from "@/components/auth/auth-layout"
import { authHref } from "@/components/auth/auth-tabs"
import { createClient } from "@/lib/supabase/client"
import { safeRedirectTarget } from "@/lib/access"
import {
  checkAuthFields,
  describeAuthError,
  isExistingAccount,
  MIN_PASSWORD_LENGTH,
  normalizeEmail,
  supabaseEnvIsPlaceholder,
  SUPABASE_ENV_MESSAGE,
  type AuthErrorKind,
  type AuthField as FieldName,
} from "@/lib/auth-errors"

export function RegisterForm() {
  const router = useRouter()
  const redirectTo = safeRedirectTarget(useSearchParams().get("redirect"))
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<{ kind: AuthErrorKind; message: string } | null>(null)
  const [fieldErrors, setFieldErrors] = React.useState<Partial<Record<FieldName, string>>>({})
  const [password, setPassword] = React.useState("")
  const [sent, setSent] = React.useState({ name: "", email: "" })
  const [confirming, setConfirming] = React.useState(false)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const name = String(data.get("name")).trim()
    const email = normalizeEmail(String(data.get("email")))
    // Del formulario y no del estado: se puede escribir antes de que React arranque.
    const password = String(data.get("password"))
    setPassword(password)
    const errors = checkAuthFields({ name, email, password }, true)
    setFieldErrors(errors)
    setError(null)
    if (Object.keys(errors).length) return focusFirstError(form, errors)
    if (supabaseEnvIsPlaceholder()) return setError({ kind: "unknown", message: SUPABASE_ENV_MESSAGE })

    setLoading(true)
    try {
      const acceptedAt = new Date().toISOString()
      const { data: created, error: authError } = await createClient().auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: confirmUrl(redirectTo),
          data: {
            full_name: name,
            avatar_url: null,
            role: "student",
            platform_tour_pending: true,
            terms_accepted_at: acceptedAt,
            privacy_accepted_at: acceptedAt,
          },
        },
      })
      if (authError) throw authError
      if (created.session) {
        // Sin confirmación por email: dentro al instante. El botón sigue
        // ocupado hasta que se abre la plataforma.
        router.push(redirectTo)
        router.refresh()
        return
      }
      if (isExistingAccount(created.user)) throw { code: "user_already_exists" }
      setSent({ name, email })
      setConfirming(true)
    } catch (err) {
      setError(describeAuthError(err as { message?: string }))
    }
    setLoading(false)
  }

  if (confirming) {
    return (
      <ConfirmEmail
        email={sent.email}
        password={password}
        redirectTo={redirectTo}
        onChangeEmail={() => setConfirming(false)}
      />
    )
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {redirectTo.startsWith("/learn/") && (
        <p className="text-sm text-[#55645e]">Al entrar abrirás la clase que elegiste.</p>
      )}
      {error && (
        <AuthNotice>
          <p>{error.message}</p>
          {error.kind === "email_taken" && (
            <Link href={authHref("/login", redirectTo)} className="inline-block font-semibold underline underline-offset-4">
              Entrar con mi cuenta
            </Link>
          )}
        </AuthNotice>
      )}
      <AuthField
        id="name"
        label="Nombre"
        placeholder="¿Cómo te llamas?"
        type="text"
        autoCapitalize="words"
        autoComplete="name"
        defaultValue={sent.name}
        disabled={loading}
        error={fieldErrors.name}
        required
      />
      <AuthField
        id="email"
        label="Email"
        placeholder="tu@email.com"
        type="email"
        inputMode="email"
        autoCapitalize="none"
        autoComplete="email"
        defaultValue={sent.email}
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
        autoComplete="new-password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        disabled={loading}
        error={fieldErrors.password}
        hint={password.length >= MIN_PASSWORD_LENGTH ? "Longitud correcta ✓" : `Mínimo ${MIN_PASSWORD_LENGTH} caracteres`}
        required
      />
      <Button type="submit" className={authButton} disabled={loading}>
        {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
        {loading ? "Creando tu cuenta…" : "Crear cuenta gratis"}
      </Button>
      <p className="text-center text-xs leading-relaxed text-[#55645e]">
        Al crearla aceptas los{" "}
        <Link className="underline underline-offset-2" target="_blank" href="/terms">términos</Link> y la{" "}
        <Link className="underline underline-offset-2" target="_blank" href="/privacy">política de privacidad</Link>.
      </p>
    </form>
  )
}

function confirmUrl(redirectTo: string) {
  return `${window.location.origin}/auth/callback?next=${encodeURIComponent(redirectTo)}`
}

/**
 * El enlace puede abrirse en otro navegador: pasa siempre que Mitra está
 * instalada en el móvil. Por eso aquí se puede entrar después de confirmar,
 * con la contraseña recién escrita y sin volver a teclearla.
 */
function ConfirmEmail({
  email,
  password,
  redirectTo,
  onChangeEmail,
}: {
  email: string
  password: string
  redirectTo: string
  onChangeEmail: () => void
}) {
  const router = useRouter()
  const [busy, setBusy] = React.useState<"enter" | "resend" | null>(null)
  const [notice, setNotice] = React.useState<{ tone: "error" | "success"; text: string } | null>(null)
  const headingRef = React.useRef<HTMLHeadingElement>(null)
  React.useEffect(() => headingRef.current?.focus(), [])

  async function enter() {
    setBusy("enter")
    setNotice(null)
    try {
      const { error } = await createClient().auth.signInWithPassword({ email, password })
      if (error) throw error
      router.push(redirectTo)
      router.refresh()
    } catch (err) {
      const { kind, message } = describeAuthError(err as { message?: string })
      setNotice({
        tone: "error",
        text: kind === "email_not_confirmed" ? "Todavía no consta. Abre el enlace del correo y vuelve a probar." : message,
      })
      setBusy(null)
    }
  }

  async function resend() {
    setBusy("resend")
    setNotice(null)
    try {
      const { error } = await createClient().auth.resend({
        type: "signup",
        email,
        options: { emailRedirectTo: confirmUrl(redirectTo) },
      })
      if (error) throw error
      setNotice({ tone: "success", text: "Te hemos enviado otro enlace. Usa el del último correo." })
    } catch (err) {
      setNotice({ tone: "error", text: describeAuthError(err as { message?: string }).message })
    }
    setBusy(null)
  }

  return (
    <div className="space-y-5">
      <div className="rounded-3xl bg-[#e3efe3] p-6">
        <MailCheck className="size-8 text-[#2f6b4f]" aria-hidden />
        <h2 ref={headingRef} tabIndex={-1} className="mt-4 font-display text-2xl font-medium outline-none focus-visible:outline-none">
          Mira tu correo
        </h2>
        <p className="mt-2 leading-relaxed">
          Hemos enviado un enlace a <strong className="break-all font-semibold">{email}</strong>. Ábrelo para activar tu cuenta.
        </p>
        <p className="mt-2 text-sm text-[#3f554d]">Si no lo ves, mira en spam o promociones.</p>
      </div>
      {notice && <AuthNotice tone={notice.tone}>{notice.text}</AuthNotice>}
      <Button className={authButton} disabled={busy !== null} onClick={enter}>
        {busy === "enter" && <Loader2 className="size-4 animate-spin" aria-hidden />}
        Ya lo he confirmado, entrar
      </Button>
      <div className="flex flex-wrap justify-center gap-x-6 text-sm font-semibold">
        <button type="button" className="min-h-11 underline underline-offset-4 disabled:opacity-50" disabled={busy !== null} onClick={resend}>
          {busy === "resend" ? "Enviando…" : "Enviar otro enlace"}
        </button>
        <button type="button" className="min-h-11 underline underline-offset-4 disabled:opacity-50" disabled={busy !== null} onClick={onChangeEmail}>
          Cambiar el email
        </button>
      </div>
    </div>
  )
}

import type { Metadata } from "next"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { AuthLayout, authButton } from "@/components/auth/auth-layout"
import { getAuthUser } from "@/lib/data-access"
import { ResetPasswordForm } from "./reset-password-form"

export const metadata: Metadata = {
  title: "Nueva contraseña",
}

export default async function ResetPasswordPage() {
  // El enlace del correo pasa por /auth/confirm o /auth/callback, que crean
  // la sesión de recuperación. Sin sesión, el formulario fallaría siempre
  // ("Auth session missing"), así que mostramos un estado claro.
  const user = await getAuthUser()
  if (user) {
    return (
      <AuthLayout title="Elige tu nueva contraseña">
        <ResetPasswordForm />
      </AuthLayout>
    )
  }
  return (
    <AuthLayout title="Este enlace ya no sirve" description="Los enlaces caducan y solo se pueden usar una vez. Pide uno nuevo.">
      <Button asChild className={authButton}>
        <Link href="/forgot-password">Pedir otro enlace</Link>
      </Button>
      <Link href="/login" className="mx-auto flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">
        Volver a entrar
      </Link>
    </AuthLayout>
  )
}

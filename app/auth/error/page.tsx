import type { Metadata } from "next"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { AuthLayout, authButton } from "@/components/auth/auth-layout"

export const metadata: Metadata = { title: "Enlace caducado" }

export default function AuthErrorPage() {
  return (
    <AuthLayout
      title="Este enlace ya no sirve"
      description="Puede haber caducado o haberse usado antes. Prueba a entrar: si tu email sigue sin confirmar, ahí podrás pedir otro enlace."
    >
      <Button asChild className={authButton}>
        <Link href="/login">Entrar</Link>
      </Button>
      <Link href="/forgot-password" className="mx-auto flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">
        He olvidado mi contraseña
      </Link>
    </AuthLayout>
  )
}

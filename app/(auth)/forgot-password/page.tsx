import { BrandMark } from "@/components/ui/brand"
import Link from "next/link"
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card"
import { ForgotPasswordForm } from "./forgot-password-form"

export default function ForgotPasswordPage() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#faf9f5] p-4">
      <Card className="w-full max-w-md text-[#203f39] [&_input]:min-h-11 [&_button]:min-h-11 [&_.bg-primary]:rounded-full [&_.bg-primary]:bg-[#203f39] [&_.bg-primary]:text-white">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4">
            <Link href="/" aria-label="Mitra, volver al inicio"><BrandMark size="md" /></Link>
          </div>
          <h1 className="font-display text-3xl">Recuperar contraseña</h1>
          <CardDescription>
            Escribe tu correo y te enviaremos un enlace para restablecer tu contraseña
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ForgotPasswordForm />
          <div className="mt-6 text-center text-sm">
            <span className="text-muted-foreground">¿Recuerdas tu contraseña? </span>
            <Link href="/login" className="text-foreground underline font-medium">
              Iniciar sesión
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

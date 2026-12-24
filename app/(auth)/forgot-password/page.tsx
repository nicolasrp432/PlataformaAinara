import type { Metadata } from "next"
import { AuthLayout } from "@/components/auth/auth-layout"
import { ForgotPasswordForm } from "./forgot-password-form"

export const metadata: Metadata = { title: "Recuperar contraseña" }

export default function ForgotPasswordPage() {
  return (
    <AuthLayout title="Recupera tu contraseña" description="Te enviamos un enlace para elegir una nueva.">
      <ForgotPasswordForm />
    </AuthLayout>
  )
}

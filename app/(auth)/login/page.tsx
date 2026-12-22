import { PrivateDrafts } from "@/components/providers/private-drafts"
import type { Metadata } from "next"
import { Suspense } from "react"
import { AuthLayout } from "@/components/auth/auth-layout"
import { LoginForm } from "./login-form"
import { AuthFormSkeleton } from "@/components/auth/auth-form-skeleton"

export const metadata: Metadata = {
  title: "Iniciar Sesión",
  description: "Accede a tu cuenta en Mitra",
}

export default function LoginPage() {
  return (
    <AuthLayout>
      <PrivateDrafts />
      <Suspense fallback={<AuthFormSkeleton fields={2} />}>
        <LoginForm />
      </Suspense>
    </AuthLayout>
  )
}

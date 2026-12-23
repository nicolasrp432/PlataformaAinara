import type { Metadata } from "next"
import { Suspense } from "react"
import { PrivateDrafts } from "@/components/providers/private-drafts"
import { AuthLayout } from "@/components/auth/auth-layout"
import { AuthTabs } from "@/components/auth/auth-tabs"
import { AuthFormSkeleton } from "@/components/auth/auth-form-skeleton"
import { LoginForm } from "./login-form"

export const metadata: Metadata = {
  title: "Entrar",
  description: "Accede a tu cuenta en Mitra",
}

export default function LoginPage() {
  return (
    <AuthLayout title="Hola de nuevo" description="Entra y sigue donde lo dejaste." tabs={<AuthTabs active="/login" />}>
      <PrivateDrafts />
      <Suspense fallback={<AuthFormSkeleton fields={2} />}>
        <LoginForm />
      </Suspense>
    </AuthLayout>
  )
}

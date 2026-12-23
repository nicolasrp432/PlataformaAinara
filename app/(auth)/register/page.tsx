import type { Metadata } from "next"
import { Suspense } from "react"
import { AuthLayout } from "@/components/auth/auth-layout"
import { AuthTabs } from "@/components/auth/auth-tabs"
import { AuthFormSkeleton } from "@/components/auth/auth-form-skeleton"
import { RegisterForm } from "./register-form"

export const metadata: Metadata = {
  title: "Crear cuenta",
  description: "Crea tu cuenta gratis en Mitra: la primera clase de cada formación, tu diario y tu rueda de la vida.",
}

export default function RegisterPage() {
  return (
    <AuthLayout
      title="Crea tu cuenta"
      description="Gratis y sin tarjeta."
      tabs={<AuthTabs active="/register" />}
    >
      <Suspense fallback={<AuthFormSkeleton fields={3} />}>
        <RegisterForm />
      </Suspense>
    </AuthLayout>
  )
}

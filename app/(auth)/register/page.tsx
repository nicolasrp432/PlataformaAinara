import type { Metadata } from "next"
import { Suspense } from "react"
import { AuthLayout } from "@/components/auth/auth-layout"
import { RegisterForm } from "./register-form"
import { AuthFormSkeleton } from "@/components/auth/auth-form-skeleton"

export const metadata: Metadata = {
  title: "Crear Cuenta",
  description: "Crea tu cuenta en Mitra y comienza tu viaje de transformación",
}

export default function RegisterPage() {
  return (
    <AuthLayout register>
      <Suspense fallback={<AuthFormSkeleton fields={4} />}>
        <RegisterForm />
      </Suspense>
    </AuthLayout>
  )
}

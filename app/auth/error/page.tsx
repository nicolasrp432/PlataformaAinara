import Link from "next/link"
import { AlertCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card"

export default function AuthErrorPage() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#faf9f5] p-4">
      <Card className="w-full max-w-md text-[#193f38] [&_input]:min-h-11 [&_button]:min-h-11 [&_.bg-primary]:rounded-full [&_.bg-primary]:bg-[#193f38] [&_.bg-primary]:text-white">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
            <AlertCircle className="h-6 w-6 text-danger-strong" />
          </div>
          <h1 className="font-display text-3xl">No pudimos iniciar tu sesión</h1>
          <CardDescription>
            El enlace puede haber caducado o ya se ha usado. Vuelve a entrar o recupera tu contraseña.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-2">
            <Button asChild>
              <Link href="/login">Iniciar sesión</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/forgot-password">Recuperar contraseña</Link>
            </Button>
            <Button variant="ghost" asChild>
              <Link href="/">Ir al inicio</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

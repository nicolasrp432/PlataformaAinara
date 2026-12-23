"use client"

import { useEffect } from "react"
import Image from "next/image"
import { RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <main className="mx-auto flex min-h-svh max-w-md flex-col items-center justify-center p-6 text-center text-forest">
      <Image src="/mitra/11.webp" alt="" width={150} height={150} className="mix-blend-multiply" />
      <h1 className="mt-4 text-4xl">Algo no ha salido bien</h1>
      <p className="mt-3 text-muted-foreground">
        Ha fallado la página, no lo que tenías guardado. Vuelve a intentarlo.
      </p>
      <Button onClick={reset} className="mt-7">
        <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />
        Reintentar
      </Button>
    </main>
  )
}

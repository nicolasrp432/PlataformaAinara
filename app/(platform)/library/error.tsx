"use client"

import { Button } from "@/components/ui/button"

export default function CoursesError({ reset }: { reset: () => void }) {
  return (
    <div role="alert" className="space-y-4 rounded-2xl border bg-card p-6 text-center">
      <h1 className="font-display text-2xl">No se han podido cargar tus cursos</h1>
      <Button onClick={reset}>Reintentar</Button>
    </div>
  )
}

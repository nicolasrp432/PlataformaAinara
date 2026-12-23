"use client"

import { useTransition } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { deleteCommentAdmin, resolveReflectionReport } from "./actions"

export function ReportActions({ id, date, reason, available }: {
  id: string
  date: string
  reason: string
  available: boolean
}) {
  const [pending, startTransition] = useTransition()
  function review(remove = false) {
    if (pending) return
    if (remove && !window.confirm("¿Eliminar este contenido y sus respuestas? También se eliminarán sus avisos. Esta acción es permanente.")) return
    startTransition(async () => {
      try {
        const result = remove ? await deleteCommentAdmin(id) : await resolveReflectionReport(id, reason, date)
        if (result.error) toast.error(result.error)
        else toast.success(remove ? "Contenido eliminado" : "Aviso cerrado")
      } catch {
        toast.error("No se pudo confirmar la acción. Actualiza la lista.")
      }
    })
  }
  return (
    <div className="flex flex-wrap gap-2">
      <Button className="min-h-11 rounded-full px-5" disabled={pending} onClick={() => review()}>Cerrar aviso</Button>
      {available && <Button variant="outline" className="min-h-11 rounded-full px-5 text-danger-strong" disabled={pending} onClick={() => review(true)}>Eliminar contenido</Button>}
    </div>
  )
}

import type { ReactNode } from "react"

/** Título de cada pantalla de administración: qué es, para qué sirve y su acción principal. */
export function AdminHeader({ title, description, actions, tour }: {
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  tour?: string
}) {
  return (
    <header data-tour={tour} className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 text-forest [overflow-wrap:anywhere]">
      <div className="min-w-0">
        <h1>{title}</h1>
        {description && <div className="mt-2 max-w-prose text-muted-foreground">{description}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  )
}

import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

export interface CompareRow {
  label: string
  now: number
  before: number
  icon?: ReactNode
  color?: string
}

/** Dos periodos por fila: el actual con color y peso, el anterior fino y neutro. */
export function CompareBars({
  rows,
  nowLabel = "Esta semana",
  beforeLabel = "La anterior",
  color = "#5FA777",
  className,
}: {
  rows: CompareRow[]
  nowLabel?: string
  beforeLabel?: string
  color?: string
  className?: string
}) {
  const max = Math.max(1, ...rows.flatMap((row) => [row.now, row.before]))
  const width = (value: number) => `${(value / max) * 100}%`
  const compared = rows.some((row) => row.before > 0)
  return (
    <div className={cn("text-forest", className)}>
      {compared && (
        <p aria-hidden className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-4 rounded-full" style={{ backgroundColor: color }} />{nowLabel}</span>
          <span className="flex items-center gap-1.5"><span className="h-1.5 w-4 rounded-full bg-[#C9C1AF]" />{beforeLabel}</span>
        </p>
      )}
      <ul className="space-y-3">
        {rows.map((row) => (
          <li key={row.label} className="flex min-h-9 items-center gap-3">
            {row.icon}
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-medium">{row.label}</span>
                <span className="font-semibold tabular-nums">
                  <span className="sr-only">{nowLabel}: </span>{row.now}
                  {compared && <span className="ml-1.5 font-normal text-muted-foreground"><span className="sr-only">. {beforeLabel}: </span><span aria-hidden>antes </span>{row.before}</span>}
                </span>
              </span>
              <span aria-hidden className="mt-1.5 block space-y-1">
                <span className="block h-2.5 rounded-full bg-secondary">
                  {row.now > 0 && <span className="block h-full rounded-full" style={{ width: width(row.now), backgroundColor: row.color ?? color }} />}
                </span>
                {compared && row.before > 0 && (
                  <span className="block h-1 rounded-full bg-[#C9C1AF]" style={{ width: width(row.before) }} />
                )}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

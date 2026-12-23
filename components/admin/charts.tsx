import Link from "next/link"
import type { ReactNode } from "react"

/** Ocho semanas en columnas; la última va en color y el resto, en neutro. */
export function WeeksChart({ title, unit, weeks }: {
  title: string
  unit: [one: string, many: string]
  weeks: { label: string; value: number }[]
}) {
  const max = Math.max(1, ...weeks.map((week) => week.value))
  const now = weeks.at(-1)?.value ?? 0
  const before = weeks.at(-2)?.value ?? 0
  return (
    <figure className="text-forest">
      <figcaption>
        <h2 className="font-display text-2xl font-medium">{title}</h2>
        <p className="mt-1 text-muted-foreground">
          <strong className="font-semibold text-forest">{now.toLocaleString("es-ES")} {now === 1 ? unit[0] : unit[1]}</strong> en los últimos 7 días
          {before !== now && ` · ${before.toLocaleString("es-ES")} en los 7 anteriores`}
        </p>
      </figcaption>
      <ol className="mt-5 grid grid-cols-8 gap-1.5 text-center text-xs text-muted-foreground sm:gap-3">
        {weeks.map(({ label, value }, index) => {
          const last = index === weeks.length - 1
          return (
            <li key={label} title={`Semana del ${label}: ${value} ${value === 1 ? unit[0] : unit[1]}`}>
              <span className="flex h-36 flex-col items-center justify-end gap-1">
                <span className="font-semibold tabular-nums text-forest">{value.toLocaleString("es-ES")}</span>
                <span
                  aria-hidden
                  className={`w-full max-w-9 rounded-t-[6px] ${last ? "bg-primary" : "bg-[#E4DCC8]"}`}
                  style={{ height: value ? `${Math.max(4, (value / max) * 82)}%` : 3 }}
                />
              </span>
              <span className={`mt-2 block leading-tight ${last ? "font-semibold text-forest" : ""}`}>{label}</span>
            </li>
          )
        })}
      </ol>
    </figure>
  )
}

export interface SharePart {
  label: string
  value: number
  color: string
  href?: string
}

/** Partes de un total en una sola barra, con su leyenda y cifra al lado. */
export function ShareBar({ parts }: { parts: SharePart[] }) {
  const total = parts.reduce((sum, part) => sum + part.value, 0)
  const percent = (value: number) => (total ? Math.round((value / total) * 100) : 0)
  return (
    <div>
      <div aria-hidden className="flex h-4 gap-0.5 overflow-hidden rounded-full bg-secondary">
        {parts.filter((part) => part.value > 0).map((part) => (
          <span key={part.label} className="min-w-1.5" style={{ flexGrow: part.value, flexBasis: 0, backgroundColor: part.color }} />
        ))}
      </div>
      <ul className="mt-4 divide-y divide-hairline text-forest">
        {parts.map((part) => {
          const row = (
            <>
              <span aria-hidden className="size-3 shrink-0 rounded-full" style={{ backgroundColor: part.color }} />
              <span className="min-w-0 flex-1">{part.label}</span>
              <span className="font-semibold tabular-nums">{part.value.toLocaleString("es-ES")}</span>
              <span className="w-10 text-right text-sm tabular-nums text-muted-foreground">{percent(part.value)}%</span>
            </>
          )
          return (
            <li key={part.label}>
              {part.href
                ? <Link href={part.href} className="flex min-h-11 items-center gap-3 underline-offset-4 hover:underline">{row}</Link>
                : <span className="flex min-h-11 items-center gap-3">{row}</span>}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** Cuánto se ha completado de un total. */
export function CompletionMeter({ label, value, total, detail }: { label: string; value: number; total: number; detail: string }) {
  const percent = total > 0 ? Math.round(Math.min(1, value / total) * 100) : null
  return (
    <div className="text-forest">
      <div className="flex items-baseline justify-between gap-4">
        <p className="font-semibold">{label}</p>
        <p className="font-display text-2xl font-medium tabular-nums">{percent === null ? "—" : `${percent}%`}</p>
      </div>
      <div aria-hidden className="mt-2 h-2.5 rounded-full bg-secondary">
        {!!percent && <div className="h-full rounded-full bg-[#7DB58A]" style={{ width: `${percent}%` }} />}
      </div>
      <p className="mt-2 text-sm text-muted-foreground">{detail}</p>
    </div>
  )
}

/** Clasificación con barras: el nombre arriba, la cifra a la derecha. */
export function RankBars({ rows }: { rows: { id: string; label: ReactNode; value: number; href: string }[] }) {
  const max = Math.max(1, ...rows.map((row) => row.value))
  return (
    <ol className="space-y-2">
      {rows.map((row) => (
        <li key={row.id}>
          <Link href={row.href} className="group block rounded-lg py-2 text-forest">
            <span className="flex items-baseline justify-between gap-4">
              <span className="min-w-0 font-medium underline-offset-4 group-hover:underline">{row.label}</span>
              <span className="font-semibold tabular-nums">{row.value.toLocaleString("es-ES")}</span>
            </span>
            <span aria-hidden className="mt-1.5 block h-2.5 rounded-full bg-secondary">
              <span className="block h-full rounded-full bg-[#E0A92E]" style={{ width: `${(row.value / max) * 100}%` }} />
            </span>
          </Link>
        </li>
      ))}
    </ol>
  )
}

/** Cifras de contexto, sin caja propia. */
export function Facts({ items, tour }: { items: { label: string; value: number | string; detail?: string }[]; tour?: string }) {
  return (
    <dl data-tour={tour} className="grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-4">
      {items.map((item) => (
        <div key={item.label} className="flex flex-col text-forest">
          <dt className="order-2 text-sm font-semibold">{item.label}</dt>
          <dd className="order-1 font-display text-3xl font-medium leading-tight tabular-nums sm:text-4xl">
            {typeof item.value === "number" ? item.value.toLocaleString("es-ES") : item.value}
          </dd>
          {item.detail && <dd className="order-3 mt-0.5 text-sm text-muted-foreground">{item.detail}</dd>}
        </div>
      ))}
    </dl>
  )
}

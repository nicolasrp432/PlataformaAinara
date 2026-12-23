/** Siete columnas, lunes a domingo, con su valor encima. */
export function WeekColumns({ values, unit, today }: { values: number[]; unit: string; today?: number }) {
  const max = Math.max(1, ...values)
  return (
    <ol className="grid grid-cols-7 gap-1.5 text-center text-xs text-muted-foreground">
      {values.map((value, i) => (
        <li key={i}>
          <span className="flex h-28 flex-col items-center justify-end gap-1">
            <span className="font-semibold tabular-nums text-forest">{value || ""}</span>
            <span
              aria-hidden
              className={value ? "w-full max-w-7 rounded-t-[6px] bg-primary" : "h-1 w-full max-w-7 rounded-full bg-muted"}
              style={value ? { height: `${Math.max(6, (value / max) * 78)}%` } : undefined}
            />
          </span>
          <span className={i === today ? "mt-1.5 block font-semibold text-forest" : "mt-1.5 block"}>{["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"][i]}</span>
          <span className="sr-only">: {value} {unit}</span>
        </li>
      ))}
    </ol>
  )
}

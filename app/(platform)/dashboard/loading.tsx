export default function DashboardLoading() {
  return (
    <div className="mx-auto max-w-6xl space-y-6" role="status">
      <span className="sr-only">Cargando tu espacio…</span>
      <div aria-hidden className="grid gap-4 lg:grid-cols-2 lg:gap-5">
        <div className="shimmer min-h-44 rounded-3xl sm:min-h-56" />
        <div className="space-y-3 lg:col-start-2 lg:row-start-1 lg:row-span-2">
          <div className="shimmer h-80 rounded-3xl sm:h-96" />
          <div className="shimmer h-20 rounded-3xl sm:h-24" />
        </div>
        <div className="grid grid-cols-2 gap-3 lg:col-start-1 lg:row-start-2">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="shimmer min-h-28 rounded-[1.25rem]" />
          ))}
        </div>
      </div>
      <div aria-hidden className="shimmer h-40 rounded-3xl" />
    </div>
  )
}

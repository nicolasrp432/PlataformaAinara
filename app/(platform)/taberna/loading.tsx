export default function TabernaLoading() {
  return (
    <div role="status" className="mx-auto max-w-3xl space-y-4 pb-12 sm:space-y-5">
      <span className="sr-only">Cargando círculos…</span>
      <div className="shimmer h-60 rounded-2xl sm:h-52 sm:rounded-3xl" />
      <div className="shimmer h-16 rounded-xl" />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {Array.from({ length: 5 }, (_, index) => (
          <div className="shimmer h-11 rounded-xl first:col-span-2 sm:rounded-full sm:first:col-span-1" key={index} />
        ))}
      </div>
      <div className="shimmer h-72 rounded-2xl" />
    </div>
  )
}

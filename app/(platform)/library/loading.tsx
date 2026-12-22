export default function LibraryLoading() {
  return (
    <div role="status" className="mx-auto max-w-6xl space-y-5">
      <span className="sr-only">Cargando academia…</span>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="shimmer h-16 w-80 max-w-full rounded-xl" />
        <div className="shimmer h-11 w-72 max-w-full rounded-full" />
      </div>
      <div className="grid grid-cols-2 gap-2 pt-12 sm:gap-3 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div className="shimmer h-28 rounded-2xl" key={index} />
        ))}
      </div>
      <div className="shimmer h-8 w-64 max-w-full rounded-xl" />
      <div className="shimmer h-12 rounded-full" />
      <div className="grid gap-5 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => (
          <div className="shimmer h-72 rounded-2xl" key={index} />
        ))}
      </div>
    </div>
  )
}

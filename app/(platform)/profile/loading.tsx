export default function ProfileLoading() {
  return (
    <div className="mx-auto max-w-5xl space-y-5" role="status">
      <span className="sr-only">Cargando perfil…</span>
      <div className="shimmer h-60 rounded-2xl lg:h-48" />
      <div className="shimmer h-28 rounded-2xl lg:h-16" />
      <div className="shimmer h-80 rounded-2xl" />
    </div>
  )
}

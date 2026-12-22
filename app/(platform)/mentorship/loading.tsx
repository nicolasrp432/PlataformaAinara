export default function MentorshipLoading() {
  return (
    <div role="status" className="mx-auto max-w-5xl space-y-6 pb-16 motion-safe:animate-pulse">
      <span className="sr-only">Comprobando tus citas y los próximos horarios…</span>
      <div className="h-5 w-40 rounded bg-muted" />
      <div className="h-11 w-64 max-w-full rounded-lg bg-muted" />
      <div className="grid gap-6 rounded-3xl border border-border/40 bg-card p-5 lg:grid-cols-2">
        <div className="hidden rounded-2xl bg-secondary lg:block" />
        <div className="space-y-5">
          <div className="h-9 w-36 rounded-lg bg-secondary" />
          <div className="h-32 rounded-xl bg-secondary" />
          <div className="h-12 rounded-xl bg-muted" />
          <div className="h-24 rounded-xl bg-secondary" />
        </div>
      </div>
    </div>
  )
}

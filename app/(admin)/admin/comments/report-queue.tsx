import Link from "next/link"
import { createClient } from "@/lib/supabase/server"
import { REPORT_LABELS, type ReportReason } from "@/lib/community"
import { ReportActions } from "./report-actions"

type OpenReport = {
  reflection_id: string
  reason: ReportReason
  created_at: string
  reflections: { content: string; parent_id: string | null } | null
}

export async function ReportQueue() {
  const client = await createClient()
  // No solicitamos datos de quien envió el aviso. Si la publicación ya no es
  // pública se puede cerrar el aviso, sin mostrar el texto en esta bandeja.
  const { data, error, count } = await client.from("reflection_reports")
    .select("reflection_id,reason,created_at,reflections(content,parent_id)", { count: "exact" })
    .is("resolved_at", null).eq("reflections.is_public", true).is("reflections.lesson_id", null)
    .order("created_at").order("reflection_id").limit(20)
  if (error) {
    if (["42P01", "PGRST205"].includes(error.code) && error.message.includes("reflection_reports")) return null
    return <p role="alert" className="text-sm text-destructive">No se pudo consultar la bandeja de avisos de Círculos.</p>
  }
  if (!data?.length) return null

  return (
    <section className="ainara-panel space-y-3" aria-labelledby="queue-title">
      <h2 id="queue-title" className="font-display text-2xl font-medium text-forest">Avisos de Círculos · {count ?? data.length}</h2>
      <p className="text-sm text-muted-foreground">Se muestran primero los avisos más antiguos, hasta 20 a la vez. Cerrar un aviso conserva el texto.</p>
      {(data as unknown as OpenReport[]).map(({ reflection_id: id, created_at: date, reason, reflections: item }, index) => (
        <article className="space-y-3 border-t border-hairline pt-4" key={`${id}-${date}-${index}`}>
          <h3 className="font-semibold text-forest">{REPORT_LABELS[reason]}</h3>
          <time className="block text-xs text-muted-foreground" dateTime={date}>{new Date(date).toLocaleString("es-ES", { timeZone: "UTC" })} UTC</time>
          {item ? <>
            <p className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded-lg bg-[#FFF6DF] p-4 leading-relaxed text-forest [overflow-wrap:anywhere]" tabIndex={0}>{item.content}</p>
            <Link href={`/taberna?post=${item.parent_id ?? id}`} className="inline-flex min-h-11 items-center text-sm font-semibold text-forest underline-offset-4 hover:underline">
              Ver conversación
            </Link>
          </> : <p className="text-sm">El contenido ya no está disponible.</p>}
          <ReportActions id={id} date={date} reason={reason} available={Boolean(item)} />
        </article>
      ))}
    </section>
  )
}

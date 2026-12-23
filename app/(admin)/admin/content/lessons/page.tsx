import Link from "next/link"
import { redirect } from "next/navigation"
import { ArrowRight, FileText, Headphones, ListChecks, Pencil, Video } from "lucide-react"
import { AdminHeader } from "@/components/admin/page-header"
import { createClient } from "@/lib/supabase/server"
import { requireAdmin } from "@/lib/guards"
import { ADMIN_PAGE_SIZE, adminPageHref, parseAdminFilters, type AdminSearchParams } from "@/lib/admin-pagination"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

export const dynamic = "force-dynamic"

const path = "/admin/content/lessons"
const formats = {
  video: [Video, "Vídeo"],
  audio: [Headphones, "Audio"],
  quiz: [ListChecks, "Cuestionario"],
  text: [FileText, "Lectura"],
  exercise: [Pencil, "Ejercicio"],
} as const

export default async function AdminLessonsPage({ searchParams }: { searchParams: Promise<AdminSearchParams> }) {
  await requireAdmin()
  const filters = parseAdminFilters(await searchParams)
  const { search, page } = filters
  const from = (page - 1) * ADMIN_PAGE_SIZE
  const db = await createClient()
  let query = db.from("lessons").select(`
    id, title, content_type, duration_seconds, is_published, is_free, video_url,
    modules:module_id(title, formations:formation_id(title))
  `, { count: "exact" })
  if (search) query = query.ilike("title", `%${search}%`)
  const { data: lessons, error, count } = await query.order("created_at", { ascending: false })
    .order("id").range(from, from + ADMIN_PAGE_SIZE - 1)
  if (error) throw new Error("No hemos podido recuperar las lecciones.")
  const pages = Math.max(1, Math.ceil((count ?? 0) / ADMIN_PAGE_SIZE))
  if (page > pages) redirect(adminPageHref(path, pages, filters))

  return (
    <div className="space-y-5">
      <AdminHeader title="Lecciones" description={<>Todas las clases, de la más nueva a la más antigua. Para añadir una, entra en su <Link className="font-semibold text-forest underline underline-offset-4" href="/admin/content/formations">formación</Link>.</>} />
      <form className="admin-toolbar" action={path}>
        <div className="min-w-0 flex-1">
          <label htmlFor="find-lesson">Título de la lección</label>
          <input className="w-full" type="search" id="find-lesson" name="q" maxLength={80} defaultValue={search} />
        </div>
        <Button type="submit" className="min-h-11 rounded-full px-5">Buscar</Button>
        {search && <Button asChild variant="outline" className="min-h-11 rounded-full px-5"><Link href={path}>Ver todas</Link></Button>}
      </form>
      <p className="text-sm text-muted-foreground" role="status">
        {lessons.length ? `${from + 1}–${from + lessons.length} de ${count ?? lessons.length}` :
          search ? "No hay coincidencias. Prueba con otra parte del título." : "Aún no hay lecciones."}
      </p>
      {lessons.length > 0 && <ul className="divide-y divide-hairline rounded-xl border border-hairline bg-card px-2 sm:px-3">
        {lessons.map(lesson => {
          const mod = Array.isArray(lesson.modules) ? lesson.modules[0] : lesson.modules
          const course = Array.isArray(mod?.formations) ? mod.formations[0] : mod?.formations
          const [Icon, label] = formats[lesson.content_type as keyof typeof formats] ?? formats.text
          return (
            <li key={lesson.id}>
              <Link href={`${path}/${lesson.id}`} prefetch={false}
                className="flex items-center gap-3 rounded-lg px-3 py-4 transition-colors hover:bg-secondary focus-visible:ring-2 sm:gap-4">
                <span className="grid size-11 shrink-0 self-start place-items-center rounded-full bg-[#FFF6DF] text-primary-strong"><Icon size={19} aria-hidden /></span>
                <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  <h2 className="font-semibold leading-snug text-forest">{lesson.title || "Sin título"}</h2>
                  <p className="mt-0.5 text-sm text-muted-foreground">{[course?.title, mod?.title].filter(Boolean).join(" · ")}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <span>{label}{lesson.duration_seconds > 0 && ` · ${Math.ceil(lesson.duration_seconds / 60)} min`}</span>
                  <Badge variant={lesson.is_published ? "success" : "secondary"}>{lesson.is_published ? "Publicada" : "Borrador"}</Badge>
                  {lesson.is_free && <Badge variant="outline">Gratuita</Badge>}
                  {lesson.content_type === "video" && !lesson.video_url && <Badge variant="warning">Falta el vídeo</Badge>}
                </div>
                </div>
                <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          )
        })}
      </ul>}
      {pages > 1 && <nav aria-label="Páginas de lecciones" className="flex flex-wrap items-center justify-between gap-3">
        {page > 1 && <Button asChild variant="outline"><Link href={adminPageHref(path, page - 1, filters)}>Anterior</Link></Button>}
        <span>{page} de {pages}</span>
        {page < pages && <Button asChild variant="outline"><Link href={adminPageHref(path, page + 1, filters)}>Siguiente</Link></Button>}
      </nav>}
    </div>
  )
}

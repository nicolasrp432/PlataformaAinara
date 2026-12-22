import Link from "next/link"
import { redirect } from "next/navigation"
import { ArrowRight, FileText, Headphones, ListChecks, Pencil, Video } from "lucide-react"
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
      <header className="ainara-page-header">
        <p className="ainara-eyebrow">Contenido / Cursos</p>
        <h1>Lecciones</h1>
        <p>Abre una lección para editarla. Añade nuevas clases desde <Link className="underline" href="/admin/content/formations">Formaciones</Link>.</p>
      </header>
      <form className="admin-toolbar" action={path}>
        <div className="min-w-0 flex-1">
          <label htmlFor="find-lesson">Título de la lección</label>
          <input className="w-full" type="search" id="find-lesson" name="q" maxLength={80} defaultValue={search} />
        </div>
        <Button type="submit" className="min-h-11">Buscar</Button>
        {search && <Button asChild variant="outline"><Link href={path}>Ver todas</Link></Button>}
      </form>
      <p className="text-sm text-muted-foreground" role="status">
        {lessons.length ? `${from + 1}–${from + lessons.length} de ${count ?? lessons.length}` :
          search ? "No hay coincidencias. Prueba con otra parte del título." : "Aún no hay lecciones."}
      </p>
      <ul className="divide-y rounded-2xl border bg-card">
        {lessons.map(lesson => {
          const mod = Array.isArray(lesson.modules) ? lesson.modules[0] : lesson.modules
          const course = Array.isArray(mod?.formations) ? mod.formations[0] : mod?.formations
          const [Icon, label] = formats[lesson.content_type as keyof typeof formats] ?? formats.text
          return (
            <li key={lesson.id}>
              <Link href={`${path}/${lesson.id}`} prefetch={false}
                className="grid grid-cols-[auto_1fr_auto] items-start gap-3 rounded-xl p-4 hover:bg-muted/60 focus-visible:ring-2 sm:p-5">
                <Icon className="mt-1 size-5" aria-hidden />
                <div className="min-w-0 [overflow-wrap:anywhere]">
                  <h2 className="font-semibold">{lesson.title || "Sin título"}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">{[course?.title, mod?.title].filter(Boolean).join(" · ")}</p>
                </div>
                <ArrowRight className="mt-1 size-5" aria-hidden />
                <div className="col-span-3 flex flex-wrap items-center gap-2 text-sm sm:pl-8">
                  <span>{label}{lesson.duration_seconds > 0 && ` · ${Math.ceil(lesson.duration_seconds / 60)} min`}</span>
                  <Badge variant={lesson.is_published ? "default" : "secondary"}>{lesson.is_published ? "Publicada" : "Borrador"}</Badge>
                  {lesson.is_free && <Badge variant="outline">Gratuita</Badge>}
                  {lesson.content_type === "video" && !lesson.video_url && <Badge variant="outline" className="text-warning-strong">Falta el vídeo</Badge>}
                </div>
              </Link>
            </li>
          )
        })}
      </ul>
      {pages > 1 && <nav aria-label="Páginas de lecciones" className="flex flex-wrap items-center justify-between gap-3">
        {page > 1 && <Button asChild variant="outline"><Link href={adminPageHref(path, page - 1, filters)}>Anterior</Link></Button>}
        <span>{page} de {pages}</span>
        {page < pages && <Button asChild variant="outline"><Link href={adminPageHref(path, page + 1, filters)}>Siguiente</Link></Button>}
      </nav>}
    </div>
  )
}

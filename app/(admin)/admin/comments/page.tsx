import { moderationPage } from "@/lib/admin-comments"
import { Pagination } from "../pagination"
import { ADMIN_PAGE_SIZE, parseAdminFilters, type AdminSearchParams } from "@/lib/admin-pagination"
import { createClient } from "@/lib/supabase/server"
import { requireAdmin } from "@/lib/guards"
import { ReportQueue } from "./report-queue"
import { CommentsClient } from "./comments-client"
import { Metadata } from "next"

export const metadata: Metadata = {
  title: "Moderación de Comentarios — Admin",
}

export const dynamic = "force-dynamic"

export default async function CommentsPage({ searchParams }: { searchParams: Promise<AdminSearchParams> }) {
  await requireAdmin()
  const params = await searchParams
  const { search, page } = parseAdminFilters(params)
  const origin = params.origin === "lessons" || params.origin === "community" ? params.origin : "all"
  const field = params.field === "author" ? "author" : "content"
  const start = (page - 1) * ADMIN_PAGE_SIZE
  const supabase = await createClient()

  const { comments, total, refine } = await moderationPage(supabase, {
    field, origin, search, start, size: ADMIN_PAGE_SIZE,
  })

  return (
    <div className="space-y-6">
      <header className="ainara-page-header">
        <p className="ainara-eyebrow">Moderación</p>
        <h1>Comentarios</h1>
      </header>
      <ReportQueue />
      <form className="admin-toolbar">
        <div className="min-w-0 flex-1">
          <label htmlFor="find">Búsqueda en todo el historial</label>
          <input id="find" type="search" className="w-full" name="q" maxLength={80} defaultValue={search} />
        </div>
        <div>
          <label htmlFor="field">Buscar por</label>
          <select id="field" name="field" defaultValue={field}>
            <option value="content">Texto</option><option value="author">Autor</option>
          </select>
        </div>
        <div>
          <label htmlFor="origin">Origen</label>
          <select id="origin" name="origin" defaultValue={origin}>
            <option value="all">Todos</option><option value="lessons">Lecciones</option><option value="community">Comunidad</option>
          </select>
        </div>
        <button className="min-h-11 rounded-xl bg-primary px-4 font-medium text-primary-foreground">Buscar</button>
      </form>
      {refine ? (
        <p role="status">Hay muchas personas con ese nombre. Añade parte del apellido para acotar la búsqueda.</p>
      ) : (
        <>
          <Pagination label="Comentarios" path="/admin/comments" page={page} total={total} params={{ q: search, field, origin }} />
          <CommentsClient initialComments={comments} />
        </>
      )}
    </div>
  )
}

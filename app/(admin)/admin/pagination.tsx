import Link from "next/link"
import { Button } from "@/components/ui/button"
import { ADMIN_PAGE_SIZE } from "@/lib/admin-pagination"

export function Pagination({ path, page, total, params, label, pageKey = "page" }: {
  path: string; page: number; total: number; params: Record<string, string>; label: string; pageKey?: string
}) {
  const pages = Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE))
  const href = (next: number) => path + "?" + new URLSearchParams({ ...params, [pageKey]: String(next) })
  return (
    <nav aria-label={label} className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
      {page > 1 && <Button asChild variant="outline" className="min-h-11 rounded-full"><Link href={href(Math.min(page - 1, pages))}>Anterior</Link></Button>}
      <span>{total} {total === 1 ? "resultado" : "resultados"}{pages > 1 && ` · Página ${page} de ${pages}`}</span>
      {page < pages && <Button asChild variant="outline" className="min-h-11 rounded-full"><Link href={href(page + 1)}>Siguiente</Link></Button>}
    </nav>
  )
}

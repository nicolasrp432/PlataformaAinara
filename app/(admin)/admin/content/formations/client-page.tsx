"use client"

import { curriculumCount } from "@/lib/learning"

import { useState } from "react"
import { useSearchParams } from "next/navigation"
import { toast } from "sonner"
import Link from "next/link"
import { AdminHeader } from "@/components/admin/page-header"
import { AdminEmpty } from "@/components/admin/empty"
import { MediaImage } from "@/components/media/media-image"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Plus, Search, MoreHorizontal, Trash2, Eye, FolderOpen, Loader2 } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { deleteFormationAction } from "./actions"
import type { FormationSummary } from "@/lib/services/formationService"

const levels: Record<string, string> = { beginner: "Principiante", intermediate: "Intermedio", advanced: "Avanzado" }

function formatDuration(minutes: number): string {
  if (minutes >= 60) {
    const h = Math.floor(minutes / 60)
    const m = minutes % 60
    return m > 0 ? `${h} h ${m} min` : `${h} h`
  }
  return `${minutes} min`
}

export default function FormationsClientPage({ initialData }: { initialData: FormationSummary[] }) {
  const [formations, setFormations] = useState<FormationSummary[]>(initialData)
  const params = useSearchParams()
  const [searchQuery, setSearchQuery] = useState(params.get("q") || "")
  const levelFilter = params.get("level") || "all"
  const statusFilter = params.get("status") || "all"
  function setFilter(key: string, value: string) {
    const url = new URL(location.href)
    if (value && value !== "all") url.searchParams.set(key, value)
    else url.searchParams.delete(key)
    history.replaceState(null, "", url)
  }
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  async function handleDelete() {
    if (!deleteId) return

    setDeleting(true)
    try {
      const res = await deleteFormationAction(deleteId)
      if (!res.success) throw new Error(res.error)
      setFormations(formations.filter((f) => f.id !== deleteId))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo eliminar la formación.")
    } finally {
      setDeleting(false)
      setDeleteId(null)
    }
  }

  const filteredFormations = formations.filter((f) => {
    const matchesSearch = f.title.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesLevel = levelFilter === "all" || f.difficulty === levelFilter
    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "published" && f.is_published) ||
      (statusFilter === "draft" && !f.is_published)
    return matchesSearch && matchesLevel && matchesStatus
  })

  return (
    <div className="space-y-5">
      <AdminHeader
        title="Formaciones"
        description="Crea cursos, revisa qué está publicado y qué le falta a cada uno."
        actions={
          <Button asChild className="min-h-11 rounded-full px-5">
            <Link href="/admin/content/formations/new"><Plus size={16} aria-hidden /> Nueva formación</Link>
          </Button>
        }
      />

      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search aria-hidden className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Buscar formaciones"
            placeholder="Buscar formaciones…"
            className="min-h-11 pl-10"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value)
              setFilter("q", e.target.value)
            }}
          />
        </div>
        <div className="grid grid-cols-2 gap-3 md:flex">
          <Select value={levelFilter} onValueChange={(value) => setFilter("level", value)}>
            <SelectTrigger aria-label="Nivel" className="min-h-11 w-full md:w-48">
              <SelectValue placeholder="Nivel" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los niveles</SelectItem>
              <SelectItem value="beginner">Principiante</SelectItem>
              <SelectItem value="intermediate">Intermedio</SelectItem>
              <SelectItem value="advanced">Avanzado</SelectItem>
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={(value) => setFilter("status", value)}>
            <SelectTrigger aria-label="Estado" className="min-h-11 w-full md:w-48">
              <SelectValue placeholder="Estado" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los estados</SelectItem>
              <SelectItem value="published">Publicado</SelectItem>
              <SelectItem value="draft">Borrador</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {filteredFormations.length > 0 && (
        <ul className="grid gap-4">
          {filteredFormations.map((formation) => (
            <li key={formation.id} className="flex flex-col gap-4 rounded-xl border border-hairline bg-card p-4 [overflow-wrap:anywhere] sm:flex-row sm:gap-5 sm:p-5">
              <div className="relative aspect-video w-full shrink-0 self-start overflow-hidden rounded-lg sm:w-52">
                <MediaImage
                  src={formation.thumbnail_url}
                  alt=""
                  seed={formation.slug || formation.id}
                  fill
                  sizes="(max-width: 640px) 100vw, 208px"
                  className="object-cover"
                />
              </div>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Badge variant={formation.is_published ? "success" : "secondary"}>
                      {formation.is_published ? "Publicado" : "Borrador"}
                    </Badge>
                    <h2 className="mt-2 font-display text-2xl font-medium leading-tight text-forest">
                      <Link className="underline-offset-4 hover:underline" href={`/admin/content/formations/${formation.id}`}>
                        {formation.title}
                      </Link>
                    </h2>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" aria-label={`Más acciones de ${formation.title}`} className="size-11 shrink-0 rounded-full">
                        <MoreHorizontal size={18} aria-hidden />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem asChild>
                        <Link href={`/admin/content/formations/${formation.id}?tab=content`}>
                          <FolderOpen className="mr-2 size-4" /> Gestionar módulos
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem className="text-destructive" onClick={() => setDeleteId(formation.id)}>
                        <Trash2 className="mr-2 size-4" /> Eliminar
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                <p className="mt-1 line-clamp-2 text-muted-foreground">{formation.description || "Sin descripción"}</p>
                <p className="mt-2 text-sm text-muted-foreground">
                  {levels[formation.difficulty] ?? formation.difficulty} · {curriculumCount(formation.modules_count, formation.lessons_count)}
                  {formation.is_published && formation.publishedLessons < formation.lessons_count &&
                    ` (${formation.publishedLessons} ${formation.publishedLessons === 1 ? "clase publicada" : "clases publicadas"})`}
                  {formation.duration_minutes > 0 && ` · ${formatDuration(formation.duration_minutes)}`}
                </p>
                {!formation.publishedLessons && (
                  <p className="mt-3 rounded-lg bg-[#FFF6DF] px-4 py-2.5 text-sm text-forest">
                    Falta publicar al menos una clase dentro de un módulo publicado.
                  </p>
                )}
                <div className="mt-4 flex flex-wrap gap-2 sm:mt-auto sm:pt-4">
                  <Button asChild className="min-h-11 rounded-full px-5">
                    <Link href={`/admin/content/formations/${formation.id}`} aria-label={`Editar ${formation.title}`}>Editar</Link>
                  </Button>
                  <Button asChild variant="outline" className="min-h-11 rounded-full px-5">
                    <Link href={`/admin/content/formations/${formation.id}/preview`} aria-label={`Vista previa de ${formation.title}`}>
                      <Eye size={16} aria-hidden /> Vista previa
                    </Link>
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {filteredFormations.length === 0 && (
        formations.length === 0 ? (
          <AdminEmpty image={6} title="Crea tu primera formación">
            <p>Empieza por el título y una descripción. Después añadirás módulos y clases.</p>
            <Button asChild className="min-h-11 rounded-full px-5">
              <Link href="/admin/content/formations/new"><Plus size={16} aria-hidden /> Nueva formación</Link>
            </Button>
          </AdminEmpty>
        ) : (
          <AdminEmpty image={9} title="Ninguna coincide"><p>Prueba con otra palabra o cambia el nivel y el estado.</p></AdminEmpty>
        )
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar formación</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. Se eliminarán todos los módulos, lecciones y progreso de
              estudiantes asociados a esta formación.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

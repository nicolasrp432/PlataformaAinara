"use client"

import { curriculumCount } from "@/lib/learning"

import { useState } from "react"
import { useSearchParams } from "next/navigation"
import { toast } from "sonner"
import Link from "next/link"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Plus, Search, MoreHorizontal, Trash2, Eye, FolderOpen, Clock, BookOpen, Loader2 } from "lucide-react"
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

function getLevelBadge(level: string) {
  switch (level) {
    case "beginner":
      return <Badge variant="secondary">Principiante</Badge>
    case "intermediate":
      return <Badge variant="outline">Intermedio</Badge>
    case "advanced":
      return <Badge>Avanzado</Badge>
    default:
      return <Badge variant="outline">{level}</Badge>
  }
}

function formatDuration(minutes: number): string {
  if (minutes >= 60) {
    const h = Math.floor(minutes / 60)
    const m = minutes % 60
    return m > 0 ? `${h}h ${m}m` : `${h}h`
  }
  return `${minutes}m`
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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-border/30 pb-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Formaciones</h1>
          <p className="text-muted-foreground text-sm">Gestiona las formaciones de la plataforma</p>
        </div>
        <Button
          asChild
          className="w-full sm:w-auto justify-center bg-primary hover:bg-primary/90 text-primary-foreground shrink-0"
        >
          <Link href="/admin/content/formations/new">
            <Plus className="mr-2 h-4 w-4 shrink-0" />
            Nueva Formación
          </Link>
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col gap-4 md:flex-row md:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                aria-label="Buscar formaciones"
                placeholder="Buscar formaciones…"
                className="pl-9"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value)
                  setFilter("q", e.target.value)
                }}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Select value={levelFilter} onValueChange={(value) => setFilter("level", value)}>
                <SelectTrigger aria-label="Nivel" className="w-full sm:w-[155px] min-h-11">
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
                <SelectTrigger aria-label="Estado" className="w-full sm:w-[155px] min-h-11">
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
        </CardContent>
      </Card>

      {/* Formations List */}
      {filteredFormations.length > 0 && (
        <div className="grid gap-4">
          {filteredFormations.map((formation) => (
            <Card key={formation.id} className="overflow-hidden">
              <CardContent className="p-0">
                <div className="flex flex-col md:flex-row">
                  {/* Content */}
                  <div className="flex min-w-0 flex-1 flex-col justify-between p-4 [overflow-wrap:anywhere]">
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="font-semibold">
                              <Link
                                className="hover:underline"
                                href={`/admin/content/formations/${formation.id}`}
                              >
                                {formation.title}
                              </Link>
                            </h2>
                            {formation.is_published ? (
                              <Badge className="bg-success-soft text-success-strong text-xs">Publicado</Badge>
                            ) : (
                              <Badge variant="outline" className="text-xs">
                                Borrador
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground line-clamp-2">
                            {formation.description || "Sin descripción"}
                          </p>
                        </div>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Más acciones de ${formation.title}`}
                              className="size-11"
                            >
                              <MoreHorizontal className="h-4 w-4" />
                              <span className="sr-only">Acciones</span>
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem asChild>
                              <Link href={`/admin/content/formations/${formation.id}?tab=content`}>
                                <FolderOpen className="mr-2 size-4" /> Gestionar módulos
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="text-destructive"
                              onClick={() => setDeleteId(formation.id)}
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              Eliminar
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                      {getLevelBadge(formation.difficulty)}
                      <span>
                        Temario total · {curriculumCount(formation.modules_count, formation.lessons_count)}
                      </span>
                      <span>
                        Publicado · {curriculumCount(formation.is_published ? formation.publishedModules : 0, formation.is_published ? formation.publishedLessons : 0)}
                      </span>
                      {formation.duration_minutes > 0 && (
                        <span className="inline-flex items-center gap-2">
                          <Clock size={16} aria-hidden />
                          {formatDuration(formation.duration_minutes)}
                        </span>
                      )}
                    </div>
                    {!formation.publishedLessons && (
                      <p className="mt-3 text-sm text-warning-strong">
                        Falta publicar al menos una clase dentro de un módulo publicado.
                      </p>
                    )}
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Button asChild className="min-h-11">
                        <Link
                          href={`/admin/content/formations/${formation.id}`}
                          aria-label={`Editar ${formation.title}`}
                        >
                          Editar
                        </Link>
                      </Button>
                      <Button asChild variant="outline" className="min-h-11">
                        <Link
                          href={`/admin/content/formations/${formation.id}/preview`}
                          aria-label={`Vista previa de ${formation.title}`}
                        >
                          <Eye size={16} aria-hidden />
                          Vista previa
                        </Link>
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Empty State */}
      {filteredFormations.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <BookOpen className="h-12 w-12 text-muted-foreground/50" />
            <h3 className="mt-4 font-semibold">No hay formaciones</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              {formations.length === 0
                ? "Crea tu primera formación para empezar"
                : "No se encontraron formaciones con los filtros seleccionados"}
            </p>
            <Button className="mt-4" asChild>
              <Link href="/admin/content/formations/new">
                <Plus className="mr-2 h-4 w-4" />
                Nueva formación
              </Link>
            </Button>
          </CardContent>
        </Card>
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

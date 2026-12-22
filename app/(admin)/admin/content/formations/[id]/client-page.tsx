"use client";

import { curriculumCount } from "@/lib/learning";

import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { useUnsavedChanges } from "@/components/admin/use-unsaved-changes";
const CurriculumEditor = dynamic(
  () => import("@/components/admin/curriculum-editor").then((module) => module.CurriculumEditor),
  { loading: () => <div className="shimmer h-48 rounded-2xl" aria-label="Cargando temario" /> },
);
import Link from "next/link";
import { toast } from "sonner";
import { ArrowLeft, Save, Eye, Loader2 } from "lucide-react";
import { MediaImage } from "@/components/media/media-image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createFormationAction, updateFormationAction } from "../actions";
import { uploadImage, ACCEPTED_IMAGE_TYPES } from "@/lib/image-upload";

type DifficultyLevel = "beginner" | "intermediate" | "advanced";

interface FormationFormState {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  long_description: string | null;
  thumbnail_url: string | null;
  difficulty: DifficultyLevel;
  duration_minutes: number;
  is_published: boolean;
  is_premium: boolean;
  is_featured: boolean;
  xp_reward: number;
  price: number;
  sort_order: number;
}

interface Module {
  id: string;
  formation_id: string;
  title: string;
  description: string | null;
  sort_order: number;
  is_published: boolean;
  lessons?: Lesson[];
}

interface Lesson {
  id: string;
  module_id: string;
  title: string;
  duration_seconds: number;
  content_type: string;
  sort_order: number;
  is_published: boolean;
  is_free: boolean;
}

type FormationEditorInitialData = Partial<FormationFormState> & {
  modules?: Module[];
};

const difficultyLevels = [
  { value: "beginner", label: "Principiante" },
  { value: "intermediate", label: "Intermedio" },
  { value: "advanced", label: "Avanzado" },
];

export default function FormationEditorClientPage({
  isNew,
  initialData,
}: {
  isNew: boolean;
  initialData: FormationEditorInitialData | null;
}) {
  const router = useRouter();

  const [formation, setFormation] = useState<FormationFormState>(
    initialData
      ? {
          id: initialData.id || "",
          title: initialData.title || "",
          slug: initialData.slug || "",
          description: initialData.description ?? null,
          long_description: initialData.long_description ?? null,
          thumbnail_url: initialData.thumbnail_url ?? null,
          difficulty: initialData.difficulty || "beginner",
          duration_minutes: initialData.duration_minutes ?? 0,
          is_published: initialData.is_published ?? false,
          is_premium: initialData.is_premium ?? false,
          is_featured: initialData.is_featured ?? false,
          xp_reward: initialData.xp_reward ?? 0,
          price: initialData.price ?? 0,
          sort_order: initialData.sort_order ?? 0,
        }
      : {
          id: "",
          title: "",
          slug: "",
          description: null,
          long_description: null,
          thumbnail_url: null,
          difficulty: "beginner",
          duration_minutes: 0,
          is_published: false,
          is_premium: false,
          is_featured: false,
          xp_reward: 0,
          price: 0,
          sort_order: 0,
        },
  );
  const modules = initialData?.modules ?? [];
  const params = useSearchParams();
  const [saved, setSaved] = useState(formation);
  const dirty = JSON.stringify(saved) !== JSON.stringify(formation);
  const [orderChanged, setOrderChanged] = useState(false);
  useUnsavedChanges(dirty && !orderChanged);
  const hasPublishedLessons = modules.some(
    (module) => module.is_published && module.lessons?.some((lesson) => lesson.is_published),
  );
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [activeTab, setActiveTab] = useState(
    !isNew && params.get("tab") === "content" ? "content" : "details",
  );

  function buildPayload() {
    return {
      sort_order: formation?.sort_order ?? 0,
      title: formation?.title || "",
      slug: formation?.slug || "",
      description: formation?.description || null,
      long_description: formation?.long_description || null,
      thumbnail_url: formation?.thumbnail_url || null,
      difficulty: (formation?.difficulty || "beginner") as DifficultyLevel,
      duration_minutes: formation?.duration_minutes || 0,
      is_published: !isNew && formation.is_published,
      is_premium: formation?.is_premium || false,
      is_featured: formation?.is_featured || false,
      xp_reward: formation?.xp_reward || 0,
      price: formation?.price || 0,
    };
  }

  function handleSave() {
    if (isPending || isUploadingCover) return;
    if (
      !isNew &&
      formation.slug !== saved.slug &&
      !confirm(
        "Cambiar la URL dejará los enlaces anteriores sin destino. ¿Guardar la nueva dirección?",
      )
    )
      return;
    if (
      !isNew &&
      formation.is_published &&
      !saved.is_published &&
      !hasPublishedLessons &&
      !confirm("Este curso no tiene clases visibles. ¿Publicarlo vacío?")
    )
      return;

    startTransition(async () => {
      try {
        const payload = buildPayload();

        if (isNew) {
          const res = await createFormationAction(payload);
          if (!res.success) throw new Error(res.error);
          toast.success("Formación creada correctamente");
          setSaved(formation);
          router.replace(`/admin/content/formations/${res.data.id}?tab=content`);
        } else {
          const res = await updateFormationAction(formation?.id || "", payload);
          if (!res.success) throw new Error(res.error);
          setSaved(formation);
          toast.success("Formación guardada correctamente");
        }
      } catch (error) {
        console.error("Error saving formation:", error);
        toast.error(error instanceof Error ? error.message : "Error al guardar la formación");
      }
    });
  }

  const generateSlug = (title: string) => {
    return title
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
  };

  const handleTitleChange = (title: string) => {
    if (formation) {
      setFormation((prev) => ({
        ...prev,
        title,
        slug: isNew ? generateSlug(title) : prev.slug,
      }));
    }
  };

  const totalLessons = modules?.reduce((acc, m) => acc + (m.lessons?.length || 0), 0) || 0;
  const totalDuration =
    modules?.reduce(
      (acc, m) => acc + (m.lessons?.reduce((acc2, l) => acc2 + (l.duration_seconds || 0), 0) || 0),
      0,
    ) || 0;

  return (
    <div className="space-y-5 pb-24 [overflow-wrap:anywhere]">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div className="flex min-w-0 items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            className="size-11 shrink-0"
            aria-label="Volver a formaciones"
            onClick={() => {
              if (
                (!dirty && !orderChanged) ||
                confirm("Hay cambios sin guardar. ¿Descartarlos y salir?")
              )
                router.back();
            }}
          >
            <ArrowLeft size={18} />
          </Button>
          <div className="min-w-0">
            <h1 className="font-display text-3xl">
              {isNew ? "Nueva formación" : "Editar formación"}
            </h1>
            {!isNew && <p className="text-sm text-muted-foreground">{formation.title}</p>}
          </div>
        </div>
        {!isNew && (
          <Button asChild variant="outline" className="min-h-11">
            <Link
              href={`/admin/content/formations/${formation.id}/preview`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Eye size={16} aria-hidden />
              Vista previa
            </Link>
          </Button>
        )}
      </header>
      {isNew ? (
        <ol className="flex flex-wrap gap-3 rounded-xl bg-primary/10 p-4 text-sm">
          <li className="font-semibold" aria-current="step">
            1 · Guarda el borrador
          </li>
          <li>2 · Añade módulos y clases</li>
        </ol>
      ) : (
        <p className="text-sm text-muted-foreground">
          {saved.is_published ? "Publicado" : "Borrador"} · {curriculumCount(modules.length, totalLessons)}
          {totalDuration > 0 && ` · ${Math.ceil(totalDuration / 60)} min`}
        </p>
      )}
      <Tabs
        value={activeTab}
        onValueChange={(value) => {
          if (orderChanged && !confirm("Hay cambios de orden sin guardar. ¿Descartarlos?")) return;
          setOrderChanged(false);
          setActiveTab(value);
        }}
      >
        <TabsList className="flex h-auto flex-wrap justify-start gap-1">
          <TabsTrigger className="min-h-11" value="details">
            Detalles
          </TabsTrigger>
          <TabsTrigger className="min-h-11" value="content" disabled={isNew}>
            Contenido
          </TabsTrigger>
          <TabsTrigger className="min-h-11" value="settings">
            Ajustes
          </TabsTrigger>
        </TabsList>

        {/* Details Tab */}
        <TabsContent value="details" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Información básica</CardTitle>
              <CardDescription>
                Configura el título, descripción y nivel de la formación
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="title">Título</Label>
                  <Input
                    id="title"
                    value={formation?.title || ""}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    placeholder="Ej: Despertar de la Consciencia"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="slug">Slug (URL)</Label>
                  <Input
                    id="slug"
                    value={formation?.slug || ""}
                    onChange={(e) =>
                      setFormation((prev) => ({
                        ...prev,
                        slug: e.target.value,
                      }))
                    }
                    placeholder="despertar-consciencia"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Descripción corta</Label>
                <Textarea
                  id="description"
                  value={formation?.description || ""}
                  onChange={(e) =>
                    setFormation((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  placeholder="Breve descripción de la formación..."
                  rows={3}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="long_description">Descripción completa</Label>
                <Textarea
                  id="long_description"
                  value={formation?.long_description || ""}
                  onChange={(e) =>
                    setFormation((prev) => ({
                      ...prev,
                      long_description: e.target.value,
                    }))
                  }
                  placeholder="Descripción detallada de lo que aprenderán..."
                  rows={5}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="difficulty">Nivel</Label>
                  <Select
                    value={formation?.difficulty || "beginner"}
                    onValueChange={(value) =>
                      setFormation((prev) => ({
                        ...prev,
                        difficulty: value as DifficultyLevel,
                      }))
                    }
                  >
                    <SelectTrigger id="difficulty">
                      <SelectValue placeholder="Selecciona el nivel" />
                    </SelectTrigger>
                    <SelectContent>
                      {difficultyLevels.map((level) => (
                        <SelectItem key={level.value} value={level.value}>
                          {level.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="duration">Duración (minutos)</Label>
                  <Input
                    id="duration"
                    type="number"
                    min={0}
                    value={formation?.duration_minutes || 0}
                    onChange={(e) =>
                      setFormation((prev) => ({
                        ...prev,
                        duration_minutes: parseInt(e.target.value) || 0,
                      }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="xp_reward">XP Recompensa</Label>
                  <Input
                    id="xp_reward"
                    type="number"
                    min={0}
                    value={formation?.xp_reward || 0}
                    onChange={(e) =>
                      setFormation((prev) => ({
                        ...prev,
                        xp_reward: parseInt(e.target.value) || 0,
                      }))
                    }
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Imagen de Portada</CardTitle>
              <CardDescription>
                URL de la imagen de portada (recomendado: 1280x720px)
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex flex-col gap-2 lg:flex-row">
                  <Input
                    aria-label="Subir portada"
                    type="file"
                    accept={ACCEPTED_IMAGE_TYPES}
                    disabled={isUploadingCover}
                    className="rounded-md"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      // Permite reintentar con el mismo fichero: sin esto, el
                      // input no vuelve a disparar `change` tras un fallo.
                      e.target.value = "";

                      setIsUploadingCover(true);
                      const toastId = toast.loading("Subiendo imagen…");
                      try {
                        const url = await uploadImage(file, "thumbnails/formations");
                        setFormation((prev) => ({
                          ...prev,
                          thumbnail_url: url,
                        }));
                        toast.dismiss(toastId);

                        toast.success("Imagen lista. Guarda la formación para aplicar el cambio.");
                      } catch (error) {
                        toast.dismiss(toastId);
                        toast.error(
                          error instanceof Error ? error.message : "No se pudo subir la imagen.",
                        );
                      } finally {
                        setIsUploadingCover(false);
                      }
                    }}
                  />
                  <Input
                    aria-label="Enlace a la portada"
                    value={formation?.thumbnail_url || ""}
                    onChange={(e) =>
                      setFormation((prev) => ({
                        ...prev,
                        thumbnail_url: e.target.value,
                      }))
                    }
                    placeholder="URL de imagen (opcional si subes archivo)"
                  />
                </div>
                {formation?.thumbnail_url && (
                  <div className="relative h-48 border rounded-lg overflow-hidden">
                    <MediaImage
                      src={formation.thumbnail_url}
                      alt={`Portada de ${formation.title}`}
                      seed={formation.slug || formation.id}
                      title={formation.title}
                      fill
                      sizes="(max-width: 768px) 100vw, 600px"
                      className="object-cover"
                    />
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="content" className="space-y-6">
          {isNew ? (
            <p className="rounded-xl border p-6 text-muted-foreground">
              Guarda la formación para empezar a añadir contenido.
            </p>
          ) : (
            <CurriculumEditor
              formationId={formation.id}
              initialModules={initialData?.modules ?? []}
              onDirtyChange={setOrderChanged}
            />
          )}
        </TabsContent>

        {/* Settings Tab */}
        <TabsContent value="settings" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Configuración de acceso</CardTitle>
              <CardDescription>
                La primera clase publicada siempre es gratuita. El resto requiere pago único o
                acompañamiento mensual, salvo las muestras adicionales.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="premium">Etiqueta premium</Label>
                  <p className="text-sm text-muted-foreground">
                    Es una etiqueta editorial. Los permisos se aplican por clase.
                  </p>
                </div>
                <Switch
                  id="premium"
                  checked={formation?.is_premium || false}
                  onCheckedChange={(checked) =>
                    setFormation((prev) => ({ ...prev, is_premium: checked }))
                  }
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="featured">Destacada</Label>
                  <p className="text-sm text-muted-foreground">
                    Mostrar en la sección destacada de la plataforma
                  </p>
                </div>
                <Switch
                  id="featured"
                  checked={formation?.is_featured || false}
                  onCheckedChange={(checked) =>
                    setFormation((prev) => ({ ...prev, is_featured: checked }))
                  }
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="published">Publicada</Label>
                  <p className="text-sm text-muted-foreground">
                    {isNew
                      ? "Guarda primero el borrador."
                      : !hasPublishedLessons
                        ? "Sin clases visibles. Revisa el temario antes de publicar."
                        : "Hacer visible para los estudiantes."}
                  </p>
                </div>
                <Switch
                  id="published"
                  disabled={isNew}
                  checked={formation?.is_published || false}
                  onCheckedChange={(checked) =>
                    setFormation((prev) => ({ ...prev, is_published: checked }))
                  }
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Precio</CardTitle>
              <CardDescription>
                Referencia interna. El precio de los planes se gestiona por separado.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <Label htmlFor="price">Precio (EUR)</Label>
                <Input
                  id="price"
                  type="number"
                  min={0}
                  step={0.01}
                  value={formation?.price || 0}
                  onChange={(e) =>
                    setFormation((prev) => ({
                      ...prev,
                      price: parseFloat(e.target.value) || 0,
                    }))
                  }
                  placeholder="0.00"
                />
                <p className="text-xs text-muted-foreground">
                  Este importe no se cobra al estudiante.
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      {!orderChanged && (activeTab !== "content" || dirty) && (
        <footer className="fixed inset-x-0 bottom-0 z-30 flex flex-wrap items-center justify-end gap-3 border-t bg-card p-3 pb-[calc(.75rem+env(safe-area-inset-bottom))]">
          <span role="status" className="text-xs text-muted-foreground">
            {dirty ? "Sin guardar" : isNew ? "Paso 1 de 2" : "Guardado"}
          </span>
          <Button
            onClick={handleSave}
            disabled={isPending || isUploadingCover || (!isNew && !dirty)}
            className="min-h-11"
          >
            {isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Save size={16} aria-hidden />
            )}
            {isPending ? "Guardando…" : isNew ? "Guardar borrador" : "Guardar"}
          </Button>
        </footer>
      )}
    </div>
  );
}

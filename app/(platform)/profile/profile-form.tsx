"use client"

import { useState, useTransition, useRef } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { getInitials } from "@/lib/utils"
import { Loader2, CheckCircle2, Upload } from "lucide-react"
import { updateProfile } from "./actions"
import { uploadImage, ACCEPTED_IMAGE_TYPES } from "@/lib/image-upload"

interface ProfileFormProps {
  initialData: {
    id: string
    full_name: string
    avatar_url: string | null
    birth_date?: string | null
    birth_time?: string | null
    birth_city?: string | null
    bio?: string | null
  }
}

export function ProfileForm({ initialData }: ProfileFormProps) {
  const [isPending, startTransition] = useTransition()
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)
  const [avatarUrl, setAvatarUrl] = useState(initialData.avatar_url || "")
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  /**
   * El avatar se sube en cuanto se elige, directo a Storage, y el formulario
   * solo guarda la URL resultante. Antes el fichero viajaba dentro de la
   * Server Action: eso topaba con el límite de tamaño de la petición y además
   * dependía de una política del bucket que solo permitía escribir a los
   * administradores, así que ningún usuario normal podía cambiar su foto.
   */
  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = "" // permite reintentar con el mismo fichero

    setIsUploadingAvatar(true)
    setMessage(null)
    try {
      const url = await uploadImage(file, "avatars")
      setAvatarUrl(url)
      setMessage({ type: "success", text: "Imagen lista. Pulsa Guardar para aplicarla." })
    } catch (error) {
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : "No se pudo subir la imagen.",
      })
    } finally {
      setIsUploadingAvatar(false)
    }
  }

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (isUploadingAvatar || isPending) return
    setMessage(null)
    const formData = new FormData(e.currentTarget)

    startTransition(async () => {
      try {
        const result = await updateProfile(formData)
        if (result.error) {
          setMessage({ type: "error", text: result.error })
        } else {
          if (result.newAvatarUrl) {
            setAvatarUrl(result.newAvatarUrl)
          }
          setMessage({ type: "success", text: "Perfil actualizado correctamente." })
        }
      } catch {
        setMessage({ type: "error", text: "Ocurrió un error inesperado al guardar." })
      }
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-2xl">Datos personales</CardTitle>
        <CardDescription>Actualiza tu nombre, foto y presentación.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-4">
              <Avatar className="size-20 shrink-0">
                <AvatarImage alt="Tu foto actual" src={avatarUrl || undefined} />
                <AvatarFallback className="bg-forest font-display text-2xl font-medium text-white">
                  {getInitials(initialData.full_name)}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1 basis-52 space-y-1.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={ACCEPTED_IMAGE_TYPES}
                  className="hidden"
                  onChange={handleAvatarChange}
                />
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 rounded-full"
                  disabled={isUploadingAvatar}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {isUploadingAvatar ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Upload className="size-4" aria-hidden />}
                  {isUploadingAvatar ? "Subiendo…" : "Cambiar foto"}
                </Button>
                <p className="text-xs text-muted-foreground">JPG, PNG o WebP. La reducimos por ti.</p>
              </div>
            </div>
            <details>
              <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-forest">Usar la dirección de una imagen</summary>
              <Label htmlFor="avatar_url" className="sr-only">Dirección de la imagen</Label>
              <Input
                id="avatar_url"
                name="avatar_url"
                value={avatarUrl}
                disabled={isUploadingAvatar}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="https://ejemplo.com/mifoto.jpg"
                className="min-h-11 min-w-0"
              />
            </details>

            <div className="grid min-w-0 gap-2">
              <Label htmlFor="full_name" className="text-sm font-medium">
                Nombre visible
              </Label>
              <Input
                id="full_name"
                name="full_name"
                maxLength={100}
                defaultValue={initialData.full_name}
                placeholder="Ej. Alex Rivera"
                className="min-h-11 min-w-0"
                required
              />
              <p className="text-xs text-muted-foreground">
                Este nombre será visible en la Comunidad y tus logros.
              </p>
            </div>

            <div className="grid min-w-0 gap-2">
              <Label htmlFor="bio">Sobre ti</Label>
              <Textarea
                id="bio"
                name="bio"
                rows={3}
                maxLength={500}
                defaultValue={initialData.bio ?? ""}
                placeholder="Comparte algo sobre tu camino y lo que te interesa."
              />
              <p className="text-xs text-muted-foreground">
                Esta presentación aparece en tu perfil de comunidad según tu visibilidad.
              </p>
            </div>

            {/* Carta Natal Fields */}
            <details className="pt-4 border-t border-hairline">
              <summary className="min-h-11 cursor-pointer font-semibold text-forest">
                Nacimiento · Opcional
              </summary>
              <p className="mb-4 text-xs text-muted-foreground">
                La fecha, hora, lugar y carta natal permanecen en tu espacio privado.
              </p>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="grid min-w-0 gap-2">
                  <Label htmlFor="birth_date" className="text-sm font-medium">
                    Fecha de nacimiento
                  </Label>
                  <Input
                    id="birth_date"
                    name="birth_date"
                    type="date"
                    defaultValue={initialData.birth_date || ""}
                    className="min-h-11 min-w-0"
                  />
                </div>
                <div className="grid min-w-0 gap-2">
                  <Label htmlFor="birth_time" className="text-sm font-medium">
                    Hora de nacimiento
                  </Label>
                  <Input
                    id="birth_time"
                    name="birth_time"
                    type="time"
                    defaultValue={initialData.birth_time || ""}
                    className="min-h-11 min-w-0"
                  />
                </div>
              </div>
              <div className="grid gap-2 mt-4">
                <Label htmlFor="birth_city" className="text-sm font-medium">
                  Ciudad y país de nacimiento
                </Label>
                <Input
                  id="birth_city"
                  name="birth_city"
                  type="text"
                  placeholder="Ej. Madrid, España"
                  defaultValue={initialData.birth_city || ""}
                  className="min-h-11 min-w-0"
                />
              </div>
            </details>
          </div>

          {message && (
            <div
              role={message.type === "error" ? "alert" : "status"}
              className={`p-3 rounded-lg text-sm flex items-center gap-2 ${
                message.type === "error"
                  ? "bg-danger-soft text-danger-strong"
                  : "bg-success-soft text-success-strong "
              }`}
            >
              {message.type === "success" && <CheckCircle2 className="w-4 h-4" />}
              <p>{message.text}</p>
            </div>
          )}

          <div className="flex justify-end border-t border-hairline pt-4">
            <Button
              type="submit"
              disabled={isPending || isUploadingAvatar}
              className="min-h-11 w-full rounded-full bg-primary sm:w-auto"
            >
              {isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              {isPending ? "Guardando..." : "Guardar cambios"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

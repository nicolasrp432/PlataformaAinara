"use client"

import { useEffect, useState } from "react"
import * as tus from "tus-js-client"
import { Upload, Video } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { toast } from "sonner"

type Metadata = { duration: number; width: number; height: number }

export function TestimonialUploadForm() {
  const [open, setOpen] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string>()
  const [metadata, setMetadata] = useState<Metadata>()
  const [caption, setCaption] = useState("")
  const [consent, setConsent] = useState(false)
  const [authorization, setAuthorization] = useState(false)
  const [progress, setProgress] = useState(0)
  const [uploading, setUploading] = useState(false)

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  const resetForm = () => {
    if (preview) URL.revokeObjectURL(preview)
    setFile(null)
    setPreview(undefined)
    setMetadata(undefined)
    setCaption("")
    setConsent(false)
    setAuthorization(false)
    setProgress(0)
  }

  const choose = (selected?: File) => {
    if (!selected) return
    if (preview) URL.revokeObjectURL(preview)
    const url = URL.createObjectURL(selected)
    const video = document.createElement("video")
    video.preload = "metadata"
    video.onloadedmetadata = () => {
      setMetadata({ duration: video.duration, width: video.videoWidth, height: video.videoHeight })
      URL.revokeObjectURL(video.src)
    }
    video.src = URL.createObjectURL(selected)
    setFile(selected)
    setPreview(url)
    setProgress(0)
  }

  const submit = async () => {
    if (!file || !metadata) return
    setUploading(true)
    try {
      const response = await fetch("/api/community/testimonials/upload", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          fileName: file.name,
          mimeType: file.type,
          size: file.size,
          caption,
          consent,
          peopleAuthorization: authorization,
          ...metadata,
        }),
      })
      const result = await response.json()
      if (!response.ok) {
        toast.error(result.error || "No se pudo iniciar la subida.")
        setUploading(false)
        return
      }
      new tus.Upload(file, {
        endpoint: result.uploadUrl,
        uploadUrl: result.uploadUrl,
        retryDelays: [0, 1000, 3000],
        onProgress: (sent, total) => setProgress(Math.round((sent / total) * 100)),
        onError: () => {
          toast.error("La subida se interrumpió. Inténtalo de nuevo.")
          setUploading(false)
        },
        onSuccess: () => {
          toast.success("Vídeo recibido. Se publicará tras la revisión.")
          setUploading(false)
          setProgress(100)
          resetForm()
          setOpen(false)
        },
      }).start()
    } catch {
      toast.error("No se pudo enviar el vídeo. Inténtalo de nuevo.")
      setUploading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!uploading) setOpen(next) }}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-9 rounded-full border-border/80 bg-card/80 px-3.5 text-xs font-medium text-foreground shadow-xs hover:border-primary/40 hover:bg-primary/5"
        >
          <Video className="mr-1.5 h-3.5 w-3.5 text-primary-strong" aria-hidden="true" />
          Subir vídeo
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-xl rounded-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <Video className="h-4 w-4 text-primary-strong" aria-hidden="true" />
            Compartir vídeo testimonio
          </DialogTitle>
          <DialogDescription>
            Formato vertical (9:16), máximo 90 segundos y 150 MB. Se revisa antes de publicar.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-2 grid gap-5 sm:grid-cols-[160px_1fr]">
          <label className="flex aspect-[9/16] cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border border-dashed border-border bg-muted/40 p-3 text-center text-xs text-muted-foreground transition-colors hover:border-primary/50 hover:bg-primary/5">
            {preview ? (
              <video
                src={preview}
                playsInline
                controls
                className="h-full w-full object-cover"
                aria-label="Previsualización del testimonio"
              />
            ) : (
              <>
                <Upload className="h-5 w-5 text-primary-strong" aria-hidden="true" />
                <span className="font-medium text-foreground">Elegir vídeo</span>
                <span className="text-[11px] text-muted-foreground">Vertical 9:16</span>
              </>
            )}
            <input
              type="file"
              accept="video/mp4,video/webm,video/quicktime"
              className="sr-only"
              onChange={(e) => choose(e.target.files?.[0])}
            />
          </label>

          <div className="flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <label className="block text-xs font-semibold text-foreground">
                Descripción
                <Textarea
                  value={caption}
                  maxLength={1000}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Cuéntanos brevemente qué quieres compartir..."
                  className="mt-1.5 min-h-[84px] resize-none rounded-xl text-sm"
                />
              </label>

              <label className="flex items-start gap-2 text-xs leading-snug text-muted-foreground">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-0.5 rounded"
                />
                <span>Consiento el tratamiento y la publicación de este vídeo en la comunidad.</span>
              </label>

              <label className="flex items-start gap-2 text-xs leading-snug text-muted-foreground">
                <input
                  type="checkbox"
                  checked={authorization}
                  onChange={(e) => setAuthorization(e.target.checked)}
                  className="mt-0.5 rounded"
                />
                <span>Confirmo contar con autorización de todas las personas reconocibles.</span>
              </label>
            </div>

            <div className="space-y-2.5">
              {uploading && (
                <div aria-live="polite" className="space-y-1">
                  <Progress value={progress} />
                  <span className="text-xs text-muted-foreground">Subiendo: {progress}%</span>
                </div>
              )}

              <Button
                type="button"
                onClick={submit}
                disabled={!file || !metadata || !caption.trim() || !consent || !authorization || uploading}
                className="w-full rounded-full"
              >
                {uploading ? "Subiendo..." : "Enviar a revisión"}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

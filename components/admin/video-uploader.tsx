"use client"

import { useState, useRef, useCallback, useEffect } from "react"
import { 
  Upload, 
  Video, 
  CheckCircle2, 
  AlertCircle, 
  X,
  Play,
  RefreshCw
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { cn } from "@/lib/utils"

interface VideoUploaderProps {
  lessonId?: string
  currentVideoUrl?: string | null
  currentDuration?: number
  onUploadComplete: (data: {
    videoId: string
    videoUrl: string
    duration: number
    thumbnail: string
  }) => void
  onUploadError?: (error: Error) => void
  className?: string
  uploadPurpose?: "lesson" | "community_testimonial"
  disabled?: boolean
}

/** La duración la lee el navegador: el depósito guarda el archivo tal cual. */
function videoDuration(file: File) {
  return new Promise<number>((resolve, reject) => {
    const video = document.createElement("video")
    const url = URL.createObjectURL(file)
    const finish = (result: () => void) => { URL.revokeObjectURL(url); result() }
    video.preload = "metadata"
    video.onloadedmetadata = () => finish(() => resolve(video.duration))
    video.onerror = () => finish(() => reject(new Error("Este navegador no puede leer el vídeo. Expórtalo en MP4 (H.264) y vuelve a subirlo.")))
    video.src = url
  })
}

type UploadStatus = 
  | "idle" 
  | "preparing" 
  | "uploading" 
  | "processing" 
  | "ready" 
  | "error"

interface UploadState {
  status: UploadStatus
  progress: number
  error?: string
  videoId?: string
}

export function VideoUploader({
  lessonId,
  currentVideoUrl,
  currentDuration,
  onUploadComplete,
  onUploadError,
  className,
  uploadPurpose = "lesson",
  disabled = false,
}: VideoUploaderProps) {
  const [uploadState, setUploadState] = useState<UploadState>({
    status: currentVideoUrl ? "ready" : "idle",
    progress: 0,
  })
  const [dragActive, setDragActive] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const uploadRef = useRef<{ abort: () => unknown } | null>(null)
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      if (pollTimerRef.current) clearTimeout(pollTimerRef.current)
      uploadRef.current?.abort()
    }
  }, [])

  const formatDuration = (seconds: number) => {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const secs = Math.floor(seconds % 60)
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`
    }
    return `${minutes}:${secs.toString().padStart(2, "0")}`
  }

  const pollVideoStatus = useCallback(async (videoId: string) => {
    const maxAttempts = 60 // 5 minutes max
    let attempts = 0
    if (pollTimerRef.current) clearTimeout(pollTimerRef.current)

    const checkStatus = async () => {
      if (!mountedRef.current) return
      try {
        const response = await fetch(`/api/upload?videoId=${encodeURIComponent(videoId)}`)
        const data = await response.json()
        if (!mountedRef.current) return

        if (response.ok && data.readyToStream && data.playback?.hls) {
          setUploadState({
            status: "ready",
            progress: 100,
            videoId,
          })

          onUploadComplete({
            videoId,
            videoUrl: data.playback?.hls || "",
            duration: data.duration || 0,
            thumbnail: data.thumbnail || "",
          })
          return
        }

        if (data.status === "error") {
          setUploadState({
            status: "error",
            progress: 0,
            error: "El vídeo no pudo ser procesado",
          })
          onUploadError?.(new Error("Video processing failed"))
          return
        }

        attempts++
        if (attempts < maxAttempts) {
          pollTimerRef.current = setTimeout(checkStatus, 5000)
        } else {
          setUploadState({
            status: "error",
            progress: 0,
            error: "Tiempo de espera agotado al procesar el vídeo",
          })
        }
      } catch {
        if (!mountedRef.current) return
        attempts++
        if (attempts < maxAttempts) {
          pollTimerRef.current = setTimeout(checkStatus, 5000)
        } else {
          setUploadState({ status: "error", progress: 0, error: "No se pudo confirmar el procesamiento del vídeo." })
        }
      }
    }

    void checkStatus()
  }, [onUploadComplete, onUploadError])

  const handleUpload = useCallback(async (file: File) => {
    // Validate file
    const validTypes = ["video/mp4", "video/quicktime", "video/webm", "video/x-msvideo"]
    if (!validTypes.includes(file.type)) {
      setUploadState({
        status: "error",
        progress: 0,
        error: "Formato no soportado. Usa MP4, MOV o WebM.",
      })
      return
    }
    
    const maxSize = 5 * 1024 * 1024 * 1024 // 5GB
    if (!file.size || file.size > maxSize) {
      setUploadState({
        status: "error",
        progress: 0,
        error: "El vídeo debe tener contenido y pesar como máximo 5 GB.",
      })
      return
    }
    
    setUploadState({ status: "preparing", progress: 0 })
    
    try {
      // Get upload URL from our API
      const response = await fetch("/api/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName: file.name,
          size: file.size,
          lessonId,
          uploadPurpose,
        }),
      })
      
      const ticket = await response.json().catch(() => null)
      if (!response.ok || !ticket) {
        const message = response.status === 400 && ticket?.error ? ticket.error : "Error al preparar la subida. Verifica tu conexión."
        setUploadState({ status: "error", progress: 0, error: message })
        onUploadError?.(new Error(message))
        return
      }
      const { uploadUrl, videoId } = ticket

      // Depósito privado: un único envío directo a Cloudflare, sin pasar por el servidor.
      if (ticket.method === "PUT") {
        const fail = (message: string) => {
          if (!mountedRef.current) return
          setUploadState({ status: "error", progress: 0, error: message })
          onUploadError?.(new Error(message))
        }
        const duration = await videoDuration(file).catch((error: Error) => { fail(error.message); return null })
        if (duration === null || !mountedRef.current) return
        const put = new XMLHttpRequest()
        put.open("PUT", uploadUrl)
        put.setRequestHeader("Content-Type", "video/mp4")
        put.upload.onprogress = (event) => {
          setUploadState({ status: "uploading", progress: Math.round((event.loaded / file.size) * 100), videoId })
        }
        put.onerror = () => fail("Se cortó la subida. Revisa la conexión y vuelve a intentarlo.")
        put.onload = () => {
          if (put.status !== 200) return fail("Cloudflare no aceptó el vídeo. Vuelve a intentarlo.")
          setUploadState({ status: "ready", progress: 100, videoId })
          onUploadComplete({ videoId, videoUrl: ticket.videoUrl, duration, thumbnail: "" })
        }
        uploadRef.current = put
        setUploadState({ status: "uploading", progress: 0, videoId })
        put.send(file)
        return
      }
      
      // Create TUS upload
      const { Upload } = await import("tus-js-client")
      if (!mountedRef.current) return
      const upload = new Upload(file, {
        uploadUrl,
        storeFingerprintForResuming: false,
        retryDelays: [0, 1000, 3000, 5000],
        chunkSize: 50 * 1024 * 1024, // 50MB chunks
        metadata: {
          filename: file.name,
          filetype: file.type,
        },
        onError: (error) => {
          setUploadState({
            status: "error",
            progress: 0,
            error: "Error al subir el video. Vuelve a intentarlo.",
          })
          onUploadError?.(error)
        },
        onProgress: (bytesUploaded, bytesTotal) => {
          const percentage = Math.round((bytesUploaded / bytesTotal) * 100)
          setUploadState({
            status: "uploading",
            progress: percentage,
            videoId,
          })
        },
        onSuccess: () => {
          setUploadState({
            status: "processing",
            progress: 100,
            videoId,
          })
          // Poll for video processing status
          pollVideoStatus(videoId)
        },
      })
      
      uploadRef.current = upload
      
      setUploadState({ status: "uploading", progress: 0, videoId })
      upload.start()
    } catch (error) {
      setUploadState({
        status: "error",
        progress: 0,
        error: "Error al preparar la subida. Verifica tu conexión.",
      })
      onUploadError?.(error as Error)
    }
  }, [lessonId, onUploadComplete, onUploadError, pollVideoStatus, uploadPurpose])

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true)
    } else if (e.type === "dragleave") {
      setDragActive(false)
    }
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    
    if (!disabled && e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleUpload(e.dataTransfer.files[0])
    }
  }, [disabled, handleUpload])

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (!disabled && e.target.files && e.target.files[0]) {
      handleUpload(e.target.files[0])
    }
  }, [disabled, handleUpload])

  const cancelUpload = useCallback(() => {
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current)
      pollTimerRef.current = null
    }
    if (uploadRef.current) {
      uploadRef.current.abort()
    }
    setUploadState({ status: "idle", progress: 0 })
  }, [])

  const resetUploader = useCallback(() => {
    setUploadState({ status: "idle", progress: 0 })
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }, [])

  return (
    <div className={cn("space-y-4", className)}>
      <input
        ref={fileInputRef}
        type="file"
        accept="video/mp4,video/quicktime,video/webm,video/x-msvideo"
        onChange={handleFileSelect}
        disabled={disabled}
        className="hidden"
      />
      
      {/* Ready State - Video exists */}
      {uploadState.status === "ready" && (currentVideoUrl || uploadState.videoId) && (
        <div className="space-y-4">
          <div className="relative aspect-video bg-black rounded-lg overflow-hidden">
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="text-center text-white">
                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-white/20 flex items-center justify-center">
                  <Play className="h-8 w-8" />
                </div>
                <p className="text-sm opacity-80">Vídeo cargado correctamente</p>
                {currentDuration && (
                  <p className="text-xs opacity-60 mt-1">
                    Duración: {formatDuration(currentDuration)}
                  </p>
                )}
              </div>
            </div>
          </div>
          
          <div className="flex items-center justify-between p-4 rounded-lg bg-secondary">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-success/10">
                <CheckCircle2 className="h-5 w-5 text-success" />
              </div>
              <div>
                <p className="font-medium">Vídeo listo</p>
                <p className="text-sm text-muted-foreground">
                  {currentDuration ? formatDuration(currentDuration) : "Procesado"}
                </p>
              </div>
            </div>
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => fileInputRef.current?.click()}
            >
              <RefreshCw className="h-4 w-4 mr-2" />
              Reemplazar
            </Button>
          </div>
        </div>
      )}
      
      {/* Idle State - No video */}
      {uploadState.status === "idle" && (
        <div
          className={cn(
            "rounded-lg border border-dashed p-8 sm:p-12 text-center cursor-pointer transition-colors",
            disabled
              ? "cursor-not-allowed opacity-50"
              : dragActive
                ? "border-primary bg-primary/5"
                : "border-input hover:bg-secondary"
          )}
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          onClick={() => !disabled && fileInputRef.current?.click()}
          aria-disabled={disabled}
        >
          <div className="mx-auto mb-4 size-14 rounded-full bg-[#FFF6DF] flex items-center justify-center">
            <Upload className="size-6 text-primary-strong" />
          </div>
          <h3 className="mb-1 font-display text-xl font-medium text-forest">Subir vídeo</h3>
          <p className="text-muted-foreground mb-4">
            Arrastra tu vídeo aquí o haz clic para seleccionar
          </p>
          <p className="text-sm text-muted-foreground">
            {uploadPurpose === "lesson" ? "MP4 (H.264) hasta 5 GB" : "MP4, MOV o WebM hasta 5 GB"}
          </p>
        </div>
      )}
      
      {/* Preparing State */}
      {uploadState.status === "preparing" && (
        <div className="rounded-lg border border-hairline p-5 sm:p-6">
          <div className="flex items-center gap-4">
            <div className="rounded-full bg-[#FFF6DF] p-3">
              <Video className="h-6 w-6 text-primary-strong animate-pulse" />
            </div>
            <div className="flex-1">
              <p className="font-medium">Preparando subida…</p>
              <p className="text-sm text-muted-foreground">
                Conectando con el servidor de vídeo
              </p>
            </div>
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary" />
          </div>
        </div>
      )}
      
      {/* Uploading State */}
      {uploadState.status === "uploading" && (
        <div className="rounded-lg border border-hairline p-5 sm:p-6">
          <div className="flex items-center gap-4 mb-4">
            <div className="rounded-full bg-[#FFF6DF] p-3">
              <Upload className="h-6 w-6 text-primary-strong" />
            </div>
            <div className="flex-1">
              <p className="font-medium">Subiendo vídeo…</p>
              <p className="text-sm text-muted-foreground">
                No cierres esta ventana hasta que termine
              </p>
            </div>
            <span className="text-lg font-semibold tabular-nums">
              {uploadState.progress}%
            </span>
            <Button variant="ghost" size="icon" onClick={cancelUpload}>
              <X className="h-4 w-4" />
            </Button>
          </div>
          <Progress value={uploadState.progress} className="h-2" />
        </div>
      )}
      
      {/* Processing State */}
      {uploadState.status === "processing" && (
        <div className="rounded-lg border border-hairline p-5 sm:p-6">
          <div className="flex items-center gap-4">
            <div className="rounded-full bg-[#FFF6DF] p-3">
              <Video className="h-6 w-6 text-primary-strong animate-pulse" />
            </div>
            <div className="flex-1">
              <p className="font-medium">Procesando vídeo…</p>
              <p className="text-sm text-muted-foreground">
                Generando versiones optimizadas para diferentes dispositivos
              </p>
            </div>
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary" />
          </div>
        </div>
      )}
      
      {/* Error State */}
      {uploadState.status === "error" && (
        <div className="rounded-lg bg-danger-soft p-5 sm:p-6">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-lg bg-destructive/10">
              <AlertCircle className="h-6 w-6 text-destructive" />
            </div>
            <div className="flex-1">
              <p className="font-medium text-destructive">Error al subir</p>
              <p className="text-sm text-muted-foreground">
                {uploadState.error || "Ha ocurrido un error. Vuelve a intentarlo."}
              </p>
            </div>
            <Button variant="outline" onClick={resetUploader}>
              Reintentar
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

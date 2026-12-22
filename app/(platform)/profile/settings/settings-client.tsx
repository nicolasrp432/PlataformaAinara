"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Loader2, ShieldCheck, Bell, Trash2, Eye, MessageCircle, Download } from "lucide-react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { toast } from "sonner"
import { saveDailyPhrase, changePasswordAction, requestAccountDeactivation, updatePrivacySettings } from "./actions"

interface SettingsClientProps {
  dailyPhrase: boolean
  email: string
  profileVisibility?: "private" | "community" | "public"
  allowDirectMessages?: boolean
}

export function SettingsClient({
  dailyPhrase,
  email,
  profileVisibility = "community",
  allowDirectMessages = true,
}: SettingsClientProps) {
  const [isChanging, startChange] = useTransition()
  const [isDeactivating, startDeactivate] = useTransition()
  const [isUpdatingPrivacy, startPrivacy] = useTransition()
  const [phrase, setPhrase] = useState(dailyPhrase)
  const [savingPhrase, startPhrase] = useTransition()
  const [visibility, setVisibility] = useState(profileVisibility)
  const [allowDMs, setAllowDMs] = useState(allowDirectMessages)

  const [savedPrivacy, setSavedPrivacy] = useState({ visibility, allowDMs })
  const [exporting, setExporting] = useState(false)
  async function downloadData() {
    setExporting(true)
    try {
      const response = await fetch("/api/account/export", { cache: "no-store" })
      if (!response.ok || !response.headers.get("content-disposition")?.includes("attachment")) throw new Error()
      const link = document.createElement("a")
      link.href = URL.createObjectURL(await response.blob())
      link.download = `mitra-mis-datos-${new Date().toISOString().slice(0, 10)}.json`
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 30000)
    } catch {
      toast.error("No pudimos preparar el archivo completo. Vuelve a intentarlo.")
    } finally {
      setExporting(false)
    }
  }

  const handlePrivacySave = () => {
    startPrivacy(async () => {
      const formData = new FormData()
      formData.set("profile_visibility", visibility)
      formData.set("allow_direct_messages", String(allowDMs))
      const result = await updatePrivacySettings(formData).catch(() => ({ error: "No pudimos guardar tu privacidad." }))
      if (result?.error) {
        setVisibility(savedPrivacy.visibility)
        setAllowDMs(savedPrivacy.allowDMs)
        toast.error(result.error)
        return
      }
      setSavedPrivacy({ visibility, allowDMs })
      toast.success("Configuración de privacidad guardada.")
    })
  }

  const handlePasswordChange = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    const formData = new FormData(form)
    startChange(async () => {
      const result = await changePasswordAction(formData).catch(() => ({ error: "No pudimos comprobar el cambio de contraseña." }))
      if (result?.error) {
        toast.error(result.error)
        return
      }
      toast.success("Contraseña actualizada.")
      form.reset()
    })
  }

  const handleDeactivate = () => {
    startDeactivate(async () => {
      const result = await requestAccountDeactivation().catch(() => ({ error: "No pudimos comprobar la solicitud. Recarga la página para ver su estado." }))
      if (result?.error) {
        toast.error(result.error)
        return
      }
      window.location.replace("/pending")
    })
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Privacidad */}
      <Card className="border-[#dee5da] bg-card">
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="flex items-center gap-2 text-lg text-[#193f38]">
            <Eye className="w-5 h-5 text-primary-strong" /> Privacidad
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#edf5eb] p-3">
            <div className="flex items-center gap-3">
              <Eye className="w-4 h-4 text-muted-foreground shrink-0" />
              <div>
                <p className="text-sm font-medium">Visibilidad del perfil</p>
                <p className="text-xs text-muted-foreground">Quién puede ver tu página pública.</p>
              </div>
            </div>
            <Select disabled={isUpdatingPrivacy} value={visibility} onValueChange={(v) => setVisibility(v as typeof visibility)}>
              <SelectTrigger className="min-h-11 w-full sm:w-40" aria-label="Visibilidad del perfil">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="public">Público</SelectItem>
                <SelectItem value="community">Comunidad</SelectItem>
                <SelectItem value="private">Privado</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl bg-[#edf5eb] p-3">
            <div className="flex items-center gap-3">
              <MessageCircle className="w-4 h-4 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">Mensajes directos</p>
                <p className="text-xs text-muted-foreground">Permite que otros usuarios te escriban.</p>
              </div>
            </div>
            <Switch disabled={isUpdatingPrivacy} aria-label="Mensajes directos" checked={allowDMs} onCheckedChange={setAllowDMs} />
          </div>

          <div className="flex justify-end">
            <Button className="min-h-11" onClick={handlePrivacySave} disabled={isUpdatingPrivacy || (visibility === savedPrivacy.visibility && allowDMs === savedPrivacy.allowDMs)}>
              {isUpdatingPrivacy && <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />}
              Guardar privacidad
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="flex items-center gap-2 text-lg text-[#193f38]"><Bell size={18} /> Notificaciones</CardTitle>
        </CardHeader>
        <CardContent>
          <label className="flex min-h-12 cursor-pointer items-center justify-between gap-4">
            <span>Reflexión del día
              <span className="mt-1 block text-sm text-muted-foreground">Recibir una frase diaria en la campana de Mitra.</span>
            </span>
            <Switch aria-label="Reflexión del día" disabled={savingPhrase} checked={phrase}
              onCheckedChange={next => {
                setPhrase(next)
                startPhrase(async () => {
                  try {
                    const result = await saveDailyPhrase(next)
                    if (result.error) throw new Error(result.error)
                    toast.success("Preferencia guardada")
                  } catch {
                    setPhrase(!next)
                    toast.error("No se pudo guardar. Inténtalo de nuevo.")
                  }
                })
              }} />
          </label>
        </CardContent>
      </Card>

      {/* Security */}
      <Card className="border-[#dee5da] bg-card">
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="flex items-center gap-2 text-lg text-[#193f38]">
            <ShieldCheck className="w-5 h-5 text-primary-strong" /> Seguridad
          </CardTitle>
          <CardDescription>
            Tu correo es <span className="font-medium text-foreground break-all">{email}</span>. Cambia tu contraseña cuando lo necesites.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handlePasswordChange} className="space-y-4">
            <div className="grid gap-2">
              <Label htmlFor="newPassword">Nueva contraseña</Label>
              <Input
                id="newPassword"
                name="newPassword"
                type="password"
                minLength={8}
                required
                autoComplete="new-password"
                className="min-h-11 min-w-0 border-[#b8c5bd]"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="confirmPassword">Confirma la contraseña</Label>
              <Input
                id="confirmPassword"
                name="confirmPassword"
                type="password"
                minLength={8}
                required
                autoComplete="new-password"
                className="min-h-11 min-w-0 border-[#b8c5bd]"
              />
            </div>
            <div className="flex justify-end">
              <Button type="submit" className="min-h-11 whitespace-normal" disabled={isChanging}>
                {isChanging && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                {isChanging ? "Actualizando..." : "Cambiar contraseña"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Tus datos — derechos RGPD */}
      <Card>
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="flex items-center gap-2 text-lg text-[#193f38]">
            <Download className="w-5 h-5 text-primary-strong" /> Tus datos
          </CardTitle>
          <CardDescription>
            Descarga tu perfil, diario, progreso, conversaciones con la IA, mensajes enviados, mentorías y otras actividades.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button className="min-h-11 w-full sm:w-auto" variant="outline" onClick={downloadData} disabled={exporting}>
            {exporting ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
            {exporting ? "Preparando archivo…" : "Descargar mis datos"}
          </Button>
          <p className="text-xs text-muted-foreground">
            Se descarga un archivo JSON. Puedes ejercer el resto de tus derechos
            escribiendo al contacto indicado en la{" "}
            <Link href="/privacy" className="text-primary-strong underline underline-offset-4">
              Política de Privacidad
            </Link>
            .
          </p>
        </CardContent>
      </Card>

      {/* Danger zone */}
      <Card className="border-destructive/30 bg-destructive/5">
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="text-lg flex items-center gap-2 text-destructive">
            <Trash2 className="w-5 h-5" /> Zona delicada
          </CardTitle>
          <CardDescription>
            Solicitar la baja suspende tu acceso de inmediato y registra la petición
            de eliminación, que atenderemos en un plazo máximo de 30 días.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" className="h-auto min-h-11 max-w-full whitespace-normal border-destructive/40 text-danger-strong hover:bg-destructive/10 hover:text-destructive">
                Solicitar la eliminación de mi cuenta
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>¿Solicitar la eliminación de tu cuenta?</AlertDialogTitle>
                <AlertDialogDescription>
                  Perderás el acceso a la plataforma de inmediato. Si tienes una suscripción, gestiona su cancelación en Facturación antes de continuar.
                  Tus datos se eliminarán en un plazo máximo de 30 días, salvo la
                  información de facturación, que la ley obliga a conservar. Si
                  cambias de idea antes de que se complete, escríbenos.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleDeactivate}
                  disabled={isDeactivating}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  {isDeactivating ? "Enviando..." : "Sí, solicitar la baja"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardContent>
      </Card>
    </div>
  )
}

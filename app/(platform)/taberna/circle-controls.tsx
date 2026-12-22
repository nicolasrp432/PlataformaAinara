"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { Ear, Eye, Flag, HandHeart, Lightbulb, Send, UsersRound, VolumeX } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog"
import { skills, type Skill } from "@/lib/practice"
import { REPORT_LABELS, REPORT_REASONS, SUPPORT_OPTIONS, type SupportKind } from "@/lib/community"
import { reportReflection } from "./actions"

export function SupportLabel({ kind }: { kind: SupportKind }) {
  const Icon = { listen: Ear, ideas: Lightbulb, experience: HandHeart }[kind]
  return <><Icon className="size-4 shrink-0" aria-hidden />{SUPPORT_OPTIONS[kind].label}</>
}

export function ReviewButton({ skill, content, author, replyTo, support, pending, onConfirm }: {
  skill?: Skill
  content: string
  author: string
  replyTo?: string
  support?: SupportKind | null
  pending: boolean
  onConfirm: () => void
}) {
  const text = content.trim()
  const label = replyTo ? "Revisar respuesta" : "Revisar publicación"
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" disabled={pending || !text || content.length > 4000}
          className="min-h-11 rounded-full bg-[#193f38] px-4 text-white hover:bg-[#26574d] dark:bg-[#ffda64] dark:text-[#193f38]">
          <Eye aria-hidden />{pending ? "Publicando…" : label}
        </Button>
      </DialogTrigger>
      <DialogContent className="gap-4 sm:rounded-3xl">
        <DialogTitle className="pr-10 font-serif text-2xl font-normal">{label}</DialogTitle>
        <DialogDescription className="text-sm leading-relaxed [overflow-wrap:anywhere]">
          {replyTo && <>En respuesta a <strong>{replyTo}</strong>. </>}
          {skill && <>En el círculo <strong>{skills[skill].theme}</strong> y en la vista general. </>}
          Toda la comunidad con acceso podrá leer este texto. Quedará asociado a tu cuenta, <strong>{author}</strong>. Tu perfil se muestra según tus ajustes de visibilidad.
        </DialogDescription>
        <div className="min-w-0 space-y-3 rounded-2xl bg-muted/60 p-4">
          {support && <div className="flex items-center gap-2 text-sm font-medium"><SupportLabel kind={support} /></div>}
          <p className="max-h-[34dvh] overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]" tabIndex={0}>{text}</p>
        </div>
        <p className="flex gap-2 text-sm text-muted-foreground"><UsersRound className="size-5 shrink-0" aria-hidden />
          Retira nombres de otras personas y detalles que prefieras mantener en privado.</p>
        <DialogFooter className="gap-2">
          <DialogClose asChild><Button type="button" variant="outline" className="min-h-11 rounded-full">Seguir editando</Button></DialogClose>
          <DialogClose asChild>
            <Button type="button" disabled={pending} onClick={onConfirm}
              className="min-h-11 rounded-full bg-[#ffda64] text-[#193f38] hover:bg-[#ffcf33]">
              <Send aria-hidden />{replyTo ? "Publicar respuesta" : "Publicar en Círculos"}
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function SafetyButton({ id, owner, author, onMute, reply = false }: {
  id: string
  owner: string
  author: string
  onMute?: () => void
  reply?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [pending, startTransition] = useTransition()
  const [reason, setReason] = useState("")
  const [error, setError] = useState<string>()
  const [reported, setReported] = useState(false)
  const label = reply ? "Reportar respuesta" : "Reportar publicación"

  function send() {
    if (!reason || pending) return
    setError(undefined)
    startTransition(async () => {
      try {
        const result = await reportReflection({ reflectionId: id, reason, owner })
        if (result.error) { setError(result.error); return }
        setReported(true)
        setOpen(false)
        toast.success(result.duplicate ? "Ya habías enviado este aviso." : "Aviso enviado a moderación.")
      } catch {
        setError("No pudimos confirmar el envío. Puedes reintentarlo.")
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={value => { if (!pending) setOpen(value) }}>
      <DialogTrigger asChild>
        <button type="button" className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-full text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label={`${label} de ${author}${onMute ? " o silenciar" : ""}`} title="Moderación y silencio">
          <Flag aria-hidden className="size-4" /><span className="hidden sm:inline">{reported ? "Aviso enviado" : "Reportar"}</span>
        </button>
      </DialogTrigger>
      <DialogContent className="sm:rounded-3xl">
        <DialogTitle className="pr-8 font-serif text-2xl font-normal">{label}</DialogTitle>
        <DialogDescription>El equipo podrá ver el contenido, el motivo y tu cuenta. Los avisos no se atienden en tiempo real.</DialogDescription>
        <Link href="/ayuda" className="text-sm font-semibold underline underline-offset-4">Necesito ayuda urgente</Link>
        {reported ? <p role="status">Ya enviaste un aviso sobre este contenido.</p> : (
          <fieldset disabled={pending} className="min-w-0">
            <legend className="mb-1 text-sm font-semibold">¿Qué te preocupa?</legend>
            {REPORT_REASONS.map(value => (
              <label key={value} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-2 text-sm hover:bg-muted">
                <input type="radio" name="reason" value={value} checked={value === reason} onChange={() => setReason(value)} />
                {REPORT_LABELS[value]}
              </label>
            ))}
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button className="mt-2 min-h-11 w-full rounded-full" type="button" disabled={!reason || pending} onClick={send}>
              {pending ? "Enviando…" : "Enviar aviso"}
            </Button>
          </fieldset>
        )}
        {onMute && <div className="border-t pt-2">
          <DialogClose asChild>
            <Button className="min-h-11 w-full rounded-full" type="button" variant="outline" disabled={pending} onClick={onMute}>
              <VolumeX aria-hidden />Silenciar en esta página
            </Button>
          </DialogClose>
          <p className="mt-2 text-xs text-muted-foreground">Oculta sus publicaciones y respuestas hasta que salgas o recargues. Silenciar no envía un aviso.</p>
        </div>}
      </DialogContent>
    </Dialog>
  )
}

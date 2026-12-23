"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { DEFAULT_WELCOME_MESSAGE } from "@/lib/onboarding"

export function SettingsClient({ initial }: { initial: string }) {
  const [saved, setSaved] = useState(initial)
  const [text, setText] = useState(initial)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState("")
  const valid = text.trim().length > 0 && text.length <= 160
  return (
    <form className="ainara-panel space-y-4" onSubmit={async event => {
      event.preventDefault()
      if (saving || !valid) return
      setMessage("")
      setSaving(true)
      try {
        const response = await fetch("/api/admin/settings", {
          method: "PATCH", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ welcome_message: text.trim() }),
        })
        if (!response.ok) throw new Error()
        setSaved(text.trim())
        setText(text.trim())
        setMessage("Bienvenida guardada.")
      } catch {
        setMessage("No se guardaron los cambios. Revisa la conexión y vuelve a intentarlo.")
      } finally { setSaving(false) }
    }}>
      <label htmlFor="welcome_message" className="block font-display text-2xl font-medium text-forest">Mensaje de bienvenida</label>
      <Textarea id="welcome_message" value={text} rows={4} disabled={saving} maxLength={160}
        aria-describedby="welcome-count" onChange={event => { setText(event.target.value); setMessage("") }} />
      <p id="welcome-count" className="text-right text-sm tabular-nums text-muted-foreground">{text.length} / 160</p>
      <div className="rounded-lg bg-[#FFF6DF] p-5 text-forest">
        <p className="mb-2 text-sm text-muted-foreground">Vista previa</p>
        <p className="text-pretty font-display text-xl [overflow-wrap:anywhere]">{valid ? text.trim() : DEFAULT_WELCOME_MESSAGE}</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" className="min-h-11 rounded-full px-5" disabled={saving || !valid || text.trim() === saved}>{saving ? "Guardando…" : "Guardar cambios"}</Button>
        <Button type="button" disabled={saving} variant="outline" className="min-h-11 rounded-full px-5" onClick={() => { setText(DEFAULT_WELCOME_MESSAGE); setMessage("") }}>Usar texto original</Button>
      </div>
      <p role="status" className="text-sm">{message}</p>
    </form>
  )
}

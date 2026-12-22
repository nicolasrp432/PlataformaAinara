import type { DailyReflectionEntry } from "@/lib/data-access"
import { MOODS } from "./moods"

export interface JournalDraft {
  mood: string | null
  priority: string
  gratitude: string
  note: string
  freeText: string
  mode: "guided" | "free"
  revision: string | null
}

export const ENTRY_LIMIT = 2000

const fields = [
  ["priority", "Prioridad de hoy:"],
  ["gratitude", "Agradezco:"],
  ["note", "Nota:"],
] as const

export function serializeDraft(draft: JournalDraft) {
  if (draft.mode === "free") return draft.freeText.trim()
  return fields.flatMap(([field, label]) => {
    const value = draft[field].trim()
    return value ? [label + " " + value] : []
  }).join("\n\n")
}

// Only interpret the guided format when doing so preserves every character.
// A free note may contain words like “Nota:” without being a guided entry.
function fromText(raw: string, mood: string | null, revision: string | null): JournalDraft {
  const draft: JournalDraft = {
    priority: "", gratitude: "", note: "", freeText: raw, mode: "guided", mood, revision,
  }
  if (!raw) return draft
  const parts = raw.split(/\n\n(?=Prioridad de hoy: |Agradezco: |Nota: )/)
  for (const part of parts) {
    const match = fields.find(([, label]) => part.startsWith(label + " "))
    if (match) draft[match[0]] = part.slice(match[1].length + 1)
  }
  if (serializeDraft(draft) !== raw || /[\r\n]/.test(draft.priority + draft.gratitude)) {
    return { ...draft, mode: "free", priority: "", gratitude: "", note: raw }
  }
  return draft
}

export function fromEntry(entry: DailyReflectionEntry | null) {
  return fromText(entry?.content ?? "", entry?.mood ?? null, entry?.updated_at ?? null)
}

export function changeMode(draft: JournalDraft, mode: JournalDraft["mode"]): JournalDraft {
  if (mode === draft.mode) return draft
  if (mode === "free") {
    const plainNote = !draft.priority && !draft.gratitude && draft.note === draft.freeText
    return { ...draft, mode, freeText: plainNote ? draft.freeText : serializeDraft(draft) }
  }
  return { ...fromText(draft.freeText, draft.mood, draft.revision), mode }
}

export function readDraft(key: string) {
  const raw = sessionStorage.getItem(key)
  if (!raw) return null
  const draft = JSON.parse(raw)
  if (!draft || !["guided", "free"].includes(draft.mode) ||
      !(draft.mood === null || MOODS.some(m => m.id === draft.mood)) ||
      !(draft.revision === null || typeof draft.revision === "string") ||
      !["priority", "gratitude", "note", "freeText"].every(k => typeof draft[k] === "string")) {
    return null
  }
  return draft as JournalDraft
}

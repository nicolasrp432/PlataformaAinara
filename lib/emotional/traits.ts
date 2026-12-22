import type { exercises, MapSection } from "../../components/profile/map-content"

export type Sample = { created_at: string; payload: Record<string, unknown> }
type Field = (typeof exercises)[MapSection]["fields"][number]
type Answer = { value: string; date: string }

export type TraitRow = {
  id: string
  label: string
  question: string
  previous?: Answer
  current?: Answer
}

// Each observation may answer a different subset of the questions. A skipped
// question or a note on its own must not hide an earlier answer from the week.
function latestAnswers(section: MapSection, fields: Field[], samples: Sample[]) {
  const answers = new Map<string, Answer>()
  for (const { created_at, payload } of samples) {
    if (payload?.section !== section) continue
    const time = Date.parse(created_at)
    if (!Number.isFinite(time)) continue
    const date = new Date(time).toISOString()
    for (const { id, choices } of fields) {
      const value = payload[id]
      if (typeof value !== "string" || !choices.includes(value)) continue
      const prior = answers.get(id)
      if (!prior || prior.date < date) answers.set(id, { value, date })
    }
  }
  return answers
}

function priority(row: TraitRow) {
  if (row.current && row.previous) return 0
  return row.current ? 1 : 2
}

export function compareTraits(
  section: MapSection,
  catalog: typeof exercises,
  current: Sample[],
  previous: Sample[]
): TraitRow[] {
  const { fields } = catalog[section]
  const latest = latestAnswers(section, fields, current)
  const earlier = latestAnswers(section, fields, previous)
  // Only project the exact choices from the exercise. Private notes, free
  // text and metadata are never part of a comparison.
  return fields
    .filter(({ id }) => latest.has(id) || earlier.has(id))
    .map(({ id, label, question }) => ({
      id,
      label,
      question,
      current: latest.get(id),
      previous: earlier.get(id),
    }))
    .sort((a, b) => priority(a) - priority(b))
}

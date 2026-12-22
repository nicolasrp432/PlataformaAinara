export type Sample = { created_at: string; payload: Record<string, unknown> }
type Vocabulary = Pick<
  typeof import("./moments"),
  "moods" | "contexts" | "zones" | "sensations" | "needs"
>
type Field = "mood" | "context" | "zone" | "sensation" | "need"
type Moment = Record<Field, string>

function selected(value: unknown, choices: string[]) {
  return typeof value === "string" && choices.includes(value) ? value : ""
}

// A journal question can also be stored as a moment. Never forward notes,
// custom words, timestamps or unrecognised values into the comparisons.
function validMoments(samples: Sample[], options: Vocabulary) {
  const valid: Moment[] = []
  for (const { payload } of samples) {
    const mood = selected(payload.mood, options.moods)
    if (!mood) continue
    valid.push({
      mood,
      context: selected(payload.context, options.contexts),
      zone: selected(payload.zone, options.zones),
      sensation: selected(payload.sensation, options.sensations),
      need: selected(payload.need, options.needs),
    })
  }
  return valid
}

function count(values: string[], label: string) {
  return values.filter((value) => value === label).length
}

// Ties and small samples remain visible in the distributions but never
// single out a label for a prompt or a practice.
function recurring(values: string[]) {
  if (values.length < 3) return null
  const counts = new Map<string, number>()
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1)
  const [first, second] = [...counts].sort((a, b) => b[1] - a[1])
  if (first[1] < 2 || first[1] === second?.[1]) return null
  return { value: first[0], count: first[1], total: values.length }
}

function coincidence(rows: Moment[], left: Field, right: Field) {
  // Choose only combinations actually present on the same entry.
  const paired = rows.filter((row) => row[left] && row[right])
  const match = recurring(paired.map((r) => r[left] + "|" + r[right]))
  if (!match) return null
  const [a, b] = match.value.split("|")
  if (a === "Aún no lo sé" || b === "Otra situación") return null
  return { left: a, right: b, count: match.count, total: match.total }
}

// Both arguments contain moments from already selected, disjoint weekly windows.
export function compareMoments(current: Sample[], previous: Sample[], options: Vocabulary) {
  const now = validMoments(current, options)
  const before = validMoments(previous, options)

  function compare(field: Field, labels: string[]) {
    const a = now.map((row) => row[field]).filter(Boolean)
    const b = before.map((row) => row[field]).filter(Boolean)
    return {
      current: a.length,
      previous: b.length,
      rows: labels
        .map((label) => ({
          label,
          current: count(a, label),
          previous: count(b, label),
        }))
        .filter((row) => row.current || row.previous),
    }
  }

  const need = recurring(now.map((row) => row.need).filter(Boolean))
  return {
    mood: compare("mood", options.moods),
    context: compare("context", options.contexts),
    zone: compare("zone", options.zones),
    sensation: compare("sensation", options.sensations),
    need: compare("need", options.needs),
    situation: coincidence(now, "mood", "context"),
    body: coincidence(now, "sensation", "zone"),
    repeatedNeed: need?.value === "No lo sé" ? null : need,
  }
}

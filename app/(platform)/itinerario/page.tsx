import Link from "next/link"
import { ChevronLeft, Sprout } from "lucide-react"
import { getAccessTier, getPathLessons } from "@/lib/data-access"
import { requireUser } from "@/lib/guards"
import { hasFullAccess } from "@/lib/access"
import { isSkill, skillKeys, isPracticeDue, reviewChoices } from "@/lib/practice"
import { chooseLesson, planFrom } from "@/lib/itinerary"
import { readSkillProgress } from "@/lib/emotional/progress"
import { readEmotionalRecords } from "@/lib/emotional/server"
import { field } from "@/lib/emotional/records"
import { recentSkillProgress } from "@/lib/garden"
import { getZone } from "@/lib/zone"
import { Itinerary } from "./itinerary"

export const metadata = { title: "Mi itinerario" }
export default async function ItineraryPage({
  searchParams,
}: {
  searchParams: Promise<{ habilidad?: string }>
}) {
  const [{ habilidad }, user, zone] = await Promise.all([searchParams, requireUser("/itinerario"), getZone()])
  const [intentions, practices, progress, tier, lessons] = await Promise.all([
    readEmotionalRecords("intention", 1),
    readEmotionalRecords("practice"),
    readSkillProgress(),
    getAccessTier(user.id),
    getPathLessons(user.id).catch(() => null),
  ])
  const record = intentions?.[0]
  const current = planFrom(record?.payload)
  const skill = isSkill(habilidad) ? habilidad : current.skill
  const now = new Date()
  const options = skillKeys.map((key) => {
    const recent = (practices ?? []).filter(
      (r) => r.payload.type === key && field(r.payload, "intention").trim()
    )
    const last = recent[0]?.payload ?? {}
    const totals =
      progress?.find((row) => row.skill === key) ?? recentSkillProgress(key, recent, reviewChoices, zone)
    return {
      skill: key,
      attempts: totals.attempts,
      tried: totals.tried,
      due: recent.some((r) => isPracticeDue(r, now)),
      pending: recent.some((r) => r.payload.followup !== false && !r.payload.review),
      lastReview: field(last, "review"),
      lastFeedback: field(last, "feedback"),
      lesson: chooseLesson(key, lessons ?? []),
    }
  })
  return (
    <div className="mx-auto max-w-5xl space-y-5 text-forest [overflow-wrap:anywhere]">
      <nav className="flex flex-wrap justify-between gap-2 text-sm font-semibold">
        <Link href="/library" className="inline-flex min-h-11 items-center gap-1">
          <ChevronLeft size={17} /> Academia
        </Link>
        <Link href="/practicar" className="inline-flex min-h-11 items-center gap-1">
          <Sprout size={18} /> Mi jardín
        </Link>
      </nav>
      {(intentions === null || practices === null || progress === null || lessons === null) && (
        <p role="status" className="rounded-2xl bg-[#fff1cc] p-4">
          {intentions === null
            ? "No se pudo leer tu intención. Puedes explorar sin guardarla. "
            : ""}
          {practices === null || progress === null
            ? "No se pudo cargar todo el progreso. Los pasos pueden estar incompletos. "
            : ""}
          {lessons === null ? "No se pudieron consultar las clases." : ""}
        </p>
      )}
      <Itinerary
        key={user.id + ":" + habilidad}
        owner={user.id}
        initial={skill}
        current={current}
        canSave={intentions !== null}
        canShare={hasFullAccess(tier)}
        revision={record && { id: record.id, updated_at: record.updated_at }}
        options={options}
      />
    </div>
  )
}

import type { Metadata } from "next"
import Link from "next/link"
import { ArrowLeft, HeartHandshake } from "lucide-react"
import { redirect } from "next/navigation"
import { canEnterPlatform } from "@/lib/access"
import { getAccessTier } from "@/lib/data-access"
import { readEmotionalRecords } from "@/lib/emotional/server"
import { readSkillProgress } from "@/lib/emotional/progress"
import { requireUser } from "@/lib/guards"
import { isSkill, practiceView } from "@/lib/practice"
import { PracticeSession } from "@/components/practice/practice-session"
import { PracticeHistory } from "@/components/practice/practice-history"

export const metadata: Metadata = {
  title: "Prácticas privadas",
  robots: { index: false, follow: false },
}

export default async function PracticePage({ searchParams }: {
  searchParams: Promise<{ tipo?: string | string[]; reto?: string | string[]; habilidad?: string | string[] }>
}) {
  const { tipo, reto, habilidad } = await searchParams
  const view = practiceView(tipo)
  const challenge = isSkill(view) && reto === "1"
  const focus = view === "seguimiento" && isSkill(habilidad) ? habilidad : undefined
  const extra = challenge ? "&reto=1" : focus ? `&habilidad=${focus}` : ""
  const user = await requireUser(`/practicar?tipo=${view}${extra}`)
  if (!canEnterPlatform(await getAccessTier(user.id))) redirect("/pending")
  const [records, progress] = await Promise.all([
    isSkill(view) ? null : readEmotionalRecords("practice"),
    view === "jardin" ? readSkillProgress().catch(() => null) : null,
  ])

  return (
    <div className="mx-auto max-w-5xl space-y-5 text-forest [overflow-wrap:anywhere]">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
        <Link href="/library" className="inline-flex min-h-11 items-center gap-2 hover:underline">
          <ArrowLeft size={17} aria-hidden /> Academia
        </Link>
        <Link href="/ayuda" className="inline-flex min-h-11 items-center gap-2 hover:underline">
          <HeartHandshake size={18} aria-hidden /> Buscar apoyo
        </Link>
      </div>
      {isSkill(view) ? (
        <PracticeSession key={user.id + view + extra} owner={user.id} type={view} challenge={challenge} />
      ) : (
        <PracticeHistory
          key={user.id + view + extra}
          owner={user.id}
          view={view}
          records={records}
          progress={progress}
          focus={focus}
          asOf={new Date().toISOString()}
        />
      )}
    </div>
  )
}

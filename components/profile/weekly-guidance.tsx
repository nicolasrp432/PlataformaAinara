import { ArrowRight, Compass } from "lucide-react"
import { PracticeArt } from "@/components/practice/skill-links"
import { weeklyGuidance, type GuidanceInput } from "@/lib/emotional/guidance"
import { compareMoments } from "@/lib/emotional/patterns"
import { compareTraits } from "@/lib/emotional/traits"
import * as moments from "@/lib/emotional/moments"
import { smallerStep } from "@/lib/itinerary"
import { wheelSteps, wheelGoalHref } from "@/lib/wheel-steps"
import { LIFE_AREAS } from "@/lib/life-wheel"
import { skills, isPracticeDue } from "@/lib/practice"
import { exercises } from "./map-content"

export function WeeklyGuidance(input: GuidanceInput) {
  const tip = weeklyGuidance(input, {
    skills,
    isPracticeDue,
    smallerStep,
    moments,
    compareMoments,
    compareTraits,
    exercises,
    areas: LIFE_AREAS,
    wheelSteps,
    wheelGoalHref,
  })
  return (
    <section
      id="sugerencia"
      aria-labelledby="guidance-title"
      className="scroll-mt-24 space-y-4 rounded-3xl bg-[#dfeee0] p-5 text-[#193f38] [overflow-wrap:anywhere] sm:p-6"
    >
      <h2
        id="guidance-title"
        className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest"
      >
        <Compass size={17} aria-hidden /> Tu siguiente paso
      </h2>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 space-y-2">
          <h3 className="font-display text-3xl">{tip.title}</h3>
          <p className="text-sm">{tip.reason}</p>
        </div>
        <PracticeArt index={tip.art} size={64} />
      </div>
      <p className="max-w-2xl">{tip.step}</p>
      <a
        href={tip.href}
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#194d42] px-4 py-2 text-center font-semibold text-white hover:bg-[#26594e] sm:w-auto"
      >
        {tip.action} <ArrowRight size={17} aria-hidden className="shrink-0" />
      </a>
    </section>
  )
}

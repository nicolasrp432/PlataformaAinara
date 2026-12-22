import Image from "next/image"
import Link from "next/link"
import { ArrowRight, Check, ChevronRight, Sprout } from "lucide-react"
import { practiceURL, skillKeys, skills, type Skill } from "@/lib/practice"

export function PracticeArt({ index, size = 56 }: { index: number; size?: number }) {
  return (
    <Image
      alt=""
      width={size}
      height={size}
      src={`/mitra/${index}.webp`}
      className="shrink-0 mix-blend-multiply"
    />
  )
}

export const tones: Record<Skill, string> = {
  tiempo: "bg-[#fbeedb]",
  pausa: "bg-[#e2f1e7]",
  celebrar: "bg-[#f7e6ea]",
  apoyo: "bg-[#ebe8fa]",
}

export const skillTile =
  "group relative flex min-h-16 min-w-0 items-center gap-2 rounded-[20px] bg-white p-2 text-left text-xs font-bold leading-snug ring-1 ring-[#193f38]/10 transition-shadow hover:ring-[#194d42]/60 aria-[current=true]:ring-2 aria-[current=true]:ring-[#194d42] aria-pressed:ring-2 aria-pressed:ring-[#194d42] min-[380px]:text-sm sm:gap-3 sm:p-3"

export function SkillTileContent({ skill, selected }: { skill: Skill; selected: boolean }) {
  const item = skills[skill]
  return (
    <>
      <span
        className={`relative grid size-9 shrink-0 place-items-center rounded-[14px] min-[380px]:size-11 sm:size-12 ${tones[skill]}`}
      >
        <PracticeArt index={item.art} size={44} />
        {selected && (
          <Check
            aria-hidden
            size={17}
            strokeWidth={3}
            className="absolute -bottom-1 -right-1 rounded-full bg-[#194d42] p-0.5 text-white ring-2 ring-white"
          />
        )}
      </span>
      <span className="min-w-0 text-balance">{item.theme}</span>
    </>
  )
}

export function SkillLinks({ except }: { except?: Skill }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
      {skillKeys
        .filter((type) => type !== except)
        .map((type) => {
          const skill = skills[type]
          return (
            <Link
              key={type}
              href={practiceURL(type)}
              prefetch={false}
              className="group flex items-center gap-3 rounded-2xl border border-[#dee5da] bg-[#fffdf9] p-3 text-[#193f38] hover:border-[#558575]"
            >
              <PracticeArt index={skill.art} />
              <span className="min-w-0 flex-1">
                <strong className="block leading-snug">{skill.title}</strong>
                <span className="mt-1 block text-sm text-[#52685e]">
                  {skill.theme} · {skill.minutes} min
                </span>
              </span>
              <ChevronRight className="size-5 shrink-0" aria-hidden />
            </Link>
          )
        })}
    </div>
  )
}

export function GardenLink() {
  return (
    <Link
      href={practiceURL("jardin")}
      prefetch={false}
      className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#dfeee0] px-4 py-2 text-sm font-bold text-[#193f38] hover:bg-[#cce6ce]"
    >
      <Sprout className="size-5" aria-hidden /> Mi jardín{" "}
      <ArrowRight className="size-4" aria-hidden />
    </Link>
  )
}

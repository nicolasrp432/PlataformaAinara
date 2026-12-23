import { practiceDaysLabel, type PracticeMonth } from "@/lib/practice-days"
import { cn } from "@/lib/utils"

const LEAF = "M0 0C-3-9-14-13-24-10C-20-1-10 4 0 0Z"

/** Una planta que crece con los días de práctica del mes: semilla, brote, hojas y flor. */
export function PracticePlant({ days, className }: { days: number; className?: string }) {
  const stage = days >= 14 ? 4 : days >= 7 ? 3 : days >= 3 ? 2 : days >= 1 ? 1 : 0
  const top = [0, 52, 40, 30, 30][stage]
  return (
    <svg viewBox="0 0 96 96" aria-hidden className={cn("size-16 shrink-0", className)}>
      <circle cx="48" cy="48" r="48" fill={stage ? "#E3F0E4" : "#F3EFE4"} />
      {stage > 0 && (
        <path d={`M48 68C46 ${(68 + top) / 2} 50 ${(68 + top) / 2} 48 ${top}`} fill="none" stroke="#4E8A63" strokeWidth="3.5" strokeLinecap="round" />
      )}
      {stage === 1 && (
        <>
          <path d={LEAF} transform="translate(48 53) scale(.72)" fill="#7DB58A" />
          <path d={LEAF} transform="translate(48 53) scale(-.72 .72)" fill="#9CCB9F" />
        </>
      )}
      {stage >= 2 && (
        <>
          <path d={LEAF} transform="translate(47.5 60) scale(.8)" fill="#7DB58A" />
          <path d={LEAF} transform="translate(48.5 56) scale(-.8 .8)" fill="#9CCB9F" />
        </>
      )}
      {stage === 2 && (
        <>
          <path d={LEAF} transform="translate(48 41) scale(.62)" fill="#9CCB9F" />
          <path d={LEAF} transform="translate(48 41) scale(-.62 .62)" fill="#7DB58A" />
        </>
      )}
      {stage === 3 && <path d="M48 36C39 30 41 19 48 13C55 19 57 30 48 36Z" fill="#F2A09A" />}
      {stage === 4 && (
        <g transform="translate(48 27)">
          {[0, 60, 120, 180, 240, 300].map((a) => (
            <ellipse key={a} cy="-10" rx="6" ry="8.5" transform={`rotate(${a})`} fill="#FFFDF9" stroke="#E9DFC3" />
          ))}
          <circle r="6" fill="#F6D25C" />
        </g>
      )}
      <path d="M31 66H65L61.5 83Q61 86 58 86H38Q35 86 34.5 83Z" fill="#D98B62" />
      <rect x="28.5" y="62" width="39" height="8" rx="4" fill="#E7A27A" />
      {stage === 0 && <ellipse cx="48" cy="60" rx="6" ry="4.5" fill="#8A6A4C" />}
    </svg>
  )
}

const MARKS = {
  done: "bg-[#5FA777]",
  today: "bg-card ring-2 ring-inset ring-[#5FA777]",
  // Los días sin práctica se ven igual que los que faltan por llegar: no se señalan.
  open: "bg-[#EBE6DA]",
  future: "bg-[#EBE6DA]",
}

/** Lo practicado este mes. Suma días; saltarse uno no borra nada. */
export function PracticeSummary({ practice, className }: { practice: PracticeMonth | null; className?: string }) {
  if (!practice) return null
  const { days, doneToday, month, marks, previous } = practice
  return (
    <div className={cn("flex items-center gap-4", className)}>
      <PracticePlant days={days} />
      <div className="min-w-0 flex-1">
        <p className="font-display text-xl font-medium leading-tight text-forest">
          {days ? practiceDaysLabel(days) : "Días de práctica"}
        </p>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {days
            ? `En ${month}. ${doneToday ? "Hoy ya cuenta." : "Cualquier práctica de hoy suma uno."}`
            : previous.days
              ? `En ${previous.month} practicaste ${previous.days} ${previous.days === 1 ? "día" : "días"}. Aquí irán los de ${month}.`
              : "Una práctica breve y verás salir el primer brote."}
        </p>
        <span aria-hidden className="mt-2.5 grid max-w-56 grid-cols-16 gap-1">
          {marks.map((mark, index) => (
            <span key={index} className={cn("aspect-square rounded-full", MARKS[mark])} />
          ))}
        </span>
      </div>
    </div>
  )
}

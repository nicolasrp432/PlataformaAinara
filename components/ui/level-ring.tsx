import { cn } from "@/lib/utils"

const XP_PER_LEVEL = 500
export const levelProgress = (xp: number) => ({
  inLevel: xp % XP_PER_LEVEL,
  left: XP_PER_LEVEL - (xp % XP_PER_LEVEL),
  ratio: (xp % XP_PER_LEVEL) / XP_PER_LEVEL,
})

export function LevelRing({ level, xp, className }: { level: number; xp: number; className?: string }) {
  const { ratio, left } = levelProgress(xp)
  const length = 2 * Math.PI * 42
  return (
    <svg viewBox="0 0 100 100" role="img" aria-label={`Nivel ${level}. Faltan ${left} XP para el siguiente.`} className={cn("size-32 shrink-0", className)}>
      <circle cx="50" cy="50" r="42" fill="none" stroke="#F3EFE4" strokeWidth="9" />
      {ratio > 0 && (
        <circle cx="50" cy="50" r="42" fill="none" stroke="#F6D25C" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${length * ratio} ${length}`} transform="rotate(-90 50 50)" />
      )}
      <text x="50" y="42" textAnchor="middle" fontSize="10" fill="#535D59">Nivel</text>
      <text x="50" y="67" textAnchor="middle" fontSize="28" fontWeight="500" fill="#193F38" style={{ fontFamily: "var(--font-display)" }}>{level}</text>
    </svg>
  )
}

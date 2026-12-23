import { Lock } from "lucide-react"
import { cn } from "@/lib/utils"
import { TIER_LABELS, type ComputedAchievement } from "@/lib/achievements"

/**
 * Insignia de logro compartida por /quest, /profile y /u/[userId].
 * Un solo lenguaje visual (dorado del tema) con intensidad por nivel:
 * inicio < camino < cumbre. Sin grayscale ni colores fuera de paleta.
 */

const TIER_DISC: Record<ComputedAchievement["tier"], string> = {
  inicio: "bg-[#FFF3D4] text-primary-strong",
  camino: "bg-[#DDEFE0] text-[#236C58]",
  cumbre: "bg-primary text-primary-foreground",
}

/** Medalla redonda: conseguida en color, pendiente con borde de puntos y su requisito. */
export function AchievementCard({ achievement }: { achievement: ComputedAchievement }) {
  const Icon = achievement.icon
  const { unlocked } = achievement
  return (
    <div className="flex h-full flex-col items-center text-center text-forest">
      <span
        className={cn(
          "relative grid size-20 place-items-center rounded-full",
          unlocked ? cn(TIER_DISC[achievement.tier], "ring-4 ring-card shadow-[0_6px_18px_#1b2b2918]") : "border-2 border-dashed border-[#CFC8B8] text-[#8A8272]"
        )}
      >
        <Icon className="size-8" strokeWidth={1.6} aria-hidden />
        {!unlocked && <Lock className="absolute -bottom-1 -right-1 size-6 rounded-full border border-hairline bg-card p-1" aria-hidden />}
      </span>
      <h3 className="mt-3 text-sm font-semibold leading-snug">{achievement.title}</h3>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
        {unlocked ? TIER_LABELS[achievement.tier] : achievement.requirement}
        <span className="sr-only">{unlocked ? ". Conseguida." : ". Pendiente."}</span>
      </p>
    </div>
  )
}

export function AchievementPill({ achievement }: { achievement: ComputedAchievement }) {
  const Icon = achievement.icon
  const { unlocked } = achievement

  return (
    <div
      title={unlocked ? achievement.title : `Bloqueado — ${achievement.requirement}`}
      className={cn(
        "flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-medium transition-[transform,background-color,border-color,color,box-shadow,opacity]",
        unlocked
          ? "border-transparent bg-[#FFF3D4] text-forest"
          : "border-dashed border-[#CFC8B8] text-muted-foreground"
      )}
    >
      {unlocked ? (
        <Icon className="w-3.5 h-3.5 text-primary-strong" />
      ) : (
        <Lock className="w-3 h-3" />
      )}
      {achievement.title}
    </div>
  )
}

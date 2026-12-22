import { Sparkles } from "lucide-react"
import { UpgradeButton } from "@/components/access/upgrade-button"
import { cn } from "@/lib/utils"

export function FreeTierBanner({
  className,
  headline = "Tu primera clase es gratis",
  description = "Prueba cada curso. Para continuar, elige entre pago único y acompañamiento mensual.",
}: {
  className?: string
  headline?: string
  description?: string
}) {
  return (
    <aside className={cn(
      "flex flex-wrap items-center gap-3 rounded-2xl border border-primary/40 bg-primary/10 px-4 py-3",
      className
    )}>
      <Sparkles className="hidden size-5 shrink-0 text-primary-strong sm:block" aria-hidden />
      <div className="min-w-0 flex-[1_1_15rem]">
        <p className="text-sm font-semibold">{headline}</p>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{description}</p>
      </div>
      <UpgradeButton size="default" className="bg-card text-primary-strong shadow-none hover:bg-secondary sm:w-auto" />
    </aside>
  )
}

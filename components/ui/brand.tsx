import { cn } from "@/lib/utils"
import { MitraLogo } from "@/components/ui/logo"

/**
 * Marca "Mitra" — única fuente de verdad del lockup de marca.
 * El wordmark usa siempre la tipografía display (Fraunces)
 * y acompaña al símbolo del brote de Mitra.
 */

const MARK_SIZES = {
  sm: { tile: "h-8 w-8 rounded-lg", icon: "h-full w-full" },
  md: { tile: "h-10 w-10 rounded-xl", icon: "h-full w-full" },
  lg: { tile: "h-14 w-14 rounded-2xl", icon: "h-full w-full" },
} as const

export type BrandMarkSize = keyof typeof MARK_SIZES

export function BrandMark({
  size = "sm",
  className,
  variant = "brand",
}: {
  size?: BrandMarkSize
  className?: string
  variant?: "mono" | "brand"
}) {
  const s = MARK_SIZES[size]
  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center shadow-sm",
        variant === "mono" ? "bg-foreground text-background" : "bg-[#123F39] text-white",
        s.tile,
        className
      )}
    >
      <MitraLogo className={s.icon} variant={variant} />
    </div>
  )
}

const WORDMARK_SIZES = {
  sm: "text-xl",
  md: "text-2xl",
  lg: "text-4xl",
} as const

export function Wordmark({
  size = "sm",
  className,
}: {
  size?: keyof typeof WORDMARK_SIZES
  className?: string
}) {
  return (
    <span
      className={cn(
        "font-display font-semibold tracking-wide text-foreground leading-none",
        WORDMARK_SIZES[size],
        className
      )}
    >
      Mitra
    </span>
  )
}

export function BrandLockup({
  size = "sm",
  withTagline = false,
  markVariant = "brand",
  className,
}: {
  size?: BrandMarkSize
  withTagline?: boolean
  markVariant?: "mono" | "brand"
  className?: string
}) {
  return (
    <div className={cn("flex items-center gap-2.5 min-w-0", className)}>
      <BrandMark size={size} variant={markVariant} />
      <div className="min-w-0 flex flex-col justify-center">
        <Wordmark size={size} className="block" />
        {withTagline && (
          <span className="text-3xs text-primary tracking-widest uppercase font-medium leading-none mt-0.5">
            Desde la raíz
          </span>
        )}
      </div>
    </div>
  )
}

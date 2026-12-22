import { useId } from "react"
import symbol from "@/lib/mitra-symbol.json"

type MitraLogoProps = {
  className?: string
  variant?: "mono" | "brand"
  title?: string
}

/** Dos hojas forman una M bajo el sol de Mitra. */
export function MitraLogo({
  className,
  variant = "mono",
  title,
}: MitraLogoProps) {
  const titleId = useId()
  const brand = variant === "brand"
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      role={title ? "img" : undefined}
      aria-labelledby={title ? titleId : undefined}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {title ? <title id={titleId}>{title}</title> : null}
      <path d={symbol.orb} fill={brand ? symbol.sun : "currentColor"} />
      <path d={symbol.leaf} fill={brand ? symbol.left : "currentColor"} />
      <path d={symbol.leaf} transform="translate(64 0) scale(-1 1)" fill={brand ? symbol.right : "currentColor"} />
    </svg>
  )
}

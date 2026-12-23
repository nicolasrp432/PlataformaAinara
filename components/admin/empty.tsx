import Image from "next/image"
import type { ReactNode } from "react"

/** Estado vacío con una ilustración de la casa y, si procede, el siguiente paso. */
export function AdminEmpty({ image = 9, title, children }: { image?: number; title: string; children?: ReactNode }) {
  return (
    <div className="ainara-panel flex flex-col items-center gap-2 py-10 text-center">
      <Image unoptimized src={`/mitra/${image}.webp`} width={112} height={112} alt="" className="mix-blend-multiply" />
      <p className="font-display text-2xl font-medium text-forest">{title}</p>
      {children && <div className="max-w-md space-y-4 text-muted-foreground">{children}</div>}
    </div>
  )
}

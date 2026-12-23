import Image from "next/image"
import { cn } from "@/lib/utils"

/**
 * Portada de reserva: un fondo claro de la casa y una ilustración de fieltro,
 * siempre los mismos para un mismo `seed` (normalmente el slug). Se ve cuando
 * una formación no tiene imagen o cuando la configurada falla al cargar.
 * No repite el título: la tarjeta que la contiene ya lo muestra.
 */

/** djb2 — hash estable entre servidor y cliente (nada de Math.random). */
function hashSeed(seed: string): number {
  let hash = 5381
  for (let i = 0; i < seed.length; i++) {
    hash = ((hash << 5) + hash + seed.charCodeAt(i)) >>> 0
  }
  return hash
}

const TINTS = ["#FFF1CC", "#DDEBDF", "#EAE3F7"]
const FIGURES = [6, 9, 10, 11, 0, 8]

export function FormationCover({ seed, className }: { seed: string; className?: string }) {
  const hash = hashSeed(seed || "mitra")
  return (
    <div
      aria-hidden
      className={cn("absolute inset-0 overflow-hidden", className)}
      style={{ backgroundColor: TINTS[(hash >>> 8) % TINTS.length] }}
    >
      <Image
        unoptimized
        fill
        src={`/mitra/${FIGURES[hash % FIGURES.length]}.webp`}
        alt=""
        className="!inset-[8%] !h-[84%] !w-[84%] object-contain mix-blend-multiply"
      />
    </div>
  )
}

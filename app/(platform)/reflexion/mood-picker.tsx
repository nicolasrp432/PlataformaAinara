"use client"

import { Check } from "lucide-react"
import { cn } from "@/lib/utils"
import { MOODS, MOOD_TONES } from "./moods"

interface MoodPickerProps {
  value: string | null
  onChange: (moodId: string) => void
  disabled?: boolean
}

export function MoodPicker({ value, onChange, disabled }: MoodPickerProps) {
  return (
    <div
      role="group"
      aria-label="¿Cómo te sientes hoy?"
      className="grid grid-cols-5 gap-1 sm:gap-2"
    >
      {MOODS.map((m) => {
        const Icon = m.icon
        const selected = value === m.id
        return (
          <button
            key={m.id}
            type="button"
            onClick={() => onChange(m.id)}
            disabled={disabled}
            aria-pressed={selected}
            title={m.description}
            className={cn(
              "relative flex flex-col items-center justify-center gap-1.5 rounded-2xl border px-0.5 py-3 sm:px-2 text-center transition-all duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
              selected
                ? cn(MOOD_TONES[m.id], "ring-2 ring-primary-strong/40 shadow-sm scale-[1.02]")
                : "border-border/35 bg-secondary/50 text-muted-foreground hover:border-primary/40 hover:bg-secondary hover:text-foreground"
            )}
          >
            {selected && (
              <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-card/90 text-current shadow-2xs">
                <Check aria-hidden="true" className="h-2.5 w-2.5 stroke-[3]" />
              </span>
            )}
            <Icon
              aria-hidden="true"
              className={cn(
                "h-7 w-7 transition-transform sm:h-8 sm:w-8",
                selected && "scale-110"
              )}
              strokeWidth={selected ? 2.2 : 1.75}
            />
            <span className="text-[10px] min-[380px]:text-[11px] font-semibold leading-tight sm:text-xs">
              {m.label}
            </span>
          </button>
        )
      })}
    </div>
  )
}

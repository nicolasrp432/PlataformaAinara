import { Check } from "lucide-react"
import { cn } from "@/lib/utils"

export const card =
  "min-w-0 space-y-4 rounded-xl bg-white p-4 text-[#193f38] ring-1 ring-[#193f38]/[.07] sm:space-y-5 sm:p-6"
export const heading =
  "scroll-mt-24 text-balance font-display text-[1.7rem] leading-[1.15] tracking-tight sm:text-4xl"
export const subheading =
  "text-balance font-display text-[1.35rem] leading-tight tracking-tight sm:text-2xl"
export const eyebrow = "text-xs font-bold uppercase tracking-widest text-[#49695e]"
export const primary =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#194d42] px-5 py-3 text-center text-sm font-bold text-white transition-colors hover:bg-[#236553] disabled:cursor-not-allowed disabled:bg-[#e1ebe6] disabled:text-[#47645a]"
export const secondary =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#b8c8bc] bg-[#fffdf9] px-5 py-2 text-center text-sm font-bold hover:bg-[#dfeee0] disabled:opacity-60"
export const textButton =
  "inline-flex min-h-11 items-center justify-center gap-1 text-sm font-bold underline-offset-4 hover:underline"
export const input =
  "mt-2 block w-full resize-y rounded-[16px] border border-[#8da89b] bg-[#fafcf9] p-3 text-base font-normal leading-relaxed placeholder:text-[#566f65]"

export function Choices({
  label,
  options,
  selected,
  onSelect,
}: {
  label: string
  options: readonly string[]
  selected: string
  onSelect: (value: string) => void
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-3 font-semibold">{label}</legend>
      <div className="grid gap-2">
        {options.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={selected === value}
            className={cn(
              secondary,
              "justify-start gap-3 rounded-[16px] bg-white px-3 text-left",
              selected === value && "border-[#225a4d] bg-[#e7f2eb] ring-1 ring-[#225a4d]"
            )}
            onClick={() => onSelect(value)}
          >
            <span
              aria-hidden
              className={cn(
                "grid size-5 shrink-0 place-items-center rounded-full border border-[#859e92]",
                selected === value && "border-[#225a4d] bg-[#225a4d] text-white"
              )}
            >
              {selected === value && <Check size={14} strokeWidth={3} />}
            </span>
            {value}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

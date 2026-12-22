"use client"

import { useState } from "react"
import Image from "next/image"
import { ArrowRight, Check, Compass } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { LIFE_AREAS } from "@/lib/life-wheel"
import { WELCOME_OPTIONS } from "@/lib/onboarding"

type Choice = (typeof WELCOME_OPTIONS)[number]

function WheelIcon() {
  return (
    <svg aria-hidden className="size-12 shrink-0" viewBox="0 0 48 48">
      {LIFE_AREAS.map((area, i) => (
        <path
          key={area.key}
          transform={`rotate(${i * 45} 24 24)`}
          d="M24 24 L16 4 Q24 -1 32 4 Z"
          strokeWidth="1.5"
          stroke="white"
          fill={area.color}
        />
      ))}
      <circle cx="24" cy="24" r="6" fill="#fffdf9" />
      <circle cx="24" cy="24" r="3" fill="#ffdc68" />
    </svg>
  )
}

export function PlatformWelcome({
  firstName,
  message,
  onDismiss,
  onGuide,
  onStart,
}: {
  firstName: string
  message: string
  onDismiss: () => void
  onGuide: () => void
  onStart: (href: string) => void
}) {
  const [selected, choose] = useState<Choice | null>(null)
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onDismiss()
      }}
    >
      <DialogContent className="max-h-[96dvh] gap-3 overflow-y-auto overscroll-contain rounded-t-3xl border-0 bg-[#fffdf9] p-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-[#193f38] [overflow-wrap:anywhere] sm:max-w-xl sm:gap-4 sm:rounded-3xl sm:p-7">
        <header className="space-y-2">
          <p className="pr-10 text-xs font-bold uppercase tracking-widest">
            Mitra · Hola, {firstName}
          </p>
          <DialogTitle className="font-display text-[1.7rem] font-normal leading-tight sm:text-4xl">
            ¿Por dónde te gustaría empezar?
          </DialogTitle>
          <DialogDescription className="text-sm text-[#415c51]">{message}</DialogDescription>
        </header>
        <fieldset className="grid min-w-0 grid-cols-2 gap-2 sm:gap-3">
          <legend className="sr-only">Mi punto de partida</legend>
          {WELCOME_OPTIONS.map((option) => (
            <label key={option.key} className="relative min-w-0 cursor-pointer">
              <input
                type="radio"
                name="punto-de-partida"
                value={option.key}
                checked={selected === option}
                onChange={() => choose(option)}
                className="peer absolute inset-0 z-10 size-full cursor-pointer opacity-0"
              />
              <span className="flex h-full flex-col items-center justify-center gap-1 rounded-2xl border border-[#193f38]/20 bg-white px-2 py-2 text-center text-sm font-bold peer-checked:border-[#193f38] peer-checked:bg-[#dfeee0] peer-hover:border-[#193f38] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#193f38] sm:flex-row sm:justify-start sm:gap-3 sm:py-4 sm:pr-7 sm:text-left sm:text-base">
                {option.art === null ? (
                  <WheelIcon />
                ) : (
                  <Image
                    unoptimized
                    width={48}
                    height={48}
                    alt=""
                    src={`/mitra/${option.art}.webp`}
                    className="size-12 shrink-0 object-contain mix-blend-multiply"
                  />
                )}
                <span>{option.title}</span>
              </span>
              {selected === option && (
                <Check
                  aria-hidden
                  className="absolute right-2 top-2 size-5 rounded-full bg-[#193f38] p-0.5 text-white"
                />
              )}
            </label>
          ))}
        </fieldset>
        <div className="space-y-3 rounded-2xl bg-[#eee9f9] p-3 sm:p-4">
          <p role="status" aria-atomic="true" className="text-sm">
            {selected
              ? selected.prompt
              : "Elige una opción para ver tu primer paso. Podrás cambiar de idea."}
          </p>
          <button
            type="button"
            disabled={!selected}
            onClick={() => selected && onStart("/acompanamiento?inicio=" + selected.key)}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#ffdc68] px-3 text-sm font-bold hover:bg-[#ffce37] disabled:bg-white/70 disabled:text-[#51645c] sm:text-base"
          >
            Empezar mi recorrido <ArrowRight size={17} aria-hidden />
          </button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-3 text-sm">
          <button
            type="button"
            onClick={onGuide}
            className="inline-flex min-h-11 items-center gap-1.5 font-semibold hover:underline"
          >
            <Compass size={17} aria-hidden /> Ver guía de Mitra
          </button>
          <button type="button" onClick={onDismiss} className="min-h-11 px-1 hover:underline">
            Ahora no
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

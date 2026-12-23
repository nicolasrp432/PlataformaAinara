import * as React from "react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { PasswordInput } from "@/components/auth/password-input"
import { cn } from "@/lib/utils"

/** Un campo de acceso: etiqueta, control y, debajo, la ayuda o el error de ese campo. */
export function AuthField({
  label,
  error,
  hint,
  aside,
  type,
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  id: string
  label: string
  error?: string
  hint?: React.ReactNode
  aside?: React.ReactNode
}) {
  const Control = type === "password" ? PasswordInput : Input
  const note = error || hint
  return (
    <div className="space-y-1.5">
      <div className="flex min-h-5 items-center justify-between gap-3">
        <Label htmlFor={props.id} className="font-semibold">{label}</Label>
        {aside}
      </div>
      <Control
        {...props}
        name={props.name ?? props.id}
        {...(type !== "password" && { type })}
        aria-invalid={error ? true : undefined}
        aria-describedby={note ? `${props.id}-nota` : undefined}
        className={cn(
          "h-12 rounded-2xl border-[#d9d6c8] bg-white px-4 text-base md:text-base focus-visible:bg-white",
          error && "border-danger-strong",
          className,
        )}
      />
      {note && (
        <p id={`${props.id}-nota`} className={cn("text-[0.8125rem]", error ? "text-danger-strong" : "text-muted-foreground")}>
          {note}
        </p>
      )}
    </div>
  )
}

/** Lleva el foco al primer campo con error, para no tener que buscarlo. */
export function focusFirstError(form: HTMLFormElement, errors: Record<string, string | undefined>) {
  const first = Object.keys(errors)[0]
  if (first) (form.elements.namedItem(first) as HTMLElement | null)?.focus()
}

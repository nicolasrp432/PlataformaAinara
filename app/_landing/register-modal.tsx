"use client"

import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet"
import { BrandMark } from "@/components/ui/brand"
import { RegisterForm } from "@/app/(auth)/register/register-form"

interface RegisterModalProps {
  open: boolean
  onClose: () => void
  returnFocusRef: React.RefObject<HTMLElement | null>
}

export function RegisterModal({ open, onClose, returnFocusRef }: RegisterModalProps) {
  return (
    <Sheet open={open} onOpenChange={next => { if (!next) onClose() }}>
      <SheetContent side="right" showGrabber={false} className="w-full max-w-md bg-background"
        contentClassName="space-y-5 overflow-y-auto p-5 sm:p-7 [&_input]:min-h-11 [&_button]:min-h-11"
        onCloseAutoFocus={event => { event.preventDefault(); returnFocusRef.current?.focus() }}>
        <BrandMark size="md" />
        <SheetTitle className="font-display text-3xl">Crea tu cuenta</SheetTitle>
        <SheetDescription>Accede a las primeras clases gratuitas y a tu diario privado.</SheetDescription>
        <RegisterForm />
      </SheetContent>
    </Sheet>
  )
}

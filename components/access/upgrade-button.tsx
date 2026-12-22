"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ArrowRight } from "lucide-react"
import { Button, type ButtonProps } from "@/components/ui/button"
import { billingOrigin } from "@/lib/pricing"
import { cn } from "@/lib/utils"

/** El pago solo se inicia desde Facturación tras elegir plan y frecuencia. */
export function UpgradeButton({
  label = "Ver opciones de acceso",
  size = "lg",
  className,
}: Pick<ButtonProps, "size" | "className"> & { label?: string }) {
  const from = billingOrigin(usePathname())
  return (
    <Button
      asChild
      size={size}
      className={cn("h-auto min-h-11 w-full whitespace-normal text-center leading-snug", className)}
    >
      <Link href={{ pathname: "/billing", query: { reason: "access", from } }} prefetch={false}>
        {label}
        <ArrowRight className="size-4" aria-hidden />
      </Link>
    </Button>
  )
}

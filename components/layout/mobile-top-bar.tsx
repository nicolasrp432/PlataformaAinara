"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { MessagesSquare } from "lucide-react"
import { isImmersiveRoute } from "@/lib/navigation"
import { BrandMark } from "@/components/ui/brand"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { NotificationsBell } from "@/components/notifications/notifications-bell"
import { MessagesUnreadBadge } from "@/components/messages/messages-unread-badge"
import { UserSearch } from "@/components/layout/user-search"
import { getInitials } from "@/lib/utils"

interface MobileTopBarProps {
  user: {
    id: string
    full_name: string
    avatarUrl?: string | null
  }
}

/**
 * Cabecera fija de móvil. Sustituye al botón hamburguesa flotante que obligaba
 * a reservar 80px de padding superior en todas las páginas.
 */
export function MobileTopBar({ user }: MobileTopBarProps) {
  const pathname = usePathname()

  // El visor de lección es pantalla completa y tiene su propia cabecera.
  if (isImmersiveRoute(pathname)) return null

  return (
    <header className="safe-top sticky top-0 z-40 bg-[var(--color-background)]/95 md:hidden">
      <div className="flex h-14 items-center gap-1 px-3">
        <Link
          href="/dashboard"
          aria-label="Mitra, ir a Hoy"
          className="flex min-w-0 items-center gap-2"
        >
          <BrandMark size="sm" />
          <span className="inline font-display text-lg font-semibold leading-none tracking-wide text-foreground">
            Mitra
          </span>
        </Link>

        <div className="ml-auto flex items-center gap-0">
          <UserSearch variant="icon" />

          <Link
            href="/messages"
            aria-label="Mensajes"
            title="Mensajes directos"
            className="relative flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors"
          >
            <MessagesSquare className="size-[18px]" />
            <MessagesUnreadBadge isCollapsed />
          </Link>

          <div className="w-11 flex items-center justify-center">
            <NotificationsBell userId={user.id} isCollapsed placement="bottom" />
          </div>

          <Link
            href="/profile"
            aria-label="Mi perfil"
            className="flex h-11 w-11 items-center justify-center"
          >
            <Avatar className="h-8 w-8 ring-2 ring-primary/20">
              <AvatarImage src={user.avatarUrl || undefined} alt={user.full_name} />
              <AvatarFallback className="bg-primary/10 text-2xs font-semibold text-primary">
                {getInitials(user.full_name)}
              </AvatarFallback>
            </Avatar>
          </Link>
        </div>
      </div>
    </header>
  )
}

"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { practiceDaysLabel } from "@/lib/practice-days"
import { useUserStore } from "@/lib/store/user-store"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  LayoutDashboard,
  User,
  Settings,
  LogOut,
  MessagesSquare,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Compass,
} from "lucide-react"
import { getInitials, progressToNextLevel } from "@/lib/utils"
import { BrandMark } from "@/components/ui/brand"
import { NotificationsBell } from "@/components/notifications/notifications-bell"
import { MessagesUnreadBadge } from "@/components/messages/messages-unread-badge"
import { UserSearch } from "@/components/layout/user-search"
import { ExploreMenu } from "./explore-menu"
import { PRIMARY_NAV, activePrimary } from "@/lib/navigation"
import { PLATFORM_TOUR_OPEN_EVENT } from "@/lib/onboarding"

interface SidebarUser {
  id: string
  full_name: string
  email: string
  avatarUrl?: string | null
  role: string
  level: number
  xp: number
}

interface PlatformSidebarProps {
  user: SidebarUser
  practiceDays: number | null
  /** false → plan gratuito: las secciones de pago se marcan con candado. */
  hasFullAccess: boolean
}

const SIDEBAR_COLLAPSED_KEY = "sendero:sidebar:collapsed"

export function PlatformSidebar({ user, practiceDays, hasFullAccess }: PlatformSidebarProps) {
  const pathname = usePathname()
  const { state: storeState } = useUserStore()
  // Use live store values if available (updated optimistically on lesson completion)
  const liveXp = storeState.xp > 0 ? storeState.xp : user.xp
  const liveLevel = storeState.level > 0 ? storeState.level : user.level
  const [isCollapsed, setIsCollapsed] = React.useState(false)
  const [hydrated, setHydrated] = React.useState(false)

  // Persist collapsed state
  React.useEffect(() => {
    try {
      const stored = localStorage.getItem(SIDEBAR_COLLAPSED_KEY)
      if (stored === "1") setIsCollapsed(true)
    } catch {
      /* SSR safe */
    }
    setHydrated(true)
  }, [])

  React.useEffect(() => {
    if (!hydrated) return
    try {
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, isCollapsed ? "1" : "0")
    } catch {
      /* ignore */
    }
  }, [isCollapsed, hydrated])

  // El <main> lee --sidebar-w para su padding: sin esto quedaban 192px de hueco
  // al colapsar el sidebar (el padding estaba fijado a pl-64).
  React.useEffect(() => {
    document.documentElement.style.setProperty("--sidebar-w", isCollapsed ? "4rem" : "16rem")
  }, [isCollapsed])

  const progress = progressToNextLevel(liveXp)

  return (
    <>
      {/* ── SIDEBAR (solo escritorio; en móvil manda MobileBottomNav) ──── */}
      <aside
        className={cn(
          "ainara-sidebar fixed inset-y-0 left-0 z-50 hidden flex-col md:flex",
          "bg-sidebar border-r border-sidebar-border",

          "transition-[width] duration-300 ease-out",
          isCollapsed ? "w-16" : "w-64",
        )}
      >
        {/* ── Logo bar ──────────────────────────────────────── */}
        <div
          className={cn(
            "flex h-16 items-center",
            isCollapsed ? "justify-center px-1" : "justify-between px-4",
          )}
        >
          <Link
            href="/dashboard"
            aria-label="Mitra, ir a Hoy"
            className={cn("flex items-center gap-2.5 min-w-0", isCollapsed && "hidden")}
          >
            <BrandMark size="sm" />
            {!isCollapsed && (
              <div className="min-w-0">
                <span className="font-display text-xl font-semibold tracking-wide text-foreground leading-none block">
                  Mitra
                </span>
              </div>
            )}
          </Link>

          <Button
            variant="ghost"
            size="icon-sm"
            className="hidden md:flex text-muted-foreground hover:text-foreground shrink-0"
            onClick={() => setIsCollapsed(!isCollapsed)}
            aria-label={isCollapsed ? "Expandir menú" : "Colapsar menú"}
          >
            {isCollapsed ? (
              <ChevronRight className="h-3.5 w-3.5" />
            ) : (
              <ChevronLeft className="h-3.5 w-3.5" />
            )}
          </Button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2.5 py-5">
          <nav aria-label="Navegación principal" className="space-y-1">
            {PRIMARY_NAV.map(({ href, icon: Icon, name }) => {
              const active = activePrimary(pathname) === href
              return (
                <Link
                  key={href}
                  href={href}
                  data-tour={"nav-" + href.slice(1)}
                  className={cn("mitra-destination", active && "mitra-current")}
                  aria-current={active ? "page" : undefined}
                  title={isCollapsed ? name : undefined}
                  aria-label={name}
                >
                  <Icon aria-hidden size={20} strokeWidth={1.8} />
                  {!isCollapsed && name}
                </Link>
              )
            })}
            <ExploreMenu
              user={user}
              hasFullAccess={hasFullAccess}
              practiceDays={practiceDays}
              collapsed={isCollapsed}
            />
          </nav>
          {!isCollapsed && (
            <div className="mt-7 rounded-2xl border border-hairline px-4 py-3.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <strong>Nivel {liveLevel}</strong>
                <span>{liveXp.toLocaleString("es-ES")} XP</span>
              </div>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-muted">
                <div
                  className="gold-gradient h-full rounded-full"
                  style={{ width: progress + "%" }}
                />
              </div>
              {practiceDays !== null && (
                <p className="mt-2 text-xs text-muted-foreground">
                  {practiceDaysLabel(practiceDays)} este mes
                </p>
              )}
            </div>
          )}
        </div>
        <div className="space-y-1 border-t border-hairline p-2 pb-3">
          <UserSearch variant={isCollapsed ? "compact" : "sidebar"} />
          {/* Mensajes y avisos en una sola fila de iconos: libera altura y reduce ruido. */}
          <div className={cn("flex items-center gap-1", isCollapsed ? "flex-col" : "px-1")}>
            <Link
              href="/messages"
              aria-label="Mensajes"
              data-tour="nav-messages"
              title="Mensajes"
              className="relative flex size-11 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-secondary hover:text-forest"
            >
              <MessagesSquare aria-hidden size={18} />
              <MessagesUnreadBadge isCollapsed />
            </Link>
            <div className="flex size-11 items-center justify-center [&>*]:w-full">
              <NotificationsBell userId={user.id} isCollapsed />
            </div>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                className={cn(
                  "w-full h-auto py-2.5 px-3 rounded-lg",
                  "hover:bg-sidebar-accent/60",
                  "justify-start gap-3 text-left",
                  isCollapsed && "justify-center px-2 gap-0",
                )}
                aria-label="Menú de usuario"
              >
                <Avatar className="h-8 w-8 shrink-0 ring-2 ring-primary/20">
                  <AvatarImage src={user.avatarUrl || undefined} alt={user.full_name} />
                  <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                    {getInitials(user.full_name)}
                  </AvatarFallback>
                </Avatar>
                {!isCollapsed && (
                  <div className="flex min-w-0 flex-col text-left">
                    <span className="truncate text-sm font-semibold text-foreground leading-tight">
                      {user.full_name}
                    </span>
                    <span className="truncate text-xs text-muted-foreground leading-tight">
                      {user.email}
                    </span>
                  </div>
                )}
              </Button>
            </DropdownMenuTrigger>

            <DropdownMenuContent
              align="end"
              side="top"
              sideOffset={8}
              className="w-56 rounded-xl border-border shadow-lg"
            >
              <DropdownMenuLabel className="text-base font-semibold">Mi cuenta</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href="/profile" className="cursor-pointer">
                  <User className="mr-2 h-4 w-4 text-muted-foreground" />
                  Perfil
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/profile/settings" className="cursor-pointer">
                  <Settings className="mr-2 h-4 w-4 text-muted-foreground" />
                  Configuración
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/billing" className="cursor-pointer">
                  <CreditCard className="mr-2 h-4 w-4 text-muted-foreground" />
                  Acceso y pagos
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem
                className="cursor-pointer"
                onSelect={() => {
                  window.dispatchEvent(new CustomEvent(PLATFORM_TOUR_OPEN_EVENT))
                }}
              >
                <Compass className="mr-2 h-4 w-4 text-muted-foreground" />
                Guía de la plataforma
              </DropdownMenuItem>

              {user.role === "admin" && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href="/admin" className="cursor-pointer">
                      <LayoutDashboard className="mr-2 h-4 w-4 text-muted-foreground" />
                      Panel Admin
                    </Link>
                  </DropdownMenuItem>
                </>
              )}

              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link
                  href="/logout"
                  prefetch={false}
                  className="cursor-pointer text-danger-strong focus:text-danger-strong"
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  Cerrar sesión
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </aside>
    </>
  )
}

"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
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
  Flame,
  Star,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Lock,
  Compass,
} from "lucide-react"
import { getInitials, progressToNextLevel } from "@/lib/utils"
import { BrandMark } from "@/components/ui/brand"
import { NotificationsBell } from "@/components/notifications/notifications-bell"
import { MessagesUnreadBadge } from "@/components/messages/messages-unread-badge"
import { UserSearch } from "@/components/layout/user-search"
import { PLATFORM_NAV, isNavItemActive } from "@/lib/navigation"
import { PLATFORM_TOUR_OPEN_EVENT } from "@/lib/onboarding"

const NAV_TOUR_IDS: Record<string, string> = {
  "/dashboard": "nav-dashboard",
  "/library": "nav-library",
  "/reflexion": "nav-reflexion",
  "/rueda-de-la-vida": "nav-wheel",
  "/quest": "nav-quest",
  "/taberna": "nav-taberna",
  "/messages": "nav-messages",
  "/mentorship": "nav-mentorship",
  "/assistant": "nav-assistant",
  "/profile": "nav-profile",
}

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
  streak: number
  /** false → plan gratuito: las secciones de pago se marcan con candado. */
  hasFullAccess: boolean
}

const SIDEBAR_COLLAPSED_KEY = "sendero:sidebar:collapsed"

export function PlatformSidebar({ user, streak, hasFullAccess }: PlatformSidebarProps) {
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
    } catch { /* SSR safe */ }
    setHydrated(true)
  }, [])

  React.useEffect(() => {
    if (!hydrated) return
    try {
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, isCollapsed ? "1" : "0")
    } catch { /* ignore */ }
  }, [isCollapsed, hydrated])

  // El <main> lee --sidebar-w para su padding: sin esto quedaban 192px de hueco
  // al colapsar el sidebar (el padding estaba fijado a pl-64).
  React.useEffect(() => {
    document.documentElement.style.setProperty(
      "--sidebar-w",
      isCollapsed ? "4rem" : "16rem"
    )
  }, [isCollapsed])

  const progress = progressToNextLevel(liveXp)

  return (
    <>
      {/* ── SIDEBAR (solo escritorio; en móvil manda MobileBottomNav) ──── */}
      <aside
        className={cn(
          "ainara-sidebar fixed inset-y-0 left-0 z-50 hidden flex-col md:flex",
          "bg-sidebar border-r border-sidebar-border",
          "shadow-sm",
          "transition-[width] duration-300 ease-out",
          isCollapsed ? "w-16" : "w-64"
        )}
      >
        {/* ── Logo bar ──────────────────────────────────────── */}
        <div className={cn(
          "flex h-16 items-center border-b border-sidebar-border",
          isCollapsed ? "justify-center px-3" : "justify-between px-4"
        )}>
          <Link
            href="/dashboard"
            className="flex items-center gap-2.5 min-w-0"
          >
            <BrandMark size="sm" />
            {!isCollapsed && (
              <div className="min-w-0">
                <span className="font-display text-xl font-semibold tracking-wide text-foreground leading-none block">
                  Mitra
                </span>
                <span className="text-3xs text-primary tracking-widest uppercase font-medium leading-none">
                  Desde la raíz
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
            {isCollapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
          </Button>
        </div>

        {/* ── Barra de búsqueda premium ──────────────────────── */}
        {!isCollapsed && (
          <div className="pt-4 shrink-0">
            <UserSearch />
          </div>
        )}

        {/* ── User XP stats ─────────────────────────────────── */}
        {!isCollapsed && (
          <div className="border-b border-sidebar-border p-4">
            <div className="mb-3 flex items-center gap-4">
              <div className="flex items-center gap-1.5">
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-secondary">
                  <Flame className="h-3.5 w-3.5 text-primary" />
                </div>
                <span className="text-sm font-semibold text-foreground">{streak}</span>
                <span className="text-xs text-muted-foreground">días</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-secondary">
                  <Star className="h-3.5 w-3.5 text-primary" />
                </div>
                <span className="text-sm font-semibold text-foreground">{liveXp.toLocaleString()}</span>
                <span className="text-xs text-muted-foreground">XP</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="label-luxury">Nivel {liveLevel}</span>
                <span className="text-xs text-muted-foreground font-medium">
                  {Math.round(progress)}%
                </span>
              </div>
              <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full gold-gradient transition-[width] duration-500 ease-out"
                  style={{ width: `${Math.round(progress)}%` }}
                />
              </div>
            </div>
          </div>
        )}

        {isCollapsed && (
          <div className="border-b border-sidebar-border py-3 flex justify-center">
            <div className="relative flex h-8 w-8 items-center justify-center rounded-full bg-secondary border border-border">
              <Star className="h-3.5 w-3.5 text-primary" />
              <svg className="absolute inset-0 h-8 w-8 -rotate-90" viewBox="0 0 32 32">
                <circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" strokeWidth="2" className="text-primary/15" />
                <circle
                  cx="16" cy="16" r="13"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeDasharray={`${2 * Math.PI * 13}`}
                  strokeDashoffset={`${2 * Math.PI * 13 * (1 - progress / 100)}`}
                  strokeLinecap="round"
                  className="text-primary transition-[stroke-dashoffset] duration-500 ease-out"
                />
              </svg>
            </div>
          </div>
        )}

        {/* ── Navigation with animated active pill ─────────────── */}
        <nav aria-label="Navegación principal" className="flex-1 overflow-y-auto overscroll-contain py-3 px-2">
          <div className="space-y-0.5">
            {PLATFORM_NAV.map((item) => {
              const isActive = isNavItemActive(pathname, item.href)
              const isLocked = Boolean(item.requiresMembership) && !hasFullAccess

              return (
                <Link
                  key={item.name}
                  href={item.href}
                  data-tour={NAV_TOUR_IDS[item.href]}
                  className={cn(
                    "relative flex items-center gap-3 rounded-lg px-3 py-2.5",
                    "text-sm font-medium leading-snug",
                    "transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                    isCollapsed && "justify-center px-2",
                    isActive
                      ? "text-sidebar-accent-foreground"
                      : "text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground"
                  )}
                  aria-current={isActive ? "page" : undefined}
                  title={isCollapsed ? item.name : undefined}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "sidebar-nav-highlight pointer-events-none absolute inset-0 rounded-lg bg-sidebar-accent ring-1 ring-primary/15 transition-opacity duration-150 ease-out motion-reduce:transition-none",
                      isActive ? "opacity-100" : "opacity-0"
                    )}
                  />
                  <item.icon
                    className={cn(
                      "h-4.5 w-4.5 shrink-0 relative z-10",
                      isActive ? "text-primary" : "text-muted-foreground"
                    )}
                  />
                  {!isCollapsed && (
                    <span className="relative z-10 flex-1">{item.name}</span>
                  )}
                  {isLocked && !isCollapsed && (
                    <Lock
                      className="relative z-10 h-3.5 w-3.5 shrink-0 text-muted-foreground/70"
                      aria-label="Requiere suscripción"
                    />
                  )}
                  {item.href === "/messages" && !isLocked && (
                    <MessagesUnreadBadge isCollapsed={isCollapsed} />
                  )}
                </Link>
              )
            })}
          </div>
        </nav>

        <div className="gold-divider mx-4 my-0" />

        {/* ── User menu + notif bell ─────────────────────────── */}
        <div className="p-2 pb-3 space-y-1">
          <NotificationsBell userId={user.id} isCollapsed={isCollapsed} />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                className={cn(
                  "w-full h-auto py-2.5 px-3 rounded-lg",
                  "hover:bg-sidebar-accent/60",
                  "justify-start gap-3 text-left",
                  isCollapsed && "justify-center px-2 gap-0"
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
              <DropdownMenuLabel className="text-base font-semibold">
                Mi cuenta
              </DropdownMenuLabel>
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
                  Suscripción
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
                  className="cursor-pointer text-destructive focus:text-destructive"
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  Cerrar sesión
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {!isCollapsed && (
            <div className="pt-2 px-3 text-3xs text-muted-foreground/70 text-center tracking-widest uppercase">
              Mitra · v0.3
            </div>
          )}
        </div>
      </aside>
    </>
  )
}

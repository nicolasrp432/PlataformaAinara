"use client"

import { useRef, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  CirclePlay,
  Compass,
  CreditCard,
  Grid2X2,
  LayoutDashboard,
  LifeBuoy,
  LockKeyhole,
  LogOut,
  Settings,
  UserRound,
} from "lucide-react"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetTrigger,
} from "@/components/ui/sheet"
import { MessagesUnreadBadge } from "@/components/messages/messages-unread-badge"
import { cn, progressToNextLevel } from "@/lib/utils"
import { activePrimary, EXPLORE_GROUPS, isNavItemActive } from "@/lib/navigation"
import { PLATFORM_TOUR_OPEN_EVENT } from "@/lib/onboarding"
import { practiceDaysLabel } from "@/lib/practice-days"
import { useUserStore } from "@/lib/store/user-store"

type Props = {
  user: { level: number; xp: number; role: string }
  hasFullAccess: boolean
  practiceDays: number | null
  mobile?: boolean
  collapsed?: boolean
}

export function ExploreMenu({ user, hasFullAccess, practiceDays, mobile, collapsed }: Props) {
  const [open, setOpen] = useState(false)
  const tour = useRef(false)
  const path = usePathname()
  const active = !activePrimary(path)
  const { state } = useUserStore()
  const xp = state.xp || user.xp
  const close = () => setOpen(false)
  const account = [
    { href: "/profile", name: "Mi perfil", icon: UserRound },
    { href: "/profile/settings", name: "Configuración", icon: Settings },
    { href: "/billing", name: "Acceso y pagos", icon: CreditCard },
    { href: "/como-funciona", name: "De dónde sale todo", icon: CirclePlay },
    { href: "/ayuda", name: "Ayuda", icon: LifeBuoy },
    ...(user.role === "admin"
      ? [{ href: "/admin", name: "Panel Admin", icon: LayoutDashboard }]
      : []),
  ]
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          type="button"
          aria-label="Explorar"
          title={collapsed ? "Explorar" : undefined}
          data-tour={mobile ? "mobile-nav-more" : "nav-more"}
          className={cn(
            "mitra-destination",
            mobile && "mitra-dock-item",
            collapsed && "justify-center",
            active && "mitra-current",
          )}
        >
          <Grid2X2 aria-hidden size={20} strokeWidth={1.8} />
          {!collapsed && <span>Explorar</span>}
        </button>
      </SheetTrigger>
      <SheetContent
        side={mobile ? "bottom" : "left"}
        className={
          mobile ? "max-h-[91dvh] rounded-t-2xl border-none" : "w-full max-w-[30rem] border-none"
        }
        contentClassName="gap-0 px-4 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-6"
        onCloseAutoFocus={(event) => {
          if (tour.current) {
            event.preventDefault()
            tour.current = false
            window.dispatchEvent(new CustomEvent(PLATFORM_TOUR_OPEN_EVENT))
          }
        }}
      >
        <SheetHeader className="text-left">
          <SheetTitle className="font-display text-2xl font-medium">Explorar</SheetTitle>
          <SheetDescription className="sr-only">
            Herramientas, comunidad y opciones de cuenta
          </SheetDescription>
        </SheetHeader>
        {mobile && (
          <div className="mt-3 rounded-lg bg-secondary px-4 py-3 text-xs">
            <div className="flex flex-wrap justify-between gap-2">
              <strong>Nivel {state.level || user.level}</strong>
              <span>
                {xp.toLocaleString("es-ES")} XP{practiceDays !== null && ` · ${practiceDaysLabel(practiceDays)} este mes`}
              </span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white">
              <div
                className="gold-gradient h-full rounded-full"
                style={{ width: progressToNextLevel(xp) + "%" }}
              />
            </div>
          </div>
        )}
        <nav aria-label="Explorar Mitra">
          {EXPLORE_GROUPS.map((group) => (
            <section key={group.title} className="mt-5">
              <h3 className="mb-2 text-sm font-semibold">{group.title}</h3>
              <div className="grid grid-cols-2 gap-1.5">
                {group.items.map(({ href, icon: Icon, name, requiresMembership }) => {
                  const current = isNavItemActive(path, href)
                  return (
                    <Link
                      key={href}
                      href={href}
                      prefetch={false}
                      onClick={close}
                      aria-current={current ? "page" : undefined}
                      className={cn(
                        "relative flex min-h-14 items-center gap-1.5 rounded-md p-1.5 text-xs [overflow-wrap:anywhere] min-[360px]:gap-2 min-[360px]:p-2 font-semibold leading-snug transition-colors hover:bg-muted sm:text-sm",
                        current ? "bg-secondary ring-1 ring-ring" : "bg-[#faf9f6]",
                      )}
                    >
                      <span
                        className={cn(
                          "grid size-7 min-[360px]:size-8 shrink-0 place-items-center rounded-full",
                          group.tone,
                        )}
                      >
                        <Icon aria-hidden size={17} />
                      </span>
                      {name}
                      {requiresMembership && !hasFullAccess && (
                        <>
                          <LockKeyhole className="ml-auto size-3.5 shrink-0" aria-hidden />
                          <span className="sr-only">Requiere acceso completo</span>
                        </>
                      )}
                      {href === "/messages" && <MessagesUnreadBadge isCollapsed />}
                    </Link>
                  )
                })}
              </div>
            </section>
          ))}
          <section className="mt-5 border-t border-border/20 pt-4">
            <h3 className="mb-1 text-sm font-semibold">Mi cuenta</h3>
            <div className="grid grid-cols-2 gap-x-2">
              {account.map(({ href, name, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  prefetch={false}
                  onClick={close}
                  className="flex min-h-11 items-center gap-2 rounded-sm p-1 text-xs font-medium hover:bg-secondary sm:text-sm"
                >
                  <Icon aria-hidden className="size-4 shrink-0" />
                  {name}
                </Link>
              ))}
              <button
                type="button"
                className="flex min-h-11 items-center gap-2 rounded-sm p-1 text-left text-xs font-medium hover:bg-secondary sm:text-sm"
                onClick={() => {
                  tour.current = true
                  close()
                }}
              >
                <Compass aria-hidden className="size-4 shrink-0" />
                Guía de la plataforma
              </button>
              <Link
                href="/logout"
                onClick={close}
                prefetch={false}
                className="flex min-h-11 items-center gap-2 rounded-sm p-1 text-xs font-medium text-danger-strong hover:bg-danger-soft sm:text-sm"
              >
                <LogOut size={16} aria-hidden />
                Cerrar sesión
              </Link>
            </div>
          </section>
        </nav>
      </SheetContent>
    </Sheet>
  )
}

"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { PRIMARY_NAV, activePrimary, isImmersiveRoute } from "@/lib/navigation"
import { MobileTopBar } from "./mobile-top-bar"
import { ExploreMenu } from "./explore-menu"

interface MobileBottomNavProps {
  hasFullAccess: boolean
  user: {
    id: string
    full_name: string
    avatarUrl?: string | null
    role: string
    level: number
    xp: number
  }
  practiceDays: number | null
}

export function MobileBottomNav(props: MobileBottomNavProps) {
  const pathname = usePathname()
  if (isImmersiveRoute(pathname)) return null
  const active = activePrimary(pathname)

  return (
    <>
      <MobileTopBar user={props.user} />
      <nav
        className="mitra-dock pointer-events-none fixed inset-x-0 bottom-0 z-40 md:hidden"
        aria-label="Navegación principal"
      >
        <div className="pointer-events-auto mx-auto grid max-w-md grid-cols-5 items-center rounded-[1.65rem] bg-card/90 p-1.5 shadow-[0_8px_32px_#2420181a] ring-1 ring-black/5 backdrop-blur-xl">
          {PRIMARY_NAV.map(({ href, icon: Icon, name, shortName }) => (
            <Link
              key={href}
              href={href}
              data-tour={"mobile-nav-" + href.slice(1)}
              aria-current={active === href ? "page" : undefined}
              className={cn(
                "mitra-destination mitra-dock-item",
                active === href && "mitra-current",
              )}
            >
              <Icon size={20} strokeWidth={1.8} aria-hidden />
              <span>{shortName ?? name}</span>
            </Link>
          ))}
          <ExploreMenu mobile {...props} />
        </div>
      </nav>
    </>
  )
}

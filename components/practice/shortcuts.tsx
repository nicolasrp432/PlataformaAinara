import Link from "next/link"
import type { LucideIcon } from "lucide-react"

type Shortcut = {
  href: string
  label: string
  icon: LucideIcon
  short?: string
}

/** One row of up to four local destinations. Keep the full label for assistive technology. */
export function PracticeShortcuts({ name, items }: { name: string; items: Shortcut[] }) {
  return (
    <nav
      aria-label={name}
      className="grid grid-flow-col auto-cols-fr gap-1 rounded-[22px] bg-white/85 p-1.5 text-[#193f38] ring-1 ring-[#193f38]/[.07]"
    >
      {items.map(({ href, label, icon: Icon, short }) => (
        <Link
          key={href}
          prefetch={false}
          href={href}
          aria-label={label}
          className="flex min-h-11 min-w-0 flex-col items-center justify-center gap-1 rounded-[17px] py-2 text-center text-xs font-semibold transition-colors hover:bg-[#e6f2e9] focus-visible:bg-[#e6f2e9] lg:flex-row lg:gap-2 lg:text-sm"
        >
          <Icon aria-hidden size={18} strokeWidth={1.75} className="shrink-0" />
          {short ? (
            <>
              <span className="lg:hidden">{short}</span>
              <span className="hidden lg:inline">{label}</span>
            </>
          ) : (
            label
          )}
        </Link>
      ))}
    </nav>
  )
}

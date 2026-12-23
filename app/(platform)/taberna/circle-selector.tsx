"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import Link from "next/link"
import { Bookmark, BookmarkCheck, Ear, Hourglass, Leaf, Sun, UsersRound } from "lucide-react"
import { Button } from "@/components/ui/button"
import { circlePrompts, circleURL } from "@/lib/community"
import { skills, skillKeys, type Skill } from "@/lib/practice"
import { cn } from "@/lib/utils"
import { readFollowedCircles, setCircleFollow } from "./actions"

const icons = { tiempo: Hourglass, pausa: Leaf, apoyo: Ear, celebrar: Sun }

export function CircleSelector({ skill, owner, initialFollows, onNavigate }: {
  skill?: Skill
  onNavigate: (event: React.MouseEvent<HTMLAnchorElement>) => void
  owner: string
  initialFollows: Skill[] | null
}) {
  const [following, setFollowing] = useState(initialFollows)
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState("")
  const followed = skill && following?.includes(skill)
  const options = [...skillKeys].sort((a, b) => Number(!!following?.includes(b)) - Number(!!following?.includes(a)))

  // En móvil la fila se desliza: el círculo activo siempre debe quedar a la vista.
  const row = useRef<HTMLElement>(null)
  useEffect(() => {
    const active = row.current?.querySelector<HTMLElement>('[aria-current="page"]')
    if (row.current && active) row.current.scrollLeft = active.offsetLeft - row.current.offsetLeft - 16
  }, [skill])

  function changeFollow() {
    if (pending) return
    setError("")
    startTransition(async () => {
      try {
        if (!following) {
          const result = await readFollowedCircles()
          if (result.skills) setFollowing(result.skills)
          else setError(result.error)
        } else if (skill) {
          const result = await setCircleFollow({ owner, skill, follow: !followed })
          if (result.error) setError(result.error)
          else setFollowing(result.following ? [...following, skill] : following.filter(key => key !== skill))
        }
      } catch {
        setError("No pudimos confirmar el cambio. Inténtalo otra vez.")
      }
    })
  }

  const linkClass = (active: boolean) => cn(
    "inline-flex min-h-11 shrink-0 items-center justify-start gap-1.5 rounded-full border border-transparent px-3 py-2 text-sm font-semibold leading-snug whitespace-nowrap transition-colors",
    active ? "bg-forest text-white" : "bg-card text-forest hover:bg-forest-soft lg:bg-transparent"
  )
  return (
    <section className="min-w-0 space-y-3">
      <nav ref={row} aria-label="Círculos por habilidad" className="flex gap-2 overflow-x-auto scrollbar-hide sm:flex-wrap lg:flex-col lg:gap-1">
        <Link prefetch={false} onClick={skill ? onNavigate : undefined} href={circleURL()} aria-current={!skill ? "page" : undefined} className={linkClass(!skill)}>
          <UsersRound aria-hidden className="size-4 shrink-0" />Toda la comunidad
        </Link>
        {options.map(key => {
          const Icon = icons[key]
          const saved = following?.includes(key)
          return (
            <Link key={key} prefetch={false} onClick={key !== skill ? onNavigate : undefined} href={circleURL(key)} aria-current={key === skill ? "page" : undefined} className={linkClass(key === skill)}
              title={saved ? "Sigues este círculo" : undefined}>
              <Icon aria-hidden className="size-4 shrink-0" />{skills[key].theme}
              {saved && <BookmarkCheck aria-hidden className="size-4 shrink-0" />}
            </Link>
          )
        })}
      </nav>
      {skill ? (
        <div className="space-y-2 rounded-2xl bg-[#eee9f9] p-4 text-forest sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-medium">{skills[skill].theme}</h2>
            {following && <Button onClick={changeFollow} disabled={pending} className="min-h-11 rounded-full bg-forest text-white transition-colors hover:bg-forest-muted">
              {followed ? <BookmarkCheck aria-hidden /> : <Bookmark aria-hidden />}
              {pending ? "Guardando…" : followed ? "Dejar de seguir" : "Seguir círculo"}
            </Button>}
          </div>
          <p className="text-base">{circlePrompts[skill].question}</p>
          <a href={circleURL(skill) + "&experiencia=1"} onClick={onNavigate}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#f6d25c] px-4 py-2 text-sm font-semibold hover:bg-[#f6d25c]">
            <UsersRound aria-hidden className="size-4 shrink-0" />Práctica de la semana
          </a>
          <p className="text-sm leading-relaxed">Toda la comunidad con acceso puede leer y responder. Los círculos que sigues aparecen primero.</p>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Sigue un círculo para tenerlo siempre a mano.</p>
      )}
      {!following && <p className="text-sm text-muted-foreground">No pudimos consultar los círculos que sigues.{" "}
        <Button variant="link" disabled={pending} onClick={changeFollow}>Reintentar</Button>
      </p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </section>
  )
}

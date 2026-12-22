"use client"

import { useState, type ReactNode } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { LoaderCircle } from "lucide-react"
import { toast } from "sonner"

type Props = {
  course: { id: string; slug: string; isEnrolled: boolean }
  lessonId: string
  className: string
  children: ReactNode
}

/** La inscripción guarda el progreso. La autorización se comprueba en el visor. */
export function OpenLesson({ course, lessonId, className, children }: Props) {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const href = `/learn/${course.slug}/${lessonId}`
  if (course.isEnrolled) {
    return (
      <Link href={href} className={className} prefetch={false}>
        {children}
      </Link>
    )
  }

  async function begin() {
    if (pending) return
    setPending(true)
    try {
      const result = await fetch("/api/enroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ formationId: course.id, slug: course.slug }),
      })
      if (result.status === 401) {
        router.push(`/login?redirect=${encodeURIComponent(href)}`)
        return
      }
      if (!result.ok) throw new Error()
      router.push(href)
    } catch {
      toast.error("No se pudo abrir la clase. Vuelve a intentarlo.")
      setPending(false)
    }
  }

  return (
    <button className={className} type="button" disabled={pending} aria-busy={pending} onClick={begin}>
      {pending ? (
        <>
          <LoaderCircle className="size-4 animate-spin" aria-hidden /> Abriendo clase…
        </>
      ) : (
        children
      )}
    </button>
  )
}

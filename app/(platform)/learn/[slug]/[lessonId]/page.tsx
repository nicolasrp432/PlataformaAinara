import { notFound, redirect } from "next/navigation"
import { getAuthUser, getPublishedCourses, getLessonPageData } from "@/lib/data-access"
import { LessonViewer } from "./lesson-viewer"
import { LockedLesson } from "@/components/access/locked-lesson"

interface PageProps {
  params: Promise<{ slug: string; lessonId: string }>
}

export async function generateMetadata({ params }: PageProps) {
  const { slug, lessonId } = await params
  const course = (await getPublishedCourses()).find(item => item.slug === slug)
  const lesson = course?.modules.flatMap(module => module.lessons).find(item => item.id === lessonId)
  return { title: lesson?.title ?? "Clase" }
}

export default async function LessonViewerPage({ params }: PageProps) {
  const { slug, lessonId } = await params

  // Reutiliza getAuthUser cacheado del layout
  const user = await getAuthUser()
  
  if (!user) {
    redirect(`/login?redirect=${encodeURIComponent(`/learn/${slug}/${lessonId}`)}`)
  }
  
  // Función centralizada: enrollment + progress + comments en paralelo
  const data = await getLessonPageData(slug, lessonId, user.id)
  
  if (!data) {
    notFound()
  }
  
  // Lección de pago sin suscripción: en vez de rebotar en silencio al temario,
  // se muestra el muro nombrando la lección concreta que hay detrás.
  if ("locked" in data) {
    return (
      <LockedLesson
        formationSlug={data.formationSlug}
        formationTitle={data.formationTitle}
        lessonTitle={data.lessonTitle}
      />
    )
  }

  return <LessonViewer key={lessonId} data={data} currentUserId={user.id} />
}

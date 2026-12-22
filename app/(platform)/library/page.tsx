import { redirect } from "next/navigation"
import { getAuthUser, getLibraryFormations, getAccessTier } from "@/lib/data-access"
import { hasFullAccess } from "@/lib/access"
import { LibraryContent } from "./library-content"

export const metadata = {
  title: "Academia",
  description: "Elige una habilidad para practicar hoy o continúa con tus cursos de Mitra.",
}

export default async function LibraryPage() {
  const user = await getAuthUser()

  if (!user) redirect("/login")

  const [formations, tier] = await Promise.all([getLibraryFormations(user.id), getAccessTier(user.id)])

  return <LibraryContent formations={formations} hasFullAccess={hasFullAccess(tier)} />
}

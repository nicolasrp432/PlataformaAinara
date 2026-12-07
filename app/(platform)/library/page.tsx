import { redirect } from "next/navigation"
import { getAuthUser, getLibraryFormations, getAccessTier } from "@/lib/data-access"
import { hasFullAccess } from "@/lib/access"
import { LibraryContent } from "./library-content"

export const metadata = {
  title: "Biblioteca",
  description: "Explora nuestras formaciones y comienza tu viaje de transformación",
}

export default async function LibraryPage() {
  const user = await getAuthUser()

  if (!user) redirect("/login")

  // El catálogo se navega entero también sin suscripción: el candado va por
  // lección, no en la puerta. Un usuario que no puede ni ver qué hay dentro
  // no tiene ningún motivo para suscribirse.
  const [formations, tier] = await Promise.all([
    getLibraryFormations(user.id),
    getAccessTier(user.id),
  ])

  return (
    <LibraryContent
      formations={formations}
      isLoggedIn
      hasFullAccess={hasFullAccess(tier)}
    />
  )
}

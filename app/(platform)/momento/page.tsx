import Link from "next/link"
import { ArrowLeft, LifeBuoy } from "lucide-react"
import { requireUser } from "@/lib/guards"
import { WhyVideo } from "@/components/video/why-video"
import { MomentFlow } from "@/components/emotional/moment-flow"

export const metadata = { title: "Registrar un momento" }
export default async function MomentPage({
  searchParams,
}: {
  searchParams: Promise<{ paso?: string; modo?: string }>
}) {
  const [user, params] = await Promise.all([requireUser("/momento"), searchParams])
  const quick = params.modo === "rapido"
  return (
    <div className="mx-auto max-w-xl space-y-4 text-forest">
      <div className="flex items-center justify-between gap-2 text-sm font-semibold">
        <Link className="flex min-h-11 items-center gap-2 hover:underline" href="/reflexion">
          <ArrowLeft size={17} aria-hidden /> Diario
        </Link>
        <Link className="flex min-h-11 items-center gap-2 hover:underline" href="/ayuda">
          <LifeBuoy size={17} aria-hidden /> Necesito ayuda
        </Link>
      </div>
      <h1 className="font-display text-3xl text-forest sm:text-4xl">
        {quick ? "Registro rápido" : "Un momento para ti"}
      </h1>
      <MomentFlow
        key={user.id + String(quick) + params.paso}
        owner={user.id}
        body={!quick && params.paso === "cuerpo"}
        quick={quick}
      />
      <WhyVideo id="momentos" className="mx-auto flex" />
    </div>
  )
}

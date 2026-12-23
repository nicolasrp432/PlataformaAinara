import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AdminHeader } from "@/components/admin/page-header";
import {
  AdminStats,
  NewPeople,
  PendingWork,
  RecentUsers,
  RecentFormations,
  SectionSkeleton,
  StatsSkeleton,
} from "./overview-sections";

export const metadata: Metadata = {
  title: "Administración",
  description: "Contenido, personas y actividad de Mitra.",
};

const more = "inline-flex min-h-11 shrink-0 items-center gap-1.5 text-sm font-semibold text-forest underline-offset-4 hover:underline";

export default function AdminDashboardPage() {
  return (
    <div className="space-y-5 sm:space-y-6">
      <AdminHeader
        tour="admin-header"
        title="Resumen"
        description="Lo que espera tu respuesta y cómo va la plataforma."
        actions={
          <Button asChild className="min-h-11 rounded-full px-5">
            <Link href="/admin/content/formations/new"><Plus size={16} aria-hidden /> Nueva formación</Link>
          </Button>
        }
      />
      <div className="grid gap-5 sm:gap-6 lg:grid-cols-[1fr_1.35fr]">
        <section data-tour="admin-daily-actions" className="ainara-panel min-w-0">
          <Suspense fallback={<SectionSkeleton />}><PendingWork /></Suspense>
        </section>
        <section className="ainara-panel min-w-0">
          <Suspense fallback={<SectionSkeleton />}><NewPeople /></Suspense>
        </section>
      </div>
      <Suspense fallback={<StatsSkeleton />}><AdminStats /></Suspense>
      <div className="grid gap-5 sm:gap-6 lg:grid-cols-2">
        <section data-tour="admin-recent-users" className="ainara-panel min-w-0">
          <div className="mb-2 flex items-baseline justify-between gap-4">
            <h2 className="font-display text-2xl font-medium text-forest">Últimas cuentas</h2>
            <Link href="/admin/users" className={more}>Ver usuarios <ArrowRight size={15} aria-hidden /></Link>
          </div>
          <Suspense fallback={<SectionSkeleton />}><RecentUsers /></Suspense>
        </section>
        <section data-tour="admin-recent-formations" className="ainara-panel min-w-0">
          <div className="mb-2 flex items-baseline justify-between gap-4">
            <h2 className="font-display text-2xl font-medium text-forest">Contenido reciente</h2>
            <Link href="/admin/content/formations" className={more}>Ver formaciones <ArrowRight size={15} aria-hidden /></Link>
          </div>
          <Suspense fallback={<SectionSkeleton />}><RecentFormations /></Suspense>
        </section>
      </div>
    </div>
  );
}

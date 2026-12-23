import { Suspense } from "react";
import { requireAdmin } from "@/lib/guards";
import {
  rankFormations,
  type FormationEnrollmentCount,
} from "@/lib/admin-analytics";
import { SectionSkeleton } from "../overview-sections";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { AdminHeader } from "@/components/admin/page-header";
import { CompletionMeter, Facts, RankBars, ShareBar, WeeksChart } from "@/components/admin/charts";
import { weekWindows } from "@/lib/admin-weeks";

export const metadata: Metadata = {
  title: "Analíticas — Administración",
};

export const dynamic = "force-dynamic";

async function getFormationRanking(
  supabase: Awaited<ReturnType<typeof createClient>>,
) {
  // Aggregate counts in Postgres; transfer one row per formation, not enrollment.
  // Page through the full catalog so the ranking never samples the first 100 rows.
  const rows: FormationEnrollmentCount[] = [];
  for (let from = 0; ; from += 500) {
    const { data, error } = await supabase
      .from("formations")
      .select("id,title,is_published,enrollments(count)")
      .order("id")
      .range(from, from + 499);
    if (error) throw new Error("No se pudo cargar el ranking de formaciones.");
    rows.push(...((data ?? []) as FormationEnrollmentCount[]));
    if (!data || data.length < 500) break;
  }
  return rankFormations(rows);
}

async function getAnalytics() {
  await requireAdmin();
  const supabase = await createClient();
  const windows = weekWindows(new Date());
  const [counts, topFormations, recent, signups, finished] = await Promise.all([
    Promise.all([
      supabase.from("profiles").select("id", { count: "exact", head: true }),
      supabase
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("access_status", "approved"),
      supabase
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("access_status", "pending"),
      supabase
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("access_status", "suspended"),
      supabase.from("formations").select("id", { count: "exact", head: true }),
      supabase
        .from("formations")
        .select("id", { count: "exact", head: true })
        .eq("is_published", true),
      supabase.from("lessons").select("id", { count: "exact", head: true }),
      supabase.from("enrollments").select("id", { count: "exact", head: true }),
      supabase.from("enrollments").select("id", { count: "exact", head: true }).eq("status", "completed"),
      supabase
        .from("user_progress")
        .select("id", { count: "exact", head: true })
        .eq("is_completed", true),
      supabase
        .from("user_progress")
        .select("id", { count: "exact", head: true }),
    ]),
    getFormationRanking(supabase),
    supabase
      .from("enrollments")
      .select("enrolled_at,formations(title)")
      .order("enrolled_at", { ascending: false })
      .limit(6),
    Promise.all(windows.map(({ from, to }) =>
      supabase.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", from).lt("created_at", to),
    )),
    Promise.all(windows.map(({ from, to }) =>
      supabase.from("user_progress").select("id", { count: "exact", head: true })
        .eq("is_completed", true).gte("completed_at", from).lt("completed_at", to),
    )),
  ]);
  if ([...counts, ...signups, ...finished].some((result) => result.error) || recent.error)
    throw new Error("No se pudieron cargar las analíticas.");
  const [
    totalUsers,
    approvedUsers,
    pendingUsers,
    suspendedUsers,
    totalFormations,
    publishedFormations,
    totalLessons,
    totalEnrollments,
    completedEnrollments,
    completedLessons,
    recordedLessons,
  ] = counts.map((result) => result.count ?? 0);
  const perWeek = (results: { count: number | null }[]) =>
    windows.map((week, index) => ({ label: week.label, value: results[index].count ?? 0 }));
  return {
    signups: perWeek(signups),
    finished: perWeek(finished),
    users: {
      total: totalUsers,
      approved: approvedUsers,
      pending: pendingUsers,
      suspended: suspendedUsers,
    },
    content: {
      formations: totalFormations,
      published: publishedFormations,
      lessons: totalLessons,
    },
    engagement: {
      enrollments: totalEnrollments,
      completedEnrollments,
      recordedLessons,
      completedLessons,
    },
    topFormations,
    recentEnrollments: (recent.data ?? []).map((entry) => {
      const formation = Array.isArray(entry.formations)
        ? entry.formations[0]
        : entry.formations;
      return {
        date: entry.enrolled_at,
        formationTitle: formation?.title ?? "Sin título",
      };
    }),
  };
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("es-ES", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

async function AnalyticsContent() {
  const data = await getAnalytics();
  const { users, content, engagement } = data;
  const other = Math.max(0, users.total - users.approved - users.pending - users.suspended);
  const title = "font-display text-2xl font-medium text-forest";

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="grid gap-5 sm:gap-6 lg:grid-cols-2">
        <section className="ainara-panel min-w-0"><WeeksChart title="Personas nuevas" unit={["persona", "personas"]} weeks={data.signups} /></section>
        <section className="ainara-panel min-w-0"><WeeksChart title="Clases completadas" unit={["clase", "clases"]} weeks={data.finished} /></section>
      </div>

      <div className="grid gap-5 sm:gap-6 lg:grid-cols-2">
        <section className="ainara-panel min-w-0">
          <h2 className={title}>Estado de las cuentas</h2>
          <p className="mb-5 mt-1 text-muted-foreground">{users.total.toLocaleString("es-ES")} en total. Abre un grupo para ver quién lo forma.</p>
          <ShareBar
            parts={[
              { label: "Con suscripción activa", value: users.approved, color: "#5FA777", href: "/admin/users?status=approved" },
              { label: "Sin suscripción activa", value: users.pending, color: "#E0A92E", href: "/admin/users?status=pending" },
              { label: "Suspendidas", value: users.suspended, color: "#C4695B", href: "/admin/users?status=suspended" },
              ...(other ? [{ label: "Otros estados", value: other, color: "#A79F8E" }] : []),
            ]}
          />
        </section>
        <section className="ainara-panel min-w-0">
          <h2 className={title}>Hasta dónde llegan</h2>
          <p className="mb-6 mt-1 text-muted-foreground">Desde el principio de la plataforma.</p>
          <div className="space-y-7">
            <CompletionMeter
              label="Cursos terminados"
              value={engagement.completedEnrollments}
              total={engagement.enrollments}
              detail={engagement.enrollments ? `${engagement.completedEnrollments} de ${engagement.enrollments} inscripciones llegaron al final.` : "Todavía no hay inscripciones."}
            />
            <CompletionMeter
              label="Clases terminadas entre las empezadas"
              value={engagement.completedLessons}
              total={engagement.recordedLessons}
              detail={engagement.recordedLessons ? `${engagement.completedLessons} de ${engagement.recordedLessons} clases empezadas.` : "Todavía no hay actividad."}
            />
          </div>
        </section>
      </div>

      <div className="grid gap-5 sm:gap-6 lg:grid-cols-2">
        <section className="ainara-panel min-w-0">
          <h2 className={title}>Formaciones con más inscripciones</h2>
          {data.topFormations.length === 0 ? (
            <p className="mt-3 text-muted-foreground">Aún no hay inscripciones.</p>
          ) : (
            <div className="mt-3">
              <RankBars
                rows={data.topFormations.map((f) => ({
                  id: f.id,
                  value: f.count,
                  href: `/admin/content/formations/${f.id}`,
                  label: <>{f.title}{!f.published && <span className="text-sm font-normal text-muted-foreground"> · Borrador</span>}</>,
                }))}
              />
            </div>
          )}
        </section>
        <section className="ainara-panel min-w-0">
          <h2 className={title}>Últimas inscripciones</h2>
          {data.recentEnrollments.length === 0 ? (
            <p className="mt-3 text-muted-foreground">Aún no hay inscripciones.</p>
          ) : (
            <ul className="mt-1 divide-y divide-hairline text-forest">
              {data.recentEnrollments.map((e, i) => (
                <li key={i} className="flex min-h-12 items-center justify-between gap-4 py-2">
                  <span className="min-w-0">{e.formationTitle}</span>
                  <span className="shrink-0 text-sm text-muted-foreground">{formatDate(e.date)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="ainara-panel" aria-label="Catálogo">
        <Facts
          items={[
            { label: "Formaciones publicadas", value: content.published },
            { label: "En borrador", value: content.formations - content.published },
            { label: "Clases creadas", value: content.lessons },
            { label: "Inscripciones", value: engagement.enrollments },
          ]}
        />
      </section>
    </div>
  );
}

export default function AdminAnalyticsPage() {
  return (
    <div className="space-y-5 sm:space-y-6">
      <AdminHeader title="Analíticas" description="Quién llega, qué estudia y hasta dónde." />
      <Suspense fallback={<div className="ainara-panel"><SectionSkeleton rows={6} /></div>}>
        <AnalyticsContent />
      </Suspense>
    </div>
  );
}

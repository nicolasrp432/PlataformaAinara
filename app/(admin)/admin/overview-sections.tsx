import Link from "next/link";
import Image from "next/image";
import { ArrowRight, CalendarDays, Flag, UserMinus, Video } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Facts, WeeksChart } from "@/components/admin/charts";
import { MediaImage } from "@/components/media/media-image";
import { weekWindows } from "@/lib/admin-weeks";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/guards";
import { Badge } from "@/components/ui/badge";
import { getInitials } from "@/lib/utils";

export function SectionSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div aria-hidden="true" className="space-y-4">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="h-12 rounded-lg shimmer" />
      ))}
    </div>
  );
}
export function StatsSkeleton() {
  return (
    <div className="ainara-panel grid grid-cols-2 gap-6 lg:grid-cols-4" aria-hidden="true">
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="space-y-2">
          <div className="h-9 w-20 rounded shimmer" />
          <div className="h-4 w-24 rounded shimmer" />
        </div>
      ))}
    </div>
  );
}

/** Todo lo que espera una decisión del equipo, con acceso directo a su pantalla. */
export async function PendingWork() {
  await requireAdmin();
  const supabase = await createClient();
  const head = { count: "exact", head: true } as const;
  const [reports, testimonials, requests, deletions] = await Promise.all([
    supabase.from("reflection_reports").select("reflection_id", head).is("resolved_at", null),
    supabase.from("community_testimonials").select("id", head).is("deleted_at", null).eq("status", "pending_review"),
    supabase.from("mentorship_requests").select("id", head).eq("status", "pending"),
    supabase.from("deletion_requests").select("id", head).eq("status", "pending"),
  ]);
  const items = [
    { label: ["aviso de Círculos por revisar", "avisos de Círculos por revisar"], href: "/admin/comments", icon: Flag, result: reports },
    { label: ["solicitud de mentoría sin responder", "solicitudes de mentoría sin responder"], href: "/admin/mentorship?tab=requests", icon: CalendarDays, result: requests },
    { label: ["testimonio por aprobar", "testimonios por aprobar"], href: "/admin/testimonials", icon: Video, result: testimonials },
    { label: ["solicitud de baja por tramitar", "solicitudes de baja por tramitar"], href: "/admin/users", icon: UserMinus, result: deletions },
  ];
  const open = items.filter(({ result }) => !result.error && (result.count ?? 0) > 0);
  const failed = items.some(({ result }) => result.error);
  return (
    <>
      <h2 className="font-display text-2xl font-medium text-forest">Pendiente de ti</h2>
      {open.length > 0 ? (
        <ul className="-mx-2 mt-3">
          {open.map(({ label, href, icon: Icon, result }) => (
            <li key={href}>
              <Link href={href} className="flex min-h-16 items-center gap-3 rounded-lg px-2 py-2 text-forest transition-colors hover:bg-secondary">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#FFF6DF] text-primary-strong"><Icon size={18} aria-hidden /></span>
                <span className="min-w-0 flex-1 leading-snug">
                  <strong className="font-display text-xl font-medium tabular-nums">{result.count}</strong>{" "}
                  {result.count === 1 ? label[0] : label[1]}
                </span>
                <ArrowRight size={16} aria-hidden className="shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      ) : !failed && (
        <div className="flex flex-col items-center py-4 text-center">
          <Image unoptimized src="/mitra/0.webp" width={120} height={120} alt="" className="mix-blend-multiply" />
          <p className="mt-2 font-semibold text-forest">Todo al día</p>
          <p className="text-muted-foreground">No hay nada esperando respuesta.</p>
        </div>
      )}
      {failed && <p role="alert" className="mt-3 text-sm text-muted-foreground">Falta alguna cifra: no se pudieron comprobar todas las bandejas.</p>}
    </>
  );
}

export async function NewPeople() {
  await requireAdmin();
  const supabase = await createClient();
  const windows = weekWindows(new Date());
  const counts = await Promise.all(windows.map(({ from, to }) =>
    supabase.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", from).lt("created_at", to),
  ));
  if (counts.some((result) => result.error))
    return <p role="alert" className="text-muted-foreground">No se pudieron cargar las altas.</p>;
  return (
    <WeeksChart
      title="Personas nuevas"
      unit={["persona", "personas"]}
      weeks={windows.map((week, index) => ({ label: week.label, value: counts[index].count ?? 0 }))}
    />
  );
}

export async function AdminStats() {
  await requireAdmin();
  const supabase = await createClient();
  // Independent counts run together; no six-request waterfall.
  const results = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }),
    supabase.from("enrollments").select("id", { count: "exact", head: true }),
    supabase.from("formations").select("id", { count: "exact", head: true }),
    supabase
      .from("formations")
      .select("id", { count: "exact", head: true })
      .eq("is_published", true),
    supabase.from("lessons").select("id", { count: "exact", head: true }),
    supabase
      .from("user_progress")
      .select("id", { count: "exact", head: true })
      .eq("is_completed", true),
  ]);
  if (results.some((result) => result.error))
    return (
      <p role="alert" className="ainara-panel text-muted-foreground">
        No se pudieron cargar las cifras del panel. Vuelve a intentarlo.
      </p>
    );
  const [users, enrollments, formations, published, lessons, completed] =
    results;
  return (
    <section className="ainara-panel" aria-label="Cifras de la plataforma">
      <Facts
        tour="admin-stats"
        items={[
          { label: "Usuarios", value: users.count ?? 0, detail: "Cuentas registradas" },
          { label: "Inscripciones", value: enrollments.count ?? 0, detail: "En todas las formaciones" },
          { label: "Formaciones", value: published.count ?? 0, detail: `Publicadas, de ${formations.count ?? 0} creadas` },
          { label: "Clases completadas", value: completed.count ?? 0, detail: `Entre ${lessons.count ?? 0} clases creadas` },
        ]}
      />
    </section>
  );
}
function dateLabel(date: string) {
  return new Date(date).toLocaleDateString("es-ES", {
    day: "numeric",
    month: "short",
  });
}
export async function RecentUsers() {
  await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id,full_name,avatar_url,role,created_at")
    .order("created_at", { ascending: false })
    .limit(5);
  if (error)
    return (
      <p role="alert" className="text-sm text-muted-foreground">
        No se pudo cargar la actividad de usuarios.
      </p>
    );
  if (!data?.length)
    return (
      <p className="py-6 text-sm text-muted-foreground">
        Todavía no hay cuentas registradas.
      </p>
    );
  return (
    <div>
      {data.map((user) => (
        <Link href="/admin/users" key={user.id} className="admin-row">
          <span className="flex min-w-0 items-center gap-3">
            <Avatar className="size-10 shrink-0">
              <AvatarImage alt="" src={user.avatar_url ?? undefined} />
              <AvatarFallback className="bg-forest-soft text-sm font-semibold text-forest">{getInitials(user.full_name || "Usuario")}</AvatarFallback>
            </Avatar>
            <span className="min-w-0">
              <strong className="block truncate font-semibold text-forest">
                {user.full_name || "Sin nombre"}
              </strong>
              <span className="text-sm text-muted-foreground">
                {user.role === "admin"
                  ? "Administración"
                  : user.role === "mentor"
                    ? "Mentor"
                    : "Estudiante"}
              </span>
            </span>
          </span>
          <span className="shrink-0 text-sm text-muted-foreground">
            {dateLabel(user.created_at)}
          </span>
        </Link>
      ))}
    </div>
  );
}
export async function RecentFormations() {
  await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("formations")
    .select("id,title,slug,thumbnail_url,is_published")
    .order("updated_at", { ascending: false })
    .limit(5);
  if (error)
    return (
      <p role="alert" className="text-sm text-muted-foreground">
        No se pudo cargar el contenido reciente.
      </p>
    );
  if (!data?.length)
    return (
      <p className="py-6 text-sm text-muted-foreground">
        Crea tu primera formación para empezar.
      </p>
    );
  return (
    <div>
      {data.map((formation) => (
        <Link
          href={`/admin/content/formations/${formation.id}`}
          key={formation.id}
          className="admin-row"
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="relative h-11 w-16 shrink-0 overflow-hidden rounded-[.6rem]">
              <MediaImage src={formation.thumbnail_url} alt="" seed={formation.slug || formation.id} fill sizes="64px" className="object-cover" />
            </span>
            <strong className="line-clamp-2 min-w-0 font-semibold leading-snug text-forest">{formation.title}</strong>
          </span>
          <Badge variant={formation.is_published ? "success" : "secondary"}>
            {formation.is_published ? "Publicada" : "Borrador"}
          </Badge>
        </Link>
      ))}
    </div>
  );
}

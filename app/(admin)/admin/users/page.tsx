import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/guards";
import { AdminHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import {
  ADMIN_PAGE_SIZE,
  parseAdminFilters,
  adminPageHref,
  type AdminSearchParams,
} from "@/lib/admin-pagination";
import { UsersTable } from "./users-table";
export const metadata: Metadata = { title: "Usuarios — Administración" };
export const dynamic = "force-dynamic";
export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<AdminSearchParams>;
}) {
  await requireAdmin();
  const filters = parseAdminFilters(await searchParams);
  const supabase = await createClient();
  let query = supabase
    .from("profiles")
    .select(
      "id,full_name,email,role,access_status,has_lifetime_access,level,xp,created_at",
      { count: "exact" },
    )
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });
  if (filters.search)
    query = query.or(
      `full_name.ilike.%${filters.search}%,email.ilike.%${filters.search}%`,
    );
  if (filters.status !== "all")
    query = query.eq("access_status", filters.status);
  if (filters.role !== "all") query = query.eq("role", filters.role);
  const from = (filters.page - 1) * ADMIN_PAGE_SIZE;
  const [rows, total, approved, pending, suspended, holds] = await Promise.all([
    query.range(from, from + ADMIN_PAGE_SIZE - 1),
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
    supabase.from("deletion_requests").select("id,due_at,profiles(email)", { count: "exact" })
      .eq("status", "pending").order("due_at").limit(10),
  ]);
  if (
    [rows, total, approved, pending, suspended].some((result) => result.error)
  )
    throw new Error("No se pudieron cargar los usuarios.");
  const matched = rows.count ?? 0;
  const pages = Math.max(1, Math.ceil(matched / ADMIN_PAGE_SIZE));
  if (filters.page > pages)
    redirect(adminPageHref("/admin/users", pages, filters));
  return (
    <div className="space-y-5">
      <AdminHeader title="Usuarios" description="Busca a cualquier persona y gestiona su acceso, su rol o su contraseña." />
      {holds.error ? <p role="alert">No se pudo comprobar si hay solicitudes de baja pendientes.</p> :
        !!holds.data?.length && <details className="rounded-xl bg-[#FFF6DF] px-5 py-4 text-forest">
          <summary className="cursor-pointer font-semibold">{holds.count === 1 ? "1 solicitud de baja por tramitar" : `${holds.count} solicitudes de baja por tramitar`}</summary>
          <p className="my-2 text-sm">Próximos vencimientos. Verifica la identidad y el estado de los pagos antes de tramitar la eliminación.</p>
          <ul className="divide-y divide-[#EADFC0]">
            {holds.data.map(hold => {
              const profile = Array.isArray(hold.profiles) ? hold.profiles[0] : hold.profiles
              return <li key={hold.id} className="flex flex-wrap justify-between gap-2 py-2 [overflow-wrap:anywhere]">
                <span>{profile?.email || hold.id}</span>
                <time dateTime={hold.due_at}>{new Date(hold.due_at).toLocaleDateString("es-ES")}</time>
              </li>
            })}
          </ul>
        </details>}
      <form action="/admin/users" method="get" className="admin-toolbar">
        <div className="min-w-0 flex-1">
          <label htmlFor="admin-user-search">Nombre o email</label>
          <input
            id="admin-user-search"
            name="q"
            defaultValue={filters.search}
            maxLength={80}
            placeholder="Buscar usuarios…"
            className="w-full"
          />
        </div>
        {filters.status !== "all" && <input type="hidden" name="status" value={filters.status} />}
        <div>
          <label htmlFor="admin-user-role">Rol</label>
          <select id="admin-user-role" name="role" defaultValue={filters.role}>
            <option value="all">Todos los roles</option>
            <option value="student">Estudiantes</option>
            <option value="mentor">Mentores</option>
            <option value="admin">Administradores</option>
          </select>
        </div>
        <Button type="submit" className="min-h-11 rounded-full px-5">Buscar</Button>
        {(filters.search ||
          filters.status !== "all" ||
          filters.role !== "all") && (
          <Button asChild variant="ghost" className="min-h-11 rounded-full">
            <Link href="/admin/users">Limpiar filtros</Link>
          </Button>
        )}
      </form>
      <nav aria-label="Estado de la suscripción" className="scrollbar-hide -mx-4 flex gap-6 overflow-x-auto border-b border-hairline px-4 md:mx-0 md:px-0">
        {([
          ["all", "Todas", total.count],
          ["approved", "Suscritas", approved.count],
          ["pending", "Sin suscripción", pending.count],
          ["suspended", "Suspendidas", suspended.count],
        ] as const).map(([status, label, count]) => (
          <Link
            key={status}
            prefetch={false}
            scroll={false}
            href={adminPageHref("/admin/users", 1, { ...filters, status })}
            aria-current={filters.status === status ? "page" : undefined}
            className="flex min-h-12 shrink-0 items-center gap-2 border-b-2 border-transparent font-medium text-muted-foreground transition-colors hover:text-forest aria-[current=page]:border-primary aria-[current=page]:text-forest"
          >
            {label} <span className="text-sm font-normal tabular-nums">{(count ?? 0).toLocaleString("es-ES")}</span>
          </Link>
        ))}
      </nav>
      <UsersTable
        users={rows.data ?? []}
      />
      <nav aria-label="Paginación de usuarios" className="admin-pagination">
        <p className="text-sm text-muted-foreground">
          {matched
            ? `${from + 1}–${Math.min(from + ADMIN_PAGE_SIZE, matched)} de ${matched} personas`
            : "0 usuarios"}
          {pages > 1 && ` · Página ${filters.page} de ${pages}`}
        </p>
        <div className="flex gap-2">
          {filters.page > 1 && (
            <Button asChild variant="outline" className="min-h-11 rounded-full">
              <Link
                href={adminPageHref("/admin/users", filters.page - 1, filters)}
              >
                Anterior
              </Link>
            </Button>
          )}
          {filters.page < pages && (
            <Button asChild variant="outline" className="min-h-11 rounded-full">
              <Link
                href={adminPageHref("/admin/users", filters.page + 1, filters)}
              >
                Siguiente
              </Link>
            </Button>
          )}
        </div>
      </nav>
    </div>
  );
}

import { Pagination } from "../pagination"
import { AdminHeader } from "@/components/admin/page-header"
import { AdminEmpty } from "@/components/admin/empty"
import { Button } from "@/components/ui/button"
import { ADMIN_PAGE_SIZE, parseAdminFilters, type AdminSearchParams } from "@/lib/admin-pagination"
import { IssueCertificateForm } from "./issue-form";
import { requireAdmin } from "@/lib/guards";
import { CertificateDownloadButton } from "@/components/certificates/download-button";
import { createClient } from "@/lib/supabase/server";
import { Award } from "lucide-react";

type CertificateRow = {
  id: string;
  user_id: string;
  certificate_number: string;
  issued_at: string;
  profiles: { full_name: string } | null;
  formations: { title: string } | null;
};

export default async function CertificatesPage({ searchParams }: { searchParams: Promise<AdminSearchParams> }) {
  const params = await searchParams;
  const { page, search } = parseAdminFilters(params);
  const certPage = parseAdminFilters({ page: params.cert }).page;
  const byCourse = params.by === "course";
  const from = (page - 1) * ADMIN_PAGE_SIZE;
  const start = (certPage - 1) * ADMIN_PAGE_SIZE;
  await requireAdmin();
  const supabase = await createClient();

  let query = supabase
    .from("enrollments")
    .select("user_id,formation_id,completed_at,profiles!inner(full_name),formations!inner(title)", { count: "exact" })
    .eq("status", "completed");
  if (search) query = query.ilike(byCourse ? "formations.title" : "profiles.full_name", `%${search}%`);
  const { data: completed, error: enrollmentError, count } = await query
    .order("completed_at", { ascending: false })
    .order("id").range(from, from + ADMIN_PAGE_SIZE - 1);
  if (enrollmentError)
    throw new Error("No se pudieron consultar las inscripciones");
  const eligible = (completed ?? []).map((row) => {
    const profile = Array.isArray(row.profiles)
      ? row.profiles[0]
      : row.profiles;
    const formation = Array.isArray(row.formations)
      ? row.formations[0]
      : row.formations;
    return {
      user_id: row.user_id,
      formation_id: row.formation_id,
      label: `${row.completed_at ? new Date(row.completed_at).toLocaleDateString("es-ES") + " · " : ""}${profile?.full_name ?? "Alumno"} — ${formation?.title ?? "Formación"}`,
    };
  });
  const { data: certificates, error: certificateError } = await supabase
    .from("certificates")
    .select(
      `
      id, user_id, certificate_number, issued_at,
      profiles ( full_name, avatar_url ),
      formations ( title )
    `,
    )
    .order("issued_at", { ascending: false })
    .order("id").range(start, start + ADMIN_PAGE_SIZE - 1);

  if (certificateError)
    throw new Error("No se pudieron consultar los certificados");

  const { count: totalCerts } = await supabase
    .from("certificates")
    .select("*", { count: "exact", head: true });

  return (
    <div className="space-y-5 sm:space-y-6">
      <AdminHeader title="Certificados" description="Se emiten solos al completar una formación. Aquí puedes consultarlos o recuperar uno que falte." />

      <section className="ainara-panel space-y-5" aria-labelledby="recover-title">
      <div>
        <h2 id="recover-title" className="font-display text-2xl font-medium text-forest">Recuperar un certificado</h2>
        <p className="mt-1 text-muted-foreground">Busca la inscripción terminada y comprobamos si falta. No se duplican los que ya existen.</p>
      </div>
      <form className="admin-toolbar">
        <div className="min-w-0 flex-1">
          <label htmlFor="filter-eligible">Matrículas completadas</label>
          <input id="filter-eligible" name="q" type="search" maxLength={80} className="w-full" defaultValue={search} />
        </div>
        <div>
          <label htmlFor="by">Buscar por</label>
          <select id="by" name="by" defaultValue={byCourse ? "course" : "student"}>
            <option value="student">Alumno</option><option value="course">Curso</option>
          </select>
        </div>
        <Button type="submit" className="min-h-11 rounded-full px-5">Buscar</Button>
      </form>
      <Pagination label="Matrículas" path="/admin/certificates" page={page} total={count ?? 0} params={{ q: search, by: byCourse ? "course" : "student", cert: String(certPage) }} />
      <IssueCertificateForm key={JSON.stringify([search, page, byCourse])} enrollments={eligible} />
      </section>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 pt-3">
        <h2 className="font-display text-2xl font-medium text-forest">Emitidos</h2>
      <Pagination label="Certificados" path="/admin/certificates" pageKey="cert" page={certPage} total={totalCerts ?? 0} params={{ q: search, by: byCourse ? "course" : "student", page: String(page) }} />
      </div>

      {/* Table */}
      {!certificates || certificates.length === 0 ? (
        <AdminEmpty image={11} title="Todavía no hay certificados">
          <p>Aparecerán aquí cuando alguien complete todas las clases de una formación.</p>
        </AdminEmpty>
      ) : (
        <ul className="divide-y divide-hairline rounded-xl border border-hairline bg-card px-5 sm:px-6">
              {(certificates as unknown as CertificateRow[]).map((cert) => (
                <li key={cert.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4">
                  <div className="grid size-10 shrink-0 place-items-center rounded-full bg-[#FFF6DF] text-primary-strong">
                    <Award size={18} aria-hidden />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-forest">
                      {cert.profiles?.full_name ?? "Usuario desconocido"}
                    </p>
                    <p className="truncate text-sm text-muted-foreground">
                      {cert.formations?.title ?? "Formación desconocida"}
                    </p>
                  </div>
                  <div className="shrink-0 text-sm text-muted-foreground sm:text-right">
                    <p className="tabular-nums">
                      {cert.certificate_number}
                    </p>
                    <p>
                      {new Date(cert.issued_at).toLocaleDateString("es-ES", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                  <CertificateDownloadButton id={cert.id} />
                </li>
              ))}
        </ul>
      )}
    </div>
  );
}

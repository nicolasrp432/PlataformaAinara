import { Pagination } from "../pagination"
import { ADMIN_PAGE_SIZE, parseAdminFilters, type AdminSearchParams } from "@/lib/admin-pagination"
import { IssueCertificateForm } from "./issue-form";
import { requireAdmin } from "@/lib/guards";
import { CertificateDownloadButton } from "@/components/certificates/download-button";
import { createClient } from "@/lib/supabase/server";
import { Award, Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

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
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">Certificados</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Certificados emitidos automáticamente al completar una formación.
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card className="border-border/50">
          <CardContent className="flex items-center gap-4 p-5">
            <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-warning-soft">
              <Award className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-2xl font-bold text-foreground">
                {totalCerts ?? 0}
              </p>
              <p className="text-sm text-muted-foreground">
                Certificados emitidos
              </p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-border/50">
          <CardContent className="flex items-center gap-4 p-5">
            <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-primary/10">
              <Users className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-2xl font-bold text-foreground">
                {
                  new Set(
                    ((certificates ?? []) as unknown as CertificateRow[]).map(
                      (c) => c.user_id,
                    ),
                  ).size
                }
              </p>
              <p className="text-sm text-muted-foreground">
                Personas con certificado en esta página
              </p>
            </div>
          </CardContent>
        </Card>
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
        <button className="min-h-11 rounded-xl bg-primary px-4 text-primary-foreground">Buscar</button>
      </form>
      <Pagination label="Matrículas" path="/admin/certificates" page={page} total={count ?? 0} params={{ q: search, by: byCourse ? "course" : "student", cert: String(certPage) }} />
      <IssueCertificateForm key={JSON.stringify([search, page, byCourse])} enrollments={eligible} />
      <h2 className="text-xl font-semibold">Certificados emitidos</h2>
      <Pagination label="Certificados" path="/admin/certificates" pageKey="cert" page={certPage} total={totalCerts ?? 0} params={{ q: search, by: byCourse ? "course" : "student", page: String(page) }} />

      {/* Table */}
      {!certificates || certificates.length === 0 ? (
        <Card className="border-dashed border-border/60">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <Award className="h-10 w-10 text-muted-foreground/40 mb-3" />
            <p className="font-medium text-muted-foreground">
              No hay certificados todavía
            </p>
            <p className="text-sm text-muted-foreground/70 mt-1">
              Se emitirán automáticamente cuando un usuario complete todas las
              lecciones de una formación.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="border-border/50">
          <CardHeader>
            <CardTitle className="text-base">
              Últimos 100 certificados
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-border/50">
              {(certificates as unknown as CertificateRow[]).map((cert) => (
                <div
                  key={cert.id}
                  className="flex flex-wrap items-center gap-4 px-5 py-3.5 hover:bg-muted/30 transition-colors"
                >
                  <div className="flex items-center justify-center w-8 h-8 rounded-full bg-warning-soft shrink-0">
                    <Award className="h-4 w-4 text-primary" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-foreground text-sm truncate">
                      {cert.profiles?.full_name ?? "Usuario desconocido"}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {cert.formations?.title ?? "Formación desconocida"}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-mono text-muted-foreground">
                      {cert.certificate_number}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {new Date(cert.issued_at).toLocaleDateString("es-ES", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                  <CertificateDownloadButton id={cert.id} />
                  <Badge
                    variant="outline"
                    className="text-primary border-primary/30 text-xs shrink-0"
                  >
                    Emitido
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

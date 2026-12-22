import { Pagination } from "../pagination"
import { ADMIN_PAGE_SIZE, parseAdminFilters, type AdminSearchParams } from "@/lib/admin-pagination"
import { requireAdmin } from "@/lib/guards";
import { createClient } from "@/lib/supabase/server";
import { TestimonialUploadForm } from "./testimonial-upload-form";
import { ModerationList, type TestimonialReview } from "./moderation-list";
export const metadata = { title: "Testimonios — Admin" };
export default async function AdminTestimonialsPage({ searchParams }: { searchParams: Promise<AdminSearchParams> }) {
  const params = await searchParams;
  const { page } = parseAdminFilters(params);
  const from = (page - 1) * ADMIN_PAGE_SIZE;
  const filter = typeof params.state === "string" && ["all", "published", "rejected", "archived", "draft", "processing", "reports"].includes(params.state) ? params.state : "pending_review";
  await requireAdmin();
  const db = await createClient();
  let query = db
    .from("community_testimonials")
    .select(
      `id,subject_name,caption,testimonial_text,playback_url,status,audience,consent_granted_at,consent_version,consent_method,third_party_authorization_evidence,rejection_reason,created_at,community_testimonial_reports${filter === "reports" ? "!inner" : ""}(id,reason)`, { count: "exact" },
    )
    .is("deleted_at", null);
  if (filter !== "all" && filter !== "reports") query = query.eq("status", filter);
  const { data, error, count } = await query
    .order("created_at", { ascending: false })
    .order("id").range(from, from + ADMIN_PAGE_SIZE - 1);
  if (error) throw new Error("No se pudo cargar la bandeja de testimonios");
  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Testimonios</h1>
        <p className="mt-2 text-muted-foreground">
          Revisa los vídeos, su audiencia autorizada y los reportes antes de
          publicarlos.
        </p>
      </div>
      <Pagination label="Testimonios" path="/admin/testimonials" page={page} total={count ?? 0} params={{ state: filter }} />
      <ModerationList filter={filter} testimonials={(data ?? []) as TestimonialReview[]} />
      <details className="rounded-xl border bg-card p-5">
        <summary className="cursor-pointer text-lg font-semibold">
          Añadir testimonio audiovisual
        </summary>
        <div className="mt-6">
          <TestimonialUploadForm />
        </div>
      </details>
    </div>
  );
}

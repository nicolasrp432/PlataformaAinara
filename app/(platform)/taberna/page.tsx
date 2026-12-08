import { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuthUser, getUserProfile, getReflections } from "@/lib/data-access";
import { hasFullAccess, resolveAccessTier } from "@/lib/access";
import { Users } from "lucide-react";
import { TabernaFeed } from "./taberna-feed";
import { TestimonialUploadForm } from "./testimonial-upload-form";
import {
  TestimonialGallery,
  type TestimonialCard,
} from "./testimonial-gallery";
import { createClient } from "@/lib/supabase/server";

/**
 * El feed se resuelve dentro de su propia frontera de Suspense: la cabecera
 * aparece en cuanto pasa el control de acceso, sin esperar a las reflexiones.
 */
async function Feed({
  currentUser,
}: {
  currentUser: { id: string; full_name: string; avatarUrl: string | null };
}) {
  const reflections = await getReflections();
  return (
    <TabernaFeed initialReflections={reflections} currentUser={currentUser} />
  );
}

function FeedSkeleton() {
  return (
    <div className="space-y-4" aria-hidden>
      <div className="h-32 shimmer rounded-2xl border border-border/30" />
      {Array.from({ length: 3 }).map((_, i) => (
        <div
          key={i}
          className="h-40 shimmer rounded-2xl border border-border/30"
        />
      ))}
    </div>
  );
}

export const metadata: Metadata = {
  title: "Comunidad",
  description: "Comparte y conecta con otros aprendices en la plataforma.",
};

export default async function TabernaPage() {
  const user = await getAuthUser();

  if (!user) {
    redirect("/login");
  }

  const profile = await getUserProfile(user.id);

  // Segunda capa de seguridad tras el middleware. Usa el mismo helper que el
  // resto de la app para que no pueda divergir de `lib/access.ts`.
  const tier = resolveAccessTier({
    role: profile?.role,
    accessStatus: profile?.access_status,
    hasLifetimeAccess: profile?.has_lifetime_access,
  });

  if (!hasFullAccess(tier)) {
    redirect("/billing?reason=subscription&from=/taberna");
  }

  const currentUser = {
    id: user.id,
    full_name:
      profile?.full_name || user.user_metadata?.full_name || "Miembro",
    avatarUrl:
      (profile ? profile.avatar_url : user.user_metadata?.avatar_url) ?? null,
  };

  const supabase = await createClient();
  const { data: testimonialRows } = await supabase
    .from("community_testimonials")
    .select(
      "id, subject_name, caption, playback_url, thumbnail_url, created_at, consent_granted_at, profiles!author_id(full_name)",
    )
    .eq("status", "published")
    .or("audience.is.null,audience.eq.registered_users,audience.eq.public_web")
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(12);
  const testimonials: TestimonialCard[] = (testimonialRows || [])
    .filter((row) => Boolean(row.playback_url))
    .map((row) => {
      const authors = row.profiles as unknown as
        { full_name: string | null } | { full_name: string | null }[] | null;
      return {
        id: row.id,
        caption: row.caption,
        playback_url: row.playback_url!,
        thumbnail_url: row.thumbnail_url,
        created_at: row.created_at,
        authorName: row.consent_granted_at
          ? row.subject_name ||
            (Array.isArray(authors)
              ? authors[0]?.full_name
              : authors?.full_name) ||
            null
          : null,
      };
    });

  return (
    <div className="space-y-6 max-w-3xl mx-auto pb-12 relative">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/12 text-primary-strong">
            <Users className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-normal tracking-tight text-foreground leading-tight">
              La Taberna
            </h1>
            <p className="text-xs text-muted-foreground">
              Comparte, pregunta y conecta con la comunidad.
            </p>
          </div>
        </div>

        <TestimonialUploadForm />
      </header>

      <TestimonialGallery testimonials={testimonials} />

      <Suspense fallback={<FeedSkeleton />}>
        <Feed currentUser={currentUser} />
      </Suspense>
    </div>
  );
}

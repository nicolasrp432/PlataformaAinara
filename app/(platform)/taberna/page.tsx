import { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuthUser, getUserProfile } from "@/lib/data-access";
import { hasFullAccess, resolveAccessTier } from "@/lib/access";
import { readCommunityPage, readFollowedCircles } from "./actions";
import { isSkill, practiceURL, skills, type Skill } from "@/lib/practice";
import { circleExperience, type CircleExperience } from "@/lib/circle-experience";
import { ArrowDown, ArrowUpRight, ShieldCheck, UsersRound } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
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
  post,
  skill,
  experience,
}: {
  post?: string;
  skill?: Skill;
  experience?: CircleExperience;
  currentUser: { id: string; full_name: string; avatarUrl: string | null };
}) {
  const [page, follows] = await Promise.all([
    readCommunityPage({ post, skill, ...(experience ? { category: "practice", weekStart: experience.start } : {}) }),
    post || experience ? null : readFollowedCircles(),
  ]);
  return (
    <TabernaFeed key={currentUser.id + (post ?? skill ?? "") + (page.error ? "-error" : "")} initialReflections={page.items ?? []}
      skill={skill} experience={experience} skillsReady={page.skillsReady ?? false} initialFollows={follows?.skills ?? null}
      circlesReady={page.circlesReady ?? false} initialCursor={page.next ?? null} initialError={page.error} post={post} currentUser={currentUser} />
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
  title: "Círculos · Comunidad",
  description: "Comparte y conecta con otros aprendices en la plataforma.",
};

export default async function TabernaPage({ searchParams }: { searchParams: Promise<{ post?: string; habilidad?: string; experiencia?: string }> }) {
  const { post, habilidad, experiencia } = await searchParams;
  const skill = !post && isSkill(habilidad) ? habilidad : undefined;
  const experience = skill && experiencia === "1" ? circleExperience(skill, Date.now()) : undefined;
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

  if (experience && skill) {
    return (
      <div className="mx-auto max-w-3xl space-y-5 pb-12 [overflow-wrap:anywhere]">
        <header id="experiencia" className="space-y-3 rounded-2xl bg-[#dfeee0] p-4 text-[#193f38] sm:space-y-4 sm:rounded-3xl sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
            <p className="inline-flex items-center gap-2">
              <UsersRound aria-hidden className="size-5" />{skills[skill].theme}
            </p>
            <p>{experience.label}</p>
          </div>
          <div className="flex items-center gap-2 sm:gap-6">
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-widest">Práctica en círculo</p>
              <h1 className="font-display text-3xl leading-tight sm:text-4xl">{experience.title}</h1>
              <p className="leading-relaxed">{experience.exercise}</p>
            </div>
            <Image src={`/mitra/${skills[skill].art}.webp`} width={112} height={112} alt="" className="hidden shrink-0 mix-blend-multiply sm:block" />
          </div>
          <a href="#conversaciones" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#ffda64] px-4 py-2 text-sm font-bold hover:bg-[#ffcf33]">
            Leer las experiencias <ArrowDown className="size-4" aria-hidden />
          </a>
        </header>
        <Suspense key={skill + experience.start} fallback={<FeedSkeleton />}>
          <Feed currentUser={currentUser} skill={skill} experience={experience} />
        </Suspense>
      </div>
    );
  }

  const supabase = await createClient();
  const [{ data: processing }, { data: testimonialRows }] = await Promise.all([
    supabase.from("community_testimonials").select("id").eq("author_id", user.id)
      .eq("status", "processing").is("uploaded_by", null).is("deleted_at", null)
      .order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase
    .from("community_testimonials")
    .select(
      "id, subject_name, caption, playback_url, thumbnail_url, created_at, consent_granted_at, profiles!author_id(full_name)",
    )
    .eq("status", "published")
    .or("audience.is.null,audience.eq.registered_users,audience.eq.public_web")
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(12),
  ]);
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
    <div className="space-y-4 max-w-3xl mx-auto pb-12 sm:space-y-5">
      <header className="relative overflow-hidden rounded-2xl bg-[#dfeee0] p-4 text-[#193f38] sm:rounded-3xl sm:p-6">
        <Image src={`/mitra/${skill ? skills[skill].art : 10}.webp`} width={180} height={180} alt="" className="absolute right-3 top-1 w-[4.25rem] mix-blend-multiply sm:right-6 sm:top-1/2 sm:w-36 sm:-translate-y-1/2" />
        <div className="relative sm:pr-44">
          <p className="pr-16 text-xs font-semibold uppercase tracking-widest">Comunidad</p>
          <h1 className="mb-2 mt-1 pr-14 font-display text-3xl font-normal tracking-tight sm:text-4xl">Círculos</h1>
          <p className="max-w-md text-sm leading-relaxed sm:text-base">Lee a tu ritmo, pide apoyo o comparte cómo te fue al practicar.</p>
          {!post && <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-semibold">
            <a href="#conversaciones" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#193f38] px-4 py-2 text-white hover:bg-[#26574d]">
              Leer conversaciones <ArrowDown aria-hidden className="size-4" />
            </a>
            <Link href={practiceURL(skill ?? "tiempo")}
            className="inline-flex min-h-11 items-center gap-1 px-1 hover:underline">
              {skill ? skills[skill].title : "Ensayar cómo pedir tiempo"} <ArrowUpRight aria-hidden className="size-4 shrink-0" />
            </Link>
          </div>}
        </div>
      </header>

      <aside className="flex items-start gap-3 px-1 text-sm leading-relaxed text-muted-foreground" aria-label="Acuerdos de convivencia">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary-strong" aria-hidden />
        <p>Habla desde tu experiencia, evita diagnósticos, respeta la privacidad y pide permiso antes de aconsejar.{" "}
          <Link className="font-semibold text-primary-strong underline underline-offset-4" href="/ayuda">Ayuda urgente</Link>
        </p>
      </aside>

      <Suspense key={post ?? skill ?? "all"} fallback={<FeedSkeleton />}>
        <Feed currentUser={currentUser} post={post} skill={skill} />
      </Suspense>

      <section className="space-y-4 border-t pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-2xl">Testimonios en vídeo</h2>
          <TestimonialUploadForm initialProcessing={processing?.id ?? null} />
        </div>
        {!post && <TestimonialGallery testimonials={testimonials} />}
      </section>
    </div>
  );
}

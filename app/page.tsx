import { getPublishedCourses } from "@/lib/data-access";
import { createPublicClient } from "@/lib/supabase/public";
import { LandingPage } from "./_landing/landing-page";

export const revalidate = 3600;

// Use the same anonymous, tagged catalog as the classroom. This also keeps
// the advertised sample aligned with the first published lesson after sorting.
async function getPublishedFormations() {
  try {
    const courses = await getPublishedCourses();
    return courses.slice(0, 8).map(course => {
      const first = course.modules[0]?.lessons[0];
      return {
        id: course.id, title: course.title, slug: course.slug,
        description: course.description, thumbnail_url: course.thumbnail_url,
        duration_minutes: course.duration_minutes,
        sample: first ? { id: first.id, title: first.title, duration: first.duration_seconds } : null,
      };
    });
  } catch {
    console.error("[landing] catalog_unavailable");
    return null;
  }
}

export default async function HomePage() {
  const [formations, testimonials] = await Promise.all([
    getPublishedFormations(),
    getPublicTestimonials(),
  ]);
  return <LandingPage formations={formations ?? []} catalogError={formations === null} testimonials={testimonials} />;
}

async function getPublicTestimonials() {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL.includes("placeholder")
  )
    return [];
  try {
    const db = createPublicClient();
    const { data, error } = await db
      .from("public_testimonials")
      .select(
        "id,subject_name,caption,testimonial_text,playback_url,thumbnail_url",
      )
      .limit(6);
    if (error) return [];
    return data ?? [];
  } catch {
    return [];
  }
}

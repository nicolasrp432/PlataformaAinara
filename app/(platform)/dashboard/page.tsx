import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { MomentFlow } from "@/components/emotional/moment-flow";
import { FocusCard } from "@/components/emotional/today";
import { readEmotionalRecords } from "@/lib/emotional/server";
import { activeGoal } from "@/lib/emotional/goal-data";
import Link from "next/link";
import { Route, ArrowUpRight, ChartSpline } from "lucide-react";
import { skills, isPracticeDue } from "@/lib/practice";
import { getAuthUser, getUserProfile } from "@/lib/data-access";
import { CheckoutResultToast } from "@/components/access/checkout-result-toast";
import {
  ActivityCard,
  ContinueLearningSection,
  PracticeCards,
  QuickActions,
} from "./sections";

export const metadata: Metadata = {
  title: "Hoy",
  description:
    "Tu aprendizaje, tu diario y tu momento presente en un mismo lugar.",
};

export default async function DashboardPage() {
  const user = await getAuthUser();
  if (!user) redirect("/login");
  const [profile, intentions, practices, goal] = await Promise.all([
    getUserProfile(user.id),
    readEmotionalRecords("intention", 1),
    readEmotionalRecords("practice"),
    activeGoal(user.id),
  ]);
  const due = practices?.find((r) => isPracticeDue(r))?.payload.type;
  const name =
    profile?.full_name?.trim().split(/\s+/)[0] ||
    (typeof user.user_metadata?.first_name === "string"
      ? user.user_metadata.first_name
      : "");
  return (
    <div className="ainara-dashboard mx-auto max-w-6xl space-y-8 [overflow-wrap:anywhere]">
      <Suspense fallback={null}>
        <CheckoutResultToast />
      </Suspense>
      <FocusCard
        key={user.id}
        name={name}
        owner={user.id}
        latest={intentions === null ? null : intentions[0]}
        due={due}
      >
        <div className="min-w-0 lg:col-start-2 lg:row-start-1 lg:row-span-2">
          <MomentFlow key={user.id} owner={user.id} dashboard />
        </div>
        <div className="min-w-0 space-y-3 lg:col-start-1 lg:row-start-2">
          <Suspense fallback={<div className="shimmer h-60 rounded-3xl" />}>
            <ContinueLearningSection userId={user.id} />
          </Suspense>
          {/* Entrenador y Academia ya están en el menú: aquí solo lo que no tiene. */}
          <section aria-label="Para hoy" className="grid grid-cols-2 gap-3">
            {[
              {
                href: "/acompanamiento",
                title: "Mi guía",
                subtitle: goal
                  ? skills[goal.skill].theme +
                    " · " +
                    goal.target +
                    (goal.target === 1 ? " día" : " días") +
                    " por semana"
                  : "Rueda y objetivo semanal",
                Icon: Route,
                colors: "bg-[#deeee3] text-[#1d5645]",
              },
              {
                href: "/mi-mapa/evolucion",
                title: "Mi evolución",
                subtitle: "Revisar mi semana",
                Icon: ChartSpline,
                colors: "bg-[#ece6f8] text-[#51406f]",
              },
            ].map(({ href, title, subtitle, Icon, colors }) => (
              <Link
                key={href}
                href={href}
                aria-label={title + " · " + subtitle}
                className="mitra-surface group p-3.5 transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_24px_#1b2b2914] sm:p-4"
              >
                <span
                  className="mb-3 flex items-center justify-between"
                  aria-hidden
                >
                  <span
                    className={
                      "flex size-9 items-center justify-center rounded-full " +
                      colors
                    }
                  >
                    <Icon size={18} strokeWidth={1.8} />
                  </span>
                  <ArrowUpRight
                    size={17}
                    className="opacity-70 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5"
                  />
                </span>
                <strong className="block text-sm text-forest sm:text-base">
                  {title}
                </strong>
                <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                  {subtitle}
                </span>
              </Link>
            ))}
          </section>
        </div>
      </FocusCard>
      <Suspense fallback={<div className="shimmer h-48 rounded-2xl" />}>
        <PracticeCards userId={user.id} />
      </Suspense>
      <Suspense fallback={<div className="shimmer h-48 rounded-2xl" />}>
        <ActivityCard userId={user.id} />
      </Suspense>
      <QuickActions userId={user.id} />
    </div>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { MomentFlow } from "@/components/emotional/moment-flow";
import { FocusCard } from "@/components/emotional/today";
import { readEmotionalRecords } from "@/lib/emotional/server";
import { activeGoal } from "@/lib/emotional/goal-data";
import { planFrom } from "@/lib/itinerary";
import { isPracticeDue, isSkill } from "@/lib/practice";
import { getAuthUser, getUserProfile } from "@/lib/data-access";
import { localDay } from "@/lib/local-day";
import { getToday, getZone } from "@/lib/zone";
import { CheckoutResultToast } from "@/components/access/checkout-result-toast";
import { TodayPath, WeekOverview } from "./sections";

export const metadata: Metadata = {
  title: "Hoy",
  description:
    "Tu aprendizaje, tu diario y tu momento presente en un mismo lugar.",
};

export default async function DashboardPage() {
  const user = await getAuthUser();
  if (!user) redirect("/login");
  const [profile, intentions, practices, goal, zone, today] = await Promise.all([
    getUserProfile(user.id),
    readEmotionalRecords("intention", 1),
    readEmotionalRecords("practice"),
    activeGoal(user.id),
    getZone(),
    getToday(),
  ]);
  const due = practices?.find((r) => isPracticeDue(r))?.payload.type;
  const review = isSkill(due);
  const practice = review ? due : planFrom(intentions?.[0]?.payload).skill;
  const name =
    profile?.full_name?.trim().split(/\s+/)[0] ||
    (typeof user.user_metadata?.first_name === "string"
      ? user.user_metadata.first_name
      : "");
  return (
    <div className="ainara-dashboard mx-auto max-w-6xl space-y-4 lg:space-y-5 [overflow-wrap:anywhere]">
      <Suspense fallback={null}>
        <CheckoutResultToast />
      </Suspense>
      <FocusCard
        key={user.id}
        name={name}
        owner={user.id}
        latest={intentions === null ? null : intentions[0]}
      >
        <div className="min-w-0 lg:col-start-2 lg:row-start-1 lg:row-span-2">
          <MomentFlow key={user.id} owner={user.id} dashboard />
        </div>
        <div className="min-w-0 lg:col-start-1 lg:row-start-2">
          <Suspense fallback={<div className="shimmer h-96 rounded-xl" />}>
            <TodayPath
              userId={user.id}
              practice={practice}
              review={review}
              practicedToday={Boolean(practices?.some((r) => localDay(r.created_at, zone) === today))}
            />
          </Suspense>
        </div>
      </FocusCard>
      <Suspense fallback={<div className="shimmer h-80 rounded-xl" />}>
        <WeekOverview userId={user.id} goal={goal} />
      </Suspense>
    </div>
  );
}

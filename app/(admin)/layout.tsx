import { PrivateDrafts } from "@/components/providers/private-drafts"
import { AdminSidebar } from "@/components/layout/admin-sidebar";
import { AdminOnboardingGate } from "@/components/onboarding/admin-onboarding-gate";
import { getUserProfile } from "@/lib/data-access";
import { requireAdmin } from "@/lib/guards";
import { shouldAutoStartAdminTour } from "@/lib/onboarding";
import { Suspense } from "react";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireAdmin();
  const profile = await getUserProfile(user.id);

  const fullName =
    profile?.full_name || user.user_metadata?.full_name || "Admin";
  const firstName =
    user.user_metadata?.first_name ||
    fullName.trim().split(/\s+/)[0] ||
    user.email?.split("@")[0] ||
    "Admin";

  const adminTourCompletedAt =
    profile && "admin_tour_completed_at" in profile
      ? ((profile as Record<string, unknown>).admin_tour_completed_at as string | null)
      : undefined;

  const shouldAutoStartTour = shouldAutoStartAdminTour({
    role: profile?.role ?? "admin",
    adminTourCompletedAt,
    userMetadata: user.user_metadata,
  });

  const userData = {
    id: user.id,
    full_name: fullName,
    email: user.email || "",
    avatarUrl:
      (profile?.avatar_url || user.user_metadata?.avatar_url) as string | null,
    role: "admin" as const,
  };

  return (
    <div className="ainara-admin min-h-screen bg-background">
      <PrivateDrafts userId={user.id} />
      <AdminSidebar user={userData} />
      <main className="md:pl-[var(--admin-sidebar-w,16rem)] transition-[padding] duration-200">
        <div className="mx-auto w-full max-w-7xl px-4 pb-12 pt-6 md:px-8 md:pt-10 lg:px-10">
          <Suspense
            fallback={
              <div role="status" className="admin-section-loading">
                Cargando esta sección…
              </div>
            }
          >
            {children}
          </Suspense>
        </div>
      </main>
      <Suspense fallback={null}>
        <AdminOnboardingGate
          userId={user.id}
          firstName={firstName}
          shouldAutoStart={shouldAutoStartTour}
        />
      </Suspense>
    </div>
  );
}

import { getSunSign } from "@/lib/utils/astrology";
import { createClient } from "@/lib/supabase/server";
import { ChartLoader as NatalChartSection } from "@/components/profile/chart-loader";
import type { NatalChartRecord } from "@/types";

export async function ChartPanel({
  userData,
}: {
  userData: {
    id: string;
    full_name: string;
    birth_date: string | null;
    birth_city: string | null;
    birth_time: string | null;
  };
}) {
  const db = await createClient();
  const { data: natalChart, error } = await db
    .from("natal_charts")
    .select("*")
    .eq("user_id", userData.id)
    .maybeSingle();
  const astro = userData.birth_date ? getSunSign(userData.birth_date) : null;
  const sunSign = astro?.sign || "";
  const signSymbol = astro?.symbol || "";

  return (
    <section className="space-y-3">
      <p className="text-sm text-muted-foreground">
        La astrología es una lectura simbólica. No evalúa tu personalidad ni predice tu futuro. Al calcular tu carta, introducirás tus datos en un servicio externo.
        Solo se guardará en Mitra si lo eliges.
      </p>
      <NatalChartSection
        key={userData.id}
        owner={userData.id}
        lookupFailed={Boolean(error)}
        chart={error ? null : (natalChart as NatalChartRecord | null) ?? null}
        birthCity={userData.birth_city}
        birthTime={userData.birth_time}
        fallbackSign={sunSign}
        fallbackSymbol={signSymbol}
        userName={userData.full_name}
        editable
      />
    </section>
  );
}

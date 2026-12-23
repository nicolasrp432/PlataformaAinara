export interface WeekWindow {
  from: string;
  to: string;
  label: string;
}

/** Tramos de siete días que terminan ahora, del más antiguo al más reciente.
 *  Al ser móviles, el último siempre tiene siete días y se puede comparar. */
export function weekWindows(now: Date, count = 8): WeekWindow[] {
  const week = 7 * 864e5;
  return Array.from({ length: count }, (_, index) => {
    const from = new Date(now.getTime() - (count - index) * week);
    return {
      from: from.toISOString(),
      to: new Date(from.getTime() + week).toISOString(),
      label: from.toLocaleDateString("es-ES", { day: "numeric", month: "short", timeZone: "Europe/Madrid" }),
    };
  });
}

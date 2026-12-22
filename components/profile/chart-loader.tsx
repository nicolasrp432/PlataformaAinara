"use client"

import dynamic from "next/dynamic"

// Only the chart tab needs the calculator, report and their dependencies.
export const ChartLoader = dynamic(
  () => import("./NatalChartSection").then(module => module.NatalChartSection),
  { loading: () => <p role="status" className="p-5">Preparando tu carta natal…</p> }
)

"use client";

import { KpiStrip, type Kpi } from "@/components/blocks/kpi-strip";
import { OpsDashboard } from "@/components/screens/ops-dashboard";
import { dashboard } from "../service";
import { Window } from "../window";

const latest = dashboard.days.slice(-14);
const sum = (counts: Record<string, number>) => Object.values(counts).reduce((a, b) => a + b, 0);
const trend = (key: "checkIns" | "bookings") => latest.map((d) => sum(d[key]));
const figures: Kpi[] = [
  { format: {}, hint: "Across 3 sites", label: "Check-ins", trend: trend("checkIns"), value: trend("checkIns").at(-1) ?? 0 },
  { format: {}, hint: "Today", label: "Room bookings", trend: trend("bookings"), value: trend("bookings").at(-1) ?? 0 },
];

/** 07:00: the real dashboard, open and clickable. */
export function OpenWindow() {
  return (
    <Window focus={<KpiStrip items={figures} />} module="dashboard" time="07:00" title="Dashboard">
      <OpsDashboard {...dashboard} className="h-full min-h-0 flex-1 rounded-none border-0" />
    </Window>
  );
}

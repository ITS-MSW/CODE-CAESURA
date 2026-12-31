import { KpiStrip, type Kpi } from "@/components/blocks/kpi-strip";
import { OpsDashboard } from "@/components/screens/ops-dashboard";
import { dashboard } from "../service";

const latest = dashboard.days.slice(-14);
const sum = (counts: Record<string, number>) => Object.values(counts).reduce((a, b) => a + b, 0);
const trend = (key: "checkIns" | "bookings") => latest.map((d) => sum(d[key]));
const figures: Kpi[] = [
  { format: {}, hint: "Across 3 sites", label: "Check-ins", trend: trend("checkIns"), value: trend("checkIns").at(-1) ?? 0 },
  { format: {}, hint: "Today", label: "Room bookings", trend: trend("bookings"), value: trend("bookings").at(-1) ?? 0 },
];

/** The dashboard the window opens onto. */
export function Dashboard({ phone }: { phone: boolean }) {
  if (phone) return <KpiStrip items={figures} />;
  return <OpsDashboard {...dashboard} className="h-full min-h-0 flex-1 rounded-none border-0" />;
}

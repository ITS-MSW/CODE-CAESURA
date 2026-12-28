"use client";

import { OpsDashboard } from "@/components/screens/ops-dashboard";
import { useResource } from "@/lib/use-resource";
import { ScreenState } from "@/features/shell/screen-state";
import { dashboardService } from "./service";

const load = () => dashboardService.overview();

export function DashboardScreen() {
  const overview = useResource(load);
  return <ScreenState resource={overview}>{(data) => <OpsDashboard {...data} className="h-full rounded-none border-0" />}</ScreenState>;
}

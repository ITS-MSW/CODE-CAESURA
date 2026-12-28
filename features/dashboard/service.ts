import type { OpsDashboardProps } from "@/components/screens/ops-dashboard";
import { opsDashboard } from "@/demo/screens/ops-dashboard";
import { createMockStore, latency } from "@/lib/mock/store";

export type DashboardData = Omit<OpsDashboardProps, "className">;

/** What the dashboard needs from a backend. Swap `dashboardService` for a real one. */
export interface DashboardService {
  overview(): Promise<DashboardData>;
}

const store = createMockStore<DashboardData>("dashboard", () => opsDashboard);

export const dashboardService: DashboardService = {
  overview: async () => {
    await latency();
    return store.read();
  },
};

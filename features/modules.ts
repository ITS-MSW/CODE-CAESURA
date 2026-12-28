import { financeModule } from "@/features/finance/module";
import { leadsModule } from "@/features/leads/module";
import { bookingsModule } from "@/features/bookings/module";
import { clientsModule } from "@/features/clients/module";
import { contractsModule } from "@/features/contracts/module";
import { dashboardModule } from "@/features/dashboard/module";
import { membersModule } from "@/features/members/module";
import { settingsModule } from "@/features/settings/module";
import type { AppModule } from "@/features/types";
import { workModule } from "@/features/work/module";

/**
 * Every module the app ships with, in navigation order. To remove one,
 * delete its line here, its folder under `features/` and its route folder
 * under `app/(app)/`.
 */
export const modules: AppModule[] = [dashboardModule, clientsModule, membersModule, bookingsModule, leadsModule, contractsModule, workModule, financeModule, settingsModule];

import { dashboardModule } from "@/features/dashboard/module";
import type { AppModule } from "@/features/types";

/**
 * Every module the app ships with, in navigation order. To remove one,
 * delete its line here, its folder under `features/` and its route folder
 * under `app/(app)/`.
 */
export const modules: AppModule[] = [dashboardModule];

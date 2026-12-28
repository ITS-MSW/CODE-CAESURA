import type { Metadata } from "next";
import { Suspense } from "react";
import { AutomationsScreen } from "@/features/automations/automations-screen";

export const metadata: Metadata = { title: "Automations" };

// The view comes from the query string, which is only known in the browser.
export default function AutomationsPage() {
  return (
    <Suspense>
      <AutomationsScreen />
    </Suspense>
  );
}

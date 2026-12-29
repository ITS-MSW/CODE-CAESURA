import type { Metadata } from "next";
import { Suspense } from "react";
import { IntegrationsScreen } from "@/features/integrations/integrations-screen";

export const metadata: Metadata = { title: "Integrations" };

// The open app comes from the query string, which is only known in the browser.
export default function IntegrationsPage() {
  return (
    <Suspense>
      <IntegrationsScreen />
    </Suspense>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { AgentScreen } from "@/features/agent/agent-screen";

export const metadata: Metadata = { title: "Agent" };

// The view comes from the query string, which is only known in the browser.
export default function AgentPage() {
  return (
    <Suspense>
      <AgentScreen />
    </Suspense>
  );
}

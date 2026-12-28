import type { Metadata } from "next";
import { Suspense } from "react";
import { LeadsScreen } from "@/features/leads/leads-screen";

export const metadata: Metadata = { title: "Leads" };

export default function LeadsPage() {
  // The screen reads ?view=, ?show=, ?layout= and ?new= on the client.
  return (
    <Suspense>
      <LeadsScreen />
    </Suspense>
  );
}

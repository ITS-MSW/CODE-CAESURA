import type { Metadata } from "next";
import { Suspense } from "react";
import { BillingScreen } from "@/features/billing/billing-screen";

export const metadata: Metadata = { title: "Billing" };

// The view comes from the query string, which is only known in the browser.
export default function BillingPage() {
  return (
    <Suspense>
      <BillingScreen />
    </Suspense>
  );
}

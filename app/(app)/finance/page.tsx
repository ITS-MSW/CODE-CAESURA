import type { Metadata } from "next";
import { Suspense } from "react";
import { FinanceScreen } from "@/features/finance/finance-screen";

export const metadata: Metadata = { title: "Finance" };

// The view comes from the query string, which is only known in the browser.
export default function FinancePage() {
  return (
    <Suspense>
      <FinanceScreen />
    </Suspense>
  );
}

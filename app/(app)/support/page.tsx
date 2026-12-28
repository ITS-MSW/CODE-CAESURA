import type { Metadata } from "next";
import { Suspense } from "react";
import { SupportScreen } from "@/features/support/support-screen";

export const metadata: Metadata = { title: "Support" };

// The view comes from the query string, which is only known in the browser.
export default function SupportPage() {
  return (
    <Suspense>
      <SupportScreen />
    </Suspense>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { WorkScreen } from "@/features/work/work-screen";

export const metadata: Metadata = { title: "Work" };

// The view comes from the query string, which is only known in the browser.
export default function WorkPage() {
  return (
    <Suspense>
      <WorkScreen />
    </Suspense>
  );
}

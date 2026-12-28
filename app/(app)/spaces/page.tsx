import type { Metadata } from "next";
import { Suspense } from "react";
import { SpacesScreen } from "@/features/spaces/spaces-screen";

export const metadata: Metadata = { title: "Spaces" };

// The view comes from the query string, which is only known in the browser.
export default function SpacesPage() {
  return (
    <Suspense>
      <SpacesScreen />
    </Suspense>
  );
}

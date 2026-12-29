import type { Metadata } from "next";
import { Suspense } from "react";
import { NetworkScreen } from "@/features/network/network-screen";

export const metadata: Metadata = { title: "Network" };

export default function NetworkPage() {
  // The screen reads ?contact= on the client.
  return (
    <Suspense>
      <NetworkScreen />
    </Suspense>
  );
}

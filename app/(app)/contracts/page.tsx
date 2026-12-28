import type { Metadata } from "next";
import { Suspense } from "react";
import { ContractsScreen } from "@/features/contracts/contracts-screen";

export const metadata: Metadata = { title: "Contracts" };

export default function ContractsPage() {
  // The screen reads ?view= on the client.
  return (
    <Suspense>
      <ContractsScreen />
    </Suspense>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { ContractDetailScreen } from "@/features/contracts/contract-detail-screen";

export const metadata: Metadata = { title: "Contract" };

const decode = (raw: string) => {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
};

export default async function ContractPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // The screen reads ?tab= on the client.
  return (
    <Suspense>
      <ContractDetailScreen id={decode(id)} />
    </Suspense>
  );
}

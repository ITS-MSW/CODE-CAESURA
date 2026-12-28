import type { Metadata } from "next";
import { Suspense } from "react";
import { LeadDetailScreen } from "@/features/leads/lead-detail-screen";

export const metadata: Metadata = { title: "Lead" };

const decode = (raw: string) => {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
};

export default async function LeadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // The screen reads ?tab= on the client.
  return (
    <Suspense>
      <LeadDetailScreen id={decode(id)} />
    </Suspense>
  );
}

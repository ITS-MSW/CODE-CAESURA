import type { Metadata } from "next";
import { Suspense } from "react";
import { ClientDetailScreen } from "@/features/clients/client-detail-screen";

export const metadata: Metadata = { title: "Client" };

const decode = (raw: string) => {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
};

export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // The screen reads ?tab= on the client.
  return (
    <Suspense>
      <ClientDetailScreen id={decode(id)} />
    </Suspense>
  );
}

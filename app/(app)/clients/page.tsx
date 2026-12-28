import type { Metadata } from "next";
import { Suspense } from "react";
import { ClientsScreen } from "@/features/clients/clients-screen";

export const metadata: Metadata = { title: "Clients" };

export default function ClientsPage() {
  // The screen reads ?view=, ?layout=, ?archived= and ?new= on the client.
  return (
    <Suspense>
      <ClientsScreen />
    </Suspense>
  );
}

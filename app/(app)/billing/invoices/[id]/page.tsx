import type { Metadata } from "next";
import { InvoiceScreen } from "@/features/billing/invoice-screen";

export const metadata: Metadata = { title: "Invoice" };

const decode = (raw: string) => {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
};

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // Keyed, so moving from one kept invoice to another opens it fresh.
  return <InvoiceScreen id={decode(id)} key={id} />;
}

import type { Metadata } from "next";
import { InvoiceScreen } from "@/features/finance/invoice-screen";

export const metadata: Metadata = { title: "New invoice" };

/** `?member=<name>` starts the invoice with that member picked. */
export default async function NewInvoicePage({ searchParams }: { searchParams: Promise<{ member?: string | string[] }> }) {
  const { member } = await searchParams;
  const name = Array.isArray(member) ? member[0] : member;
  // Keyed, so a link to another member starts fresh.
  return <InvoiceScreen key={name ?? ""} member={name?.trim() || undefined} />;
}

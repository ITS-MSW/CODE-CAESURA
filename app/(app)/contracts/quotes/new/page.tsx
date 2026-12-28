import type { Metadata } from "next";
import { QuoteScreen } from "@/features/contracts/quote-screen";

export const metadata: Metadata = { title: "New quote" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;

export default async function NewQuotePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  // ?client= starts it for a client, ?lead= for a lead; a lead Leads doesn't know starts it with no client.
  return <QuoteScreen start={{ clientId: one(query.client), leadId: one(query.lead) }} />;
}

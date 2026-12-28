import type { Metadata } from "next";
import { NewContractScreen } from "@/features/contracts/new-contract-screen";

export const metadata: Metadata = { title: "New contract" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;

export default async function NewContractPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  // ?quote= starts it from an accepted quote, ?client= for a client.
  return <NewContractScreen clientId={one(query.client)} quoteId={one(query.quote)} />;
}

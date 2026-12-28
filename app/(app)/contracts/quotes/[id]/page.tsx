import type { Metadata } from "next";
import { QuoteScreen } from "@/features/contracts/quote-screen";

export const metadata: Metadata = { title: "Quote" };

const decode = (raw: string) => {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
};

export default async function QuotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <QuoteScreen id={decode(id)} />;
}

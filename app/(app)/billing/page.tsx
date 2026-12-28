import { toFinance } from "@/features/finance/billing-redirect";

export default async function BillingPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  toFinance("/finance", await searchParams);
}

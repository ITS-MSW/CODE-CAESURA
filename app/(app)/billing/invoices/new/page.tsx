import { toFinance } from "@/features/finance/billing-redirect";

export default async function BillingNewInvoicePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  toFinance("/finance/invoices/new", await searchParams);
}

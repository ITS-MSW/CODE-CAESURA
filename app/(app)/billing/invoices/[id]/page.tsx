import { toFinance } from "@/features/finance/billing-redirect";

export default async function BillingInvoicePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await params;
  toFinance(`/finance/invoices/${id}`, await searchParams);
}

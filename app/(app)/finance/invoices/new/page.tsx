import type { Metadata } from "next";
import { InvoiceScreen } from "@/features/finance/invoice-screen";

export const metadata: Metadata = { title: "New invoice" };

export default function NewInvoicePage() {
  return <InvoiceScreen />;
}

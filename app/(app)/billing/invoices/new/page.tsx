import type { Metadata } from "next";
import { NewInvoiceScreen } from "@/features/billing/new-invoice-screen";

export const metadata: Metadata = { title: "New invoice" };

export default function NewInvoicePage() {
  return <NewInvoiceScreen />;
}

import { WalletIcon } from "@/components/base/icons";
import type { AppModule } from "@/features/types";

export const billingModule: AppModule = {
  href: "/billing",
  icon: WalletIcon,
  group: "Finance",
  id: "billing",
  key: "i",
  keywords: ["payments", "refunds", "receivables", "invoices", "drafts", "credit notes", "revenue", "mrr", "money"],
  label: "Billing",
  shortcuts: [
    { keys: ["1"], label: "Payments" },
    { keys: ["2"], label: "Receivables" },
    { keys: ["3"], label: "Revenue" },
    { keys: ["4"], label: "Invoices" },
    { keys: ["J", "K"], label: "Move through invoices" },
    { keys: ["C"], label: "Duplicate an invoice" },
    { keys: ["⌫"], label: "Discard a draft" },
    { keys: ["N"], label: "New invoice" },
  ],
};

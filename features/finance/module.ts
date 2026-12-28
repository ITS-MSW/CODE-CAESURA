import { WalletIcon } from "@/components/base/icons";
import type { AppModule } from "@/features/types";

export const financeModule: AppModule = {
  group: "Finance",
  href: "/finance",
  icon: WalletIcon,
  id: "finance",
  key: "i",
  keywords: ["billing", "payments", "refunds", "receivables", "invoices", "drafts", "credit notes", "revenue", "mrr", "money"],
  label: "Finance",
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

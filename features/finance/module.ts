import { WalletIcon } from "@/components/base/icons";
import type { AppModule } from "@/features/types";

export const financeModule: AppModule = {
  group: "Finance",
  href: "/finance",
  icon: WalletIcon,
  id: "finance",
  key: "i",
  keywords: ["billing", "overview", "invoices", "payments", "refunds", "receivables", "revenue", "mrr", "price list", "prices", "products", "plans", "credit notes", "money"],
  label: "Finance",
  shortcuts: [
    { keys: ["1"], label: "Overview" },
    { keys: ["2"], label: "Invoices" },
    { keys: ["3"], label: "Payments" },
    { keys: ["4"], label: "Receivables" },
    { keys: ["5"], label: "Revenue" },
    { keys: ["6"], label: "Price list" },
    { keys: ["N"], label: "New invoice, or a product in Price list" },
    { keys: ["J", "K"], label: "Move through a list" },
    { keys: ["X"], label: "Select a row" },
    { keys: ["Space"], label: "Peek at a row" },
    { keys: ["/"], label: "Search the list" },
    { keys: ["⌘", "Z"], label: "Undo" },
  ],
};

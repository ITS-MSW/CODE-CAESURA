import { WalletIcon } from "@/components/base/icons";
import type { AppModule } from "@/features/types";

export const billingModule: AppModule = {
  href: "/billing",
  icon: WalletIcon,
  id: "billing",
  key: "i",
  keywords: ["payments", "refunds", "receivables", "invoices", "revenue", "mrr", "money"],
  label: "Billing",
};

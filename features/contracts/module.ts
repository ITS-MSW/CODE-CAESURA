import { ScrollTextIcon } from "@/components/base/icons";
import type { AppModule } from "@/features/types";

export const contractsModule: AppModule = {
  group: "Sales",
  href: "/contracts",
  icon: ScrollTextIcon,
  id: "contracts",
  key: "t",
  keywords: ["quotes", "proposals", "offers", "agreements", "signatures", "renewals", "terms", "amendments", "sales"],
  label: "Contracts",
  shortcuts: [
    { keys: ["1"], label: "Quotes" },
    { keys: ["2"], label: "Contracts" },
    { keys: ["N"], label: "New quote, or contract in Contracts" },
    { keys: ["Space"], label: "Peek at a row" },
    { keys: ["X"], label: "Select a row" },
    { keys: ["J", "K"], label: "Next or previous" },
    { keys: ["S"], label: "Send a quote, or change seats on a contract" },
    { keys: ["1–5"], label: "Contract tabs" },
    { keys: ["R"], label: "Renew a contract" },
    { keys: ["A"], label: "Amend a contract" },
    { keys: ["P"], label: "Contract as PDF" },
    { keys: ["E"], label: "Email the signer" },
  ],
};

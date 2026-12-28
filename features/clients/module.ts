import { BuildingIcon } from "@/components/base/icons";
import type { AppModule } from "@/features/types";

export const clientsModule: AppModule = {
  href: "/clients",
  icon: BuildingIcon,
  group: "Company",
  id: "clients",
  key: "c",
  keywords: ["companies", "accounts", "customers", "health", "renewals", "mrr", "crm", "contacts"],
  label: "Clients",
  shortcuts: [
    { keys: ["N"], label: "New client" },
    { keys: ["Space"], label: "Peek at a client" },
    { keys: ["↵"], label: "Open a client" },
    { keys: ["X"], label: "Select a client" },
    { keys: ["J", "K"], label: "Next or previous client" },
    { keys: ["1–5"], label: "Record tabs" },
    { keys: ["E"], label: "Email the main contact" },
    { keys: ["I"], label: "New invoice for the client" },
    { keys: ["B"], label: "Book for the client" },
    { keys: ["]"], label: "Details panel" },
  ],
};

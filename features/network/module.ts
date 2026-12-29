import { HandshakeIcon } from "@/components/base/icons";
import type { AppModule } from "@/features/types";

export const networkModule: AppModule = {
  group: "Sales",
  href: "/network",
  icon: HandshakeIcon,
  id: "network",
  key: "n",
  keywords: ["contacts", "people", "brokers", "agents", "landlords", "suppliers", "vendors", "admins", "relationships", "crm", "touches", "introductions"],
  label: "Network",
  shortcuts: [
    { keys: ["N"], label: "Add a contact" },
    { keys: ["J", "K"], label: "Next or previous contact" },
    { keys: ["Space"], label: "Peek at a contact" },
    { keys: ["L"], label: "Log a touch, in a peek" },
    { keys: ["O"], label: "Open the contact's client" },
    { keys: ["X"], label: "Select a contact" },
    { keys: ["⌘Z"], label: "Undo" },
  ],
};

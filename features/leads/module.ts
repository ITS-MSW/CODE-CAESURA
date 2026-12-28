import { FlameIcon } from "@/components/base/icons";
import type { AppModule } from "@/features/types";

export const leadsModule: AppModule = {
  group: "Sales",
  href: "/leads",
  icon: FlameIcon,
  id: "leads",
  key: "l",
  keywords: ["sales", "prospects", "pipeline", "deals", "enquiries", "tours", "crm", "won", "lost", "convert"],
  label: "Leads",
  shortcuts: [
    { keys: ["1"], label: "Leads" },
    { keys: ["2"], label: "Pipeline" },
    { keys: ["N"], label: "New lead" },
    { keys: ["Space"], label: "Peek at a lead" },
    { keys: ["↵"], label: "Open a lead" },
    { keys: ["O"], label: "Open a deal's lead" },
    { keys: ["X"], label: "Select a lead" },
    { keys: ["J", "K"], label: "Next or previous lead" },
    { keys: ["1–4"], label: "Record tabs" },
    { keys: ["L"], label: "Log a call" },
    { keys: ["T"], label: "Plan a tour" },
    { keys: ["Q"], label: "New quote" },
    { keys: ["C"], label: "Convert to a client" },
    { keys: ["X"], label: "Mark lost, in a record" },
    { keys: ["E"], label: "Email the contact" },
    { keys: ["]"], label: "Details panel" },
  ],
};

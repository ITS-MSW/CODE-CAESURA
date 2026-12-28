import { WorkflowIcon } from "@/components/base/icons";
import type { AppModule } from "@/features/types";

export const automationsModule: AppModule = {
  group: "Support",
  href: "/automations",
  icon: WorkflowIcon,
  id: "automations",
  key: "a",
  keywords: ["workflows", "automation", "rules", "triggers", "agents", "ai", "runs", "approvals", "review", "bots"],
  label: "Automations",
  shortcuts: [
    { keys: ["1"], label: "Workflows" },
    { keys: ["2"], label: "Agent runs" },
    { keys: ["↵"], label: "Open a workflow" },
    { keys: ["[", "]"], label: "Previous or next workflow" },
    { keys: ["←", "→"], label: "Step through a run" },
    { keys: ["Space"], label: "Play or pause a run" },
  ],
};

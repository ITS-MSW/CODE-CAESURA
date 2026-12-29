import { WorkflowIcon } from "@/components/base/icons";
import type { AppModule } from "@/features/types";

export const automationsModule: AppModule = {
  group: "Support",
  href: "/automations",
  icon: WorkflowIcon,
  id: "automations",
  key: "a",
  keywords: ["workflows", "automation", "rules", "triggers", "agents", "ai", "runs", "approvals", "review", "bots"],
  badge: () => import("./service").then((m) => m.automationsService.waiting()),
  label: "Automations",
  shortcuts: [
    { keys: ["1"], label: "Workflows" },
    { keys: ["2"], label: "Agent runs" },
    { keys: ["3"], label: "Approvals" },
    { keys: ["N"], label: "New workflow" },
    { keys: ["↵"], label: "Open a workflow" },
    { keys: ["[", "]"], label: "Previous or next workflow" },
    { keys: ["←", "→"], label: "Step through a run" },
    { keys: ["Space"], label: "Play or pause a run" },
    { keys: ["J", "K"], label: "Next or previous proposal" },
    { keys: ["A"], label: "Approve" },
    { keys: ["R"], label: "Reject with a reason" },
    { keys: ["E"], label: "Edit before approving" },
    { keys: ["S"], label: "Snooze" },
    { keys: ["Z"], label: "Undo a decision" },
  ],
};

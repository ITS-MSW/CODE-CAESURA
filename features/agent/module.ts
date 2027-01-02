import { SparklesIcon } from "@/components/base/icons";
import type { AppModule } from "@/features/types";

export const agentModule: AppModule = {
  group: "Work",
  href: "/agent",
  icon: SparklesIcon,
  id: "agent",
  key: "q",
  keywords: ["ai", "assistant", "chat", "ask", "agents", "ledger", "concierge", "model"],
  label: "Agent",
  shortcuts: [
    { keys: ["1"], label: "Home" },
    { keys: ["2"], label: "Chats" },
    { keys: ["3"], label: "Settings" },
    { keys: ["Esc"], label: "Stop the agent" },
    { keys: ["J", "K"], label: "Next or previous agent in Settings" },
    { keys: ["⌘", "S"], label: "Save settings" },
  ],
};

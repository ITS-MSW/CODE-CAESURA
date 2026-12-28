import { MessageSquareDotIcon } from "@/components/base/icons";
import type { AppModule } from "@/features/types";

export const supportModule: AppModule = {
  group: "Support",
  href: "/support",
  icon: MessageSquareDotIcon,
  id: "support",
  key: "h",
  keywords: ["help desk", "helpdesk", "requests", "tickets", "member requests", "issues", "building", "facilities", "maintenance", "chat", "messages", "team chat", "channels", "help center", "articles", "faq", "knowledge base"],
  label: "Support",
  shortcuts: [
    { keys: ["1"], label: "Requests" },
    { keys: ["2"], label: "Issues" },
    { keys: ["3"], label: "Chat" },
    { keys: ["4"], label: "Help center" },
    { keys: ["N"], label: "New issue or article" },
    { keys: ["J", "K"], label: "Next or previous" },
    { keys: ["R"], label: "Reply to a request" },
    { keys: ["E"], label: "Close a request, or edit an article" },
    { keys: ["S"], label: "Snooze a request, or move an issue on" },
    { keys: ["1–4"], label: "Issue priority, in the tracker" },
    { keys: ["A"], label: "Take an issue" },
    { keys: ["X"], label: "Pick an issue" },
    { keys: ["I"], label: "Member details, or article insights" },
    { keys: ["⌘", "Z"], label: "Undo" },
    { keys: ["/"], label: "Search" },
  ],
};

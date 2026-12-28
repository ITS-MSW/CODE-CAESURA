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
    { keys: ["J", "K"], label: "Next or previous" },
    { keys: ["R"], label: "Reply to a request" },
    { keys: ["/"], label: "Search" },
  ],
};

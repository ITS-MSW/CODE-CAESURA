import { MailIcon } from "@/components/base/icons";
import type { AppModule } from "@/features/types";
import { mailService } from "./service";

export const mailModule: AppModule = {
  badge: () => mailService.unread(),
  group: "Work",
  href: "/mail",
  icon: MailIcon,
  id: "mail",
  key: "e",
  keywords: ["email", "inbox", "messages", "compose", "reply", "shared mailbox", "drafts", "scheduled"],
  label: "Mail",
  shortcuts: [
    { keys: ["C"], label: "Compose" },
    { keys: ["J", "K"], label: "Next or previous conversation" },
    { keys: ["R"], label: "Reply" },
    { keys: ["A"], label: "Reply to all" },
    { keys: ["F"], label: "Forward" },
    { keys: ["E"], label: "Archive" },
    { keys: ["#"], label: "Delete" },
    { keys: ["S"], label: "Star" },
    { keys: ["U"], label: "Mark unread" },
    { keys: ["X"], label: "Select" },
    { keys: ["/"], label: "Search mail" },
    { keys: ["Z"], label: "Undo" },
  ],
};

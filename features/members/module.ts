import { UsersIcon } from "@/components/base/icons";
import type { AppModule } from "@/features/types";

export const membersModule: AppModule = {
  href: "/members",
  icon: UsersIcon,
  group: "Company",
  id: "members",
  key: "m",
  keywords: ["companies", "customers", "directory", "accounts", "invite"],
  label: "Members",
  shortcuts: [
    { keys: ["I"], label: "Invite a member" },
    { keys: ["B"], label: "Book for this member" },
    { keys: ["J"], label: "Next member" },
    { keys: ["K"], label: "Previous member" },
  ],
};

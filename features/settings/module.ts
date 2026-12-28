import { SettingsIcon } from "@/components/base/icons";
import type { AppModule } from "@/features/types";

export const settingsModule: AppModule = {
  href: "/settings",
  icon: SettingsIcon,
  id: "settings",
  key: "s",
  keywords: ["account", "profile", "preferences", "notifications", "security", "workspace", "members", "team", "invite"],
  label: "Settings",
  shortcuts: [
    { keys: ["/"], label: "Find a setting" },
    { keys: ["⌘", "S"], label: "Save changes" },
    { keys: ["Esc"], label: "Discard changes" },
  ],
};

import { LayoutGridIcon } from "@/components/base/icons";
import type { AppModule } from "@/features/types";

export const spacesModule: AppModule = {
  group: "Company",
  href: "/spaces",
  icon: LayoutGridIcon,
  id: "spaces",
  key: "p",
  keywords: ["floor plan", "desks", "seating", "offices", "occupancy", "hot desks", "who sits where", "member portal", "member app", "preview"],
  label: "Spaces",
  shortcuts: [
    { keys: ["1"], label: "Floor plan" },
    { keys: ["2"], label: "Member portal" },
    { keys: ["F"], label: "Find desks for a member" },
    { keys: ["Shift", "drag"], label: "Pick desks with a lasso" },
    { keys: ["⌘", "Z"], label: "Undo a desk change" },
  ],
};

import { CalendarDaysIcon } from "@/components/base/icons";
import type { AppModule } from "@/features/types";

export const bookingsModule: AppModule = {
  href: "/bookings",
  icon: CalendarDaysIcon,
  group: "Company",
  id: "bookings",
  key: "b",
  keywords: ["calendar", "rooms", "events", "tours", "reservations", "schedule"],
  label: "Bookings",
  shortcuts: [
    { keys: ["B"], label: "New booking" },
    { keys: ["V"], label: "Calendar or rooms" },
  ],
};

"use client";

import { BookingsCalendar } from "@/components/screens/bookings-calendar";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";
import { bookingsService } from "./service";

const load = () => bookingsService.list();

export function BookingsScreen() {
  const data = useResource(load);
  return <ScreenState resource={data}>{(d) => <BookingsCalendar {...d} className="h-full rounded-none border-0" />}</ScreenState>;
}

"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useSearchParams } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/base/button";
import { ContentSwap } from "@/components/base/content-swap";
import { CircleCheckIcon, PlusIcon } from "@/components/base/icons";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control";
import { Tooltip, TooltipContent, TooltipShortcut, TooltipTrigger } from "@/components/base/tooltip";
import { BookingsCalendar } from "@/components/screens/bookings-calendar";
import { RoomBoard } from "@/components/screens/room-board";
import { ScreenState } from "@/features/shell/screen-state";
import { duration, ease } from "@/lib/motion";
import { useResource } from "@/lib/use-resource";
import { NewBookingDialog } from "./new-booking-dialog";
import { bookingsService } from "./service";
import type { Booking, BookingOptions, BookingsData, RoomsData } from "./types";
import { useKeys } from "@/lib/use-keys";

type View = "calendar" | "rooms";

const load = () => Promise.all([bookingsService.list(), bookingsService.options(), bookingsService.rooms()]);
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC", weekday: "short" });

export function BookingsScreen() {
  const data = useResource(load);
  return <ScreenState resource={data}>{([list, options, rooms]) => <Bookings initial={list} options={options} rooms={rooms} />}</ScreenState>;
}

/**
 * Two views of the same bookings: the month calendar and today's room
 * board, switched with V and kept in the address as ?view=rooms. The bar
 * also saves a new booking (B) through the service.
 */
function Bookings({ initial, options, rooms }: { initial: BookingsData; options: BookingOptions; rooms: RoomsData }) {
  const reduce = useReducedMotion();
  const params = useSearchParams();
  const view: View = params.get("view") === "rooms" ? "rooms" : "calendar";
  // The native history API keeps useSearchParams in sync without a round trip.
  const show = (next: View) => {
    const url = new URL(window.location.href);
    if (next === "rooms") url.searchParams.set("view", "rooms");
    else url.searchParams.delete("view");
    window.history.replaceState(null, "", url);
  };
  const [data, setData] = React.useState(initial);
  const [version, setVersion] = React.useState(0);
  const [adding, setAdding] = React.useState(false);
  const [added, setAdded] = React.useState<Booking | null>(null);
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  useKeys({ b: () => setAdding(true), v: () => show(view === "rooms" ? "calendar" : "rooms") }, adding);

  const onCreated = async (booking: Booking) => {
    // The booking is saved; a failed refresh only means the calendar catches up on the next visit.
    const fresh = await bookingsService.list().catch(() => null);
    if (fresh) {
      setData(fresh);
      setVersion((v) => v + 1);
    }
    setAdded(booking);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setAdded(null), 5000);
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-11 shrink-0 items-center gap-3 border-b px-4">
        <Tooltip>
          <TooltipTrigger render={<span className="flex" />}>
            <SegmentedControl aria-keyshortcuts="V" aria-label="View" onValueChange={(v) => v && show(v as View)} value={view}>
              <SegmentedControlItem size="sm" value="calendar">
                Calendar
              </SegmentedControlItem>
              <SegmentedControlItem size="sm" value="rooms">
                Rooms
              </SegmentedControlItem>
            </SegmentedControl>
          </TooltipTrigger>
          <TooltipContent>
            Switch view <TooltipShortcut>V</TooltipShortcut>
          </TooltipContent>
        </Tooltip>
        <div aria-live="polite" className="min-w-0 flex-1">
          <AnimatePresence initial={false}>
            {added && (
              <motion.p
                animate={{ opacity: 1, y: 0 }}
                className="flex min-w-0 items-center gap-1.5 text-sm"
                exit={{ opacity: 0, transition: { duration: duration.fast } }}
                initial={reduce ? false : { opacity: 0, y: 4 }}
                key={added.id}
                transition={{ duration: duration.fast, ease: ease.out }}
              >
                <CircleCheckIcon className="size-4 shrink-0 text-success" />
                <span className="truncate">
                  {added.title} <span className="text-muted-foreground">· {day(added.start)}</span>
                </span>
              </motion.p>
            )}
          </AnimatePresence>
        </div>
        <Tooltip>
          <TooltipTrigger render={<Button aria-keyshortcuts="B" onClick={() => setAdding(true)} size="sm" />}>
            <PlusIcon className="size-3.5" variant="stroke" /> <span className="max-sm:sr-only">New booking</span>
          </TooltipTrigger>
          <TooltipContent>
            New booking <TooltipShortcut>B</TooltipShortcut>
          </TooltipContent>
        </Tooltip>
      </div>
      <ContentSwap className="flex min-h-0 flex-1 flex-col" id={view}>
        {view === "rooms" ? (
          <RoomBoard {...rooms} className="min-h-0 flex-1 overflow-y-auto rounded-none border-0" />
        ) : (
          <BookingsCalendar {...data} className="min-h-0 flex-1 rounded-none border-0" key={version} />
        )}
      </ContentSwap>
      <NewBookingDialog onCreated={(b) => void onCreated(b)} onOpenChange={setAdding} open={adding} options={options} />
    </div>
  );
}

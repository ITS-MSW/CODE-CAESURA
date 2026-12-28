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
import type { Booking, BookingOptions, RoomBooking } from "./types";
import { useKeys } from "@/lib/use-keys";
import { useSave } from "@/lib/use-saver";

type View = "calendar" | "rooms";

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
/** Library screens draw their own card; inside the app frame they fill the area instead. */
const FILL = "min-h-0 flex-1 rounded-none border-0";
const loadOptions = () => bookingsService.options();
const loadCalendar = () => bookingsService.list();
const loadRooms = () => bookingsService.rooms();
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC", weekday: "short" });

/** Sets or clears one search param. The native history API keeps useSearchParams in sync without a round trip. */
function setParam(name: string, value: string | null) {
  const url = new URL(window.location.href);
  if (value === null) url.searchParams.delete(name);
  else url.searchParams.set(name, value);
  window.history.replaceState(null, "", url);
}

export function BookingsScreen() {
  const options = useResource(loadOptions);
  return <ScreenState resource={options}>{(data) => <Bookings options={data} />}</ScreenState>;
}

/**
 * Two views of the same bookings: the month calendar and today's room
 * board, switched with V. Each saves its changes as they happen and loads
 * what is stored when it opens. The address keeps the view (?view=rooms),
 * the month (?month=) and the location (?location=), so a reload lands
 * where the person was. The bar books anything the calendar's own panel
 * can't (works, a member, set hours, longer repeats) with a clash check (B).
 */
function Bookings({ options }: { options: BookingOptions }) {
  const reduce = useReducedMotion();
  const params = useSearchParams();
  const view: View = params.get("view") === "rooms" ? "rooms" : "calendar";
  const show = (next: View) => setParam("view", next === "rooms" ? "rooms" : null);
  // Seeded from the address and mirrored back to it, so a remount reads the month it should.
  const [month, setMonthState] = React.useState(() => {
    const asked = params.get("month");
    return asked && MONTH.test(asked) ? asked : options.today.slice(0, 7);
  });
  const setMonth = (next: string) => {
    setMonthState(next);
    setParam("month", next === options.today.slice(0, 7) ? null : next);
  };
  const [location, setLocationState] = React.useState(() => params.get("location") ?? undefined);
  const setLocation = (next: string) => {
    setLocationState(next);
    setParam("location", next);
  };
  const [version, setVersion] = React.useState(0);
  const [adding, setAdding] = React.useState(false);
  const [added, setAdded] = React.useState<Booking | null>(null);
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  useKeys({ b: () => setAdding(true), v: () => show(view === "rooms" ? "calendar" : "rooms") }, adding);

  // The calendar opens again on the new booking's month, loading it with everything else stored.
  const onCreated = (booking: Booking) => {
    setMonth(booking.start.slice(0, 7));
    setVersion((v) => v + 1);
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
        {view === "rooms" ? <RoomsView location={location} onLocationChange={setLocation} /> : <CalendarView key={version} month={month} onMonthChange={setMonth} />}
      </ContentSwap>
      <NewBookingDialog onCreated={onCreated} onOpenChange={setAdding} open={adding} options={options} />
    </div>
  );
}

function CalendarView({ month, onMonthChange }: { month: string; onMonthChange: (month: string) => void }) {
  const resource = useResource(loadCalendar);
  const save = useSave(resource.reload);
  const s = bookingsService;
  return (
    <ScreenState resource={resource}>
      {(data) => (
        <BookingsCalendar
          {...data}
          className={FILL}
          initialMonth={month}
          onCancel={save(s.cancel)}
          onCancelUndo={save(s.restore)}
          onConfirm={save(s.confirm)}
          onConfirmUndo={save(s.unconfirm)}
          onCreate={save(s.add)}
          onCreateUndo={save(s.remove)}
          onDuplicate={save(s.duplicate)}
          onMonthChange={onMonthChange}
          onMove={save(s.reschedule)}
          onOccurrenceChange={save(s.setOccurrence)}
          // A cleared title isn't saved; the stored one comes back on the next visit unless a new one is typed.
          onRename={save((id: string, title: string) => (title.trim() ? s.rename(id, title) : Promise.resolve()))}
        />
      )}
    </ScreenState>
  );
}

function RoomsView({ location, onLocationChange }: { location?: string; onLocationChange: (id: string) => void }) {
  const resource = useResource(loadRooms);
  const save = useSave(resource.reload);
  const s = bookingsService;
  return (
    <ScreenState resource={resource}>
      {(data) => (
        <RoomBoard
          {...data}
          className={`${FILL} overflow-y-auto`}
          initialLocationId={location}
          onCancel={save(s.cancelRoomBooking)}
          onCancelUndo={save(s.restoreRoomBooking)}
          onCheckIn={save(s.checkIn)}
          onCheckInUndo={save(s.undoCheckIn)}
          onCreate={save((booking: RoomBooking, locationId: string) => s.bookRoom(locationId, booking))}
          onCreateUndo={save(s.unbookRoom)}
          onLocationChange={onLocationChange}
          onMove={save(s.moveRoomBooking)}
          onResize={save(s.resizeRoomBooking)}
        />
      )}
    </ScreenState>
  );
}

"use client";

import { useSearchParams } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/base/button";
import { ContentSwap } from "@/components/base/content-swap";
import { PlusIcon } from "@/components/base/icons";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control";
import { toast } from "@/components/base/toast";
import { Tooltip, TooltipContent, TooltipShortcut, TooltipTrigger } from "@/components/base/tooltip";
import { BookingsCalendar } from "@/components/screens/bookings-calendar";
import { RoomBoard } from "@/components/screens/room-board";
import { useSession } from "@/features/auth/session";
import { ScreenState } from "@/features/shell/screen-state";
import { useKeys } from "@/lib/use-keys";
import { useResource } from "@/lib/use-resource";
import { setParam, useSave } from "@/lib/use-saver";
import { type BookingDraft, NewBookingDialog } from "./new-booking-dialog";
import { bookingsService } from "./service";
import type { Booking, BookingOptions, RoomBooking } from "./types";
import { PageBar } from "@/features/shell/page-actions";

type View = "calendar" | "rooms";

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
/** Library screens draw their own card; inside the app frame they fill the area instead. */
const FILL = "min-h-0 flex-1 rounded-none border-0";
const loadOptions = () => bookingsService.options();
const loadCalendar = () => bookingsService.list();
const loadRooms = () => bookingsService.rooms();
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC", weekday: "short" });

export function BookingsScreen() {
  const options = useResource(loadOptions);
  return <ScreenState resource={options}>{(data) => <Bookings options={data} />}</ScreenState>;
}

/**
 * Two views of the same bookings: the month calendar and today's room
 * board, switched with V. Each saves its changes as they happen and loads
 * what is stored when it opens. The address keeps the view (?view=rooms),
 * the month (?month=) and the location (?location=), so a reload lands
 * where the person was; without one, the rooms open at the signed-in
 * workspace. The bar books anything the calendar's own panel can't
 * (works, a member, set hours, longer repeats) with a clash check (B),
 * and `?new=1&member=` opens it for a member, as a profile's Book does.
 */
function Bookings({ options }: { options: BookingOptions }) {
  const params = useSearchParams();
  const { state } = useSession();
  const workspace = state.status === "in" ? state.session.workspace : undefined;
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
  const [location, setLocationState] = React.useState(() => params.get("location") ?? workspace?.id);
  const setLocation = (next: string) => {
    setLocationState(next);
    setParam("location", next);
  };
  const [version, setVersion] = React.useState(0);
  // A link that asks for a new booking opens the form once, filled in; the address then forgets it.
  const [draft, setDraft] = React.useState<BookingDraft | null>(() => (params.get("new") ? { member: params.get("member")?.trim().slice(0, 80) || undefined } : null));
  React.useEffect(() => {
    setParam("new", null);
    setParam("member", null);
  }, []);
  const adding = draft !== null;
  const add = () => setDraft({});
  useKeys({ b: add, v: () => show(view === "rooms" ? "calendar" : "rooms") }, adding);

  // The calendar opens on the new booking's month and loads it with everything else stored; undo takes it out again.
  const onCreated = (booking: Booking) => {
    show("calendar");
    setMonth(booking.start.slice(0, 7));
    setVersion((v) => v + 1);
    toast(`Booked ${booking.title}`, {
      action: {
        label: "Undo",
        onAction: () =>
          bookingsService.remove(booking.id).then(
            () => setVersion((v) => v + 1),
            (err: unknown) => {
              toast.error(err instanceof Error ? err.message : `${booking.title} is still booked.`);
              throw err;
            },
          ),
      },
      description: [day(booking.start), booking.time, booking.location].filter(Boolean).join(" · "),
    });
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PageBar
        actions={
          <Tooltip>
            <TooltipTrigger render={<Button aria-keyshortcuts="B" aria-label="New booking" onClick={add} size="sm" />}>
              <PlusIcon className="size-3.5" variant="stroke" /> <span className="max-lg:hidden">New booking</span>
            </TooltipTrigger>
            <TooltipContent>
              New booking <TooltipShortcut>B</TooltipShortcut>
            </TooltipContent>
          </Tooltip>
        }
        nav={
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
        }
      />
      <ContentSwap className="flex min-h-0 flex-1 flex-col" id={view}>
        {view === "rooms" ? <RoomsView location={location} onLocationChange={setLocation} /> : <CalendarView key={version} month={month} onMonthChange={setMonth} />}
      </ContentSwap>
      <NewBookingDialog
        initial={draft ? { location: workspace?.name, ...draft } : undefined}
        onCreated={onCreated}
        onOpenChange={(open) => !open && setDraft(null)}
        open={adding}
        options={options}
      />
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

"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import * as React from "react";
import { Button } from "@/components/base/button";
import { CircleCheckIcon, PlusIcon } from "@/components/base/icons";
import { Tooltip, TooltipContent, TooltipShortcut, TooltipTrigger } from "@/components/base/tooltip";
import { BookingsCalendar } from "@/components/screens/bookings-calendar";
import { ScreenState } from "@/features/shell/screen-state";
import { duration, ease } from "@/lib/motion";
import { useResource } from "@/lib/use-resource";
import { NewBookingDialog } from "./new-booking-dialog";
import { bookingsService } from "./service";
import type { Booking, BookingOptions, BookingsData } from "./types";
import { useKeys } from "./use-keys";

const load = () => Promise.all([bookingsService.list(), bookingsService.options()]);
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC", weekday: "short" });

export function BookingsScreen() {
  const data = useResource(load);
  return <ScreenState resource={data}>{([list, options]) => <Bookings initial={list} options={options} />}</ScreenState>;
}

/** The month calendar under a bar that saves a new booking (B) through the service. */
function Bookings({ initial, options }: { initial: BookingsData; options: BookingOptions }) {
  const reduce = useReducedMotion();
  const [data, setData] = React.useState(initial);
  const [version, setVersion] = React.useState(0);
  const [adding, setAdding] = React.useState(false);
  const [added, setAdded] = React.useState<Booking | null>(null);
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  useKeys({ b: () => setAdding(true) }, adding);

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
      <div className="flex h-11 shrink-0 items-center gap-2 border-b px-4">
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
            <PlusIcon className="size-3.5" variant="stroke" /> New booking
          </TooltipTrigger>
          <TooltipContent>
            New booking <TooltipShortcut>B</TooltipShortcut>
          </TooltipContent>
        </Tooltip>
      </div>
      <BookingsCalendar {...data} className="min-h-0 flex-1 rounded-none border-0" key={version} />
      <NewBookingDialog onCreated={(b) => void onCreated(b)} onOpenChange={setAdding} open={adding} options={options} />
    </div>
  );
}

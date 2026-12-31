"use client";

import { HOURS, type HourId } from "./hours";

/**
 * The light on the page follows the clock: a faint violet glow that crosses
 * from the left in the morning to the right by evening, and deepens as it goes.
 */
export function Daylight({ hour }: { hour: HourId }) {
  const step = HOURS.findIndex((h) => h.id === hour);
  const way = step / (HOURS.length - 1);
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div
        className="absolute -top-[40vmax] left-0 size-[90vmax] rounded-full bg-primary blur-[18vmax] transition-[translate,opacity] duration-[1200ms] ease-in-out motion-reduce:transition-none"
        style={{ opacity: 0.05 + way * 0.11, translate: `calc(${way * 100}vw - 45vmax) 0` }}
      />
    </div>
  );
}

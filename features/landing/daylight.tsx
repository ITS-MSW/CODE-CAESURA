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
        className="absolute -top-[60vmax] left-0 size-[120vmax] bg-[radial-gradient(closest-side,var(--color-primary),transparent)] transition-[translate,opacity] duration-[1200ms] ease-in-out motion-reduce:transition-none"
        style={{ opacity: 0.07 + way * 0.13, translate: `calc(${way * 100}vw - 60vmax) 0` }}
      />
    </div>
  );
}

"use client";

import { type MotionValue, motion, useTransform } from "motion/react";
import { useDay } from "./day";
import { centre, type Rect } from "./geometry";
import { clock } from "./screens/clock-format";
import { CLIENT } from "./service";
import { finale, FLIGHTS, inOut, lit, span } from "./timeline";

const ROOMS = [0, 1, 2] as const;
const pct = (n: number) => `${n * 100}%`;

/** Which of the light's journeys is under way, and how far along. */
const trip = (v: number) => {
  const i = v < FLIGHTS[1][0] ? 0 : 1;
  return { i, t: span(v, FLIGHTS[i][0], FLIGHTS[i][1]) };
};

/** Each room's share of the violet light, laid on the building. Brighter once the visitor has done its part. */
export function Lamps({ u, rooms }: { u: MotionValue<number>; rooms: readonly Rect[] }) {
  const { day } = useDay();
  const done = [day.booking, day.deal, day.invoice];
  return ROOMS.map((i) => <Lamp done={Boolean(done[i])} key={i} room={rooms[i]!} u={u} which={i} />);
}

function Lamp({ u, room, which, done }: { u: MotionValue<number>; room: Rect; which: 0 | 1 | 2; done: boolean }) {
  const opacity = useTransform(u, (v) => lit(v, which) * (done ? 1 : 0.62 + finale(v) * 0.18));
  // The glow spills past the room; the pane itself is the room's shape.
  const spill = done ? 1.3 : 0.7;
  return (
    <motion.span className="absolute mix-blend-multiply dark:mix-blend-screen" style={{ height: pct(room.h), left: pct(room.x), opacity, top: pct(room.y), width: pct(room.w) }}>
      <span className="absolute bg-[radial-gradient(closest-side,var(--color-primary),transparent)]" style={{ inset: `${-spill * 50}%` }} />
      <span className="absolute inset-0 rounded-sm bg-primary/45 blur-[2px]" />
    </motion.span>
  );
}

/** The light on its way from one room to the next, saying what it carries. */
export function Flight({ u, rooms, width }: { u: MotionValue<number>; rooms: (v: number) => readonly Rect[]; width: number }) {
  const { day } = useDay();
  const carried = [day.booking ? `${day.booking.room}, ${clock(day.booking.start)}` : "Tour, 08:30", `${day.deal?.company ?? CLIENT.company}, signed`];

  const at = (v: number, lag = 0) => {
    const { i, t } = trip(v);
    const e = inOut(Math.max(0, t - lag));
    const now = rooms(v);
    const a = centre(now[i]!);
    const b = centre(now[i + 1]!);
    return { x: a.x + (b.x - a.x) * e - Math.sin(Math.PI * e) * 60, y: a.y + (b.y - a.y) * e };
  };
  const opacity = useTransform(u, (v) => {
    const { t } = trip(v);
    return Math.min(span(t, 0, 0.15), 1 - span(t, 0.88, 1));
  });
  const x = useTransform(u, (v) => at(v).x);
  const y = useTransform(u, (v) => at(v).y);
  const nearX = useTransform(u, (v) => at(v, 0.07).x);
  const nearY = useTransform(u, (v) => at(v, 0.07).y);
  const farX = useTransform(u, (v) => at(v, 0.14).x);
  const farY = useTransform(u, (v) => at(v, 0.14).y);
  // The words sit beside the light, and never run off the screen.
  const labelX = useTransform(u, (v) => Math.min(width - 300, Math.max(12, at(v).x + 22)));
  const first = useTransform(u, (v) => (trip(v).i === 0 ? 1 : 0));
  const second = useTransform(first, (n) => 1 - n);

  return (
    <motion.div aria-hidden className="pointer-events-none absolute inset-0 z-10" style={{ opacity }}>
      <motion.span className="absolute -mt-1 -ml-1 size-2 rounded-full bg-primary/40" style={{ left: farX, top: farY }} />
      <motion.span className="absolute -mt-1.5 -ml-1.5 size-3 rounded-full bg-primary/70" style={{ left: nearX, top: nearY }} />
      <motion.span className="absolute -mt-2.5 -ml-2.5 size-5 rounded-full bg-primary shadow-[0_0_48px_20px] shadow-primary/60" style={{ left: x, top: y }}>
        <span className="absolute inset-[6px] rounded-full bg-primary-foreground" />
      </motion.span>
      <motion.span className="absolute -mt-4 grid rounded-full border bg-popover px-3 py-1.5 font-medium text-popover-foreground text-sm tabular-nums shadow-xl" style={{ left: labelX, top: y }}>
        {[first, second].map((shown, i) => (
          <motion.span className="col-start-1 row-start-1 max-w-64 truncate" key={i === 0 ? "booking" : "deal"} style={{ opacity: shown }}>
            {carried[i]}
          </motion.span>
        ))}
      </motion.span>
    </motion.div>
  );
}

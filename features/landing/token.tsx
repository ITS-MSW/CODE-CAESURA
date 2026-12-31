"use client";

import { type MotionValue, motion, useMotionValueEvent, useTransform } from "motion/react";
import * as React from "react";
import { GradientAvatar } from "@/components/base/gradient-avatar";
import { lerp, mix, type Rect } from "./geometry";
import { span } from "./timeline";
import { CLIENT, CLIENT_DEAL } from "./service";

/** Where something sits inside a screen: a selector, or words the element holds. */
type Anchor = { selector: string } | { text: string };

interface Hop {
  from: { anchor: Anchor; phone?: Anchor; title: string; line: string };
  to: { anchor: Anchor; phone?: Anchor; title: string; line: string };
}

const TOUR: Anchor = { selector: '[aria-label^="Tour,"]' };
const DEAL: Anchor = { selector: `[data-deal="${CLIENT_DEAL}"]` };

/** One thing carried from each screen to the next: a booking becomes a client, a client becomes a deal, a deal an invoice. */
const HOPS: Hop[] = [
  {
    from: { anchor: { text: "Room bookings a day" }, line: "Today", phone: { text: "Room bookings" }, title: "Room bookings" },
    to: { anchor: TOUR, line: "Tour, 08:30", phone: { text: "Tour" }, title: CLIENT.company },
  },
  {
    from: { anchor: TOUR, line: "Tour, 08:30", phone: { text: "Tour" }, title: CLIENT.company },
    to: { anchor: DEAL, line: `€5,600 a month, ${CLIENT.seats} seats`, phone: { text: CLIENT.company }, title: CLIENT.company },
  },
  {
    from: { anchor: DEAL, line: `€5,600 a month, ${CLIENT.seats} seats`, phone: { text: CLIENT.company }, title: CLIENT.company },
    to: { anchor: { text: CLIENT.company }, line: "January invoice", title: CLIENT.company },
  },
];

function find(root: HTMLElement, anchor: Anchor): Element | null {
  if ("selector" in anchor) return root.querySelector(anchor.selector);
  // The smallest control or line that says it, controls first.
  for (const kinds of ["button", "li, p, span"]) {
    const found = [...root.querySelectorAll(kinds)].filter((el) => el.textContent?.includes(anchor.text) && el.getBoundingClientRect().width > 0);
    if (found.length) return found.reduce((a, b) => (b.textContent!.length < a.textContent!.length ? b : a));
  }
  return null;
}

/** The anchor's box in the screen's own coordinates, whatever the screen is scaled or moved by. */
function locate(root: HTMLElement | null, anchor: Anchor): Rect | null {
  const el = root && find(root, anchor);
  if (!root || !el) return null;
  const screen = root.getBoundingClientRect();
  const box = el.getBoundingClientRect();
  const scale = screen.width / root.offsetWidth || 1;
  const rect = { h: box.height / scale, w: box.width / scale, x: (box.left - screen.left) / scale, y: (box.top - screen.top) / scale };
  const inside = rect.x + rect.w > 0 && rect.y + rect.h > 0 && rect.x < root.offsetWidth && rect.y < root.offsetHeight;
  return inside ? rect : null;
}

/** The card in flight, and the ring where it lands. Both live over the screens. */
export function Token({ scene, screens, phone, size }: { scene: MotionValue<number>; screens: React.RefObject<(HTMLElement | null)[]>; phone: boolean; size: string }) {
  const [ends, setEnds] = React.useState<{ hop: number; from: Rect; to: Rect } | null>(null);
  const measured = React.useRef("");

  // Look for both ends as a hop starts, when the screens hold what they'll hold.
  useMotionValueEvent(scene, "change", (v) => {
    const hop = Math.min(HOPS.length - 1, Math.floor(v));
    const t = v - hop;
    if (t <= 0.001 || t >= 0.999) return;
    const key = `${hop}:${size}`;
    if (measured.current === key) return;
    const { from, to } = HOPS[hop]!;
    const a = locate(screens.current[hop] ?? null, (phone && from.phone) || from.anchor);
    const b = locate(screens.current[hop + 1] ?? null, (phone && to.phone) || to.anchor);
    if (!a || !b) return;
    measured.current = key;
    setEnds({ from: a, hop, to: b });
  });

  const local = useTransform(scene, (v) => (ends ? Math.min(1, Math.max(0, v - ends.hop)) : 0));
  const box = (t: number): Rect => {
    if (!ends) return { h: 0, w: 0, x: 0, y: 0 };
    const rect = mix(ends.from, ends.to, t);
    // Mid-flight it's a card you can read, lifted over the seam.
    const lift = Math.sin(Math.PI * t);
    const w = lerp(rect.w, 272, lift);
    const h = lerp(rect.h, 68, lift);
    return { h, w, x: rect.x + rect.w / 2 - w / 2, y: rect.y + rect.h / 2 - h / 2 - lift * 64 };
  };
  const x = useTransform(local, (t) => box(t).x);
  const y = useTransform(local, (t) => box(t).y);
  const width = useTransform(local, (t) => box(t).w);
  const height = useTransform(local, (t) => box(t).h);
  const opacity = useTransform(local, (t) => Math.min(span(t, 0, 0.12), 1 - span(t, 0.9, 1)));
  const before = useTransform(local, (t) => 1 - span(t, 0.38, 0.55));
  const after = useTransform(local, (t) => span(t, 0.45, 0.62));
  // The ring shows as the card lands and lets go as the visitor reads on.
  const ring = useTransform(scene, (v) => (ends ? Math.max(0, 1 - Math.abs(v - ends.hop - 1) * 12) : 0));

  if (!ends) return null;
  const hop = HOPS[ends.hop]!;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-20">
      <motion.span className="absolute rounded-lg ring-2 ring-primary" style={{ height: ends.to.h, left: ends.to.x, opacity: ring, top: ends.to.y, width: ends.to.w }} />
      <motion.div className="absolute top-0 left-0 overflow-hidden rounded-xl border border-primary/40 bg-popover text-popover-foreground shadow-2xl" style={{ height, opacity, width, x, y }}>
        {([["before", hop.from, before], ["after", hop.to, after]] as const).map(([key, face, shown]) => (
          <motion.div className="absolute inset-0 flex items-center gap-3 px-3" key={key} style={{ opacity: shown }}>
            <GradientAvatar name={face.title} shape="square" size="md" variant="initials" />
            <span className="min-w-0">
              <span className="block truncate font-medium text-sm">{face.title}</span>
              <span className="block truncate text-muted-foreground text-xs tabular-nums">{face.line}</span>
            </span>
          </motion.div>
        ))}
      </motion.div>
    </div>
  );
}

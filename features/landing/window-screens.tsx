"use client";

import { type MotionValue, motion, useTransform } from "motion/react";
import * as React from "react";
import { cn } from "@/lib/utils";
import { SCREENS } from "./frame";
import { Dashboard } from "./screens/dashboard";
import { Invoice } from "./screens/invoice";
import { Rooms } from "./screens/rooms";
import { Sales } from "./screens/sales";

export const CONTENT = [Dashboard, Rooms, Sales, Invoice];

/** A screen's place while the window moves from one to the next. */
export function Layer({ index, scene, live, phone, register }: { index: number; scene: MotionValue<number>; live: boolean; phone: boolean; register: (index: number, el: HTMLElement | null) => void }) {
  const Screen = CONTENT[index]!;
  // Negative while arriving from the right, positive while leaving to the left.
  const away = useTransform(scene, (v) => Math.min(1, Math.max(-1, v - index)));
  const visibility = useTransform(away, (d) => (Math.abs(d) < 1 ? "visible" : "hidden"));
  // The seam of the next screen cuts across this one, right to left.
  const clipPath = useTransform(away, (d) => (d === 0 ? "none" : d < 0 ? `inset(0 0 0 ${-d * 100}%)` : `inset(0 ${d * 100}% 0 0)`));
  const x = useTransform(away, (d) => `${-d * 7}%`);
  const scale = useTransform(away, (d) => 1 - Math.max(0, d) * 0.05);
  const filter = useTransform(away, (d) => (d > 0 ? `brightness(${1 - d * 0.3})` : "none"));
  return (
    <motion.section
      aria-label={SCREENS[index]!.title}
      className={cn("absolute inset-0 flex flex-col bg-card", phone && "overflow-hidden p-4")}
      inert={!live}
      ref={(el: HTMLElement | null) => register(index, el)}
      style={{ clipPath, filter, scale, visibility, x, zIndex: index }}
    >
      <Screen phone={phone} />
    </motion.section>
  );
}

/** The pause itself, drawn down the seam between two screens. */
export function Seam({ scene }: { scene: MotionValue<number> }) {
  const left = useTransform(scene, (v) => `${(1 - (v - Math.floor(v))) * 100}%`);
  const opacity = useTransform(scene, (v) => Math.min(1, Math.sin(Math.PI * (v - Math.floor(v))) * 4));
  return (
    <motion.span aria-hidden className="pointer-events-none absolute inset-y-6 z-10 -ml-1.5 flex gap-[5px]" style={{ left, opacity }}>
      <span className="w-[3px] rounded-full bg-primary shadow-[0_0_24px_4px] shadow-primary/50" />
      <span className="w-[3px] rounded-full bg-primary shadow-[0_0_24px_4px] shadow-primary/50" />
    </motion.span>
  );
}

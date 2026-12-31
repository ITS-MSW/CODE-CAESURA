"use client";

import { type MotionValue, motion, useTransform } from "motion/react";
import type * as React from "react";
import { modules } from "@/features/modules";
import { lerp } from "./geometry";
import { WORKSPACE } from "./service";

/** The four screens of the window, in the order the page shows them. */
export const SCREENS = [
  { module: "dashboard", title: "Dashboard" },
  { module: "bookings", title: "Rooms" },
  { module: "leads", title: "Pipeline" },
  { module: "finance", title: "Invoice" },
] as const;

/** The rail's row height: a 32px icon and a 4px gap. */
const PITCH = 36;
const RAIL = SCREENS.map((s) => modules.findIndex((m) => m.id === s.module));

/** A column of words that rolls so the `at`th one shows. */
export function Roll({ words, at, line, className }: { words: readonly string[]; at: MotionValue<number>; line: number; className?: string }) {
  const y = useTransform(at, (v) => -v * line);
  return (
    <span className={className} style={{ display: "block", height: line, overflow: "hidden" }}>
      <motion.span className="block" style={{ y }}>
        {words.map((word) => (
          <span className="block whitespace-nowrap" key={word} style={{ height: line, lineHeight: `${line}px` }}>
            {word}
          </span>
        ))}
      </motion.span>
    </span>
  );
}

/** The app's window: who it belongs to, the modules down the side, and the screen. */
export function Frame({ scene, phone, children }: { scene: MotionValue<number>; phone: boolean; children: React.ReactNode }) {
  const lit = useTransform(scene, (v) => {
    const i = Math.min(SCREENS.length - 2, Math.max(0, Math.floor(v)));
    return lerp(RAIL[i] ?? 0, RAIL[i + 1] ?? 0, v - i) * PITCH;
  });
  return (
    <div className="flex size-full flex-col overflow-hidden rounded-2xl border bg-card">
      <div className="flex h-11 shrink-0 items-center gap-2.5 border-b px-3 text-sm">
        <span className="grid size-6 shrink-0 place-items-center rounded-md bg-foreground font-semibold text-background text-xs">{WORKSPACE[0]}</span>
        <span className="font-medium">{WORKSPACE}</span>
        <span className="text-muted-foreground">/</span>
        <Roll at={scene} className="text-muted-foreground" line={20} words={SCREENS.map((s) => s.title)} />
      </div>
      <div className="flex min-h-0 flex-1">
        {!phone && (
          <div aria-hidden className="relative flex w-12 shrink-0 flex-col items-center gap-1 overflow-hidden border-r bg-sidebar py-2">
            <motion.span className="absolute top-2 size-8 rounded-lg bg-selected" style={{ y: lit }} />
            {modules.map((m) => (
              <span className="relative grid size-8 shrink-0 place-items-center text-muted-foreground" key={m.id}>
                <m.icon className="size-4" />
              </span>
            ))}
          </div>
        )}
        <div className="relative min-w-0 flex-1 overflow-hidden">{children}</div>
      </div>
    </div>
  );
}

"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type * as React from "react";
import { duration, ease } from "@/lib/motion";
import { Art } from "./art";
import { hourOf, type HourId } from "./hours";

/** What an earlier hour handed to this one, shown only when the visitor did it. */
function Carried({ text }: { text: string | null }) {
  const reduce = useReducedMotion();
  return (
    <div aria-live="polite" className="mt-5 min-h-6">
      <AnimatePresence mode="popLayout">
        {text && (
          <motion.p
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex max-w-full items-center gap-2 rounded-full border bg-card px-3 py-1 text-sm shadow-xs"
            exit={{ opacity: 0 }}
            initial={{ opacity: 0, y: reduce ? 0 : 6 }}
            key={text}
            transition={{ duration: duration.slow, ease: ease.out }}
          >
            <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-primary" />
            <span className="truncate">{text}</span>
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

/** One hour of the day: its time, a headline, one line, the room, and the live window. */
export function Hour({ id, carried = null, children }: { id: HourId; carried?: string | null; children: React.ReactNode }) {
  const hour = hourOf(id);
  return (
    <section aria-labelledby={`${id}-title`} className="mx-auto w-full max-w-6xl scroll-mt-16 px-4 pt-24 md:px-6 md:pt-32" id={id}>
      <div className="mb-8 grid items-end gap-x-10 gap-y-4 md:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
        <div className="min-w-0 md:pb-6">
          <p className="mb-4 flex items-baseline gap-3 text-sm">
            <span className="font-mono text-primary tabular-nums">{hour.at}</span>
            <span className="text-muted-foreground">{hour.name}</span>
          </p>
          <h2 className="text-balance text-balance font-semibold text-4xl tracking-tighter md:text-6xl" id={`${id}-title`}>
            {"title" in hour ? hour.title : hour.name}
          </h2>
          {"line" in hour && <p className="mt-3 text-pretty text-lg text-muted-foreground">{hour.line}</p>}
          <Carried text={carried} />
        </div>
        {"art" in hour && <Art className="max-md:mx-auto max-md:max-w-sm max-md:-order-1" name={hour.art} />}
      </div>
      {children}
    </section>
  );
}

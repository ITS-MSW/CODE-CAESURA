"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { Button } from "@/components/base/button";
import { ArrowRightIcon, ArrowUpIcon, CheckIcon } from "@/components/base/icons";
import { NumberTicker } from "@/components/base/number-ticker";
import { duration, ease } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { useDay, workspaceName } from "./day";
import { goTo, hourOf } from "./hours";
import { outcomes } from "./outcomes";

/** 21:00: what the visitor did, hour by hour, with a way back to what they skipped. */
export function Close() {
  const { day } = useDay();
  const reduce = useReducedMotion();
  const rows = outcomes(day);
  const done = rows.filter((r) => r.done).length;
  return (
    <div className="dark mt-32 bg-background text-foreground">
      <section aria-labelledby="close-title" className="mx-auto grid w-full max-w-6xl scroll-mt-0 gap-12 px-4 py-28 md:grid-cols-[minmax(0,1fr)_minmax(0,34rem)] md:px-6 md:py-40" id="close">
        <div>
          <p className="mb-4 flex items-baseline gap-3 text-sm">
            <span className="font-mono text-primary tabular-nums">21:00</span>
            <span className="text-muted-foreground">Close</span>
          </p>
          <h2 className="font-semibold text-5xl tracking-tighter md:text-7xl" id="close-title">
            Your day.
          </h2>
          <p className="mt-4 text-lg text-muted-foreground" dir="auto">{workspaceName(day)}, Monday, December 28.</p>
          <p className="mt-10 flex items-baseline gap-2">
            <NumberTicker className="font-semibold text-6xl tracking-tighter" value={done} />
            <span className="text-muted-foreground">of {rows.length} done</span>
          </p>
          <Button className="mt-8" render={<Link href="/dashboard" />} size="xl">
            Open the demo
            <ArrowRightIcon variant="stroke" />
          </Button>
        </div>
        <ol className="flex flex-col divide-y self-end border-y">
          {rows.map((row, i) => {
            const hour = hourOf(row.id);
            return (
              <motion.li
                className="flex min-h-15 items-center gap-4 py-2"
                initial={reduce ? false : { opacity: 0, y: 10 }}
                key={row.id}
                transition={{ delay: i * 0.05, duration: duration.slow, ease: ease.out }}
                viewport={{ margin: "0px 0px -60px 0px", once: true }}
                whileInView={{ opacity: 1, y: 0 }}
              >
                <span className="w-11 shrink-0 font-mono text-muted-foreground text-xs tabular-nums">{hour.at}</span>
                <span aria-hidden className={cn("grid size-5 shrink-0 place-items-center rounded-full border", row.done && "border-primary bg-primary text-primary-foreground")}>
                  {row.done && <CheckIcon className="size-3" strokeWidth={3} variant="stroke" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn("block text-sm", !row.done && "text-muted-foreground")}>{row.done ?? hour.name}</span>
                  {row.done && <span className="block text-muted-foreground text-xs">{hour.name}</span>}
                </span>
                {!row.done && (
                  <Button aria-label={`Go back to ${hour.name}`} onClick={() => goTo(row.id)} size="sm" variant="ghost">
                    <ArrowUpIcon variant="stroke" />
                    Go back
                  </Button>
                )}
              </motion.li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}

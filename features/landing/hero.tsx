"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { Button } from "@/components/base/button";
import { ArrowDownIcon, ArrowRightIcon, PenLineIcon } from "@/components/base/icons";
import { Input, InputGroup } from "@/components/base/input";
import { modules } from "@/features/modules";
import { duration, ease } from "@/lib/motion";
import { Art } from "./art";
import { DEFAULT_WORKSPACE, useDay } from "./day";
import { goTo } from "./hours";
import { OpenWindow } from "./windows/open-window";

/** 07:00: what this is, a name for the visitor's workspace, and the dashboard open under it. */
export function Hero() {
  const { day, update } = useDay();
  const reduce = useReducedMotion();
  const rise = (step: number) => ({
    animate: { opacity: 1, y: 0 },
    initial: reduce ? false : { opacity: 0, y: 14 },
    transition: { delay: step * 0.07, duration: duration.panel, ease: ease.out },
  });
  return (
    <section aria-labelledby="open-title" className="mx-auto w-full max-w-6xl scroll-mt-0 px-4 pt-24 md:px-6 md:pt-28" id="open">
      <div className="mb-10 grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,36rem)]">
        <div className="min-w-0 max-lg:text-center">
          <motion.h1 {...rise(0)} className="text-balance font-semibold text-5xl tracking-tighter md:text-7xl" id="open-title">
            Your back office, already built.
          </motion.h1>
          <motion.p {...rise(1)} className="mt-5 text-balance text-lg text-muted-foreground md:text-xl">
            A starter for client apps. {modules.length} modules, yours to keep or remove.
          </motion.p>
          <motion.div {...rise(2)} className="mt-8 flex flex-wrap gap-2 max-lg:justify-center">
            <Button render={<Link href="/dashboard" />} size="xl">
              Open the demo
              <ArrowRightIcon variant="stroke" />
            </Button>
            <Button onClick={() => goTo("rooms")} size="xl" variant="outline">
              Walk through a day
              <ArrowDownIcon variant="stroke" />
            </Button>
          </motion.div>
          <motion.div {...rise(3)} className="mt-8 max-w-xs max-lg:mx-auto">
            <InputGroup className="h-10">
              <PenLineIcon />
              <Input aria-label="Name your workspace" maxLength={32} onBlur={() => update((d) => ({ workspace: d.workspace.trim() || DEFAULT_WORKSPACE }))} onChange={(e) => update(() => ({ workspace: e.target.value }))} onFocus={(e) => e.target.select()} placeholder="Name your workspace" value={day.workspace} />
            </InputGroup>
          </motion.div>
        </div>
        <motion.div {...rise(1)} className="max-lg:mx-auto max-lg:w-full max-lg:max-w-lg">
          <Art name="01-building" sizes="(min-width: 1024px) 36rem, 90vw" />
        </motion.div>
      </div>
      <OpenWindow />
    </section>
  );
}

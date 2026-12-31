"use client";

import { motion, useReducedMotion } from "motion/react";
import Image from "next/image";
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
    <section aria-labelledby="open-title" className="relative scroll-mt-0" id="open">
      {/* Wide screens: the whole building stands to the right of the headline and fades into the page. */}
      <motion.div aria-hidden animate={{ opacity: 1 }} className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[clamp(40rem,56.25vw,52rem)] select-none max-xl:hidden [mask-composite:intersect] [mask-image:linear-gradient(to_bottom,transparent,black_14%,black_72%,transparent),linear-gradient(to_right,transparent,black_46%)]" initial={reduce ? false : { opacity: 0 }} transition={{ duration: 0.8, ease: ease.out }}>
        <Image alt="" className="object-cover object-right dark:hidden" fill sizes="(min-width: 1280px) 100vw, 1px" src="/landing/09-hero-light.jpg" />
        <Image alt="" className="hidden object-cover object-right dark:block" fill sizes="(min-width: 1280px) 100vw, 1px" src="/landing/09-hero-dark.jpg" />
      </motion.div>
      <div className="mx-auto w-full max-w-6xl px-4 pt-24 md:px-6 md:pt-28">
        <div className="mb-10 flex flex-col gap-6 xl:mb-8 xl:min-h-[min(34rem,calc(56.25vw-14rem))] xl:justify-center">
          <div className="min-w-0 max-xl:text-center xl:max-w-[32rem]">
            <motion.h1 {...rise(0)} className="text-balance font-semibold text-5xl tracking-tighter md:text-7xl xl:text-6xl 2xl:text-7xl" id="open-title">
              Your back office, already built.
            </motion.h1>
            <motion.p {...rise(1)} className="mt-5 text-pretty text-lg text-muted-foreground md:text-xl">
              A starter for client apps. {modules.length} modules, yours to keep or remove.
            </motion.p>
            <motion.div {...rise(2)} className="mt-8 flex flex-wrap gap-2 max-xl:justify-center">
              <Button render={<Link href="/dashboard" />} size="xl">
                Open the demo
                <ArrowRightIcon variant="stroke" />
              </Button>
              <Button onClick={() => goTo("rooms")} size="xl" variant="outline">
                Walk through a day
                <ArrowDownIcon variant="stroke" />
              </Button>
            </motion.div>
            <motion.div {...rise(3)} className="mt-8 max-w-xs max-xl:mx-auto">
              <InputGroup className="h-10">
                <PenLineIcon />
                <Input aria-label="Name your workspace" dir="auto" maxLength={32} onBlur={() => update((d) => ({ workspace: d.workspace.trim() || DEFAULT_WORKSPACE }))} onChange={(e) => update(() => ({ workspace: e.target.value }))} onFocus={(e) => e.target.select()} placeholder="Name your workspace" value={day.workspace} />
              </InputGroup>
            </motion.div>
          </div>
          <motion.div {...rise(1)} className="mx-auto w-full max-w-xl xl:hidden">
            <Art name="01-building" sizes="(max-width: 1279px) 36rem, 1px" />
          </motion.div>
        </div>
        <OpenWindow />
      </div>
    </section>
  );
}

"use client";

import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import * as React from "react";
import { Spinner } from "@/components/base/spinner";
import { modules } from "@/features/modules";
import { duration, ease } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { useDay, workspaceName } from "./day";
import { usePhone } from "./use-phone";

/** The first whole character, so an emoji isn't cut in half. */
const initial = (name: string) => [...name][0] ?? "";

/** A workspace's mark: its first letter on ink. */
export function Monogram({ name, className }: { name: string; className?: string }) {
  return <span className={cn("grid size-6 shrink-0 place-items-center rounded-md bg-foreground font-semibold text-background text-xs uppercase", className)}>{initial(name)}</span>;
}

/** The app's modules as a strip of icons, the current one lit. Switched-off modules leave it. */
function Rail({ current }: { current: string }) {
  const { day } = useDay();
  const reduce = useReducedMotion();
  return (
    <div aria-hidden className="flex w-12 shrink-0 flex-col items-center gap-1 overflow-hidden border-r bg-sidebar py-2 max-lg:hidden">
      <AnimatePresence initial={false}>
        {modules
          .filter((m) => !day.hidden.includes(m.id))
          .map((m) => (
            <motion.span
              animate={{ opacity: 1, scale: 1 }}
              className={cn("grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground", m.id === current && "bg-selected text-primary")}
              exit={{ opacity: 0, scale: reduce ? 1 : 0.8 }}
              initial={{ opacity: 0, scale: reduce ? 1 : 0.8 }}
              key={m.id}
              layout={!reduce}
              title={m.label}
              transition={{ duration: duration.base, ease: ease.out }}
            >
              <m.icon className="size-4" />
            </motion.span>
          ))}
      </AnimatePresence>
    </div>
  );
}

/**
 * The frame every live window sits in: the visitor's workspace, the place
 * and the hour, then the screen. The screen is only built once the window
 * comes near, and narrow screens get the focused part instead.
 */
export function Window({
  module,
  title,
  time,
  extra,
  footer,
  children,
  focus,
  className,
}: {
  module: string;
  title: string;
  time: string;
  /** Controls that sit in the title bar, such as a view switch. */
  extra?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  /** The one focused part a phone shows. */
  focus: React.ReactNode;
  className?: string;
}) {
  const { day } = useDay();
  const phone = usePhone();
  const ref = React.useRef<HTMLDivElement>(null);
  const near = useInView(ref, { margin: "600px 0px", once: true });
  const name = workspaceName(day);

  return (
    <div className="relative overflow-hidden rounded-2xl border bg-card shadow-xl" ref={ref}>
      <div className="flex h-11 items-center gap-2.5 border-b px-3">
        <Monogram name={name} />
        <span className="min-w-0 truncate text-sm">
          <span className="font-medium" dir="auto">{name}</span>
          <span className="text-muted-foreground"> / {title}</span>
        </span>
        <span className="ml-auto flex items-center gap-3">
          {extra}
          <span className="font-mono text-muted-foreground text-xs tabular-nums max-sm:hidden">{time}</span>
        </span>
      </div>
      <div className={cn("flex min-h-0", !phone && "h-[40rem]", className)}>
        <Rail current={module} />
        <div className="flex min-w-0 flex-1 flex-col">
          {near ? (
            phone ? (
              <div className="p-4">{focus}</div>
            ) : (
              <motion.div animate={{ opacity: 1 }} className="flex min-h-0 flex-1 flex-col" initial={{ opacity: 0 }} transition={{ duration: duration.slow, ease: ease.out }}>
                {children}
              </motion.div>
            )
          ) : (
            <div aria-busy className="grid h-80 flex-1 place-items-center">
              <Spinner />
            </div>
          )}
          {near && footer}
        </div>
      </div>
    </div>
  );
}

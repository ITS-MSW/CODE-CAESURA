"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import * as React from "react";
import { Switch } from "@/components/base/switch";
import { modules } from "@/features/modules";
import { duration, ease } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { useDay, workspaceName } from "./day";
import { Monogram } from "./window";

/**
 * Which other modules import each one, so switching one off says what else
 * would need a change. Keep in step with the imports under `features/`.
 */
const USED_BY: Record<string, string[]> = {
  bookings: ["spaces", "work"],
  clients: ["contracts", "leads", "mail", "network", "spaces", "support", "work"],
  contracts: ["leads", "mail", "work"],
  finance: ["contracts"],
  leads: ["contracts", "support", "work"],
  members: ["support"],
  settings: ["contracts", "finance"],
};

const label = (id: string) => modules.find((m) => m.id === id)?.label ?? id;
/** Every screen needs a home, so the dashboard stays. */
const KEPT = "dashboard";

/** The template's modules on switches, and the app's sidebar losing whatever is off. */
export function Switchboard() {
  const { day, update } = useDay();
  const reduce = useReducedMotion();
  const [last, setLast] = React.useState<string | null>(null);
  const on = modules.filter((m) => !day.hidden.includes(m.id));
  const toggle = (id: string, checked: boolean) => {
    update((d) => ({ hidden: checked ? d.hidden.filter((h) => h !== id) : [...d.hidden.filter((h) => h !== id), id] }));
    setLast(checked ? null : id);
  };
  const off = last && day.hidden.includes(last) ? last : (day.hidden.at(-1) ?? null);
  const users = off ? (USED_BY[off] ?? []).filter((u) => !day.hidden.includes(u)) : [];
  const move = { duration: duration.base, ease: ease.out };

  return (
    <section aria-labelledby="switchboard-title" className="mx-auto w-full max-w-6xl scroll-mt-16 px-4 pt-28 md:px-6 md:pt-36" id="switchboard">
      <h2 className="text-balance font-semibold text-4xl tracking-tighter md:text-6xl" id="switchboard-title">
        Keep what you need.
      </h2>
      <p className="mt-3 text-lg text-muted-foreground">Switch a module off and watch it leave.</p>

      <div className="mt-10 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <ul className="grid content-start gap-2 sm:grid-cols-2">
          {modules.map((m) => {
            const checked = !day.hidden.includes(m.id);
            return (
              <li key={m.id}>
                <label className={cn("flex cursor-pointer items-center gap-3 rounded-xl border bg-card px-3 py-3 transition-[opacity,border-color] duration-(--duration-base) hover:border-border-strong", !checked && "opacity-55", m.id === KEPT && "cursor-default")}>
                  <m.icon className={cn("size-4 shrink-0", checked ? "text-primary" : "text-muted-foreground")} />
                  <span className="min-w-0 flex-1 truncate text-sm">{m.label}</span>
                  <Switch checked={checked} disabled={m.id === KEPT} onCheckedChange={(v) => toggle(m.id, v)} />
                </label>
              </li>
            );
          })}
        </ul>

        <div className="flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-card shadow-xl">
          <div className="flex min-h-0 flex-1">
            <div className="relative flex w-44 shrink-0 flex-col gap-0.5 overflow-hidden border-r bg-sidebar p-2 max-sm:w-36">
              <div className="mb-2 flex items-center gap-2 px-2 py-1">
                <Monogram className="size-5" name={workspaceName(day)} />
                <span className="truncate font-medium text-sm" dir="auto">{workspaceName(day)}</span>
              </div>
              <AnimatePresence initial={false} mode="popLayout">
                {on.map((m) => (
                  <motion.span animate={{ opacity: 1, x: 0 }} className="flex h-7 shrink-0 items-center gap-2 rounded-md px-2 text-sidebar-foreground text-sm" exit={{ opacity: 0, x: reduce ? 0 : -12 }} initial={reduce ? false : { opacity: 0, x: -12 }} key={m.id} layout={!reduce} transition={move}>
                    <m.icon className="size-4 shrink-0" />
                    <span className="truncate">{m.label}</span>
                  </motion.span>
                ))}
              </AnimatePresence>
            </div>
            <div className="flex min-w-0 flex-1 flex-col justify-between gap-6 p-4">
              <p className="flex items-baseline gap-2">
                <span className="font-semibold text-5xl tabular-nums tracking-tighter">{on.length}</span>
                <span className="text-muted-foreground text-sm">of {modules.length} modules</span>
              </p>
              <div aria-live="polite" className="rounded-xl bg-sunken p-3 font-mono text-xs leading-6">
                {off ? (
                  <>
                    <p className="text-destructive-foreground">- features/{off}/</p>
                    <p className="truncate text-destructive-foreground">- app/(app)/{off}/</p>
                    <p className="truncate text-destructive-foreground">- one line in features/modules.ts</p>
                    {users.length > 0 && <p className="mt-2 font-sans text-muted-foreground leading-5">{users.map(label).join(", ")} {users.length === 1 ? "uses" : "use"} {label(off)}. Typecheck lists what to change.</p>}
                  </>
                ) : (
                  <p className="text-muted-foreground">One folder, one route, one line each.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

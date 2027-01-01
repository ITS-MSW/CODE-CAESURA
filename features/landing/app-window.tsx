"use client";

import * as React from "react";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control";
import { cn } from "@/lib/utils";
import { type ScreenId, SCREENS } from "./screens";

const WORKSPACE = "Meridian Works";

/**
 * The app itself, running. The view switch sits along the top, clear of the
 * water. A screen that was opened keeps what the visitor did on it.
 */
export function AppWindow({ className }: { className?: string }) {
  const [current, setCurrent] = React.useState<ScreenId>("dashboard");
  const [opened, setOpened] = React.useState<readonly ScreenId[]>(["dashboard"]);
  const show = (next: string | null) => {
    const id = SCREENS.find((s) => s.id === next)?.id;
    if (!id) return;
    setCurrent(id);
    setOpened((seen) => (seen.includes(id) ? seen : [...seen, id]));
  };
  return (
    <div className={cn("flex min-h-0 flex-col overflow-hidden rounded-2xl border bg-background shadow-2xl", className)}>
      <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b bg-card px-3 py-2">
        <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-md bg-foreground font-semibold text-background text-xs">
          {WORKSPACE[0]}
        </span>
        <span className="min-w-0 truncate font-medium text-sm">{WORKSPACE}</span>
        <SegmentedControl aria-label="Screen" className="ml-auto max-md:w-full" onValueChange={show} value={current}>
          {SCREENS.map((s) => (
            <SegmentedControlItem key={s.id} value={s.id}>
              {s.label}
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
      </div>
      {/* The strip at the bottom is the part the water covers, so no control ends up under it. */}
      <div className="relative min-h-0 flex-1 pb-[calc(var(--sea)*0.035)] portrait:pb-[calc(var(--sea)*0.05)]">
        {SCREENS.filter((s) => opened.includes(s.id)).map((s) => (
          <React.Activity key={s.id} mode={s.id === current ? "visible" : "hidden"}>
            <section aria-label={s.label} className="flex h-full flex-col transition-[opacity,translate] duration-(--duration-base) ease-out starting:translate-y-1 starting:opacity-0">
              {s.render()}
            </section>
          </React.Activity>
        ))}
      </div>
    </div>
  );
}

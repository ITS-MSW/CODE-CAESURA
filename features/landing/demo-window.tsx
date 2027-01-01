"use client";

import { LayoutGroup } from "motion/react";
import type * as React from "react";
import { modules } from "@/features/modules";
import { ModuleNav } from "@/features/shell/sidebar";
import { cn } from "@/lib/utils";
import { SWIPE_THROUGH } from "./touch";

/*
 * A window onto the app: the workspace's name, the real sidebar as its rail,
 * and a screen. The panel it sits in cuts it off, so nothing inside shows a
 * scrollbar. A `roomy` window gives the rail up below `xl`, for a screen that
 * needs the width.
 */
const WORKSPACE = "Meridian Works";
const noop = () => {};

interface DemoWindowProps {
  module: string;
  crumb: string;
  roomy?: boolean;
  className?: string;
  children: React.ReactNode;
}

export function DemoWindow({ module, crumb, roomy, className, children }: DemoWindowProps) {
  const current = modules.find((m) => m.id === module);
  return (
    <div className={cn("flex flex-col overflow-clip rounded-2xl border bg-sidebar font-sans shadow-xl **:[scrollbar-width:none]", SWIPE_THROUGH, className)}>
      <div className="flex h-14 shrink-0 items-center gap-2.5 border-b px-4 text-sm">
        <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-lg bg-foreground font-semibold text-background text-xs">
          {WORKSPACE[0]}
        </span>
        <p className="min-w-0 truncate">
          <span className="font-medium">{WORKSPACE}</span>
          <span className="text-muted-foreground"> / {crumb}</span>
        </p>
      </div>
      <div className="flex min-h-0 flex-1">
        <div className={cn("hidden w-16 shrink-0 overflow-clip p-2", roomy ? "xl:block" : "lg:block")}>
          {/* Each window keeps its own gliding pill. */}
          <LayoutGroup id={`window-${module}`}>
            <ModuleNav compact current={current} onNavigate={noop} />
          </LayoutGroup>
        </div>
        <div className={cn("flex min-w-0 flex-1 flex-col overflow-clip bg-background", roomy ? "xl:rounded-tl-xl xl:border-t xl:border-l" : "lg:rounded-tl-xl lg:border-t lg:border-l")}>{children}</div>
      </div>
    </div>
  );
}

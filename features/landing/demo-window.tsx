"use client";

import { LayoutGroup } from "motion/react";
import type * as React from "react";
import { modules } from "@/features/modules";
import { ModuleNav } from "@/features/shell/sidebar";
import { cn } from "@/lib/utils";

/*
 * A window onto the app: the workspace's name, the real sidebar as its rail,
 * and a screen. The panel it sits in cuts it off, so nothing inside shows a
 * scrollbar.
 */
const WORKSPACE = "Meridian Works";
const noop = () => {};

export function DemoWindow({ module, crumb, className, children }: { module: string; crumb: string; className?: string; children: React.ReactNode }) {
  const current = modules.find((m) => m.id === module);
  return (
    <div className={cn("flex flex-col overflow-clip rounded-2xl border bg-sidebar font-sans shadow-xl **:[scrollbar-width:none]", className)}>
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
        <div className="hidden w-16 shrink-0 overflow-clip p-2 lg:block">
          {/* Each window keeps its own gliding pill. */}
          <LayoutGroup id={`window-${module}`}>
            <ModuleNav compact current={current} onNavigate={noop} />
          </LayoutGroup>
        </div>
        <div className="flex min-w-0 flex-1 flex-col overflow-clip bg-background lg:rounded-tl-xl lg:border-t lg:border-l">{children}</div>
      </div>
    </div>
  );
}

"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import * as React from "react";
import { PinIcon, XIcon } from "@/components/base/icons";
import { modules } from "@/features/modules";
import { type AppModule, moduleIdOf } from "@/features/types";
import { duration, ease } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { type Place, places, usePlaces } from "./places";
import { arrange, useSidebarLayout } from "./sidebar-service";

const RECENT_SHOWN = 4;
const row =
  "focus-ring relative flex items-center gap-2.5 rounded-md px-2 text-muted-foreground text-sm transition-colors duration-(--duration-fast) hover:text-foreground";

/** The modules as the workspace arranged them (Settings, Sidebar), with a pill that glides to the open one. */
export function ModuleNav({ compact, current, onNavigate, workspace }: { compact: boolean; current?: AppModule; onNavigate: () => void; workspace?: string }) {
  const reduce = useReducedMotion();
  const badges = useBadges();
  const layout = useSidebarLayout(workspace);
  const sections = React.useMemo(() => arrange(layout), [layout]);
  return (
    <nav aria-label="Main" className="flex flex-col gap-0.5">
      {sections.map(({ id, label: group, modules: list }, index) => (
        <div className="flex flex-col gap-0.5" key={id} role="group" aria-label={group || undefined}>
          {group &&
            (compact ? (
              index > 0 && <span aria-hidden className="mx-2 my-1.5 h-px bg-border" />
            ) : (
              <span className="truncate px-2 pt-3 pb-1 text-muted-foreground text-xs" title={group}>
                {group}
              </span>
            ))}
      {list.map((m) => {
        const active = m.id === current?.id;
        return (
          <Link
            aria-current={active ? "page" : undefined}
            className={cn(row, "h-8", active && "text-foreground", compact && "justify-center px-0")}
            href={m.href}
            key={m.id}
            onClick={onNavigate}
            title={compact ? `${m.label} (G then ${m.key.toUpperCase()})` : undefined}
          >
            {active && (
              <motion.span
                className="absolute inset-0 rounded-md bg-accent"
                layoutId={compact ? "nav-active-rail" : "nav-active"}
                transition={reduce ? { duration: 0 } : { bounce: 0.15, duration: 0.3, type: "spring" }}
              />
            )}
            <m.icon className="relative size-4 shrink-0" />
            {!compact && <span className="relative flex-1 truncate">{m.label}</span>}
            {!compact && (badges[m.id] ?? 0) > 0 && <span className="relative text-muted-foreground text-xs tabular-nums">{(badges[m.id] ?? 0) > 99 ? "99+" : badges[m.id]}</span>}
          </Link>
        );
      })}
        </div>
      ))}
    </nav>
  );
}

function PlaceRow({ place, active, action, onNavigate }: { place: Place; active: boolean; action: React.ReactNode; onNavigate: () => void }) {
  const reduce = useReducedMotion();
  const Icon = modules.find((m) => m.id === moduleIdOf(place.module))?.icon;
  return (
    <motion.li
      animate={{ opacity: 1, y: 0 }}
      className="group/place relative"
      exit={{ opacity: 0, transition: { duration: duration.instant } }}
      initial={reduce ? false : { opacity: 0, y: -3 }}
      layout={reduce ? false : "position"}
      transition={{ duration: duration.fast, ease: ease.out }}
    >
      <Link aria-current={active ? "page" : undefined} className={cn(row, "h-7 pe-7", active && "bg-accent text-foreground")} href={place.href} onClick={onNavigate} title={place.title}>
        {Icon && <Icon className="size-3.5 shrink-0" />}
        <span className="min-w-0 flex-1 truncate">{place.title}</span>
      </Link>
      {action}
    </motion.li>
  );
}

const rowAction =
  "focus-ring absolute end-1 top-1/2 flex size-5 -translate-y-1/2 items-center justify-center rounded-sm text-muted-foreground opacity-0 transition-opacity duration-(--duration-fast) hover:text-foreground focus-visible:opacity-100 group-hover/place:opacity-100 pointer-coarse:opacity-100";

/** Pinned pages, then the records opened lately. Hidden on the rail. */
export function PlaceLists({ currentHref, onNavigate }: { currentHref?: string; onNavigate: () => void }) {
  const { pinned, recent } = usePlaces();
  const lately = recent.filter((r) => !pinned.some((p) => p.href === r.href)).slice(0, RECENT_SHOWN);
  return (
    <>
      {pinned.length > 0 && (
        <section aria-label="Pinned" className="flex flex-col gap-0.5">
          <h2 className="px-2 pb-0.5 font-medium text-2xs text-subtle-foreground">Pinned</h2>
          <ul className="flex flex-col gap-0.5">
            <AnimatePresence initial={false}>
              {pinned.map((p) => (
                <PlaceRow
                  action={
                    <button aria-label={`Unpin ${p.title}`} className={rowAction} onClick={() => places.unpin(p.href)} type="button">
                      <XIcon className="size-3" variant="stroke" />
                    </button>
                  }
                  active={p.href === currentHref}
                  key={p.href}
                  onNavigate={onNavigate}
                  place={p}
                />
              ))}
            </AnimatePresence>
          </ul>
        </section>
      )}
      {lately.length > 0 && (
        <section aria-label="Recent" className="flex flex-col gap-0.5">
          <h2 className="px-2 pb-0.5 font-medium text-2xs text-subtle-foreground">Recent</h2>
          <ul className="flex flex-col gap-0.5">
            <AnimatePresence initial={false}>
              {lately.map((p) => (
                <PlaceRow
                  action={
                    <button aria-label={`Pin ${p.title}`} className={rowAction} onClick={() => places.pin(p)} type="button">
                      <PinIcon className="size-3" variant="stroke" />
                    </button>
                  }
                  active={p.href === currentHref}
                  key={p.href}
                  onNavigate={onNavigate}
                  place={p}
                />
              ))}
            </AnimatePresence>
          </ul>
        </section>
      )}
    </>
  );
}

/** Each module's badge count, read on load, every half minute and when the window comes back. */
function useBadges() {
  const [counts, setCounts] = React.useState<Record<string, number>>({});
  React.useEffect(() => {
    let live = true;
    const read = () =>
      void Promise.all(modules.filter((m) => m.badge).map(async (m) => [m.id, await m.badge!().catch(() => 0)] as const)).then((pairs) => {
        if (live) setCounts(Object.fromEntries(pairs));
      });
    read();
    const timer = window.setInterval(read, 30_000);
    window.addEventListener("focus", read);
    return () => {
      live = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", read);
    };
  }, []);
  return counts;
}

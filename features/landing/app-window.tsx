"use client";

import * as React from "react";
import { ContactNetwork } from "@/components/screens/contact-network";
import { modules } from "@/features/modules";
import { LOCATIONS, seedContacts, STAFF, TODAY, YOU } from "@/features/network/mock-seed";
import { ModuleNav } from "@/features/shell/sidebar";
import { cn } from "@/lib/utils";
import { SWIPE_THROUGH } from "./touch";

/*
 * The app's Network page as a signed-in person meets it: the real sidebar and
 * the library's Contact Network on the module's demo people. It keeps nothing,
 * and shows just enough rows that it never has to scroll.
 */

const WORKSPACE = "Meridian Works";
const current = modules.find((m) => m.id === "network");
const noop = () => {};

/** Every other contact first, so brokers, landlords, admins and suppliers all show. */
function people(count: number) {
  const all = seedContacts();
  const some = [...all.filter((_, i) => i % 2 === 0), ...all.filter((_, i) => i % 2 === 1)].slice(0, count);
  const ids = new Set(some.map((c) => c.id));
  return some.map((c) => ({ ...c, connections: c.connections?.filter((id) => ids.has(id)) }));
}
const HIDDEN = ["recent", "kind", "location"];
/* Fewer columns as the window narrows, so the table never scrolls sideways; fewer people as it shortens. */
const VIEWS = {
  wide: { contacts: people(16), state: { hidden: HIDDEN } },
  medium: { contacts: people(14), state: { hidden: [...HIDDEN, "knownBy"] } },
  narrow: { contacts: people(12), state: { hidden: [...HIDDEN, "knownBy", "last"] } },
  list: { contacts: people(7), state: { layout: "list" as const } },
};

const STEPS = ["(min-width: 1440px)", "(min-width: 1280px)", "(min-width: 1024px)"];
const ORDER = ["wide", "medium", "narrow"] as const;
const viewNow = () => ORDER[STEPS.findIndex((q) => window.matchMedia(q).matches)] ?? "list";
function subscribe(onChange: () => void) {
  const queries = STEPS.map((q) => window.matchMedia(q));
  for (const q of queries) q.addEventListener("change", onChange);
  return () => {
    for (const q of queries) q.removeEventListener("change", onChange);
  };
}

/** Which view fits. The server, which can't know, draws the wide one. */
function useView() {
  return React.useSyncExternalStore(subscribe, viewNow, () => "wide" as const);
}

export function AppWindow({ className }: { className?: string }) {
  const name = useView();
  const view = VIEWS[name];
  return (
    <div className={cn("flex overflow-hidden rounded-2xl border bg-sidebar font-sans", SWIPE_THROUGH, className)}>
      {/* Taken out of the flow, so the page sets the window's height, not the module list. */}
      <aside className="relative hidden w-56 shrink-0 lg:block">
        <div className="absolute inset-0 flex flex-col gap-4 overflow-hidden p-2">
          <div className="flex items-center gap-2 px-2 pt-1">
            <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-md bg-foreground font-semibold text-background text-xs">
              {WORKSPACE[0]}
            </span>
            <span className="min-w-0 truncate font-medium text-sm">{WORKSPACE}</span>
          </div>
          <ModuleNav compact={false} current={current} onNavigate={noop} />
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col bg-background pb-24 lg:my-1.5 lg:mr-1.5 lg:rounded-xl lg:border">
        <header className="flex h-12 shrink-0 items-center border-b px-4">
          <h2 className="font-semibold text-sm">{current?.label}</h2>
        </header>
        <ContactNetwork
          className="rounded-none border-0"
          contacts={view.contacts}
          heading={false}
          initialState={view.state}
          key={name}
          locations={LOCATIONS}
          team={STAFF}
          today={TODAY}
          you={YOU}
        />
      </div>
    </div>
  );
}

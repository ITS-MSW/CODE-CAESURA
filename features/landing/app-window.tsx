"use client";

import * as React from "react";
import { ContactNetwork } from "@/components/screens/contact-network";
import { modules } from "@/features/modules";
import { LOCATIONS, seedContacts, STAFF, TODAY, YOU } from "@/features/network/mock-seed";
import { ModuleNav } from "@/features/shell/sidebar";
import { cn } from "@/lib/utils";

/*
 * The app's Network page as a signed-in person meets it: the real sidebar and
 * the library's Contact Network on the module's demo people. It keeps nothing,
 * and shows just enough rows that it never has to scroll.
 */

const WORKSPACE = "Meridian Works";
const current = modules.find((m) => m.id === "network");
const noop = () => {};

/** Every other contact, so brokers, landlords, admins and suppliers all show. */
function people(count: number) {
  const some = seedContacts().filter((_, i) => i % 2 === 0).slice(0, count);
  const ids = new Set(some.map((c) => c.id));
  return some.map((c) => ({ ...c, connections: c.connections?.filter((id) => ids.has(id)) }));
}
const TABLE = { contacts: people(12), state: { hidden: ["recent", "kind", "location"] } };
const LIST = { contacts: people(7), state: { layout: "list" as const } };

/** Below the width where the sidebar and the table both fit. False on the server. */
function useCompact() {
  return React.useSyncExternalStore(
    (onChange) => {
      const q = window.matchMedia("(max-width: 1023px)");
      q.addEventListener("change", onChange);
      return () => q.removeEventListener("change", onChange);
    },
    () => window.matchMedia("(max-width: 1023px)").matches,
    () => false,
  );
}

export function AppWindow({ className }: { className?: string }) {
  const compact = useCompact();
  const view = compact ? LIST : TABLE;
  return (
    <div className={cn("flex overflow-hidden rounded-2xl border bg-sidebar font-sans", className)}>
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
      <div className="flex min-w-0 flex-1 flex-col bg-background pb-8 lg:my-1.5 lg:mr-1.5 lg:rounded-xl lg:border">
        <header className="flex h-12 shrink-0 items-center border-b px-4">
          <h2 className="font-semibold text-sm">{current?.label}</h2>
        </header>
        <ContactNetwork
          className="rounded-none border-0"
          contacts={view.contacts}
          heading={false}
          initialState={view.state}
          key={compact ? "list" : "table"}
          locations={LOCATIONS}
          team={STAFF}
          today={TODAY}
          you={YOU}
        />
      </div>
    </div>
  );
}

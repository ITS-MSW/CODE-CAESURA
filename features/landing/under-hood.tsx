"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import * as React from "react";
import { Button } from "@/components/base/button";
import { CheckIcon, CopyIcon } from "@/components/base/icons";
import { Kbd } from "@/components/base/kbd";
import { useToggleTheme } from "@/components/providers/theme-provider";
import { duration, ease } from "@/lib/motion";
import { cn } from "@/lib/utils";

/** What each row shows on the right: real lines from this repository. */
const PANELS = [
  {
    code: ["$ bun run ui add price-list-screen", "$ bun run ui sync", "$ bun run ui check", "Every pulled file matches the library."],
    copy: "bun run ui add price-list-screen",
    file: "terminal",
    id: "registry",
    title: "260 registry items",
  },
  {
    code: ["{", '  "mcpServers": {', '    "shadcn": {', '      "command": "bunx",', '      "args": ["shadcn", "mcp"]', "    }", "  }", "}"],
    copy: "bunx shadcn mcp",
    file: ".mcp.json",
    id: "mcp",
    title: "shadcn MCP for coding agents",
  },
  {
    code: ["AGENTS.md", "CLAUDE.md", "GLOSSARY.md", "docs/README.md", "docs/modules.md", "docs/mocks.md", "docs/library.md", "docs/landing.md", "docs/adr/0001-frontend-only.md", "docs/adr/0002-library-from-registry.md", "docs/adr/0003-modules.md", "docs/adr/0004-bun-oxlint.md", "docs/adr/0005-public-landing.md"],
    copy: null,
    file: "repository",
    id: "docs",
    title: "Agent docs in the repo",
  },
  {
    code: ["export interface BookingsService {", "  list(): Promise<BookingsData>;", "  month(month: string): Promise<Booking[]>;", "  check(input: NewBooking): Promise<Clash | null>;", "  create(input: NewBooking): Promise<Booking>;", "  …", "}", "", "// Swap `bookingsService` for a real one."],
    copy: null,
    file: "features/bookings/service.ts",
    id: "mocks",
    title: "A typed mock layer, ready for your backend",
  },
] as const;

/** What a buyer gets underneath, one line each, each with something to press. */
export function UnderHood({ onSearch }: { onSearch: () => void }) {
  const [open, setOpen] = React.useState<(typeof PANELS)[number]["id"]>("registry");
  const [copied, setCopied] = React.useState(false);
  const reduce = useReducedMotion();
  const toggle = useToggleTheme();
  const panel = PANELS.find((p) => p.id === open) ?? PANELS[0];
  React.useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(t);
  }, [copied]);

  return (
    <section aria-labelledby="hood-title" className="mx-auto w-full max-w-6xl scroll-mt-16 px-4 pt-28 md:px-6 md:pt-36" id="hood">
      <h2 className="font-semibold text-4xl tracking-tighter md:text-6xl" id="hood-title">
        Under the hood.
      </h2>
      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        <div className="flex flex-col divide-y border-y">
          {PANELS.map((p) => (
            <button aria-pressed={p.id === open} className="focus-ring group flex cursor-pointer items-center gap-3 py-4 text-left" key={p.id} onClick={() => setOpen(p.id)} type="button">
              <span aria-hidden className={cn("h-5 w-[3px] rounded-full transition-colors duration-(--duration-fast)", p.id === open ? "bg-primary" : "bg-border group-hover:bg-border-strong")} />
              <span className={cn("flex-1 text-lg transition-colors duration-(--duration-fast)", p.id !== open && "text-muted-foreground group-hover:text-foreground")}>{p.title}</span>
            </button>
          ))}
          <div className="flex flex-wrap items-center gap-2 py-4">
            <Button onClick={toggle} variant="outline">
              Light or dark <Kbd>D</Kbd>
            </Button>
            <Button onClick={onSearch} variant="outline">
              Search <Kbd>⌘K</Kbd>
            </Button>
            <span className="text-muted-foreground text-sm">Phone layouts too.</span>
          </div>
        </div>

        <div className="flex min-h-80 min-w-0 flex-col overflow-hidden rounded-2xl border bg-code text-code-foreground shadow-md">
          <div className="flex h-11 items-center justify-between gap-2 border-b px-4">
            <span className="truncate font-mono text-muted-foreground text-xs">{panel.file}</span>
            {panel.copy && (
              <Button
                aria-label={copied ? "Copied" : "Copy the command"}
                onClick={() => {
                  void navigator.clipboard?.writeText(panel.copy).then(() => setCopied(true));
                }}
                size="icon-sm"
                variant="ghost"
              >
                {copied ? <CheckIcon variant="stroke" /> : <CopyIcon />}
              </Button>
            )}
          </div>
          <AnimatePresence initial={false} mode="wait">
            <motion.pre animate={{ opacity: 1, y: 0 }} className="scrollbar-thin flex-1 overflow-x-auto p-4 font-mono text-xs leading-6" exit={{ opacity: 0 }} initial={{ opacity: 0, y: reduce ? 0 : 6 }} key={panel.id} transition={{ duration: duration.fast, ease: ease.out }}>
              <code>{panel.code.join("\n")}</code>
            </motion.pre>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}

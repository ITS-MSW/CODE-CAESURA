"use client";

import Link from "next/link";
import { useTheme } from "next-themes";
import { Button } from "@/components/base/button";
import { MoonIcon, SearchIcon, SunIcon } from "@/components/base/icons";
import { useToggleTheme } from "@/components/providers/theme-provider";
import { cn } from "@/lib/utils";
import { goTo } from "./hours";

/** The caesura: two strokes, a deliberate pause. */
export function Mark({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("inline-flex h-4 items-stretch gap-[3px]", className)}>
      <span className="w-[3px] rounded-full bg-primary" />
      <span className="w-[3px] rounded-full bg-primary" />
    </span>
  );
}

export function Header({ night, onSearch }: { night: boolean; onSearch: () => void }) {
  const toggle = useToggleTheme();
  const { resolvedTheme } = useTheme();
  return (
    <header className={cn("pointer-events-none fixed inset-x-0 top-0 z-40", night && "dark text-foreground")}>
      <div aria-hidden className="absolute inset-0 bg-background/70 backdrop-blur-md [mask-image:linear-gradient(black_55%,transparent)]" />
      <div className="pointer-events-auto relative flex h-16 items-center gap-1 px-4 md:px-6">
        <button className="focus-ring flex cursor-pointer items-center gap-2 rounded-md font-semibold text-base tracking-tight" onClick={() => goTo("open")} type="button">
          <Mark />
          <span className="max-sm:sr-only">Caesura</span>
        </button>
        <span className="flex-1" />
        <Button className="max-xl:hidden" onClick={() => goTo("switchboard")} variant="ghost">
          Modules
        </Button>
        <Button className="max-xl:hidden" onClick={() => goTo("price")} variant="ghost">
          Pricing
        </Button>
        <Button aria-label="Search (⌘K)" className="max-xl:hidden" onClick={onSearch} size="icon" variant="ghost">
          <SearchIcon />
        </Button>
        <Button aria-keyshortcuts="D" aria-label="Switch between light and dark (D)" className="max-sm:hidden" onClick={toggle} size="icon" variant="ghost">
          {/* Both are drawn and CSS picks, so the server and the first paint agree. */}
          {resolvedTheme && <span className="sr-only">{resolvedTheme}</span>}
          <MoonIcon className="dark:hidden" />
          <SunIcon className="hidden dark:block" />
        </Button>
        <Button render={<Link href="/dashboard" />}>
          <span className="max-md:hidden">Open the demo</span>
          <span className="md:hidden">Demo</span>
        </Button>
      </div>
    </header>
  );
}

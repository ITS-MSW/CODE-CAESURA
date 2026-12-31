"use client";

import { Button } from "@/components/base/button";
import { MoonIcon, SunIcon } from "@/components/base/icons";
import { useToggleTheme } from "@/components/providers/theme-provider";
import { cn } from "@/lib/utils";

/** The caesura: two strokes, a deliberate pause. */
export function Mark({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("inline-flex h-4 items-stretch gap-[3px]", className)}>
      <span className="w-[3px] rounded-full bg-primary" />
      <span className="w-[3px] rounded-full bg-primary" />
    </span>
  );
}

export function Header() {
  const toggle = useToggleTheme();
  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-40">
      <div className="flex h-16 items-center gap-1 px-4 md:px-6">
        <button className="focus-ring pointer-events-auto flex cursor-pointer items-center gap-2 rounded-md font-semibold text-base tracking-tight" onClick={() => window.scrollTo({ behavior: "smooth", top: 0 })} type="button">
          <Mark />
          Caesura
        </button>
        <span className="flex-1" />
        <Button aria-keyshortcuts="D" aria-label="Switch between light and dark (D)" className="pointer-events-auto" onClick={toggle} size="icon" variant="ghost">
          {/* Both are drawn and CSS picks, so the server and the first paint agree. */}
          <MoonIcon className="dark:hidden" />
          <SunIcon className="hidden dark:block" />
        </Button>
      </div>
    </header>
  );
}

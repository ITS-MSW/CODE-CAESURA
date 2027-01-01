import Link from "next/link";
import { BreathingMark } from "@/components/base/breathing-mark";
import { Button } from "@/components/base/button";
import { ArrowUpRightIcon } from "@/components/base/icons";
import { ACTION, GITHUB, NAME, X } from "./copy";

const AWAY = [
  { href: GITHUB, label: "GitHub" },
  { href: X, label: "X" },
];

export function Nav() {
  return (
    <header className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
      <Link className="focus-ring flex items-center gap-1.5 rounded-md font-semibold text-lg" href="/">
        <BreathingMark breathing={false} className="size-5" />
        {NAME}
      </Link>
      <nav aria-label="Site" className="flex items-center gap-1">
        {AWAY.map((to) => (
          <Button key={to.href} render={<a href={to.href} rel="noreferrer" target="_blank" />} size="lg" variant="ghost">
            {to.label}
            <ArrowUpRightIcon className="size-3.5 text-muted-foreground max-sm:hidden" variant="stroke" />
          </Button>
        ))}
        {/* On a phone the same button sits right under the headline. */}
        <Button className="ml-2 max-sm:hidden" render={<Link href="/dashboard" />} size="lg">
          {ACTION}
        </Button>
      </nav>
    </header>
  );
}

import Link from "next/link";
import { Button } from "@/components/base/button";
import { ArrowUpRightIcon } from "@/components/base/icons";
import { GITHUB, NAME, NAV_ACTION, X } from "./copy";

const AWAY = [
  { href: GITHUB, label: "GitHub" },
  { href: X, label: "X" },
];

export function Nav() {
  return (
    <header className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
      <Link className="focus-ring rounded-md font-(family-name:--font-brush) text-2xl" href="/">
        {NAME}
      </Link>
      <nav aria-label="Site" className="flex items-center gap-1">
        {AWAY.map((to) => (
          <a
            key={to.href}
            className="focus-ring inline-flex h-8 items-center gap-1 rounded-md px-3 text-muted-foreground text-sm transition-colors duration-(--duration-fast) hover:text-foreground"
            href={to.href}
            rel="noreferrer"
            target="_blank"
          >
            {to.label}
            <ArrowUpRightIcon className="size-3.5 max-sm:hidden" variant="stroke" />
          </a>
        ))}
        {/* On a phone the same button sits right under the headline. */}
        <Button className="ml-2 max-sm:hidden" render={<Link href="/dashboard" />} size="lg">
          {NAV_ACTION}
        </Button>
      </nav>
    </header>
  );
}

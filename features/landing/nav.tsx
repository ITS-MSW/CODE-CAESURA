import Link from "next/link";
import { Button } from "@/components/base/button";
import { ArrowUpRightIcon } from "@/components/base/icons";
import { Container } from "./container";
import { AWAY, NAME, NAV_ACTION } from "./copy";

export function Nav() {
  return (
    <header className="relative z-10 px-4 py-4 lg:px-8">
      <Container>
        <div className="flex items-center justify-between gap-3">
          <Link className="focus-ring rounded-md font-(family-name:--font-display) font-bold text-2xl" href="/">
            {NAME}
          </Link>
          {/* On a phone the last link's padding would push its word off the edge the page keeps. */}
          <nav aria-label="Site" className="flex items-center gap-1 max-sm:-mr-3">
            {AWAY.map((to) => (
              <a
                key={to.href}
                className="focus-ring inline-flex h-8 items-center gap-1 rounded-md px-3 text-muted-foreground text-sm transition-colors duration-(--duration-fast) hover:text-foreground active:text-foreground"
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
        </div>
      </Container>
    </header>
  );
}

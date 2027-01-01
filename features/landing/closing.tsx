import Link from "next/link";
import { Button } from "@/components/base/button";
import { Container } from "./container";
import { ACTION, AWAY, CLOSING, NAME } from "./copy";
import { code, display } from "./fonts";
import { Shore } from "./painting";

const FACES = `bg-background font-(family-name:--font-code) ${display.variable} ${code.variable}`;

/* The end of the page: the storm has passed, and the way in once more. */
export function Closing() {
  return (
    <section aria-labelledby="closing-title" className={`relative isolate flex min-h-[max(28rem,45.6vw)] flex-col items-center overflow-clip px-4 pt-[max(5rem,10vw)] text-center ${FACES}`}>
      <Shore />
      <h2 className="text-balance font-(family-name:--font-display) font-bold text-4xl sm:text-5xl md:text-6xl xl:text-[5rem] xl:leading-tight" id="closing-title">
        {CLOSING}
      </h2>
      <Button className="mt-8" render={<Link href="/dashboard" />} size="xl">
        {ACTION}
      </Button>
    </section>
  );
}

export function Footer() {
  return (
    <footer className={`px-4 lg:px-8 ${FACES}`}>
      <Container>
        <div className="flex items-center justify-between gap-3 border-t py-6">
          <Link className="focus-ring rounded-md font-(family-name:--font-display) font-bold text-2xl" href="/">
            {NAME}
          </Link>
          {/* Pulled out by the link's padding, so the last word ends where the page does. */}
          <nav aria-label="Footer" className="-mr-3 flex items-center gap-1">
            {AWAY.map((to) => (
              <a key={to.href} className="focus-ring inline-flex h-8 items-center rounded-md px-3 text-muted-foreground text-sm transition-colors duration-(--duration-fast) hover:text-foreground active:text-foreground" href={to.href} rel="noreferrer" target="_blank">
                {to.label}
              </a>
            ))}
          </nav>
        </div>
      </Container>
    </footer>
  );
}

import Link from "next/link";
import type * as React from "react";
import { Button } from "@/components/base/button";
import { AppWindow } from "./app-window";
import { Container } from "./container";
import { ACTION, HEADLINE, SUBTITLE } from "./copy";
import { code, display } from "./fonts";
import { Nav } from "./nav";
import { Backdrop, Wave } from "./painting";
import { VersionPill } from "./version-pill";

/** How wide the wave in front is drawn. */
const SCENE = { "--end": "max(100vw, 44rem)" } as React.CSSProperties;

/*
 * The app is most of the page. It's as tall as its Network page needs, so
 * nothing inside it scrolls; its last 9rem dissolve into the page, border and
 * all, before the water begins.
 */
const WINDOW = [
  "relative z-20 min-h-[max(46rem,min(66vw,79rem))] portrait:min-h-[36rem]",
  "[mask-image:linear-gradient(to_bottom,black_calc(100%-9rem),transparent)]",
].join(" ");

/*
 * The entrance is plain CSS from `@starting-style`: nothing waits for
 * JavaScript, and under reduced motion there's simply no transition.
 */
const ENTER = "ease-out starting:opacity-0 motion-reduce:transition-none";

export function Hero() {
  return (
    <section aria-labelledby="hero-title" className={`relative isolate overflow-clip bg-background font-(family-name:--font-code) landscape:min-h-[min(125vw,150rem)] ${display.variable} ${code.variable}`} style={SCENE}>
      <Backdrop />
      <Nav />
      <div className={`relative z-10 flex flex-col items-center px-4 pt-[clamp(2rem,10svh,7rem)] text-center transition-[opacity,translate] duration-700 starting:translate-y-3 ${ENTER}`}>
        <VersionPill />
        <h1 className="mt-7 max-w-6xl text-balance font-(family-name:--font-display) font-bold text-4xl sm:text-5xl md:text-6xl xl:text-[5rem] xl:leading-tight" id="hero-title">
          {HEADLINE.before} <span className="text-primary dark:text-brand-lavender">{HEADLINE.accent}</span> {HEADLINE.after}
        </h1>
        <p className="mt-5 max-w-3xl text-pretty text-base text-foreground/75 md:text-lg dark:text-muted-foreground">{SUBTITLE}</p>
        <Button className="mt-8" render={<Link href="/dashboard" />} size="xl">
          {ACTION}
        </Button>
      </div>
      <div className="relative mt-[clamp(3rem,12svh,7rem)] px-4 pb-[calc(var(--end)*0.11)] lg:px-8 portrait:pb-[14vw]">
        {/* The app rises into place; the painting holds still. */}
        <Container>
          <div className={`${WINDOW} transition-[opacity,translate] delay-150 duration-900 starting:translate-y-7 ${ENTER}`}>
            <AppWindow className="min-h-[inherit] w-full" />
          </div>
        </Container>
      </div>
      <Wave />
    </section>
  );
}

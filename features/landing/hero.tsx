import Link from "next/link";
import type * as React from "react";
import { Button } from "@/components/base/button";
import { ArrowRightIcon } from "@/components/base/icons";
import { AppWindow } from "./app-window";
import { ACTION, HEADLINE, SUBTITLE } from "./copy";
import { brush, code } from "./fonts";
import { Nav } from "./nav";
import { Backdrop, Foot } from "./painting";
import { VersionPill } from "./version-pill";

/** How wide each painting is drawn: the backdrop, and the waves at the foot. */
const SCENE = { "--end": "max(100vw, 44rem)", "--sea": "max(100vw, 64rem)" } as React.CSSProperties;

/*
 * The app is most of the page. It's as tall as its Network page needs, so
 * nothing inside it scrolls; the last 6rem fade out, and the waves lap over
 * that foot only.
 */
const WINDOW = [
  "relative z-20 mx-auto min-h-[46rem] w-[min(76rem,88vw)]",
  "portrait:min-h-[36rem] portrait:w-[calc(100vw-1.5rem)]",
  "[mask-image:linear-gradient(to_bottom,black_calc(100%-6rem),transparent)]",
].join(" ");

/*
 * The entrance is plain CSS from `@starting-style`: nothing waits for
 * JavaScript, and under reduced motion there's simply no transition.
 */
const ENTER = "ease-out starting:opacity-0 motion-reduce:transition-none";

export function Hero() {
  return (
    <section aria-labelledby="hero-title" className={`relative isolate overflow-clip bg-background font-(family-name:--font-code) ${brush.variable} ${code.variable}`} style={SCENE}>
      <Nav />
      <div className={`relative z-10 flex flex-col items-center px-4 pt-[clamp(2rem,8svh,6rem)] text-center transition-[opacity,translate] duration-700 starting:translate-y-3 ${ENTER}`}>
        <VersionPill />
        <h1 className="mt-6 max-w-6xl text-balance font-(family-name:--font-brush) text-4xl sm:text-5xl md:text-6xl xl:text-7xl" id="hero-title">
          {HEADLINE.before} <span className="text-primary dark:text-[#dccbff]">{HEADLINE.accent}</span> {HEADLINE.after}
        </h1>
        <p className="mt-5 max-w-3xl text-pretty text-base text-foreground/75">{SUBTITLE}</p>
        <Button className="mt-8" render={<Link href="/dashboard" />} size="xl">
          {ACTION}
          <ArrowRightIcon variant="stroke" />
        </Button>
      </div>
      {/* The painting hangs from this box's top edge, so the bolts stay just above the app at any size. */}
      <div className="relative mt-[clamp(3rem,10svh,6rem)] pb-[calc(var(--end)*0.08)]">
        <Backdrop />
        {/* The app comes into focus; the painting holds still. */}
        <div className={`${WINDOW} transition-[opacity,translate,filter] delay-150 duration-900 starting:translate-y-7 starting:blur-[10px] ${ENTER}`}>
          <AppWindow className="min-h-[inherit] w-full" />
        </div>
      </div>
      <Foot />
    </section>
  );
}

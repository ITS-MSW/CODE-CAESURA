import Link from "next/link";
import type * as React from "react";
import { Button } from "@/components/base/button";
import { ArrowRightIcon } from "@/components/base/icons";
import { AppWindow } from "./app-window";
import { ACTION, HEADLINE } from "./copy";
import { Sky, Spray, Wave } from "./painting";

/**
 * How wide the painting is drawn: across the screen, tall enough to fill it,
 * and on narrow screens no more than 175% wide. `--narrow-top` is where the
 * app starts on an upright screen, low enough to leave the storm in view above it.
 */
const SCENE = { "--narrow-top": "max(20rem, 50svh)", "--sea": "max(100vw, min(179svh, 175vw))" } as React.CSSProperties;

/*
 * The window's place, measured against the painting (its height is
 * --sea / 1.789): it ends just under the front wave, starts about a third of
 * the way down, and never climbs into the headline.
 */
const WINDOW = [
  "absolute left-1/2 z-20 -translate-x-1/2",
  "w-[min(80rem,calc(var(--sea)*0.64),calc(100vw-1.5rem))] max-md:w-[calc(100vw-1.5rem)] portrait:w-[calc(100vw-1.5rem)]",
  // The first term is where the button ends plus some air; two-line headlines need more.
  "top-[max(calc(clamp(2.5rem,12svh,8rem)+15rem),min(calc(100svh-var(--sea)*0.358),40svh))]",
  "lg:top-[max(calc(clamp(2.5rem,12svh,8rem)+12rem),min(calc(100svh-var(--sea)*0.358),40svh))] portrait:top-(--narrow-top)",
  "bottom-[calc(var(--sea)*0.09)] portrait:bottom-[calc(var(--sea)*0.078)]",
].join(" ");

/*
 * The entrance is plain CSS from `@starting-style`: nothing waits for
 * JavaScript, and under reduced motion there's simply no transition.
 */
const ENTER = "ease-out starting:opacity-0 motion-reduce:transition-none";

export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="relative isolate h-svh min-h-[40rem] overflow-clip bg-background" style={SCENE}>
      <Sky />
      <div className={`relative z-10 flex flex-col items-center px-4 pt-[clamp(2.5rem,12svh,8rem)] text-center transition-[opacity,translate] duration-700 starting:translate-y-3 ${ENTER}`}>
        <h1 className="max-w-6xl text-balance font-medium text-4xl tracking-tight min-[24rem]:text-5xl md:text-6xl xl:text-7xl" id="hero-title">
          {HEADLINE}
        </h1>
        <Button className="mt-7" render={<Link href="/dashboard" />} size="xl">
          {ACTION}
          <ArrowRightIcon variant="stroke" />
        </Button>
      </div>
      {/* The app comes into focus; the painting holds still. */}
      <div className={`${WINDOW} transition-[opacity,translate,filter] delay-150 duration-900 starting:translate-y-7 starting:blur-[10px] ${ENTER}`}>
        <AppWindow className="size-full" />
      </div>
      <Wave />
      <Spray />
    </section>
  );
}

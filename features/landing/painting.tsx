"use client";

import { motion, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import Image from "next/image";
import * as React from "react";
import { cn } from "@/lib/utils";

/*
 * The Still, in layers. The painting is used twice. At the top it is the sky
 * behind the headline, hung from where the app begins so both bolts show just
 * above it. At the end it is the sea the app stands in: the water behind, the
 * front wave lapping over the window's foot, and loose spray.
 *
 * Boxes keep the painting's ratio so layers drawn alike stay registered.
 * Widths come from `--sea` (the sky) and `--end` (the water), set by the hero.
 */
const FRAME = "pointer-events-none absolute left-1/2 aspect-[2520/1409] -translate-x-1/2 select-none";
const END = `${FRAME} bottom-0 w-(--end)`;
const SIZES = "(max-width: 767px) 180vw, 115vw";

function Layer({ name, className, sizes = SIZES, eager }: { name: string; className?: string; sizes?: string; eager?: boolean }) {
  return <Image alt="" className={cn("object-cover", className)} draggable={false} fetchPriority={eager ? "high" : "auto"} fill sizes={sizes} src={`/landing/still/${name}.webp`} />;
}

/**
 * Behind the headline; place it in the box that holds the app. Upright
 * screens get the sky with its calm middle cut out, so both bolts and both
 * crests fit.
 */
export function Sky() {
  return (
    <>
      <div aria-hidden className={cn(FRAME, "-z-10 top-[calc(var(--sea)*-0.39)] w-(--sea) [mask-image:linear-gradient(to_bottom,transparent,black_20%,black_56%,transparent_74%)] portrait:hidden")}>
        <Layer className="opacity-70 dark:hidden" eager name="sky-light" />
        <Layer className="hidden dark:block" eager name="sky-dark" />
      </div>
      <div aria-hidden className="pointer-events-none absolute top-[-76vw] left-1/2 -z-10 aspect-[1814/1409] w-[140vw] -translate-x-1/2 select-none [mask-image:linear-gradient(to_bottom,transparent,black_20%,black_62%,transparent_80%)] landscape:hidden">
        <Layer className="opacity-70 dark:hidden" eager name="sky-light-narrow" sizes="140vw" />
        <Layer className="hidden dark:block" eager name="sky-dark-narrow" sizes="140vw" />
      </div>
    </>
  );
}

/** The water at the end: the far sea behind the app, the front wave over its foot. Clicks pass through. */
export function Sea() {
  return (
    <>
      <div aria-hidden className={cn(END, "-z-10 [mask-image:linear-gradient(to_bottom,transparent_58%,black_74%)]")}>
        <Layer className="dark:hidden" name="sky-light" />
        <Layer className="hidden dark:block" name="sky-dark" />
      </div>
      <div aria-hidden className={cn(END, "z-30")}>
        <Layer className="dark:hidden" name="wave-light" />
        <Layer className="hidden dark:block" name="wave-dark" />
      </div>
    </>
  );
}

/** How far the spray leans toward the pointer, in pixels, edge to edge. */
const DRIFT = { x: 28, y: 14 };

/** Night only: loose foam that drifts a little with the pointer. The painting itself never moves. */
export function Spray() {
  const reduce = useReducedMotion();
  const toX = useMotionValue(0);
  const toY = useMotionValue(0);
  const x = useSpring(toX, { damping: 30, mass: 1, stiffness: 50 });
  const y = useSpring(toY, { damping: 30, mass: 1, stiffness: 50 });
  React.useEffect(() => {
    if (reduce) return;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      toX.set((e.clientX / window.innerWidth - 0.5) * DRIFT.x);
      toY.set((e.clientY / window.innerHeight - 0.5) * DRIFT.y);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [reduce, toX, toY]);
  return (
    // The blend sits on the moving element: a transformed parent would keep it to itself.
    <motion.div aria-hidden className={cn(END, "z-40 hidden mix-blend-screen dark:block portrait:dark:hidden")} style={{ x, y }}>
      <Layer name="spray" />
    </motion.div>
  );
}

"use client";

import { motion, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import Image from "next/image";
import * as React from "react";
import { cn } from "@/lib/utils";

/*
 * The Still, in layers that share one box, so they stay registered at every
 * size: the sky, then the app (not part of this file), the front wave that
 * laps over it, and loose spray. The box sits on the bottom edge, as wide
 * as `--sea` (set by the hero).
 */
const BOX = "pointer-events-none absolute bottom-0 left-1/2 aspect-[2520/1409] w-(--sea) -translate-x-1/2 select-none";
const SIZES = "(max-width: 767px) 180vw, 115vw";
/*
 * Upright screens get the sky with the calm middle cut out, so both bolts and both
 * crests fit. It's raised until its horizon meets the top of the app, which
 * leaves the storm in view between the button and the window.
 */
const NARROW = "pointer-events-none absolute left-1/2 top-[calc(var(--narrow-top)-71.8vw)] aspect-[1814/1409] w-[140vw] -translate-x-1/2 select-none landscape:hidden";

function Layer({ name, className, sizes = SIZES }: { name: string; className?: string; sizes?: string }) {
  return <Image alt="" className={cn("object-cover", className)} draggable={false} fetchPriority="high" fill sizes={sizes} src={`/landing/still/${name}.webp`} />;
}

/** Behind everything. Its top edge melts into the section's colour on tall screens. */
export function Sky() {
  return (
    <>
      <div aria-hidden className={cn(BOX, "[mask-image:linear-gradient(to_bottom,transparent,black_14%)] portrait:hidden")}>
        <Layer className="dark:hidden" name="sky-light" />
        <Layer className="hidden dark:block" name="sky-dark" />
      </div>
      <div aria-hidden className={cn(NARROW, "[mask-image:linear-gradient(to_bottom,transparent,black_18%,black_86%,transparent)]")}>
        <Layer className="dark:hidden" name="sky-light-narrow" sizes="140vw" />
        <Layer className="hidden dark:block" name="sky-dark-narrow" sizes="140vw" />
      </div>
    </>
  );
}

/** In front of the app. Clicks pass through the water to what's under it. */
export function Wave() {
  return (
    <div aria-hidden className={cn(BOX, "z-30")}>
      <Layer className="dark:hidden" name="wave-light" />
      <Layer className="hidden dark:block" name="wave-dark" />
    </div>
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
    <motion.div aria-hidden className={cn(BOX, "z-40 hidden mix-blend-screen dark:block portrait:dark:hidden")} style={{ x, y }}>
      <Layer name="spray" />
    </motion.div>
  );
}

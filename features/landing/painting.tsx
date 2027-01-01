import Image from "next/image";
import { cn } from "@/lib/utils";

/*
 * The Still, in two parts. The backdrop is one tall painting behind the whole
 * hero, hung from where the app begins so the storm breaks just above it; its
 * sea carries on down behind the app. At the foot, the painting's own waves
 * fade in over the window, kept quiet so they blend. Nothing moves.
 *
 * Widths come from `--sea` (the backdrop) and `--end` (the waves at the foot).
 */
const FRAME = "pointer-events-none absolute left-1/2 -translate-x-1/2 select-none";

function Layer({ name, className, sizes = "115vw", eager }: { name: string; className?: string; sizes?: string; eager?: boolean }) {
  return <Image alt="" className={cn("object-cover", className)} draggable={false} fetchPriority={eager ? "high" : "auto"} fill sizes={sizes} src={`/landing/still/${name}.webp`} />;
}

/**
 * Place it in the box that holds the app. Upright screens get a cut with the
 * calm middle taken out, so both bolts and both crests fit.
 */
export function Backdrop() {
  return (
    <>
      <div aria-hidden className={cn(FRAME, "-z-10 top-[calc(var(--sea)*-0.95)] aspect-[1789/3600] w-(--sea) portrait:hidden")}>
        <Layer className="opacity-70 dark:hidden" eager name="backdrop-light" />
        <Layer className="hidden dark:block" eager name="backdrop-dark" />
      </div>
      <div aria-hidden className={cn(FRAME, "-z-10 top-[-185vw] aspect-[1287/4000] w-[140vw] landscape:hidden")}>
        <Layer className="opacity-70 dark:hidden" eager name="backdrop-light-narrow" sizes="140vw" />
        <Layer className="hidden dark:block" eager name="backdrop-dark-narrow" sizes="140vw" />
      </div>
    </>
  );
}

/** The waves over the window's foot. Clicks pass through. */
export function Foot() {
  return (
    <div aria-hidden className={cn(FRAME, "bottom-0 z-30 aspect-[1789/393] w-(--end)")}>
      <Layer className="opacity-60 dark:hidden" name="foot-light" />
      <Layer className="hidden opacity-70 dark:block" name="foot-dark" />
    </div>
  );
}

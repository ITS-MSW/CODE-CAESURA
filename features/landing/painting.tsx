import Image from "next/image";
import { cn } from "@/lib/utils";

/*
 * The Still, in two layers, both kept quiet. Behind everything, the tall
 * painting greyed into the page's own colour, its sea fading out. In front of
 * the app's foot, the front wave: greyed, crisp at the crests, higher at the
 * sides, and gone into the page at the very bottom. Nothing moves.
 *
 * Widths come from `--sea` (the painting) and `--end` (the wave). The greys
 * are baked into the wave; the painting is greyed here, over `--background`.
 */
const FRAME = "pointer-events-none absolute left-1/2 -translate-x-1/2 select-none";
const GREY = "saturate-[.15] opacity-40 dark:opacity-50";

function Layer({ name, className, sizes = "100vw", eager }: { name: string; className?: string; sizes?: string; eager?: boolean }) {
  return <Image alt="" className={cn("object-cover", className)} draggable={false} fetchPriority={eager ? "high" : "auto"} fill sizes={sizes} src={`/landing/still/${name}.webp`} />;
}

/** One picture per theme, in one box. */
function Themed({ name, sizes, eager }: { name: (theme: "light" | "dark") => string; sizes?: string; eager?: boolean }) {
  return (
    <>
      <Layer className="dark:hidden" eager={eager} name={name("light")} sizes={sizes} />
      <Layer className="hidden dark:block" eager={eager} name={name("dark")} sizes={sizes} />
    </>
  );
}

/** The painting on a wide screen: stands on the foot of the section. */
export function Backdrop() {
  return (
    <div aria-hidden className={cn(FRAME, GREY, "bottom-0 -z-10 aspect-[1789/2244] w-(--sea) portrait:hidden")}>
      <Themed eager name={(t) => `backdrop-${t}`} />
    </div>
  );
}

/**
 * The painting on an upright screen, cut so both bolts fit. Place it in the
 * box that holds the app: it hangs from that box's top, bolts just above it.
 */
export function UprightBackdrop() {
  return (
    <div aria-hidden className={cn(FRAME, GREY, "top-[-185vw] -z-10 aspect-[1287/2244] w-[140vw] landscape:hidden")}>
      <Themed eager name={(t) => `backdrop-${t}-narrow`} sizes="140vw" />
    </div>
  );
}

/** The front wave, over the window's foot. Clicks pass through. */
export function Wave() {
  return (
    <>
      <div aria-hidden className={cn(FRAME, "bottom-0 z-30 aspect-[2520/849] w-(--end) portrait:hidden")}>
        <Themed name={(t) => `wave-${t}`} />
      </div>
      <div aria-hidden className={cn(FRAME, "bottom-0 z-30 aspect-[1814/849] w-[115vw] landscape:hidden")}>
        <Themed name={(t) => `wave-${t}-narrow`} sizes="115vw" />
      </div>
    </>
  );
}

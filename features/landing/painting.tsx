import Image from "next/image";
import { cn } from "@/lib/utils";

/*
 * The Still, in two parts, both grey so they sit in the page. The tall
 * painting behind the hero, whole and only muted. Over the app's foot, the
 * front wave: crisp at the crests, higher at the sides, and gone into the
 * page at the very bottom. The closing takes the tall painting's foot, its two
 * waves, eased into the page at the top. Nothing moves.
 *
 * Greys and muting are baked into the pictures, against `--background`.
 */
const FRAME = "pointer-events-none absolute left-1/2 -translate-x-1/2 select-none";

function Layer({ name, className, sizes = "100vw", eager }: { name: string; className?: string; sizes?: string; eager?: boolean }) {
  return <Image alt="" className={cn("object-cover", className)} draggable={false} fetchPriority={eager ? "high" : "auto"} fill sizes={sizes} src={`/landing/still/${name}.webp`} />;
}

/** One picture per theme, in one box. */
function Themed({ name, className, sizes, eager }: { name: (theme: "light" | "dark") => string; className?: string; sizes?: string; eager?: boolean }) {
  return (
    <>
      <Layer className={cn("dark:hidden", className)} eager={eager} name={name("light")} sizes={sizes} />
      <Layer className={cn("hidden dark:block", className)} eager={eager} name={name("dark")} sizes={sizes} />
    </>
  );
}

/**
 * The whole painting, at the width of the page, from the top: clouds down
 * both sides, open sky behind the title. An upright screen is taller than the
 * painting, so its last strip eases into the page there.
 */
export function Backdrop() {
  return (
    <div
      aria-hidden
      className={cn(
        FRAME,
        "top-0 -z-10 aspect-[1778/2228] w-full portrait:[mask-image:linear-gradient(to_bottom,black_85%,transparent)]",
      )}
    >
      <Themed eager name={(t) => `backdrop-${t}`} sizes="100vw" />
    </div>
  );
}

/** The closing's sea: the painting's foot at its own shape, whole across, standing on the footer. */
export function Shore() {
  return (
    <div aria-hidden className={cn(FRAME, "bottom-0 -z-10 aspect-[1778/980] w-full")}>
      <Themed name={(t) => `closing-${t}`} />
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

import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * The models are lit on a studio backdrop. Blending drops it into the page:
 * lifted to white and multiplied in light, only where it's lighter than the
 * page in dark. The soft edge covers what's left of the corners.
 * Sources are 1152 by 864; shown at half that or less, they stay sharp.
 */
const MASK = "[mask-image:radial-gradient(ellipse_farthest-side_at_center,black_72%,transparent_100%)]";

/** One room of the model, lit for the theme, its backdrop melting into the page. */
export function Art({ name, className, sizes = "(min-width: 768px) 28rem, 90vw" }: { name: string; className?: string; sizes?: string }) {
  return (
    <div aria-hidden className={cn("relative aspect-4/3 w-full select-none mix-blend-multiply dark:mix-blend-lighten", MASK, className)}>
      <Image alt="" className="object-cover brightness-113 dark:hidden" draggable={false} fill sizes={sizes} src={`/landing/${name}-light.jpg`} />
      <Image alt="" className="hidden object-cover dark:block" draggable={false} fill sizes={sizes} src={`/landing/${name}-dark.jpg`} />
    </div>
  );
}

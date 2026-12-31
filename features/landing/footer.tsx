import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/base/button";
import { ArrowRightIcon } from "@/components/base/icons";
import { Mark } from "./header";

/** The whole building once more: by day in light, at night with one floor still lit in dark. */
export function Footer() {
  return (
    <footer className="mt-32 overflow-hidden text-foreground dark:bg-[#0b0b0d]">
      <div className="mx-auto flex w-full max-w-6xl flex-col items-center px-4 pt-24 text-center md:px-6">
        <h2 className="text-balance font-semibold text-4xl tracking-tighter md:text-6xl">The building is yours.</h2>
        <Button className="mt-8" render={<Link href="/dashboard" />} size="xl">
          Open the demo
          <ArrowRightIcon variant="stroke" />
        </Button>
        <div aria-hidden className="relative mt-6 aspect-video w-full max-w-5xl mix-blend-multiply dark:mix-blend-lighten [mask-image:radial-gradient(ellipse_farthest-side_at_center,black_70%,transparent_100%)]">
          <Image alt="" className="object-cover brightness-115 dark:hidden" fill sizes="(min-width: 1024px) 64rem, 100vw" src="/landing/08-building-light.jpg" />
          <Image alt="" className="hidden object-cover dark:block" fill sizes="(min-width: 1024px) 64rem, 100vw" src="/landing/08-building-night.jpg" />
        </div>
        <div className="flex w-full items-center justify-between gap-4 border-t py-6 text-sm">
          <span className="flex items-center gap-2 font-medium">
            <Mark />
            Caesura
          </span>
          <a className="focus-ring rounded-sm text-muted-foreground transition-colors duration-(--duration-fast) hover:text-foreground" href="https://code-still.vercel.app">
            Built with CODE-STILL
          </a>
        </div>
      </div>
    </footer>
  );
}

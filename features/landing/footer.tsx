import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/base/button";
import { ArrowRightIcon } from "@/components/base/icons";
import { Mark } from "./header";

/** The building at night, one floor still lit. */
export function Footer() {
  return (
    <footer className="dark mt-32 overflow-hidden bg-[#0b0b0d] text-foreground">
      <div className="mx-auto flex w-full max-w-6xl flex-col items-center px-4 pt-24 text-center md:px-6">
        <h2 className="font-semibold text-4xl tracking-tighter md:text-6xl">The lights are yours.</h2>
        <Button className="mt-8" render={<Link href="/dashboard" />} size="xl">
          Open the demo
          <ArrowRightIcon variant="stroke" />
        </Button>
        <div className="relative mt-6 aspect-video w-full max-w-5xl [mask-image:radial-gradient(ellipse_farthest-side_at_center,black_70%,transparent_100%)]">
          <Image alt="The Meridian Works building at night with one floor lit violet" className="object-cover" fill sizes="(min-width: 1024px) 64rem, 100vw" src="/landing/08-building-night.jpg" />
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

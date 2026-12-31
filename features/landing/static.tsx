"use client";

import { useMotionValue } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import * as React from "react";
import { Button } from "@/components/base/button";
import { ArrowRightIcon } from "@/components/base/icons";
import { Frame, SCREENS } from "./frame";
import { CONTENT } from "./window-screens";

function Still({ index, phone }: { index: number; phone: boolean }) {
  const scene = useMotionValue(index);
  const Screen = CONTENT[index]!;
  return (
    <section aria-label={SCREENS[index]!.title} className={phone ? "" : "h-[40rem]"}>
      <Frame phone={phone} scene={scene}>
        <div className={phone ? "p-4" : "absolute inset-0 flex flex-col"}>
          <Screen phone={phone} />
        </div>
      </Frame>
    </section>
  );
}

/** The same page with nothing moving: for a visitor who asked for less motion, and before the screen is measured. */
export function Stills({ phone, windows }: { phone: boolean; windows: boolean }) {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col items-center gap-10 px-4 pt-24 pb-16 text-center md:pt-28">
      <h1 className="max-w-4xl text-balance font-semibold text-5xl tracking-tighter md:text-7xl">Your back office, already built.</h1>
      <Button render={<Link href="/dashboard" />} size="xl">
        Open the demo
        <ArrowRightIcon variant="stroke" />
      </Button>
      {windows && (
        <>
          <div className="relative aspect-video w-full max-w-4xl mix-blend-multiply dark:mix-blend-lighten [mask-image:radial-gradient(ellipse_farthest-side_at_center,black_68%,transparent_100%)]">
            <Image alt="" className="object-cover brightness-114 dark:hidden" fill sizes="(min-width: 1024px) 56rem, 100vw" src="/landing/08-building-light.jpg" />
            <Image alt="" className="hidden object-cover dark:block" fill sizes="(min-width: 1024px) 56rem, 100vw" src="/landing/08-building-night.jpg" />
          </div>
          <div className="flex w-full flex-col gap-10 text-left">
            {SCREENS.map((s, i) => (
              <Still index={i} key={s.title} phone={phone} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

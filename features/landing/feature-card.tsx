"use client";

import { motion, useInView, useReducedMotion } from "motion/react";
import dynamic from "next/dynamic";
import * as React from "react";
import { Spinner } from "@/components/base/spinner";
import { ease } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { Feature, FeatureId } from "./copy";
import { DemoWindow } from "./demo-window";
import { StormDither } from "./dither";

const Loading = () => (
  <div aria-busy className="grid h-80 place-items-center">
    <Spinner />
  </div>
);

/* Each screen is a large piece of the app, fetched only as its card comes near. */
const SCREENS: Record<FeatureId, React.ComponentType> = {
  rooms: dynamic(() => import("./windows/rooms"), { loading: Loading, ssr: false }),
  contracts: dynamic(() => import("./windows/contracts"), { loading: Loading, ssr: false }),
  invoices: dynamic(() => import("./windows/invoices"), { loading: Loading, ssr: false }),
  mail: dynamic(() => import("./windows/mail"), { loading: Loading, ssr: false }),
  pipeline: dynamic(() => import("./windows/pipeline"), { loading: Loading, ssr: false }),
  approvals: dynamic(() => import("./windows/approvals"), { loading: Loading, ssr: false }),
};

/* Approvals pins Approve to the far side of its detail, which only fits on a small laptop without the rail and the inset. */
const ROOMY = new Set<FeatureId>(["approvals"]);

/** A title, a line, and the real screen over the storm, cut off by its panel. */
export function FeatureCard({ feature, flip }: { feature: Feature; flip: boolean }) {
  const panel = React.useRef<HTMLDivElement>(null);
  const near = useInView(panel, { margin: "600px 0px", once: true });
  const reduce = useReducedMotion();
  const Screen = SCREENS[feature.id];
  const roomy = ROOMY.has(feature.id);
  return (
    <motion.li
      className={cn("grid overflow-clip rounded-3xl border bg-card lg:h-[35rem]", flip ? "lg:grid-cols-[2fr_1fr]" : "lg:grid-cols-[1fr_2fr]")}
      initial={{ y: 24 }}
      transition={{ duration: reduce ? 0 : 0.5, ease: ease.out }}
      viewport={{ margin: "0px 0px -80px 0px", once: true }}
      whileInView={{ y: 0 }}
    >
      <div className={cn("flex min-w-0 flex-col justify-center gap-3 px-6 py-8 lg:px-8 xl:px-10", flip && "lg:order-last")}>
        <h2 className="text-balance font-(family-name:--font-display) font-bold text-4xl xl:text-5xl">{feature.title}</h2>
        <p className="max-w-sm text-pretty text-muted-foreground text-sm md:text-base">{feature.line}</p>
      </div>
      <div className="@container relative m-2 mt-0 h-[30rem] min-w-0 overflow-clip rounded-2xl bg-background lg:mt-2 lg:h-auto" ref={panel}>
        <StormDither cut={feature.cut} />
        <DemoWindow
          className={cn("absolute top-14 left-3 h-[52rem] w-[calc(100%-0.75rem)] lg:top-24 lg:w-[70rem]", roomy ? "xl:left-22" : "lg:left-22")}
          crumb={feature.crumb}
          module={feature.module}
          roomy={roomy}
        >
          {near ? <Screen /> : <Loading />}
        </DemoWindow>
      </div>
    </motion.li>
  );
}

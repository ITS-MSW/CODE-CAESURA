"use client";

import { motion, useMotionValueEvent, useScroll, useSpring, useTransform } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useTheme } from "next-themes";
import * as React from "react";
import { Button } from "@/components/base/button";
import { ArrowRightIcon } from "@/components/base/icons";
import { cn } from "@/lib/utils";
import { CLIPS } from "./clips";
import { Frame, Roll, SCREENS } from "./frame";
import { ART, type Art, cover, mix, picture, type Rect, shot, type Stage as Size } from "./geometry";
import { Mark } from "./header";
import { Flight, Lamps } from "./light";
import { Scrub } from "./scrub";
import { END, finale, moment, portal, span } from "./timeline";
import { CONTENT } from "./window-screens";

const WORDS = ["Book the room.", "Win the deal.", "Get paid."] as const;
/** The building blends into the page: lifted to white and multiplied by day, only its light kept at night. */
const BLEND = "mix-blend-multiply dark:mix-blend-lighten [mask-image:radial-gradient(ellipse_farthest-side_at_center,black_68%,transparent_100%)]";

function Building({ art }: { art: Art }) {
  return <Image alt="" className="object-cover brightness-114 dark:brightness-100" draggable={false} fill key={art.src} priority sizes="(max-width: 767px) 260vw, 110vw" src={art.src} />;
}

const FULL: Rect = { h: 1, w: 1, x: 0, y: 0 };
const frameStyle = (r: Rect) => ({ height: r.h, left: r.x, top: r.y, width: r.w });
/** The two violet leaves, each with one stroke of the caesura near the seam. */
const LEAVES = [
  { bar: "right-1", side: "left-0" },
  { bar: "left-1", side: "right-0" },
] as const;

/** The window's corners: square as a room, rounded as the app. */
const radius = (v: number) => 4 + portal(v) * 12;

/** Keeps the wheel on the page's story: a screen inside the window never traps the scroll. */
function useWheelThrough(ref: React.RefObject<HTMLElement | null>) {
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault();
      window.scrollBy({ behavior: "instant", top: e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY });
    };
    el.addEventListener("wheel", onWheel, { capture: true, passive: false });
    return () => el.removeEventListener("wheel", onWheel, { capture: true });
  }, [ref]);
}

/** The whole shot: building, a lit window, the app, out, up, and into the next. */
export function Shot({ size, art, night }: { size: Size; art: Art; night: boolean }) {
  const section = React.useRef<HTMLDivElement>(null);
  const window_ = React.useRef<HTMLDivElement>(null);
  useWheelThrough(window_);

  const { scrollYProgress } = useScroll({ offset: ["start start", "end end"], target: section });
  const raw = useTransform(scrollYProgress, (p) => p * END);
  // A little weight, so a notched wheel still moves like a camera.
  const u = useSpring(raw, { damping: 36, mass: 0.5, stiffness: 220 });
  const held = useTransform(u, (v): number => moment(v));

  // Which screen the window holds, and whether it takes input: only when fully open.
  const [view, setView] = React.useState({ at: 0, end: false, live: false, top: true });
  useMotionValueEvent(u, "change", (v) => {
    const next = { at: moment(v), end: v > 6, live: portal(v) > 0.995, top: v < 0.3 };
    setView((now) => (now.at === next.at && now.end === next.end && now.live === next.live && now.top === next.top ? now : next));
  });

  const { app, vw, vh, phone } = size;
  const box = picture(size, art);
  const clips = CLIPS?.[night ? "dark" : "light"] ?? null;
  /** Where the three rooms are on screen right now: from the camera, or from the clips' last frames. */
  const roomsAt = (v: number): readonly Rect[] => (clips ? clips.windows.map((w) => cover(size, w)) : shot(size, art, v).rooms);

  const camX = useTransform(u, (v) => shot(size, art, v).x);
  const camY = useTransform(u, (v) => shot(size, art, v).y);
  const camScale = useTransform(u, (v) => shot(size, art, v).scale);
  const behind = useTransform(u, (v) => 1 - portal(v) * 0.9);
  const depth = useTransform(u, (v) => (portal(v) > 0.001 ? `blur(${portal(v) * 6}px)` : "none"));

  /** The window: a room of the building, then the app's own frame. */
  const win = (v: number): Rect => mix(roomsAt(v)[moment(v)]!, app, portal(v));
  const clip = useTransform(u, (v) => {
    const r = win(v);
    return `inset(${r.y}px ${vw - r.x - r.w}px ${vh - r.y - r.h}px ${r.x}px round ${radius(v)}px)`;
  });
  const opened = useTransform(u, (v) => span(portal(v), 0, 0.12));
  const shown = useTransform(u, (v) => (portal(v) > 0.001 ? "visible" : "hidden"));
  const appX = useTransform(u, (v) => win(v).x + win(v).w / 2 - (app.x + app.w / 2));
  const appY = useTransform(u, (v) => win(v).y + win(v).h / 2 - (app.y + app.h / 2));
  const appScale = useTransform(u, (v) => Math.max(win(v).w / app.w, win(v).h / app.h));
  const edgeX = useTransform(u, (v) => win(v).x);
  const edgeY = useTransform(u, (v) => win(v).y);
  const edgeW = useTransform(u, (v) => win(v).w);
  const edgeH = useTransform(u, (v) => win(v).h);
  const edgeR = useTransform(u, radius);
  // The pause opens: two violet leaves part from the middle of the window.
  const part = useTransform(u, (v) => {
    const t = span(portal(v), 0.22, 0.82);
    return t * t * (3 - 2 * t);
  });
  const leftLeaf = useTransform(part, (p) => `${-p * 101}%`);
  const rightLeaf = useTransform(part, (p) => `${p * 101}%`);

  const titleOpacity = useTransform(u, (v) => 1 - span(v, 0.05, 0.45));
  const titleY = useTransform(u, (v) => -span(v, 0, 0.7) * 140);
  const captionOpacity = useTransform(u, (v) => span(portal(v), 0.85, 1));
  const endOpacity = useTransform(u, finale);
  const endY = useTransform(u, (v) => (1 - finale(v)) * 32);
  // The atmosphere drifts across as the camera climbs.
  const aura = useSpring(useTransform(held, (m) => (m - 1) * 0.16 * vw), { damping: 30, stiffness: 60 });

  const line = phone ? 40 : 60;

  return (
    <div ref={section} style={{ height: `${(END + 1) * 100}vh` }}>
      <div className="sticky top-0 isolate overflow-hidden bg-background" style={{ height: vh }}>
        <motion.div aria-hidden className="absolute top-[10%] left-1/2 -z-10 size-[90vmax] -translate-x-1/2 bg-[radial-gradient(closest-side,var(--color-primary),transparent)] opacity-10 dark:opacity-20" style={{ x: aura }} />

        {clips ? (
          <motion.div aria-hidden className="pointer-events-none absolute inset-0 select-none" style={{ filter: depth, opacity: behind }}>
            <Scrub clips={clips} u={u} />
            <motion.div className="absolute" style={{ ...frameStyle(cover(size, FULL)), opacity: endOpacity }}>
              <Lamps rooms={clips.rooms} u={u} />
            </motion.div>
          </motion.div>
        ) : (
          // Blend on the moving element itself: a transformed parent would keep the blend to itself.
          <motion.div aria-hidden className={cn("pointer-events-none absolute top-0 left-0 origin-top-left select-none", BLEND)} style={{ filter: depth, height: box.h, opacity: behind, scale: camScale, width: box.w, x: camX, y: camY }}>
            <Building art={art} />
            <Lamps rooms={art.rooms} u={u} />
          </motion.div>
        )}

        <Flight rooms={roomsAt} u={u} width={vw} />

        <motion.div className="absolute inset-x-0 top-0 flex flex-col items-center px-4 pt-24 text-center md:pt-28" inert={!view.top} style={{ opacity: titleOpacity, y: titleY }}>
          <h1 className="max-w-4xl text-balance font-semibold text-5xl tracking-tighter md:text-7xl [@media(max-height:760px)]:md:text-6xl">Your back office, already built.</h1>
          <Button className="mt-8" render={<Link href="/dashboard" />} size="xl">
            Open the demo
            <ArrowRightIcon variant="stroke" />
          </Button>
        </motion.div>

        <motion.p aria-live="polite" className="pointer-events-none absolute inset-x-0 flex justify-center font-semibold text-3xl tracking-tighter md:text-5xl" style={{ opacity: captionOpacity, top: Math.max(56, 56 + (app.y - 56 - line) / 2) }}>
          <Roll at={held} className="text-center" line={line} words={WORDS} />
        </motion.p>

        {/* The window. Clipped to the lit room, then to the app's frame. */}
        <motion.div className="pointer-events-none absolute inset-0 z-20" style={{ clipPath: clip, opacity: opened, visibility: shown }}>
          <motion.div className={cn("absolute", view.live && "pointer-events-auto")} ref={window_} style={{ height: app.h, left: app.x, scale: appScale, top: app.y, width: app.w, x: appX, y: appY }}>
            <Frame phone={phone} scene={held}>
              {CONTENT.map((Screen, i) => (
                // Every screen stays mounted, so what the visitor did on it is still there.
                <section aria-label={SCREENS[i]!.title} className={cn("absolute inset-0 flex flex-col bg-card", phone && "overflow-hidden p-4", view.at !== i && "invisible")} inert={!(view.live && view.at === i)} key={SCREENS[i]!.title}>
                  <Screen phone={phone} />
                </section>
              ))}
            </Frame>
          </motion.div>
        </motion.div>

        <motion.div aria-hidden className="pointer-events-none absolute top-0 left-0 z-20 overflow-hidden shadow-2xl ring-1 ring-primary/30" style={{ borderRadius: edgeR, height: edgeH, opacity: opened, visibility: shown, width: edgeW, x: edgeX, y: edgeY }}>
          {LEAVES.map((leaf, i) => (
            <motion.span className={cn("absolute inset-y-0 w-[50.5%] bg-primary", leaf.side)} key={leaf.side} style={{ x: i === 0 ? leftLeaf : rightLeaf }}>
              <span className={cn("absolute inset-y-[36%] w-[3px] rounded-full bg-primary-foreground", leaf.bar)} />
            </motion.span>
          ))}
        </motion.div>

        <motion.div className="absolute inset-x-0 top-0 flex flex-col items-center gap-6 px-4 pt-28 text-center md:pt-36" inert={!view.end} style={{ opacity: endOpacity, y: endY }}>
          <Mark className="h-10 gap-2 [&>span]:w-2" />
          <Button render={<Link href="/dashboard" />} size="xl">
            Open the demo
            <ArrowRightIcon variant="stroke" />
          </Button>
        </motion.div>
      </div>
    </div>
  );
}

export function useNight() {
  return useTheme().resolvedTheme === "dark";
}

export const artFor = (night: boolean): Art => (night ? ART.dark : ART.light);

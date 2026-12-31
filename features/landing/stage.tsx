"use client";

import { motion, useMotionValueEvent, useScroll, useSpring, useTransform } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useTheme } from "next-themes";
import * as React from "react";
import { Button } from "@/components/base/button";
import { ArrowRightIcon } from "@/components/base/icons";
import { Frame, Roll, SCREENS } from "./frame";
import { ART, type Art, mix, picture, type Rect, shot, type Stage as Size } from "./geometry";
import { Mark } from "./header";
import { camera, END, glow, portal, scene as sceneAt, span } from "./timeline";
import { Token } from "./token";
import { Layer, Seam } from "./window-screens";

const WORDS = ["\u00a0", "Book the room.", "Win the deal.", "Get paid."] as const;
/** The building blends into the page: lifted to white and multiplied by day, only its light kept at night. */
const BLEND = "mix-blend-multiply dark:mix-blend-lighten [mask-image:radial-gradient(ellipse_farthest-side_at_center,black_68%,transparent_100%)]";

function Building({ art }: { art: Art }) {
  return <Image alt="" className="object-cover brightness-114 dark:brightness-100" draggable={false} fill key={art.src} priority sizes="(max-width: 767px) 260vw, 110vw" src={art.src} />;
}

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

/** The whole shot: building, lit window, app, and back out. */
function Shot({ size, art }: { size: Size; art: Art }) {
  const section = React.useRef<HTMLDivElement>(null);
  const window_ = React.useRef<HTMLDivElement>(null);
  const screens = React.useRef<(HTMLElement | null)[]>([]);
  useWheelThrough(window_);
  const register = React.useCallback((index: number, el: HTMLElement | null) => {
    screens.current[index] = el;
  }, []);

  const { scrollYProgress } = useScroll({ offset: ["start start", "end end"], target: section });
  const raw = useTransform(scrollYProgress, (p) => p * END);
  // A little weight, so a notched wheel still moves like a camera.
  const u = useSpring(raw, { damping: 36, mass: 0.5, stiffness: 220 });
  const scene = useTransform(u, sceneAt);

  // The screens take input only when the window is fully open and still.
  const [live, setLive] = React.useState(-1);
  const [out, setOut] = React.useState({ end: false, top: true });
  const read = (v: number) => {
    const at = sceneAt(v);
    setLive(portal(v) > 0.995 && Math.abs(at - Math.round(at)) < 0.002 ? Math.round(at) : -1);
    const next = { end: v > 6.4, top: v < 0.3 };
    setOut((o) => (o.end === next.end && o.top === next.top ? o : next));
  };
  useMotionValueEvent(u, "change", read);

  const { app, vw, vh, phone } = size;
  const box = picture(size, art);

  const camX = useTransform(u, (v) => shot(size, art, camera(v)).x);
  const camY = useTransform(u, (v) => shot(size, art, camera(v)).y);
  const camScale = useTransform(u, (v) => shot(size, art, camera(v)).scale);
  const behind = useTransform(u, (v) => 1 - portal(v) * 0.9);
  const depth = useTransform(u, (v) => (portal(v) > 0.001 ? `blur(${portal(v) * 6}px)` : "none"));

  /** The window: a room of the building, then the app's own frame. */
  const win = (v: number): Rect => mix(shot(size, art, camera(v)).room, app, portal(v));
  const clip = useTransform(u, (v) => {
    const r = win(v);
    return `inset(${r.y}px ${vw - r.x - r.w}px ${vh - r.y - r.h}px ${r.x}px round ${radius(v)}px)`;
  });
  const lit = useTransform(u, glow);
  const shown = useTransform(u, (v) => (glow(v) > 0.001 ? "visible" : "hidden"));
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
  const endOpacity = useTransform(u, (v) => span(v, 6.4, 6.75));
  const endY = useTransform(u, (v) => (1 - span(v, 6.4, 6.85)) * 32);
  const aura = useTransform(scene, (s) => `${(s - 1.5) * 14}vw`);

  const line = phone ? 40 : 60;

  return (
    <div id="top" ref={section} style={{ height: `${(END + 1) * 100}vh` }}>
      <div className="sticky top-0 isolate overflow-hidden bg-background" style={{ height: vh }}>
        <motion.div aria-hidden className="absolute top-[10%] left-1/2 -z-10 size-[90vmax] -translate-x-1/2 bg-[radial-gradient(closest-side,var(--color-primary),transparent)] opacity-10 dark:opacity-20" style={{ x: aura }} />

        {/* Blend on the moving element itself: a transformed parent would keep the blend to itself. */}
        <motion.div aria-hidden className={`pointer-events-none absolute top-0 left-0 origin-top-left select-none ${BLEND}`} style={{ filter: depth, height: box.h, opacity: behind, scale: camScale, width: box.w, x: camX, y: camY }}>
          <Building art={art} />
        </motion.div>

        <motion.div className="absolute inset-x-0 top-0 flex flex-col items-center px-4 pt-24 text-center md:pt-28" inert={!out.top} style={{ opacity: titleOpacity, y: titleY }}>
          <h1 className="max-w-4xl text-balance font-semibold text-5xl tracking-tighter md:text-7xl [@media(max-height:760px)]:md:text-6xl">Your back office, already built.</h1>
          <Button className="mt-8" render={<Link href="/dashboard" />} size="xl">
            Open the demo
            <ArrowRightIcon variant="stroke" />
          </Button>
        </motion.div>

        <motion.p aria-live="polite" className="pointer-events-none absolute inset-x-0 flex justify-center font-semibold text-3xl tracking-tighter md:text-5xl" style={{ opacity: captionOpacity, top: Math.max(56, 56 + (app.y - 56 - line) / 2) }}>
          <Roll at={scene} className="text-center" line={line} words={WORDS} />
        </motion.p>

        {/* The window. Clipped to the lit room, then to the app's frame. */}
        <motion.div className="pointer-events-none absolute inset-0" style={{ clipPath: clip, opacity: lit, visibility: shown }}>
          <motion.div className={live >= 0 ? "pointer-events-auto absolute" : "absolute"} ref={window_} style={{ height: app.h, left: app.x, scale: appScale, top: app.y, width: app.w, x: appX, y: appY }}>
            <Frame phone={phone} scene={scene}>
              {SCREENS.map((s, i) => (
                <Layer index={i} key={s.title} live={live === i} phone={phone} register={register} scene={scene} />
              ))}
              <Seam scene={scene} />
              <Token phone={phone} scene={scene} screens={screens} size={`${app.w}x${app.h}`} />
            </Frame>
          </motion.div>
        </motion.div>

        <motion.div aria-hidden className="pointer-events-none absolute top-0 left-0 overflow-hidden shadow-2xl ring-1 ring-primary/30" style={{ borderRadius: edgeR, height: edgeH, opacity: lit, visibility: shown, width: edgeW, x: edgeX, y: edgeY }}>
          {[
            { bar: "right-1", id: "left", side: "left-0", x: leftLeaf },
            { bar: "left-1", id: "right", side: "right-0", x: rightLeaf },
          ].map((leaf) => (
            <motion.span className={`absolute inset-y-0 w-[50.5%] bg-primary ${leaf.side}`} key={leaf.id} style={{ x: leaf.x }}>
              <span className={`absolute inset-y-[36%] w-[3px] rounded-full bg-primary-foreground ${leaf.bar}`} />
            </motion.span>
          ))}
        </motion.div>

        <motion.div className="absolute inset-x-0 top-0 flex flex-col items-center gap-6 px-4 pt-28 text-center md:pt-36" inert={!out.end} style={{ opacity: endOpacity, y: endY }}>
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

export function useArt(): Art {
  const { resolvedTheme } = useTheme();
  return resolvedTheme === "dark" ? ART.dark : ART.light;
}

export { Shot };

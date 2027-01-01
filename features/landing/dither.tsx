"use client";

import * as React from "react";
import { ditherFieldPath, shapeDensity } from "@/components/charts/bklit/dither/dither-core";

/*
 * The storm again, as the library's ordered dither: Bayer 8 on 4px cells,
 * dense where the painting's clouds are and sparse in its sky, in the brand
 * violet. Drawn at the panel's size, and again when the panel or the theme
 * changes. Nothing moves.
 */
const CELL = 4;
/** The sky's brightness in the painting, and how far above it a cloud is full. */
const SKY = 22;
const SPAN = 62;

/** Which part of the painting a panel shows. */
export interface CloudCut {
  /** Where the cut starts, as a share of the painting's height. */
  top: number;
  mirror?: boolean;
}

let source: Promise<HTMLImageElement> | null = null;
/** The dark painting in greys, fetched once for every panel. */
function clouds() {
  source ??= new Promise((resolve, reject) => {
    const image = new Image();
    image.addEventListener("load", () => resolve(image), { once: true });
    image.addEventListener(
      "error",
      () => {
        source = null;
        reject(new Error("The clouds didn't load."));
      },
      { once: true },
    );
    image.src = "/landing/still/clouds.webp";
  });
  return source;
}

function draw(canvas: HTMLCanvasElement, image: HTMLImageElement, { top, mirror }: CloudCut) {
  const { clientWidth: width, clientHeight: height } = canvas;
  if (!(width && height)) return;
  const cols = Math.ceil(width / CELL);
  const rows = Math.ceil(height / CELL);

  // One pixel of the painting per cell.
  const probe = document.createElement("canvas");
  probe.width = cols;
  probe.height = rows;
  const sample = probe.getContext("2d", { willReadFrequently: true });
  const ctx = canvas.getContext("2d");
  if (!(sample && ctx)) return;
  const tall = Math.min(image.naturalHeight, (image.naturalWidth * rows) / cols);
  const from = Math.min(image.naturalHeight - tall, image.naturalHeight * top);
  if (mirror) sample.setTransform(-1, 0, 0, 1, cols, 0);
  sample.drawImage(image, 0, from, image.naturalWidth, tall, 0, 0, cols, rows);
  const pixels = sample.getImageData(0, 0, cols, rows).data;

  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.fillStyle = getComputedStyle(canvas).color;
  const density = (x: number, y: number) => {
    const grey = pixels[(Math.floor(y / CELL) * cols + Math.floor(x / CELL)) * 4] ?? 0;
    return shapeDensity(0.07 + ((grey - SKY) / SPAN) * 0.85);
  };
  const cells = new Path2D(ditherFieldPath({ cell: CELL, density, gap: 1, height, matrix: 8, width, x: 0, y: 0 }));
  // A canvas fill, not an array's.
  // oxlint-disable-next-line unicorn/no-array-fill-with-reference-type
  ctx.fill(cells);
}

export function StormDither({ cut }: { cut: CloudCut }) {
  const ref = React.useRef<HTMLCanvasElement>(null);
  React.useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let image: HTMLImageElement | null = null;
    let frame = 0;
    const paint = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => image && draw(canvas, image, cut));
    };
    clouds().then(
      (loaded) => {
        image = loaded;
        paint();
      },
      // Without the painting the panel is simply plain.
      () => {},
    );
    const size = new ResizeObserver(paint);
    size.observe(canvas);
    const theme = new MutationObserver(paint);
    theme.observe(document.documentElement, { attributeFilter: ["class", "style"] });
    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      theme.disconnect();
      image = null;
    };
  }, [cut]);
  return <canvas aria-hidden className="absolute inset-0 size-full text-primary opacity-45 dark:opacity-65" ref={ref} />;
}

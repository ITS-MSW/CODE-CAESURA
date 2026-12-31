"use client";

import { type MotionValue, useMotionValueEvent } from "motion/react";
import * as React from "react";
import type { ClipSet } from "./clips";
import { move } from "./timeline";

/** The clips stacked full bleed, the current one showing, its time set by the scroll. */
export function Scrub({ clips, u }: { clips: ClipSet; u: MotionValue<number> }) {
  const videos = React.useRef<(HTMLVideoElement | null)[]>([]);

  const seek = React.useCallback(() => {
    const { index, t } = move(u.get());
    videos.current.forEach((video, i) => {
      if (!video) return;
      video.style.visibility = i === index ? "visible" : "hidden";
      // A seek in flight is left to finish; `onSeeked` asks again for where the scroll is by then.
      if (i !== index || video.seeking || !video.duration) return;
      const at = t * (video.duration - 0.05);
      if (Math.abs(video.currentTime - at) > 0.02) video.currentTime = at;
    });
  }, [u]);
  useMotionValueEvent(u, "change", seek);

  return clips.files.map((file, i) => (
    <video
      aria-hidden
      className="absolute inset-0 size-full object-cover"
      key={file}
      muted
      onLoadedMetadata={seek}
      onSeeked={seek}
      playsInline
      preload="auto"
      ref={(el) => {
        videos.current[i] = el;
      }}
      src={`/landing/video/${file}`}
      style={{ visibility: i === 0 ? "visible" : "hidden" }}
    />
  ));
}

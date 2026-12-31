"use client";

import * as React from "react";
import { HOURS, type HourId } from "./hours";

/** The hour whose section crosses the middle of the screen. */
export function useCurrentHour() {
  const [hour, setHour] = React.useState<HourId>("open");
  React.useEffect(() => {
    const seen = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setHour(entry.target.id as HourId);
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    for (const { id } of HOURS) {
      const el = document.getElementById(id);
      if (el) seen.observe(el);
    }
    return () => seen.disconnect();
  }, []);
  return hour;
}

"use client";

import * as React from "react";

/** True while a night section (marked with the dark class) sits under the top bar. */
export function useNight() {
  const [night, setNight] = React.useState(false);
  React.useEffect(() => {
    const check = () => {
      const under = [...document.querySelectorAll<HTMLElement>("main > .dark, footer.dark")].some((el) => {
        const box = el.getBoundingClientRect();
        return box.top <= 32 && box.bottom > 32;
      });
      setNight(under);
    };
    check();
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    return () => {
      window.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
    };
  }, []);
  return night;
}

"use client";

import * as React from "react";

const QUERY = "(max-width: 767px)";
const subscribe = (onChange: () => void) => {
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
};

/** True on screens too narrow for a whole app screen. False on the server. */
export function usePhone() {
  return React.useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false);
}

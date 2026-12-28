"use client";

import * as React from "react";
import { createMockStore } from "@/lib/mock/store";
import { type RecordKind, recordKeyOf } from "./search-service";

/** A page the sidebar keeps: pinned on purpose, or opened lately. */
export interface Place {
  href: string;
  title: string;
  /** The module it belongs to, for its icon. */
  module: string;
  kind?: RecordKind;
}

interface Places {
  pinned: Place[];
  recent: Place[];
}

const RECENT = 5;
const PINNED = 8;
const store = createMockStore<Places>("places", () => ({ pinned: [], recent: [] }));
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const change = (next: (current: Places) => Places) => {
  store.update(next);
  for (const listener of listeners) listener();
};
const empty: Places = { pinned: [], recent: [] };

/** Pinned and recent pages, kept on this device. */
export function usePlaces() {
  return React.useSyncExternalStore(subscribe, store.read, () => empty);
}

export const places = {
  /** Puts a page at the top of Recent. Pinned pages stay out of it. */
  visit(place: Place) {
    change((p) => ({ ...p, recent: [place, ...p.recent.filter((r) => r.href !== place.href)].slice(0, RECENT) }));
  },
  pin(place: Place) {
    change((p) => ({ pinned: [...p.pinned.filter((x) => x.href !== place.href), place].slice(-PINNED), recent: p.recent.filter((r) => r.href !== place.href) }));
  },
  unpin(href: string) {
    change((p) => ({ ...p, pinned: p.pinned.filter((x) => x.href !== href) }));
  },
  /** Drops every kept page of a record that no longer opens, like a removed member. */
  forgetRecord(key: string) {
    const gone = (x: Place) => recordKeyOf(x.href) === key;
    const now = store.read();
    if (![...now.pinned, ...now.recent].some(gone)) return;
    change((p) => ({ pinned: p.pinned.filter((x) => !gone(x)), recent: p.recent.filter((x) => !gone(x)) }));
  },
  /** Keeps titles current when a record was renamed. */
  retitle(href: string, title: string) {
    const rename = (list: Place[]) => list.map((x) => (x.href === href && x.title !== title ? { ...x, title } : x));
    const now = store.read();
    if (![...now.pinned, ...now.recent].some((x) => x.href === href && x.title !== title)) return;
    change((p) => ({ pinned: rename(p.pinned), recent: rename(p.recent) }));
  },
};

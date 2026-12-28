"use client";

import { usePathname, useSearchParams } from "next/navigation";
import * as React from "react";
import { modules } from "@/features/modules";
import { type Place, places } from "./places";
import { recordKeyOf, searchService } from "./search-service";

// Params that pick a view worth pinning; anything else (an open panel, a month) stays out.
const VIEW_PARAMS = ["view", "section", "tab", "layout", "archived", "show"];
const word = (v: string) => v.charAt(0).toUpperCase() + v.slice(1).replaceAll("-", " ");

/**
 * The page on screen as a Place: a record (a member, an invoice) under its
 * own name once the search index knows it, or a module view such as
 * "Finance · Receivables". Records also go to the top of Recent.
 */
export function useCurrentPlace(): Place | null {
  const pathname = usePathname();
  const params = useSearchParams();
  const area = modules.find((m) => pathname === m.href || pathname.startsWith(`${m.href}/`));
  const search = params.toString();
  const href = search ? `${pathname}?${search}` : pathname;
  const recordKey = recordKeyOf(href);
  const [record, setRecord] = React.useState<{ key: string; place: Place | null } | null>(null);

  React.useEffect(() => {
    if (!recordKey || !area) return;
    let live = true;
    searchService.resolve(href).then(
      (found) => {
        if (!live) return;
        const place = found ? { href: found.href, kind: found.kind, module: area.id, title: found.title } : null;
        setRecord({ key: recordKey, place });
        if (place) {
          places.visit(place);
          places.retitle(place.href, place.title);
        } else places.forgetRecord(recordKey);
      },
      () => live && setRecord({ key: recordKey, place: null }),
    );
    return () => {
      live = false;
    };
  }, [href, area, recordKey]);

  if (!area) return null;
  if (recordKey) return record?.key === recordKey ? record.place : null;
  // A page under a module that isn't a record, like a new invoice, isn't a place to keep.
  if (pathname !== area.href) return null;
  const kept = new URLSearchParams();
  for (const name of VIEW_PARAMS) {
    const value = params.get(name);
    if (value) kept.set(name, value);
  }
  const query = kept.toString();
  const views = [...kept.values()].map(word);
  return { href: query ? `${pathname}?${query}` : pathname, module: area.id, title: [area.label, ...views].join(" · ") };
}

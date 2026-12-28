"use client";

import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { NotFound } from "@/components/blocks/not-found";
import { modules } from "@/features/modules";

/** Any address the app doesn't have, measured against the module pages that do exist. */
const noop = () => () => {};

export function MissingPage() {
  const pathname = usePathname();
  // The prerendered 404 can't know the address, so it renders on the client.
  const client = useSyncExternalStore(noop, () => true, () => false);
  if (!client) return null;
  return <NotFound className="min-h-dvh" homeHref="/dashboard" pages={modules.map((m) => ({ path: m.href, title: m.label }))} path={pathname} />;
}

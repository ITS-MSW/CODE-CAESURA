"use client";

import { useRouter } from "next/navigation";
import type * as React from "react";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control";
import { PageBar } from "@/features/shell/page-actions";

const PAGES = [
  { href: "/settings", id: "account", label: "Account" },
  { href: "/settings/integrations", id: "integrations", label: "Integrations" },
  { href: "/settings/sidebar", id: "sidebar", label: "Sidebar" },
] as const;
export type SettingsPage = (typeof PAGES)[number]["id"];

/** The row over every settings page: account settings, connected apps or the sidebar's layout. */
export function SettingsFrame({ page, children }: { page: SettingsPage; children: React.ReactNode }) {
  const router = useRouter();
  return (
    <div className="flex h-full flex-col">
      <PageBar
        nav={
          <SegmentedControl aria-label="Settings page" onValueChange={(v) => v && v !== page && router.push(PAGES.find((p) => p.id === v)?.href ?? "/settings")} value={page}>
            {PAGES.map((p) => (
              <SegmentedControlItem key={p.id} size="sm" value={p.id}>
                {p.label}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
        }
      />
      <div className="min-h-0 flex-1">{children}</div>
    </div>
  );
}

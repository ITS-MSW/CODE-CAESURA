import type { ComponentType, SVGProps } from "react";

/**
 * One area of the app (dashboard, members, bookings...). The shell builds
 * its navigation, ⌘K commands and G-key jumps from the list in
 * `features/modules.ts`, so removing a module is deleting its folder, its
 * route folder under `app/(app)/`, and its line there.
 */
export interface AppModule {
  id: string;
  label: string;
  href: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  /** The sidebar heading it sits under, like "Company" or "Finance". Modules without one come first. */
  group?: string;
  /** A count the sidebar shows beside the label, like proposals waiting. Read on load and every half minute. */
  badge?: () => Promise<number>;
  /** Letter for the G-then-letter jump. */
  key: string;
  /** Extra words ⌘K should match. */
  keywords?: string[];
  /** The module's own keys, for the shortcut sheet (?). Bind them with `useKeys`. */
  shortcuts?: { keys: string[]; label: string }[];
}

/** The module a stored item names, with ids that were renamed mapped to today's (Billing became Finance). */
export const moduleIdOf = (id: string) => (id === "billing" ? "finance" : id);

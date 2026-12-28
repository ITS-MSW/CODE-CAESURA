"use client";

import { ShortcutSheet, type ShortcutGroup } from "@/components/blocks/shortcut-sheet";
import { modules } from "@/features/modules";
import type { AppModule } from "@/features/types";

const ANYWHERE: ShortcutGroup = {
  items: [
    { keys: ["⌘", "K"], label: "Search or jump" },
    { keys: ["⌘", "B"], label: "Fold the sidebar" },
    { keys: ["D"], label: "Switch theme" },
    { keys: ["?"], label: "Keyboard shortcuts" },
  ],
  name: "Anywhere",
};
const INBOX: ShortcutGroup = {
  items: [
    { keys: ["↑", "↓"], label: "Move between items" },
    { keys: ["E"], label: "Archive or restore" },
    { keys: ["U"], label: "Mark read or unread" },
  ],
  name: "Notifications",
};
const GO_TO: ShortcutGroup = { items: modules.map((m) => ({ keys: ["G", m.key.toUpperCase()], label: m.label })), name: "Go to" };
const own = (m: AppModule): ShortcutGroup[] => (m.shortcuts?.length ? [{ items: m.shortcuts, name: m.label }] : []);

/**
 * Opens the sheet from anywhere, the way pressing ? does, a frame later so
 * a menu or the palette that asked has closed and handed focus back first.
 */
export function openShortcuts() {
  requestAnimationFrame(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "?" })));
}

/**
 * Every key in the app on one sheet, opened with ?: the open module's keys
 * first, then the shell's, the G jumps, the inbox and every other module's.
 */
export function Shortcuts({ current }: { current?: AppModule }) {
  const groups = [...(current ? own(current) : []), ANYWHERE, GO_TO, INBOX, ...modules.filter((m) => m.id !== current?.id).flatMap(own)];
  // The sheet's own button stays hidden; ? and the menus open it.
  return <ShortcutSheet className="hidden" groups={groups} />;
}

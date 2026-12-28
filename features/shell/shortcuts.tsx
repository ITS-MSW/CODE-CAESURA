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
 * Every key in the app on one sheet: the open module's keys first, then the
 * shell's, the G jumps, the notifications and every other module's. The
 * frame holds whether it's open; ? opens it from anywhere outside a text
 * field, and the menus and ⌘K open it through `onOpenChange`'s owner.
 */
export function Shortcuts({ current, open, onOpenChange }: { current?: AppModule; open: boolean; onOpenChange: (open: boolean) => void }) {
  const groups = [...(current ? own(current) : []), ANYWHERE, GO_TO, INBOX, ...modules.filter((m) => m.id !== current?.id).flatMap(own)];
  return <ShortcutSheet groups={groups} onOpenChange={onOpenChange} open={open} trigger={false} />;
}

"use client";

import { motion, useAnimationControls, useReducedMotion } from "motion/react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/base/button";
import { BellIcon, CalendarDaysIcon, CircleAlertIcon, MailOpenIcon, RotateCcwIcon, SendIcon, ShieldCheckIcon, TriangleAlertIcon, UserMinusIcon, UserPlusIcon, UserRoundCheckIcon } from "@/components/base/icons";
import { type AppNotification, NotificationCenter } from "@/components/blocks/notification-center";
import { modules } from "@/features/modules";
import { moduleIdOf } from "@/features/types";
import { ease } from "@/lib/motion";
import { useSaver } from "@/lib/use-saver";
import { type InboxChange, type InboxIcon, type InboxItem, inboxService } from "./inbox-service";

const ICONS: Record<InboxIcon, typeof BellIcon> = {
  booked: CalendarDaysIcon,
  deletion: TriangleAlertIcon,
  failed: CircleAlertIcon,
  invited: UserPlusIcon,
  joined: UserRoundCheckIcon,
  kept: ShieldCheckIcon,
  left: UserMinusIcon,
  opened: MailOpenIcon,
  refund: RotateCcwIcon,
  sent: SendIcon,
};

// The live item turns up a while into the visit, not on the first paint.
const ARRIVES_AFTER_MS = 40_000;
// Mark all read clears the dots one after another, this far apart.
const READ_ALL_STEP_MS = 60;
const short = new Intl.DateTimeFormat("en", { day: "numeric", month: "short" });
const newestFirst = (a: InboxItem, b: InboxItem) => b.at.localeCompare(a.at);

function when(iso: string, now: number) {
  const minutes = Math.round((now - Date.parse(iso)) / 60_000);
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 24 * 60) return `${Math.round(minutes / 60)}h`;
  return short.format(new Date(iso));
}

function dayOf(iso: string, now: number) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const t = Date.parse(iso);
  if (t >= start.getTime()) return "Today";
  if (t >= start.getTime() - 86_400_000) return "Yesterday";
  return "Earlier";
}

const inWorkspace = (workspace: string) => (n: InboxItem) => !n.workspace || n.workspace === workspace;

/** An inbox item as the notification center shows it. The app's own notices have no name, so their text reads alone. */
function toNotification(n: InboxItem, now: number): AppNotification {
  const Icon = (n.icon && ICONS[n.icon]) ?? modules.find((m) => m.id === moduleIdOf(n.module))?.icon ?? BellIcon;
  return {
    archived: n.archived,
    at: when(n.at, now),
    day: dayOf(n.at, now),
    href: n.href,
    icon: n.who ? undefined : <Icon />,
    id: n.id,
    mention: n.mention,
    read: n.read,
    text: n.text,
    who: n.who,
  };
}

/**
 * The inbox's items and what can be done to them, saved through the inbox
 * service one change after another. The frame holds one, so the bell and
 * the workspace switcher count the same unread items. Items modules post
 * arrive while it is open; `shown` is the workspace on screen, whose
 * arrivals ring the bell.
 */
export function useInbox(shown?: string) {
  const [items, setItems] = React.useState<InboxItem[] | null>(null);
  // When the list was last read, for its times and day groups.
  const [now, setNow] = React.useState(0);
  const [rang, setRang] = React.useState(0);
  const reduce = useReducedMotion();
  const load = React.useCallback(() => {
    inboxService.list().then(
      (all) => {
        setNow(Date.now());
        setItems(all);
      },
      () => setItems([]),
    );
  }, []);
  React.useEffect(load, [load]);
  const save = useSaver(load);
  const ready = items !== null;

  const arrive = (item: InboxItem) => {
    setNow(Date.now());
    setItems((all) => [item, ...(all ?? []).filter((n) => n.id !== item.id)].toSorted(newestFirst));
  };

  // What modules post arrives here as it happens; an unread arrival in the open workspace rings the bell.
  const onChange = React.useEffectEvent((change: InboxChange) => {
    if (change.kind === "gone") {
      const gone = new Set(change.ids);
      setItems((all) => all?.filter((n) => !gone.has(n.id)) ?? all);
      return;
    }
    arrive(change.item);
    if (!change.item.read && (!shown || inWorkspace(shown)(change.item))) setRang((r) => r + 1);
  });
  React.useEffect(() => {
    if (!ready) return;
    return inboxService.subscribe((change) => onChange(change));
  }, [ready]);

  const onArrival = React.useEffectEvent((item: InboxItem) => {
    arrive(item);
    setRang((r) => r + 1);
  });
  React.useEffect(() => {
    if (!ready) return;
    const id = setTimeout(() => {
      inboxService.next().then((item) => item && onArrival(item), () => {});
    }, ARRIVES_AFTER_MS);
    return () => clearTimeout(id);
  }, [ready]);

  const patch = (ids: string[], change: Partial<InboxItem>) => {
    const wanted = new Set(ids);
    setItems((all) => all?.map((n) => (wanted.has(n.id) ? { ...n, ...change } : n)) ?? all);
  };
  const setRead = (ids: string[], read: boolean) => {
    if (ids.length === 0) return;
    patch(ids, { read });
    save(() => inboxService.setRead(ids, read));
  };
  /** Marks items read at once in the store, and on screen one after another, as the notification center does on its own. */
  const readAll = (ids: string[]) => {
    if (ids.length === 0) return;
    save(() => inboxService.setRead(ids, true));
    if (reduce) patch(ids, { read: true });
    else ids.forEach((id, i) => setTimeout(() => patch([id], { read: true }), i * READ_ALL_STEP_MS));
  };
  const archive = (ids: string[]) => {
    patch(ids, { archived: true });
    save(() => inboxService.archive(ids));
  };
  const restore = (ids: string[]) => {
    patch(ids, { archived: false });
    save(() => inboxService.restore(ids));
  };
  const unreadIn = (workspace: string) => (items ?? []).filter((n) => !n.read && !n.archived && inWorkspace(workspace)(n)).length;
  return { archive, items, now, rang, readAll, restore, setRead, unreadIn };
}

export type Inbox = ReturnType<typeof useInbox>;

// Sized to sit with the top bar's other controls.
const TRIGGER = "size-7 text-muted-foreground hover:text-foreground";

/** The bell in the top bar and the library's notification center behind it, for the workspace on screen. */
export function InboxButton({ inbox, workspace }: { inbox: Inbox; workspace: string }) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const bell = useAnimationControls();
  const { items, now } = inbox;
  const mine = React.useMemo(() => (items ?? []).filter(inWorkspace(workspace)), [items, workspace]);
  const notifications = React.useMemo(() => mine.map((n) => toNotification(n, now)), [mine, now]);

  React.useEffect(() => {
    if (inbox.rang === 0 || reduce) return;
    void bell.start({ rotate: [0, 14, -10, 6, 0], transition: { duration: 0.6, ease: ease.out } });
  }, [bell, inbox.rang, reduce]);

  // Items open in the app; a modified click still opens a new tab.
  const open = (item: AppNotification, event: React.MouseEvent) => {
    if (!item.href || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    router.push(item.href);
  };

  // Until the list is read, the bell holds its place without a panel to open.
  if (items === null) {
    return (
      <Button aria-busy aria-label="Notifications" className={TRIGGER} disabled size="icon-lg" variant="ghost">
        <BellIcon />
      </Button>
    );
  }
  return (
    <motion.span animate={bell} className="flex origin-top" initial={false}>
      <NotificationCenter
        className={TRIGGER}
        notifications={notifications}
        onArchive={inbox.archive}
        onOpen={open}
        onRead={inbox.setRead}
        onReadAll={() => inbox.readAll(mine.filter((n) => !n.read).map((n) => n.id))}
        onRestore={inbox.restore}
      />
    </motion.span>
  );
}

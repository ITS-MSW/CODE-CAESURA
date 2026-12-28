"use client";

import { AnimatePresence, motion, useAnimationControls, useReducedMotion } from "motion/react";
import Link from "next/link";
import * as React from "react";
import { Button } from "@/components/base/button";
import { GradientAvatar } from "@/components/base/gradient-avatar";
import { ArchiveIcon, BellIcon, CalendarDaysIcon, CheckCheckIcon, CircleAlertIcon, MailOpenIcon, RotateCcwIcon, SendIcon, ShieldCheckIcon, TriangleAlertIcon, UserMinusIcon, UserPlusIcon, UserRoundCheckIcon } from "@/components/base/icons";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/base/popover";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control";
import { Spinner } from "@/components/base/spinner";
import { toast } from "@/components/base/toast";
import { modules } from "@/features/modules";
import { duration, ease, spring } from "@/lib/motion";
import { useSaver } from "@/lib/use-saver";
import { cn } from "@/lib/utils";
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
const short = new Intl.DateTimeFormat("en", { day: "numeric", month: "short" });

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

/**
 * The inbox's items and what can be done to them, saved through the inbox
 * service one change after another. The frame holds one, so the bell and
 * the workspace switcher count the same unread items. Items modules post
 * arrive while it is open; `shown` is the workspace on screen, whose
 * arrivals ring the bell.
 */
export function useInbox(shown?: string) {
  const [items, setItems] = React.useState<InboxItem[] | null>(null);
  const [rang, setRang] = React.useState(0);
  const load = React.useCallback(() => {
    inboxService.list().then(setItems, () => setItems([]));
  }, []);
  React.useEffect(load, [load]);
  const save = useSaver(load);
  const ready = items !== null;

  // What modules post arrives here as it happens; an unread arrival in the open workspace rings the bell.
  const onChange = React.useEffectEvent((change: InboxChange) => {
    if (change.kind === "gone") {
      const gone = new Set(change.ids);
      setItems((all) => all?.filter((n) => !gone.has(n.id)) ?? all);
      return;
    }
    const { item } = change;
    setItems((all) => [item, ...(all ?? []).filter((n) => n.id !== item.id)].toSorted((a, b) => b.at.localeCompare(a.at)));
    if (!item.read && (!shown || inWorkspace(shown)(item))) setRang((r) => r + 1);
  });
  React.useEffect(() => {
    if (!ready) return;
    return inboxService.subscribe((change) => onChange(change));
  }, [ready]);

  React.useEffect(() => {
    if (!ready) return;
    const id = setTimeout(() => {
      inboxService.next().then((item) => {
        if (!item) return;
        setItems((all) => [item, ...(all ?? []).filter((n) => n.id !== item.id)]);
        setRang((r) => r + 1);
      }, () => {});
    }, ARRIVES_AFTER_MS);
    return () => clearTimeout(id);
  }, [ready]);

  const setRead = (ids: string[], read: boolean) => {
    if (ids.length === 0) return;
    const wanted = new Set(ids);
    setItems((all) => all?.map((n) => (wanted.has(n.id) ? { ...n, read } : n)) ?? all);
    save(() => inboxService.setRead(ids, read));
  };
  const archive = (item: InboxItem) => {
    setItems((all) => all?.filter((n) => n.id !== item.id) ?? all);
    save(() => inboxService.archive(item.id));
    toast("Archived", {
      action: {
        label: "Undo",
        onAction: () => {
          setItems((all) => (all ? [...all, item].toSorted((a, b) => b.at.localeCompare(a.at)) : all));
          save(() => inboxService.restore(item));
        },
      },
    });
  };
  const unreadIn = (workspace: string) => (items ?? []).filter((n) => !n.read && inWorkspace(workspace)(n)).length;
  return { archive, items, rang, setRead, unreadIn };
}

export type Inbox = ReturnType<typeof useInbox>;

/** The bell in the top bar and the list behind it, for the signed-in workspace. */
export function InboxButton({ inbox, workspace }: { inbox: Inbox; workspace: string }) {
  const reduce = useReducedMotion();
  const [open, setOpen] = React.useState(false);
  const [filter, setFilter] = React.useState<"all" | "unread">("all");
  const [now, setNow] = React.useState(0);
  // Marked read while the list is open stay listed under Unread until it closes, so rows don't jump away.
  const [kept, setKept] = React.useState<Set<string>>(() => new Set());
  const bell = useAnimationControls();
  const list = React.useRef<HTMLUListElement>(null);

  const all = (inbox.items ?? []).filter(inWorkspace(workspace));
  const unread = all.filter((n) => !n.read);
  const shown = filter === "all" ? all : all.filter((n) => !n.read || kept.has(n.id));
  const groups = ["Today", "Yesterday", "Earlier"].map((day) => ({ day, items: shown.filter((n) => dayOf(n.at, now) === day) })).filter((g) => g.items.length > 0);

  React.useEffect(() => {
    if (inbox.rang === 0 || reduce) return;
    void bell.start({ rotate: [0, 14, -10, 6, 0], transition: { duration: 0.6, ease: ease.out } });
  }, [bell, inbox.rang, reduce]);

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) setNow(Date.now());
    else setKept(new Set());
  };
  const markRead = (n: InboxItem, read: boolean) => {
    if (read && filter === "unread") setKept((k) => new Set(k).add(n.id));
    inbox.setRead([n.id], read);
  };
  const readAll = () => {
    if (filter === "unread") setKept(new Set(unread.map((n) => n.id)));
    inbox.setRead(
      unread.map((n) => n.id),
      true,
    );
  };

  // Arrows move between items, E archives the focused one, U flips its read mark.
  const onListKey = (e: React.KeyboardEvent) => {
    const links = [...(list.current?.querySelectorAll<HTMLAnchorElement>("[data-inbox-item]") ?? [])];
    const at = links.indexOf(document.activeElement as HTMLAnchorElement);
    const item = shown.find((n) => n.id === links[at]?.dataset.inboxItem);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const next = e.key === "ArrowDown" ? Math.min(links.length - 1, at + 1) : Math.max(0, at - 1);
      links[at < 0 ? 0 : next]?.focus();
    } else if (item && e.key.toLowerCase() === "e") {
      e.preventDefault();
      (links[at + 1] ?? links[at - 1])?.focus();
      inbox.archive(item);
    } else if (item && e.key.toLowerCase() === "u") {
      e.preventDefault();
      markRead(item, !item.read);
    }
  };

  const count = unread.length;
  return (
    <Popover onOpenChange={onOpenChange} open={open}>
      <PopoverTrigger render={<Button aria-label={count ? `Inbox, ${count} unread` : "Inbox"} className="relative text-muted-foreground hover:text-foreground" size="icon-sm" variant="ghost" />}>
        <motion.span animate={bell} className="flex origin-top" initial={false}>
          <BellIcon className="size-4" />
        </motion.span>
        <AnimatePresence initial={false}>
          {count > 0 && (
            <motion.span
              animate={{ opacity: 1, scale: 1 }}
              className="absolute -top-0.5 -right-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-primary px-1 font-medium text-[0.5625rem] text-primary-foreground tabular-nums ring-2 ring-background"
              exit={{ opacity: 0, scale: 0.6 }}
              initial={reduce ? false : { opacity: 0, scale: 0.6 }}
              key="badge"
              transition={spring.snappy}
            >
              {count > 9 ? "9+" : count}
            </motion.span>
          )}
        </AnimatePresence>
      </PopoverTrigger>
      <PopoverContent align="end" className="flex w-[min(23rem,calc(100vw-1rem))] flex-col gap-0 p-0">
        <header className="flex items-center gap-2 border-b px-3 py-2">
          <PopoverTitle className="mr-auto">Inbox</PopoverTitle>
          <SegmentedControl aria-label="Show" onValueChange={(v) => v && setFilter(v as typeof filter)} value={filter}>
            <SegmentedControlItem size="sm" value="all">
              All
            </SegmentedControlItem>
            <SegmentedControlItem size="sm" value="unread">
              Unread
            </SegmentedControlItem>
          </SegmentedControl>
          <Button aria-label="Mark all read" disabled={count === 0} onClick={readAll} size="icon-xs" title="Mark all read" variant="ghost">
            <CheckCheckIcon className="size-3.5" />
          </Button>
        </header>
        {inbox.items === null ? (
          <div aria-busy className="grid h-40 place-items-center">
            <Spinner />
          </div>
        ) : groups.length === 0 ? (
          <div className="flex h-40 flex-col items-center justify-center gap-2 text-muted-foreground text-sm">
            <CheckCheckIcon className="size-5 text-subtle-foreground" />
            {filter === "unread" ? "Nothing unread" : "All caught up"}
          </div>
        ) : (
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- arrow keys move focus between the item links inside
          <ul aria-label="Notifications" className="max-h-[min(26rem,65dvh)] overflow-y-auto overscroll-contain p-1.5" onKeyDown={onListKey} ref={list}>
            {groups.map((g) => (
              <li key={g.day}>
                <h3 className="px-2 pt-2 pb-1 font-medium text-2xs text-subtle-foreground">{g.day}</h3>
                <ul>
                  <AnimatePresence initial={false}>
                    {g.items.map((n) => (
                      <InboxRow item={n} key={n.id} now={now} onArchive={() => inbox.archive(n)} onOpen={() => onOpenChange(false)} onRead={(read) => markRead(n, read)} />
                    ))}
                  </AnimatePresence>
                </ul>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}

function InboxRow({ item: n, now, onOpen, onRead, onArchive }: { item: InboxItem; now: number; onOpen: () => void; onRead: (read: boolean) => void; onArchive: () => void }) {
  const reduce = useReducedMotion();
  const Icon = (n.icon && ICONS[n.icon]) ?? modules.find((m) => m.id === n.module)?.icon ?? BellIcon;
  return (
    <motion.li
      animate={{ height: "auto", opacity: 1 }}
      className="group/item relative overflow-hidden"
      exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
      // Rows there when the list opens just show; one that arrives or comes back from undo opens into place.
      initial={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
      transition={{ duration: duration.base, ease: ease.out }}
    >
      <Link
        className="focus-ring flex items-start gap-2.5 rounded-lg px-2 py-2 pe-16 transition-colors duration-(--duration-fast) hover:bg-accent/60 focus-visible:bg-accent/60"
        aria-keyshortcuts="E U"
        data-inbox-item={n.id}
        href={n.href}
        onClick={() => {
          if (!n.read) onRead(true);
          onOpen();
        }}
      >
        {n.who ? (
          <GradientAvatar className="mt-px" name={n.who} size="md" />
        ) : (
          <span className="mt-px flex size-6 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
            <Icon className="size-3.5" />
          </span>
        )}
        <span className={cn("min-w-0 flex-1 text-pretty text-sm leading-5 wrap-anywhere", n.read && "text-muted-foreground")}>
          {n.who && <span className={cn("font-medium", n.read ? "text-muted-foreground" : "text-foreground")}>{n.who} </span>}
          <span className={cn(!n.who && !n.read && "font-medium text-foreground")}>{n.text}</span>
        </span>
      </Link>
      <span className="pointer-events-none absolute end-2 top-2 flex h-5 items-center gap-2 transition-opacity duration-(--duration-fast) group-focus-within/item:opacity-0 group-hover/item:opacity-0 pointer-coarse:opacity-0">
        <span className="text-muted-foreground text-xs tabular-nums">{when(n.at, now)}</span>
        <span className={cn("size-1.5 rounded-full bg-primary transition-[opacity,scale] duration-(--duration-base) ease-(--ease-out)", n.read && "scale-50 opacity-0")} />
      </span>
      <span className="absolute end-1.5 top-1.5 flex items-center opacity-0 transition-opacity duration-(--duration-fast) group-focus-within/item:opacity-100 group-hover/item:opacity-100 pointer-coarse:opacity-100">
        <Button aria-label="Archive" onClick={onArchive} size="icon-xs" tabIndex={-1} title="Archive (E)" variant="ghost">
          <ArchiveIcon className="size-3.5" />
        </Button>
        <Button aria-label={n.read ? "Mark unread" : "Mark read"} onClick={() => onRead(!n.read)} size="icon-xs" tabIndex={-1} title={`${n.read ? "Mark unread" : "Mark read"} (U)`} variant="ghost">
          <span className={cn("size-2 rounded-full border border-primary transition-colors duration-(--duration-fast)", !n.read && "bg-primary")} />
        </Button>
      </span>
    </motion.li>
  );
}

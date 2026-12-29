"use client";

import { useRouter } from "next/navigation";
import * as React from "react";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandGroupLabel, CommandInput, CommandItem, CommandItemText, CommandList } from "@/components/base/command";
import { ArrowRightIcon, BookOpenIcon, BuildingIcon, CalendarClockIcon, CalendarDaysIcon, FileTextIcon, FlameIcon, HammerIcon, HandshakeIcon, HistoryIcon, KeyRoundIcon, LibraryIcon, ListChecksIcon, ListOrderedIcon, LockIcon, LogOutIcon, MailIcon, PencilIcon, LayoutGridIcon, MessageSquareDotIcon, MoonIcon, NotebookPenIcon, PanelsTopLeftIcon, PinIcon, ReceiptIcon, ScrollTextIcon, UsersIcon, WorkflowIcon, WrenchIcon } from "@/components/base/icons";
import { Kbd, KbdGroup } from "@/components/base/kbd";
import type { Session } from "@/features/auth/types";
import { modules } from "@/features/modules";
import { usePlaces } from "./places";
import { type RecordKind, type SearchRecord, searchService } from "./search-service";

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onToggleTheme: () => void;
  onToggleRail: () => void;
  onSignOut: () => void;
  onLock: () => void;
  onShowShortcuts: () => void;
  session: Session;
  onSwitchWorkspace: (id: string) => void;
  /** Pins or unpins the page on screen; absent where it can't be pinned. */
  onTogglePin?: () => void;
  pinned: boolean;
}

const ACTIONS = { lock: "action:lock", pin: "action:pin", rail: "action:rail", shortcuts: "action:shortcuts", signOut: "action:sign-out", theme: "action:theme" } as const;
const SWITCH = "workspace:";
const KINDS: { kind: RecordKind; label: string; icon: typeof UsersIcon }[] = [
  { icon: BuildingIcon, kind: "client", label: "Clients" },
  { icon: FlameIcon, kind: "lead", label: "Leads" },
  { icon: HandshakeIcon, kind: "contact", label: "Contacts" },
  { icon: UsersIcon, kind: "member", label: "Members" },
  { icon: FileTextIcon, kind: "quote", label: "Quotes" },
  { icon: ScrollTextIcon, kind: "contract", label: "Contracts" },
  { icon: CalendarDaysIcon, kind: "booking", label: "Bookings" },
  { icon: ReceiptIcon, kind: "invoice", label: "Invoices" },
  { icon: ListChecksIcon, kind: "task", label: "Tasks" },
  { icon: NotebookPenIcon, kind: "note", label: "Notes" },
  { icon: BookOpenIcon, kind: "document", label: "Documents" },
  { icon: MessageSquareDotIcon, kind: "request", label: "Requests" },
  { icon: WrenchIcon, kind: "issue", label: "Issues" },
  { icon: LibraryIcon, kind: "article", label: "Help articles" },
  { icon: WorkflowIcon, kind: "workflow", label: "Workflows" },
  { icon: MailIcon, kind: "mail", label: "Mail" },
  { icon: LayoutGridIcon, kind: "integration", label: "Integrations" },
];
// One letter matches half the list; records join in from the second.
const MIN_QUERY = 2;

/**
 * ⌘K: jump to a module, a recent page or any member, booking or invoice,
 * or run an app action. Opens instantly, no animation.
 */
export function CommandPalette({ open, onOpenChange, onToggleTheme, onToggleRail, onSignOut, onLock, onShowShortcuts, session, onSwitchWorkspace, onTogglePin, pinned }: CommandPaletteProps) {
  const router = useRouter();
  const { recent } = usePlaces();
  const [query, setQuery] = React.useState("");
  const [records, setRecords] = React.useState<SearchRecord[] | null>(null);
  const searching = query.trim().length >= MIN_QUERY;

  // Read the index as the palette opens, so it's there by the second letter.
  React.useEffect(() => {
    if (!open) return;
    let live = true;
    searchService.records().then(
      (all) => live && setRecords(all),
      () => live && setRecords([]),
    );
    return () => {
      live = false;
    };
  }, [open]);

  const close = (next: boolean) => {
    onOpenChange(next);
    if (!next) setQuery("");
  };
  const run = (value: string) => {
    close(false);
    if (value === ACTIONS.theme) onToggleTheme();
    else if (value === ACTIONS.rail) onToggleRail();
    else if (value === ACTIONS.signOut) onSignOut();
    else if (value === ACTIONS.pin) onTogglePin?.();
    else if (value === ACTIONS.lock) onLock();
    else if (value === ACTIONS.shortcuts) onShowShortcuts();
    else if (value.startsWith(SWITCH)) onSwitchWorkspace(value.slice(SWITCH.length));
    else if (value.startsWith("record:")) {
      const found = records?.find((r) => r.key === value.slice("record:".length));
      if (found) router.push(found.href);
    } else router.push(value.replace(/^recent:/, ""));
  };

  return (
    <CommandDialog onOpenChange={close} open={open} title="Jump to">
      <Command onAction={run} onQueryChange={setQuery} query={query} status={searching && !records ? "loading" : "idle"}>
        <CommandInput aria-label="Jump to" placeholder="Search or jump to…" />
        <CommandEmpty>{records || !searching ? "Nothing matches that." : "Searching…"}</CommandEmpty>
        <CommandList>
          {!searching && recent.length > 0 && (
            <CommandGroup>
              <CommandGroupLabel>Recent</CommandGroupLabel>
              {recent.slice(0, 3).map((p) => (
                <CommandItem key={p.href} label={p.title} value={`recent:${p.href}`}>
                  <HistoryIcon className="size-4 text-muted-foreground" />
                  <CommandItemText className="flex-1">{p.title}</CommandItemText>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          <CommandGroup>
            <CommandGroupLabel>Go to</CommandGroupLabel>
            {modules.map((m) => (
              <CommandItem key={m.id} keywords={m.keywords} label={m.label} value={m.href}>
                <m.icon className="size-4 text-muted-foreground" />
                <CommandItemText className="flex-1">{m.label}</CommandItemText>
                <KbdGroup>
                  <Kbd>G</Kbd>
                  <Kbd>{m.key.toUpperCase()}</Kbd>
                </KbdGroup>
              </CommandItem>
            ))}
          </CommandGroup>
          {searching &&
            records &&
            KINDS.map(({ kind, label, icon: Icon }) => {
              const list = records.filter((r) => r.kind === kind);
              if (list.length === 0) return null;
              return (
                <CommandGroup key={kind}>
                  <CommandGroupLabel>{label}</CommandGroupLabel>
                  {list.map((r) => (
                    <CommandItem key={r.key} keywords={[r.detail, ...r.keywords]} label={r.title} value={`record:${r.key}`}>
                      <Icon className="size-4 text-muted-foreground" />
                      <CommandItemText className="max-w-[60%] shrink-0">{r.title}</CommandItemText>
                      <span className="min-w-0 flex-1 truncate text-muted-foreground text-xs">{r.detail}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              );
            })}
          {(session.workspaces?.length ?? 0) > 1 && (
            <CommandGroup>
              <CommandGroupLabel>Workspaces</CommandGroupLabel>
              {session.workspaces
                ?.filter((w) => w.id !== session.workspace.id)
                .map((w) => (
                  <CommandItem key={w.id} keywords={["workspace", "switch", "location"]} label={`Switch to ${w.name}`} value={`${SWITCH}${w.id}`}>
                    <ArrowRightIcon className="size-4 text-muted-foreground" />
                    <CommandItemText className="flex-1">{`Switch to ${w.name}`}</CommandItemText>
                  </CommandItem>
                ))}
            </CommandGroup>
          )}
          <CommandGroup>
            <CommandGroupLabel>Actions</CommandGroupLabel>
            <CommandItem keywords={["add client", "company", "account"]} label="New client" value="/clients?new=1">
              <BuildingIcon className="size-4 text-muted-foreground" />
              <CommandItemText className="flex-1">New client</CommandItemText>
            </CommandItem>
            <CommandItem keywords={["add lead", "prospect", "enquiry", "sales"]} label="New lead" value="/leads?new=1">
              <FlameIcon className="size-4 text-muted-foreground" />
              <CommandItemText className="flex-1">New lead</CommandItemText>
            </CommandItem>
            <CommandItem keywords={["add contact", "broker", "landlord", "supplier", "network"]} label="New contact" value="/network?new=1">
              <HandshakeIcon className="size-4 text-muted-foreground" />
              <CommandItemText className="flex-1">New contact</CommandItemText>
            </CommandItem>
            <CommandItem keywords={["add quote", "proposal", "offer", "price"]} label="New quote" value="/contracts/quotes/new">
              <FileTextIcon className="size-4 text-muted-foreground" />
              <CommandItemText className="flex-1">New quote</CommandItemText>
            </CommandItem>
            <CommandItem keywords={["add contract", "agreement", "signature"]} label="New contract" value="/contracts/new">
              <ScrollTextIcon className="size-4 text-muted-foreground" />
              <CommandItemText className="flex-1">New contract</CommandItemText>
            </CommandItem>
            <CommandItem keywords={["add task", "to-do", "todo", "reminder"]} label="New task" value="/work?new=1">
              <ListChecksIcon className="size-4 text-muted-foreground" />
              <CommandItemText className="flex-1">New task</CommandItemText>
            </CommandItem>
            <CommandItem keywords={["add note", "write", "minutes", "call notes"]} label="New note" value="/work?view=notes&new=1">
              <NotebookPenIcon className="size-4 text-muted-foreground" />
              <CommandItemText className="flex-1">New note</CommandItemText>
            </CommandItem>
            <CommandItem keywords={["add meeting", "schedule", "invite", "calendar", "tour", "check-in"]} label="New meeting" value="/work?view=meetings&new=1">
              <CalendarClockIcon className="size-4 text-muted-foreground" />
              <CommandItemText className="flex-1">New meeting</CommandItemText>
            </CommandItem>
            <CommandItem keywords={["add document", "write", "guide", "page", "doc"]} label="New document" value="/work?view=docs&new=1">
              <FileTextIcon className="size-4 text-muted-foreground" />
              <CommandItemText className="flex-1">New document</CommandItemText>
            </CommandItem>
            <CommandItem keywords={["timeline", "project", "fit-out", "milestone", "schedule"]} label="New timeline task" value="/work?view=timeline&new=1">
              <HammerIcon className="size-4 text-muted-foreground" />
              <CommandItemText className="flex-1">New timeline task</CommandItemText>
            </CommandItem>
            <CommandItem keywords={["whiteboard", "brainstorm", "sticky notes", "plan", "board"]} label="New board" value="/work?view=boards&new=1">
              <LayoutGridIcon className="size-4 text-muted-foreground" />
              <CommandItemText className="flex-1">New board</CommandItemText>
            </CommandItem>
            <CommandItem keywords={["report", "broken", "maintenance", "facilities", "ops"]} label="New issue" value="/support?view=issues&new=1">
              <WrenchIcon className="size-4 text-muted-foreground" />
              <CommandItemText className="flex-1">New issue</CommandItemText>
            </CommandItem>
            <CommandItem keywords={["help", "faq", "guide", "knowledge base"]} label="New article" value="/support?view=help&new=1">
              <LibraryIcon className="size-4 text-muted-foreground" />
              <CommandItemText className="flex-1">New article</CommandItemText>
            </CommandItem>
            <CommandItem keywords={["add workflow", "automation", "rule", "trigger"]} label="New workflow" value="/automations?new=1">
              <WorkflowIcon className="size-4 text-muted-foreground" />
              <CommandItemText className="flex-1">New workflow</CommandItemText>
            </CommandItem>
            <CommandItem keywords={["new mail", "email", "write", "message", "send"]} label="Compose" value="/mail?compose=1">
              <PencilIcon className="size-4 text-muted-foreground" />
              <CommandItemText className="flex-1">Compose</CommandItemText>
            </CommandItem>
            <CommandItem keywords={["apps", "connect", "integrations", "sync", "accounting", "door access"]} label="Integrations" value="/settings/integrations">
              <LayoutGridIcon className="size-4 text-muted-foreground" />
              <CommandItemText className="flex-1">Integrations</CommandItemText>
            </CommandItem>
            <CommandItem keywords={["sidebar", "navigation", "menu", "reorder", "hide", "rename", "headings"]} label="Customise sidebar" value="/settings/sidebar">
              <ListOrderedIcon className="size-4 text-muted-foreground" />
              <CommandItemText className="flex-1">Customise sidebar</CommandItemText>
            </CommandItem>
            {onTogglePin && (
              <CommandItem keywords={["favorite", "bookmark", "sidebar"]} label={pinned ? "Unpin this page" : "Pin this page"} value={ACTIONS.pin}>
                <PinIcon className="size-4 text-muted-foreground" />
                <CommandItemText className="flex-1">{pinned ? "Unpin this page" : "Pin this page"}</CommandItemText>
              </CommandItem>
            )}
            <CommandItem label="Switch theme" value={ACTIONS.theme}>
              <MoonIcon className="size-4 text-muted-foreground" />
              <CommandItemText className="flex-1">Switch theme</CommandItemText>
              <Kbd>D</Kbd>
            </CommandItem>
            <CommandItem label="Fold the sidebar" value={ACTIONS.rail}>
              <PanelsTopLeftIcon className="size-4 text-muted-foreground" />
              <CommandItemText className="flex-1">Fold the sidebar</CommandItemText>
              <KbdGroup>
                <Kbd>⌘</Kbd>
                <Kbd>B</Kbd>
              </KbdGroup>
            </CommandItem>
            <CommandItem keywords={["hotkeys", "keys", "help"]} label="Keyboard shortcuts" value={ACTIONS.shortcuts}>
              <KeyRoundIcon className="size-4 text-muted-foreground" />
              <CommandItemText className="flex-1">Keyboard shortcuts</CommandItemText>
              <Kbd>?</Kbd>
            </CommandItem>
            <CommandItem keywords={["away", "idle", "screen"]} label="Lock the app" value={ACTIONS.lock}>
              <LockIcon className="size-4 text-muted-foreground" />
              <CommandItemText className="flex-1">Lock the app</CommandItemText>
            </CommandItem>
            <CommandItem keywords={["log out"]} label="Sign out" value={ACTIONS.signOut}>
              <LogOutIcon className="size-4 text-muted-foreground" />
              <CommandItemText className="flex-1">Sign out</CommandItemText>
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>
    </CommandDialog>
  );
}

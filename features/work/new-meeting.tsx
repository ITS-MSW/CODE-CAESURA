"use client";

import * as React from "react";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandGroupLabel, CommandItem, CommandItemText, CommandList, CommandInput } from "@/components/base/command";
import { Building2Icon, CalendarIcon, ScrollTextIcon, UserIcon, UsersIcon } from "@/components/base/icons";
import { toast } from "@/components/base/toast";
import { MeetingWizard, type NewMeeting } from "@/components/blocks/meeting-wizard";
import { workService } from "./service";
import type { Meeting, MeetingSetup, WorkRecord } from "./types";

const INTERNAL = "internal";
const GROUPS: { kind: WorkRecord["kind"]; label: string; icon: typeof UserIcon }[] = [
  { icon: Building2Icon, kind: "client", label: "Clients" },
  { icon: UserIcon, kind: "lead", label: "Leads" },
  { icon: ScrollTextIcon, kind: "contract", label: "Contracts" },
  { icon: CalendarIcon, kind: "booking", label: "Bookings" },
];
const keyOf = (r: WorkRecord) => `${r.kind}:${r.id}`;

/**
 * A new meeting in two moves: what it's about (a client, lead, contract
 * or booking, or nothing for an internal one), picked the way ⌘K picks,
 * then the library's Meeting Wizard with the team, that record's
 * contacts and Meridian's rooms, everyone's busy times included.
 * `about` (`client:c01`) skips the first move.
 */
export function NewMeetingFlow({ open, about, onOpenChange, onCreated }: { open: boolean; about: string | null; onOpenChange: (open: boolean) => void; onCreated: (meeting: Meeting) => void }) {
  const [records, setRecords] = React.useState<WorkRecord[] | null>(null);
  const [setup, setSetup] = React.useState<{ key: string; data: MeetingSetup } | null>(null);
  const [stage, setStage] = React.useState<"pick" | "loading" | "wizard" | null>(null);
  const [query, setQuery] = React.useState("");
  // Closing ends whichever step was showing; opening shows the picker at once when the records are known.
  const [wasOpen, setWasOpen] = React.useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    setStage(open && !about && records ? "pick" : null);
    if (open) setQuery("");
  }

  const prepare = React.useCallback((record: WorkRecord | null) => {
    const key = record ? keyOf(record) : INTERNAL;
    workService.meetingSetup(record).then(
      (data) => {
        setSetup({ data, key: `${key}:${Date.now()}` });
        setStage("wizard");
      },
      (error: unknown) => {
        toast.error(error instanceof Error ? error.message : "Couldn't start the meeting");
        onOpenChange(false);
      },
    );
  }, [onOpenChange]);

  // Opening reads the records fresh; an `about` that names one goes straight to the wizard.
  React.useEffect(() => {
    if (!open) return;
    let live = true;
    workService.records().then((list) => {
      if (!live) return;
      setRecords(list);
      const wanted = about ? list.find((r) => keyOf(r) === about) : undefined;
      if (wanted) prepare(wanted);
      else setStage((s) => (s === null ? "pick" : s));
    });
    return () => {
      live = false;
    };
  }, [open, about, prepare]);

  const pick = (value: string) => {
    setStage("loading");
    prepare(value === INTERNAL ? null : (records?.find((r) => keyOf(r) === value) ?? null));
  };

  const create = async (meeting: NewMeeting) => {
    try {
      const saved = await workService.createMeeting(meeting);
      toast.success(`${saved.title} booked`);
      onCreated(saved);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "That meeting didn't save");
      throw error;
    }
  };

  return (
    <>
      <CommandDialog onOpenChange={(next) => !next && stage === "pick" && onOpenChange(false)} open={open && stage === "pick"} title="Meeting about">
        <Command onAction={pick} onQueryChange={setQuery} query={query}>
          <CommandInput aria-label="Meeting about" placeholder="About…" />
          <CommandEmpty>Nothing by that name</CommandEmpty>
          <CommandList>
            <CommandGroup>
              <CommandItem keywords={["team", "internal", "staff"]} label="Team only" value={INTERNAL}>
                <UsersIcon className="size-4 text-muted-foreground" />
                <CommandItemText className="flex-1">Team only</CommandItemText>
              </CommandItem>
            </CommandGroup>
            {GROUPS.map(({ kind, label, icon: Icon }) => {
              const list = (records ?? []).filter((r) => r.kind === kind);
              if (!list.length) return null;
              return (
                <CommandGroup key={kind}>
                  <CommandGroupLabel>{label}</CommandGroupLabel>
                  {list.map((r) => (
                    <CommandItem key={keyOf(r)} label={r.name} value={keyOf(r)}>
                      <Icon className="size-4 text-muted-foreground" />
                      <CommandItemText className="min-w-0 flex-1 truncate">{r.name}</CommandItemText>
                    </CommandItem>
                  ))}
                </CommandGroup>
              );
            })}
          </CommandList>
        </Command>
      </CommandDialog>
      {setup && (
        <MeetingWizard
          {...setup.data}
          key={setup.key}
          onCreate={create}
          onOpenChange={(next) => {
            if (!next) {
              setStage(null);
              onOpenChange(false);
            }
          }}
          open={open && stage === "wizard"}
        />
      )}
    </>
  );
}

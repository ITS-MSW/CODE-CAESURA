"use client";

import * as React from "react";
import { toast } from "@/components/base/toast";
import { MeetingWizard, type MeetingRecord, type NewMeeting } from "@/components/blocks/meeting-wizard";
import { workService } from "./service";
import type { Meeting, MeetingSetup, WorkRecord } from "./types";

/** Records go to the wizard under `kind:id`, since ids are only unique within a kind. */
const keyOf = (r: { kind: string; id: string }) => `${r.kind}:${r.id}`;
const asPick = (r: WorkRecord): MeetingRecord => ({ ...r, id: keyOf(r) });

/**
 * A new meeting in the library's Meeting Wizard: its first step picks
 * what it's about (a client, lead, contract or booking, or nothing for
 * the team only), and each pick brings that record's contacts in, with
 * the team and Meridian's rooms, everyone's busy times included.
 * `about` (`client:c01`) starts on that record. A form closed without
 * booking stays as it was for the next time; booking starts it over.
 */
export function NewMeetingFlow({ open, about, onOpenChange, onCreated }: { open: boolean; about: string | null; onOpenChange: (open: boolean) => void; onCreated: (meeting: Meeting) => void }) {
  const [records, setRecords] = React.useState<WorkRecord[]>([]);
  const [setup, setSetup] = React.useState<MeetingSetup | null>(null);
  // What the form starts on (a new start resets it), and what it's on now.
  const [initial, setInitial] = React.useState<WorkRecord | null>(null);
  const current = React.useRef<WorkRecord | null>(null);
  const [round, setRound] = React.useState(0);
  const asked = React.useRef(0);

  /** Reads who and where for a record; only the latest ask lands. */
  const prepare = React.useCallback((record: WorkRecord | null) => {
    const mine = ++asked.current;
    current.current = record;
    workService.meetingSetup(record).then(
      (data) => mine === asked.current && setSetup(data),
      (error: unknown) => toast.error(error instanceof Error ? error.message : "Couldn't read who's free."),
    );
  }, []);

  // Ready before the first open, so New opens at once.
  React.useEffect(() => {
    workService.records().then(setRecords, () => {});
    prepare(null);
  }, [prepare]);

  // Opening reads busy times fresh; an `about` not seen yet starts the form on that record.
  const seenAbout = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!open) return;
    let live = true;
    workService.records().then((list) => {
      if (!live) return;
      setRecords(list);
      if (about && about !== seenAbout.current) {
        const wanted = list.find((r) => keyOf(r) === about) ?? null;
        seenAbout.current = about;
        setInitial(wanted);
        prepare(wanted);
      } else prepare(current.current);
    });
    return () => {
      live = false;
    };
  }, [open, about, prepare]);

  const byKey = React.useMemo(() => new Map(records.map((r) => [keyOf(r), r])), [records]);
  const picks = React.useMemo(() => records.map(asPick), [records]);
  const real = (pick: MeetingRecord | null) => (pick ? (byKey.get(pick.id) ?? null) : null);

  const create = async (meeting: NewMeeting) => {
    try {
      const saved = await workService.createMeeting({ ...meeting, record: real(meeting.record) });
      toast.success(`${saved.title} booked`);
      onCreated(saved);
      // The next one starts blank, about nothing.
      seenAbout.current = null;
      setInitial(null);
      setRound((r) => r + 1);
      prepare(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The meeting didn't save.");
      throw error;
    }
  };

  if (!setup) return null;
  const { record: _record, ...rest } = setup;
  return (
    <MeetingWizard
      {...rest}
      key={round}
      onCreate={create}
      onDiscard={() => prepare(initial)}
      onOpenChange={(next) => !next && onOpenChange(false)}
      onRecordChange={(pick) => prepare(real(pick))}
      open={open}
      record={initial && asPick(initial)}
      records={picks}
    />
  );
}

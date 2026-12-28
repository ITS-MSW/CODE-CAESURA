"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import * as React from "react";
import { Button } from "@/components/base/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/base/dialog";
import { DatePicker } from "@/components/base/date-picker";
import { Field, FieldError, FieldLabel } from "@/components/base/field";
import { CircleAlertIcon, TriangleAlertIcon } from "@/components/base/icons";
import { Input } from "@/components/base/input";
import { NumberInput } from "@/components/base/number-input";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control";
import { Select, SelectContent, SelectInput, SelectItem, SelectList, SelectTrigger, SelectValue } from "@/components/base/select";
import { Spinner } from "@/components/base/spinner";
import { Switch } from "@/components/base/switch";
import { TimePicker } from "@/components/base/time-picker";
import { duration, ease } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { bookingsService } from "./service";
import type { Booking, BookingKind, BookingOptions, Clash, NewBooking } from "./types";

const KINDS: { value: BookingKind; label: string }[] = [
  { label: "Room", value: "room" },
  { label: "Event", value: "event" },
  { label: "Tour", value: "tour" },
  { label: "Works", value: "maintenance" },
];
const NONE = "none";
const CLASH_FIELDS = new Set<keyof NewBooking>(["kind", "location", "start", "days", "from", "to", "repeats"]);
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC", weekday: "short" });
const toClock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const fromClock = (t: string) => {
  if (!t) return null;
  const [h, m] = t.split(":").map(Number);
  return h === undefined || Number.isNaN(h) ? null : h * 60 + (m ?? 0);
};

/** What the form starts with, like the member a profile booked for. */
export type BookingDraft = Partial<Pick<NewBooking, "kind" | "location" | "member" | "start">>;

interface NewBookingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  options: BookingOptions;
  /** Filled in when the form opens. */
  initial?: BookingDraft;
  onCreated: (booking: Booking) => void;
}

/**
 * Books a room, an event, a tour or works. The form asks the service
 * whether it would clash as soon as it opens and on every change, so the
 * booking in the way shows before saving, with the next day it would fit
 * one press away; saving checks again, in case someone else booked in
 * the meantime.
 */
export function NewBookingDialog({ open, onOpenChange, options, initial, onCreated }: NewBookingDialogProps) {
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="w-[min(34rem,calc(100%-2rem))]">{open && <BookingForm initial={initial} onCreated={onCreated} onDone={() => onOpenChange(false)} options={options} />}</DialogContent>
    </Dialog>
  );
}

function BookingForm({ options, initial, onCreated, onDone }: { options: BookingOptions; initial?: BookingDraft; onCreated: (b: Booking) => void; onDone: () => void }) {
  const reduce = useReducedMotion();
  const [draft, setDraft] = React.useState<NewBooking>(() => ({
    days: 1,
    from: 9 * 60,
    kind: initial?.kind ?? "room",
    location: initial?.location && options.locations.includes(initial.location) ? initial.location : (options.locations[0] ?? ""),
    member: initial?.member,
    repeats: 0,
    start: initial?.start ?? options.today,
    title: "",
    to: 10 * 60,
  }));
  // A member the list doesn't hold yet, like one invited today, can still be booked for.
  const members = draft.member && !options.members.includes(draft.member) ? [draft.member, ...options.members] : options.members;
  const [clash, setClash] = React.useState<Clash | null>(null);
  // The first check runs as the form opens.
  const [checking, setChecking] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const seq = React.useRef(0);
  const works = draft.kind === "maintenance";
  const allDay = works || draft.from === null;

  /** Asks whether `next` would clash; only the latest answer counts. */
  const ask = (next: NewBooking) => {
    const ticket = ++seq.current;
    bookingsService.check(next).then(
      (found) => {
        if (ticket !== seq.current) return;
        setClash(found);
        setChecking(false);
      },
      () => ticket === seq.current && setChecking(false),
    );
  };
  // The form opens on a day and place that may already be taken.
  const askFirst = React.useEffectEvent(() => ask(draft));
  React.useEffect(() => askFirst(), []);

  // Each edit to when or where asks again.
  // Picking another day by hand forgets the clash the next free day was picked for.
  const change = (patch: Partial<NewBooking>) => {
    const next = { ...draft, ...("start" in patch && !("clashedOn" in patch) && { clashedOn: undefined }), ...patch };
    setDraft(next);
    setError(null);
    if (!(Object.keys(patch) as (keyof NewBooking)[]).some((k) => CLASH_FIELDS.has(k))) return;
    setChecking(true);
    ask(next);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const booking = await bookingsService.create(draft);
      onDone();
      onCreated(booking);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save the booking.");
      setBusy(false);
    }
  };

  const notice = error ?? clash?.message ?? null;

  return (
    <form className="flex min-h-0 flex-col" onSubmit={submit}>
      <DialogHeader>
        <DialogTitle>New booking</DialogTitle>
      </DialogHeader>
      <DialogBody className="flex flex-col gap-4">
        <SegmentedControl aria-label="Kind" className="self-start" onValueChange={(v) => v && change({ kind: v as BookingKind, ...(v === "maintenance" ? { member: undefined } : {}) })} value={draft.kind}>
          {KINDS.map((k) => (
            <SegmentedControlItem key={k.value} size="sm" value={k.value}>
              {k.label}
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
        <Field>
          <FieldLabel>Title</FieldLabel>
          <Input maxLength={60} name="title" onChange={(e) => change({ title: e.target.value })} placeholder={works ? "Heating service" : "Quarterly review"} required value={draft.title} />
          <FieldError match="valueMissing">Give the booking a title.</FieldError>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel>Location</FieldLabel>
            <Select items={options.locations} onValueChange={(v) => v && change({ location: v })} value={draft.location}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {options.locations.map((l) => (
                  <SelectItem key={l} value={l}>
                    {l}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field disabled={works}>
            <FieldLabel>Member</FieldLabel>
            <Select items={[NONE, ...members]} onValueChange={(v) => change({ member: !v || v === NONE ? undefined : v })} value={draft.member ?? NONE}>
              <SelectTrigger>
                <SelectValue>{(state) => (state.value === NONE || works ? <span className="text-muted-foreground">None</span> : String(state.value))}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectInput aria-label="Find a member" placeholder="Find a member" />
                <SelectList>
                  <SelectItem value={NONE}>None</SelectItem>
                  {members.map((m) => (
                    <SelectItem key={m} value={m}>
                      {m}
                    </SelectItem>
                  ))}
                </SelectList>
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel>Day</FieldLabel>
            <DatePicker name="start" onValueChange={(v) => v && change({ start: v })} required value={draft.start} />
          </Field>
          <Field>
            <FieldLabel>Days</FieldLabel>
            <NumberInput max={14} min={1} onValueChange={(v) => change({ days: Math.max(1, Math.min(14, Math.round(v ?? 1))), ...(Math.round(v ?? 1) > 7 ? { repeats: 0 } : {}) })} value={draft.days} />
          </Field>
        </div>

        {!works && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <Field>
              <Switch checked={allDay} onCheckedChange={(on) => change(on ? { from: null, to: null } : { from: 9 * 60, to: 10 * 60 })} />
              <FieldLabel>All day</FieldLabel>
            </Field>
            {!allDay && (
              <div className="flex items-center gap-1.5">
                <TimePicker aria-label="From" className="w-32" onValueChange={(v) => change({ from: (v ? fromClock(v) : null) ?? draft.from })} value={toClock(draft.from ?? 0)} />
                <span className="text-muted-foreground text-sm">to</span>
                <TimePicker aria-label="To" className="w-32" durationFrom={toClock(draft.from ?? 0)} onValueChange={(v) => change({ to: (v ? fromClock(v) : null) ?? draft.to })} value={toClock(draft.to ?? 0)} />
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <Field disabled={draft.days > 7}>
            <Switch checked={draft.repeats > 0} onCheckedChange={(on) => change({ repeats: on ? 4 : 0 })} />
            <FieldLabel>Weekly</FieldLabel>
          </Field>
          {draft.repeats > 0 && (
            <div className="flex items-center gap-1.5 text-sm">
              <span className="text-muted-foreground">for</span>
              <NumberInput aria-label="Weeks it repeats" className="w-24" max={12} min={1} onValueChange={(v) => change({ repeats: Math.max(1, Math.min(12, Math.round(v ?? 1))) })} value={draft.repeats} />
              <span className="text-muted-foreground">{draft.repeats === 1 ? "week" : "weeks"}</span>
            </div>
          )}
          {!works && (
            <Field className="ms-auto">
              <Switch checked={!!draft.tentative} onCheckedChange={(on) => change({ tentative: on })} />
              <FieldLabel>Tentative</FieldLabel>
            </Field>
          )}
        </div>

        <AnimatePresence initial={false} mode="popLayout">
          {notice && (
            <motion.p
              animate={{ opacity: 1, y: 0 }}
              className={cn("flex items-start gap-2 rounded-lg px-3 py-2 text-sm", error ? "bg-destructive/8 text-destructive-foreground" : "bg-warning/12 text-warning-foreground")}
              exit={{ opacity: 0, transition: { duration: duration.fast } }}
              initial={reduce ? false : { opacity: 0, y: -4 }}
              key={notice}
              role={error ? "alert" : "status"}
              transition={{ duration: duration.fast, ease: ease.out }}
            >
              {error ? <CircleAlertIcon className="mt-0.5 size-4 shrink-0" /> : <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" />}
              <span className="min-w-0 flex-1 text-pretty">{notice}</span>
              {!error && clash?.next && (
                <Button className="-my-0.5 shrink-0" onClick={() => clash.next && change({ clashedOn: draft.clashedOn ?? draft.start, start: clash.next })} size="xs" variant="outline">
                  {day(clash.next)}
                </Button>
              )}
            </motion.p>
          )}
        </AnimatePresence>
      </DialogBody>
      <DialogFooter>
        <Button onClick={onDone} type="button" variant="ghost">
          Cancel
        </Button>
        <Button disabled={busy || !!clash || checking} type="submit">
          {busy && <Spinner className="size-3.5" label="Saving" />}
          Book
        </Button>
      </DialogFooter>
    </form>
  );
}

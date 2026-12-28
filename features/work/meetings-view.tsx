"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/base/button";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/base/icons";
import { Tooltip, TooltipContent, TooltipShortcut, TooltipTrigger } from "@/components/base/tooltip";
import { TeamWeek, type WeekEvent } from "@/components/screens/team-week";
import { ScreenState } from "@/features/shell/screen-state";
import { useKeys } from "@/lib/use-keys";
import { useResource } from "@/lib/use-resource";
import { useSaver } from "@/lib/use-saver";
import { useKeptIds } from "./kept-ids";
import { workService } from "./service";
import type { WeekData } from "./types";

const addDays = (day: string, n: number) => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const shift = (monday: string, weeks: number) => addDays(monday, weeks * 7);
const clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const times = (e: Pick<WeekEvent, "start" | "end">) => ({ end: clock(e.end), start: clock(e.start) });

/**
 * The team's week of meetings on the library's Team Week screen, one
 * week at a time from its Monday (`?week=`; [ and ] step, T comes back).
 * Everything done on the week is stored as it happens: drawing out or
 * copying a meeting, moving and resizing it, its title, kind and people,
 * deleting it and the undo of each. New and N open the Meeting Wizard.
 */
export function MeetingsView({ monday, version, slot, onWeek, onNew }: { monday: string; version: number; slot: HTMLElement | null; onWeek: (monday: string) => void; onNew: () => void }) {
  const load = React.useCallback(() => workService.week(monday), [monday]);
  const resource = useResource(load);
  const { reload } = resource;
  const seen = React.useRef(version);
  React.useEffect(() => {
    if (seen.current === version) return;
    seen.current = version;
    reload();
  }, [version, reload]);

  return (
    <ScreenState resource={resource}>
      {(data) => (
        <>
          {slot && createPortal(<WeekSteps data={data} onWeek={onWeek} />, slot)}
          <Week data={data} key={data.monday} onNew={onNew} reload={reload} />
        </>
      )}
    </ScreenState>
  );
}

/** One week on screen. A refused change shows why and brings the stored week back. */
function Week({ data, onNew, reload }: { data: WeekData; onNew: () => void; reload: () => void }) {
  const save = useSaver(reload);
  const ids = useKeptIds("mt");
  const dateOf = (day: number) => addDays(data.monday, day);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <TeamWeek
        {...data.week}
        className="rounded-none border-0 max-md:p-3"
        onCreate={(e) => {
          const id = ids.keep(e.id);
          save(() => workService.addMeeting({ date: dateOf(e.day), id, shown: e.kind, staff: e.people, title: e.title, ...times(e) }));
        }}
        onDelete={(id) => save(() => workService.deleteMeeting(ids.of(id)))}
        onMove={(id, to) => save(() => workService.changeMeeting(ids.of(id), { date: dateOf(to.day), ...times(to) }))}
        onNew={onNew}
        onResize={(id, to) => save(() => workService.changeMeeting(ids.of(id), times(to)))}
        onRestore={(e) => save(() => workService.restoreMeeting(ids.of(e.id)))}
        onUpdate={(id, fields) => save(() => workService.changeMeeting(ids.of(id), { ...(fields.title !== undefined && { title: fields.title }), ...(fields.kind && { shown: fields.kind }), ...(fields.people && { staff: fields.people }) }))}
      />
    </div>
  );
}

function WeekSteps({ data, onWeek }: { data: WeekData; onWeek: (monday: string) => void }) {
  const go = (weeks: number) => onWeek(shift(data.monday, weeks));
  const home = data.monday === data.thisMonday;
  useKeys({ "[": () => go(-1), "]": () => go(1), t: () => !home && onWeek("") });
  return (
    <div className="flex shrink-0 items-center">
      <Step label="Previous week" onClick={() => go(-1)} shortcut="[">
        <ChevronLeftIcon className="size-4" />
      </Step>
      <Button aria-keyshortcuts="T" disabled={home} onClick={() => onWeek("")} size="sm" variant="ghost">
        This week
      </Button>
      <Step label="Next week" onClick={() => go(1)} shortcut="]">
        <ChevronRightIcon className="size-4" />
      </Step>
    </div>
  );
}

function Step({ label, onClick, shortcut, children }: { label: string; onClick: () => void; shortcut: string; children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger render={<Button aria-keyshortcuts={shortcut} aria-label={label} onClick={onClick} size="icon-sm" variant="ghost" />}>{children}</TooltipTrigger>
      <TooltipContent>
        {label} <TooltipShortcut>{shortcut}</TooltipShortcut>
      </TooltipContent>
    </Tooltip>
  );
}

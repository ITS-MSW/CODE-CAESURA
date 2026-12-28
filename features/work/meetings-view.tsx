"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/base/button";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/base/icons";
import { Tooltip, TooltipContent, TooltipShortcut, TooltipTrigger } from "@/components/base/tooltip";
import { TeamWeek } from "@/components/screens/team-week";
import { ScreenState } from "@/features/shell/screen-state";
import { useKeys } from "@/lib/use-keys";
import { useResource } from "@/lib/use-resource";
import { workService } from "./service";
import type { WeekData } from "./types";

const shift = (monday: string, weeks: number) => {
  const d = new Date(`${monday}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + weeks * 7);
  return d.toISOString().slice(0, 10);
};

/**
 * The team's week of meetings on the library's Team Week screen, one
 * week at a time from its Monday (`?week=`; [ and ] step, T comes back).
 * Meetings booked through the wizard are stored and drawn here. Moves
 * made inside the week stay on screen until the week is left, since the
 * screen reports none yet; its New button and N open the wizard
 * instead of the screen's own unsaved draft, so every new meeting is kept.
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
          {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events -- catches the week's own New (its button and N) so a new meeting goes through the wizard and is kept */}
          <div
            className="flex min-h-0 flex-1 flex-col overflow-y-auto"
            onClickCapture={(e) => {
              // The week's New button is the one that shows N as its key.
              const button = (e.target as HTMLElement).closest("button");
              if (button?.querySelector("kbd")?.textContent?.trim() !== "N") return;
              e.preventDefault();
              e.stopPropagation();
              onNew();
            }}
            onKeyDownCapture={(e) => {
              const el = e.target as HTMLElement;
              if (e.key.toLowerCase() !== "n" || e.metaKey || e.ctrlKey || e.altKey || el.closest("input, textarea, [contenteditable=true]")) return;
              e.preventDefault();
              e.stopPropagation();
              onNew();
            }}
          >
            <TeamWeek {...data.week} className="rounded-none border-0 max-md:p-3" key={`${data.monday}:${data.meetings.map((m) => m.id).join(",")}`} />
          </div>
        </>
      )}
    </ScreenState>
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

"use client";

import * as React from "react";
import { Button } from "@/components/base/button";
import { Checkbox } from "@/components/base/checkbox";
import { CheckIcon, SendIcon } from "@/components/base/icons";
import { Input, InputGroup } from "@/components/base/input";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control";
import { MemberInbox } from "@/components/screens/member-inbox";
import { TaskBoard } from "@/components/screens/task-board";
import { Whiteboard } from "@/components/screens/whiteboard";
import { useDay } from "../day";
import { board, inbox, tasks } from "../service";
import { Window } from "../window";

const TABS = [
  { id: "tasks", label: "Tasks" },
  { id: "board", label: "Board" },
  { id: "requests", label: "Requests" },
] as const;
type Tab = (typeof TABS)[number]["id"];

const NOTES = board.items.filter((i) => i.kind === "note").length;
const open = tasks.tasks.filter((t) => !t.done).slice(0, 3);

function useTeam() {
  const { day, update, announce } = useDay();
  const finish = (title: string, done: boolean) => {
    update((d) => ({ closed: done ? [...d.closed.filter((t) => t !== title), title] : d.closed.filter((t) => t !== title) }));
    if (done) announce("Task closed", title);
  };
  const pin = (count: number) => {
    if (count > day.notes) announce("Note pinned", "On today’s board");
    update(() => ({ notes: count }));
  };
  const reply = (company: string) => {
    update((d) => ({ replied: [...d.replied.filter((c) => c !== company), company] }));
    announce("Reply sent", company);
  };
  return { day, finish, pin, reply };
}

function Focus() {
  const { day, finish, pin, reply } = useTeam();
  const [note, setNote] = React.useState("");
  const [pinned, setPinned] = React.useState<{ id: number; text: string }[]>([]);
  const ask = inbox.messages[0];
  const answered = ask ? day.replied.includes(ask.company) : false;
  return (
    <div className="flex flex-col gap-5">
      <ul className="flex flex-col divide-y">
        {open.map((t) => (
          <li key={t.id}>
            <label className="flex items-center gap-3 py-2.5 text-sm">
              <Checkbox checked={day.closed.includes(t.title)} onCheckedChange={(v) => finish(t.title, v === true)} />
              <span className="min-w-0 flex-1 truncate">{t.title}</span>
            </label>
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-2">
        {pinned.map((p) => (
          <p className="rounded-lg bg-primary/12 px-3 py-2 text-sm" key={p.id}>
            {p.text}
          </p>
        ))}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!note.trim()) return;
            setPinned((p) => [...p, { id: p.length, text: note.trim() }]);
            pin(day.notes + 1);
            setNote("");
          }}
        >
          <InputGroup className="h-9">
            <Input aria-label="Note" onChange={(e) => setNote(e.target.value)} placeholder="Pin a note" value={note} />
            <Button aria-label="Pin the note" disabled={!note.trim()} size="icon-sm" type="submit" variant="ghost">
              <CheckIcon variant="stroke" />
            </Button>
          </InputGroup>
        </form>
      </div>
      {ask && (
        <div className="rounded-xl border p-3">
          <p className="font-medium text-sm">{ask.subject}</p>
          <p className="truncate text-muted-foreground text-xs">
            {ask.from} · {ask.company}
          </p>
          <Button className="mt-3 w-full" onClick={() => reply(ask.company)} size="lg" variant={answered ? "secondary" : "outline"}>
            {answered ? <CheckIcon variant="stroke" /> : <SendIcon />}
            {answered ? "Answered" : "Send “On it”"}
          </Button>
        </div>
      )}
    </div>
  );
}

/** 16:00: tasks, the team board and members' requests, one tab each. */
export function TeamWindow() {
  const [tab, setTab] = React.useState<Tab>("tasks");
  const { finish, pin, reply } = useTeam();
  // Tabs stay mounted once opened, so switching back keeps what was done in them.
  const [seen, setSeen] = React.useState<Tab[]>(["tasks"]);
  const pick = (next: string | null) => {
    if (!next) return;
    setTab(next as Tab);
    setSeen((s) => (s.includes(next as Tab) ? s : [...s, next as Tab]));
  };
  const titles = React.useRef(new Map(tasks.tasks.map((t) => [t.id, t.title])));

  const panel = (id: Tab, node: React.ReactNode) =>
    seen.includes(id) && (
      <div className="flex min-h-0 flex-1 flex-col" hidden={tab !== id}>
        {node}
      </div>
    );

  return (
    <Window
      extra={
        <SegmentedControl aria-label="View" className="max-md:hidden" onValueChange={pick} value={tab}>
          {TABS.map((t) => (
            <SegmentedControlItem key={t.id} size="sm" value={t.id}>
              {t.label}
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
      }
      focus={<Focus />}
      module="work"
      time="16:00"
      title="Team"
    >
      {panel(
        "tasks",
        <TaskBoard
          {...tasks}
          className="min-h-0 flex-1 rounded-none border-0"
          onCreate={(t) => void titles.current.set(t.id, t.title)}
          onUpdate={(id, patch) => {
            const title = patch.title ?? titles.current.get(id);
            if (!title) return;
            titles.current.set(id, title);
            if (patch.done !== undefined) finish(title, patch.done);
          }}
        />,
      )}
      {panel(
        "board",
        <Whiteboard boards={[board]} pageScroll className="min-h-0 flex-1 rounded-none border-0" onBoardChange={(b) => pin(Math.max(0, b.items.filter((i) => i.kind === "note").length - NOTES))} />,
      )}
      {panel(
        "requests",
        <MemberInbox
          {...inbox}
          className="h-full min-h-0 flex-1 rounded-none border-0"
          notch={false}
          onReply={(id) => {
            const from = inbox.messages.find((m) => m.id === id);
            if (from) reply(from.company);
          }}
        />,
      )}
    </Window>
  );
}

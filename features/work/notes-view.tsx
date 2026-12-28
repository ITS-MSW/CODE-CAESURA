"use client";

import { useRouter } from "next/navigation";
import * as React from "react";
import { type HubNote, type NotePatch, type NoteRecord, NotesHub, type NotesHubHandle } from "@/components/screens/notes-hub";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";
import { setParam, useSave } from "@/lib/use-saver";
import { focusScreen } from "./focus-screen";
import { workService } from "./service";
import type { NotesData } from "./types";

const load = () => workService.notes();

/**
 * Notes the team keeps about clients, leads, contracts and bookings, on
 * the library's Notes Hub. Notes save as the editor saves them, deletes
 * and their undo included; the view, tab and filters are kept for the
 * next visit, and the open note lives in `?note=`.
 */
export function NotesView({ openId, newAsked, onNewTaken }: { openId: string | null; newAsked: boolean; onNewTaken: () => void }) {
  const resource = useResource(load);
  return <ScreenState resource={resource}>{(data) => <Hub data={data} newAsked={newAsked} onNewTaken={onNewTaken} openId={openId} reload={resource.reload} />}</ScreenState>;
}

function Hub({ data, openId, newAsked, onNewTaken, reload }: { data: NotesData; openId: string | null; newAsked: boolean; onNewTaken: () => void; reload: () => void }) {
  const router = useRouter();
  const save = useSave(reload);
  const box = React.useRef<HTMLDivElement>(null);
  const hub = React.useRef<NotesHubHandle>(null);
  const [initialNote] = React.useState(() => (data.notes.some((n) => n.id === openId) ? (openId as string) : undefined));

  React.useEffect(() => {
    if (document.activeElement === document.body) focusScreen(box.current);
  }, []);
  // A "new note" from N or ⌘K opens in the editor.
  React.useEffect(() => {
    if (!newAsked) return;
    onNewTaken();
    hub.current?.newNote();
  }, [newAsked, onNewTaken]);

  const openRecord = (record: NoteRecord) => {
    workService.hrefOf(record).then((href) => router.push(href));
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col" ref={box}>
      <NotesHub
        className="min-h-0 flex-1 rounded-none border-0"
        initialFilters={data.prefs.filters}
        initialNoteId={initialNote}
        initialTab={data.prefs.tab}
        initialView={data.prefs.view}
        notes={data.notes}
        now={data.now}
        onCreate={save((note: HubNote) => workService.createNote(note))}
        onDelete={save((id: string) => workService.deleteNote(id))}
        onFiltersChange={(filters) => workService.setNotePrefs({ filters })}
        onOpenNote={(id) => setParam("note", id)}
        onOpenRecord={openRecord}
        onRestore={save((note: HubNote) => workService.restoreNote(note))}
        onTabChange={(tab) => workService.setNotePrefs({ tab })}
        onUpdate={save((id: string, patch: NotePatch) => workService.updateNote(id, patch))}
        onViewChange={(view) => workService.setNotePrefs({ view })}
        records={data.records}
        ref={hub}
        staff={data.staff}
        you={data.you}
      />
    </div>
  );
}

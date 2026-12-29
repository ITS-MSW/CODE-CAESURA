"use client";

import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { toast } from "@/components/base/toast";
import { type MailFolder, MailClient, type MailThread } from "@/components/screens/mail-client";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";
import { setParam, useSave } from "@/lib/use-saver";
import { recordHref } from "./links";
import { mailService } from "./service";
import type { MailData } from "./types";

const load = () => mailService.mailbox();
const FOLDERS = new Set<string>(["inbox", "sent", "drafts", "scheduled", "archive", "trash"] satisfies MailFolder[]);
const isFolder = (v: string | null): v is MailFolder => v !== null && FOLDERS.has(v);

/**
 * The team's shared mailbox. Every change goes through the mail service;
 * the folder and the open conversation live in `?folder=` and `?thread=`,
 * and `?compose=1` (⌘K, Compose) opens a new message.
 */
export function MailScreen() {
  const mail = useResource(load);
  return <ScreenState resource={mail}>{(data) => <Loaded data={data} reload={mail.reload} />}</ScreenState>;
}

function Loaded({ data, reload }: { data: MailData; reload: () => void }) {
  const router = useRouter();
  const params = useSearchParams();
  const save = useSave(reload);
  const [state, setState] = React.useState(data);
  // A scheduled send that goes out while the mailbox is open: read again and show it under Sent.
  const [round, setRound] = React.useState(0);
  // A mailbox read while a message was being written, shown once it's closed.
  const [pending, setPending] = React.useState<MailData | null>(null);
  const writing = React.useRef(false);
  const show = React.useCallback((next: MailData) => {
    setPending(null);
    setState(next);
    setRound((r) => r + 1);
  }, []);
  const asked = params.get("folder");
  const threadId = params.get("thread");
  const [initial] = React.useState(() => ({ folder: isFolder(asked) ? asked : "inbox", thread: threadId && data.threads.some((t) => t.id === threadId) ? threadId : null }));
  const compose = params.get("compose") === "1";

  React.useEffect(() => {
    if (!state.nextScheduled) return;
    const wait = Math.max(1000, new Date(`${state.nextScheduled}:00`).getTime() - Date.now() + 1000);
    // Timers past ~24 days overflow; a later visit delivers those.
    if (wait > 2 ** 31 - 1) return;
    const timer = setTimeout(() => {
      void mailService.mailbox().then((next) => {
        const went = state.threads.filter((t) => t.scheduledFor && !next.threads.find((n: MailThread) => n.id === t.id)?.scheduledFor);
        for (const t of went) toast.success(`Sent: ${t.subject || t.draft?.subject || "No subject"}`);
        // Showing it under Sent redraws the mailbox, so wait while a message is being written.
        if (writing.current) setPending(next);
        else show(next);
      }, reload);
    }, wait);
    return () => clearTimeout(timer);
  }, [state, reload, show]);

  // ⌘K's Compose lands here, on arrival or while the mailbox is open: the composer opens through state.
  const [composing, setComposing] = React.useState(false);
  const [seenCompose, setSeenCompose] = React.useState(false);
  if (compose !== seenCompose) {
    setSeenCompose(compose);
    if (compose) setComposing(true);
  }
  React.useEffect(() => {
    if (compose) setParam("compose", null);
  }, [compose]);
  React.useEffect(() => {
    writing.current = composing;
  }, [composing]);
  // The redraw that waited for the composer, shown as it closes, so no fresh one opens.
  const composerChange = (open: boolean) => {
    setComposing(open);
    if (!open && pending) show(pending);
  };

  return (
    <div className="h-full">
      <MailClient
        className="h-full rounded-none border-0"
        composing={composing}
        initialFolder={round ? (isFolder(params.get("folder")) ? (params.get("folder") as MailFolder) : "inbox") : initial.folder}
        initialThreadId={round ? params.get("thread") : initial.thread}
        key={round}
        labels={state.labels}
        mailbox={state.mailbox}
        me={state.me}
        now={state.now}
        onArchive={save((ids: string[]) => mailService.move(ids, "archive"))}
        onAssign={save((id: string, who: string | null) => mailService.assign(id, who))}
        onComposingChange={composerChange}
        onDelete={save((ids: string[]) => mailService.move(ids, "trash"))}
        onDraftChange={save((id: string, draft) => mailService.keepDraft(id, draft))}
        onFolderChange={(folder) => setParam("folder", folder === "inbox" ? null : folder)}
        onLabel={save((id: string, labels: string[]) => mailService.label(id, labels))}
        onMove={save((ids: string[], folder: MailFolder) => mailService.move(ids, folder))}
        onOpenRecord={(record) => router.push(recordHref(record))}
        onOpenThread={(id) => setParam("thread", id)}
        onRead={save((id: string, read: boolean) => mailService.read(id, read))}
        onSchedule={save((id: string, draft, at: string | null) => mailService.schedule(id, draft, at))}
        onSend={save((send) => mailService.send(send))}
        onStar={save((id: string, starred: boolean) => mailService.star(id, starred))}
        snippets={state.snippets}
        team={state.team}
        threads={state.threads}
      />
    </div>
  );
}

import type { MailDraft, MailFolder, MailMessage, MailSend, MailThread } from "@/components/screens/mail-client";
import { authService } from "@/features/auth/service";
import { contractsService } from "@/features/contracts/service";
import { inboxService } from "@/features/shell/inbox-service";
import { createMockStore, latency } from "@/lib/mock/store";
import { threadHref } from "./links";
import { LABELS, localAt, MAILBOX, SNIPPETS, seedThreads, STAFF, YOU } from "./mock-seed";
import type { MailData, StoredThread } from "./types";

/** One conversation as ⌘K finds it. */
export interface MailRecordEntry {
  key: string;
  kind: "mail";
  title: string;
  detail: string;
  href: string;
  keywords: string[];
}

/** What the mailbox needs from a backend. Swap `mailService` for a real one. */
export interface MailService {
  /** Every conversation, with scheduled mail whose time has passed sent first. */
  mailbox(): Promise<MailData>;
  /** A message went out: added to its conversation, or a new one under Sent. */
  send(send: MailSend): Promise<void>;
  /** Sets a draft to go out at `at`, or takes it off the schedule with `null`. */
  schedule(threadId: string, draft: MailDraft, at: string | null): Promise<void>;
  /** Keeps a draft, or throws it away with `null`. */
  keepDraft(threadId: string, draft: MailDraft | null): Promise<void>;
  /** Moves conversations to a folder: archive, trash, or back by undo. */
  move(threadIds: string[], folder: MailFolder): Promise<void>;
  star(threadId: string, starred: boolean): Promise<void>;
  label(threadId: string, labels: string[]): Promise<void>;
  assign(threadId: string, assignee: string | null): Promise<void>;
  read(threadId: string, read: boolean): Promise<void>;
  /** Unread conversations in the inbox, for the sidebar. */
  unread(): Promise<number>;
  /** Every conversation for ⌘K, Trash left out. */
  index(): Promise<MailRecordEntry[]>;
}

const store = createMockStore<StoredThread[]>("mail-threads", seedThreads);

const FOLDERS = new Set<MailFolder>(["inbox", "sent", "drafts", "scheduled", "archive", "trash"]);
const MAX_BODY = 20_000;
const MAX_SUBJECT = 200;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LABEL_IDS = new Set(LABELS.map((l) => l.id));
const nowLocal = () => localAt(Date.now());
const me = () => authService.current()?.user.name ?? YOU;
const isLocal = (at: string) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(at);
/** A local "YYYY-MM-DDTHH:MM" as the real moment, for the inbox. */
const realIso = (at: string) => new Date(`${at}:00`).toISOString();

/** A draft as the screen sent it, checked and without files: the mock keeps names and sizes only. */
function checkedDraft(draft: MailDraft): MailDraft {
  const people = [...draft.to, ...draft.cc];
  const bad = people.find((p) => !EMAIL.test(p.email.trim()));
  if (bad) throw new Error(`${bad.email || bad.name} isn't an email address.`);
  if (draft.subject.length > MAX_SUBJECT) throw new Error(`Keep the subject under ${MAX_SUBJECT} characters.`);
  if (draft.body.length > MAX_BODY) throw new Error("That message is too long to keep.");
  return { ...draft, attachments: draft.attachments.map(({ file: _file, ...a }) => a) };
}

function checkedMessage(message: MailMessage): MailMessage {
  return { ...message, attachments: message.attachments?.map(({ file: _file, ...a }) => a) };
}

function change(id: string, edit: (t: StoredThread) => StoredThread | null) {
  const all = store.read();
  if (!all.some((t) => t.id === id)) throw new Error("That conversation is no longer in the mailbox.");
  store.write(all.flatMap((t) => (t.id === id ? (edit(t) ?? []) : [t])));
}

const firstTo = (draft: MailDraft) => draft.to[0]?.name || draft.to[0]?.email || "someone";

/** Sends every scheduled draft whose time has come, as the screen would have. */
function deliverDue() {
  const now = nowLocal();
  const due = store.read().filter((t) => t.scheduledFor && t.draft && t.scheduledFor <= now);
  if (!due.length) return;
  store.update((all) =>
    all.map((t) => {
      if (!due.some((d) => d.id === t.id) || !t.draft || !t.scheduledFor) return t;
      const message: MailMessage = { at: t.scheduledFor, attachments: t.draft.attachments.length ? t.draft.attachments : undefined, body: t.draft.body.trim(), by: me(), cc: t.draft.cc.length ? t.draft.cc : undefined, from: MAILBOX, id: `${t.id}-m${t.scheduledFor.replace(/\D/g, "")}`, to: t.draft.to };
      const { draft: _draft, scheduledFor: _at, ...rest } = t;
      return { ...rest, folder: t.folder === "inbox" || t.folder === "archive" ? t.folder : "sent", messages: [...t.messages, message], subject: t.messages.length ? t.subject : t.draft.subject };
    }),
  );
}

/** Contract chips name a client in the seed; point them at that client's live contract, or at the client. */
async function withContracts(threads: StoredThread[]): Promise<MailThread[]> {
  if (!threads.some((t) => t.record?.kind === "contract")) return threads;
  const { rows } = await contractsService.contracts();
  return threads.map((t) => {
    const r = t.record;
    if (r?.kind !== "contract" || rows.some((c) => c.id === r.id)) return t;
    const contract = rows.find((c) => c.clientId === r.id && c.status !== "ended") ?? rows.find((c) => c.clientId === r.id);
    return { ...t, record: contract ? { id: contract.id, kind: "contract", label: `${contract.number} · ${r.label}` } : { ...r, kind: "client" } };
  });
}

const lastAt = (t: MailThread) => t.messages.at(-1)?.at ?? t.scheduledFor ?? "";

export const mailService: MailService = {
  assign: async (threadId, assignee) => {
    await latency();
    if (assignee !== null && !STAFF.includes(assignee)) throw new Error("Pick someone from the team.");
    change(threadId, (t) => {
      const { assignee: _was, ...rest } = t;
      return assignee ? { ...rest, assignee } : rest;
    });
  },
  index: async () => {
    deliverDue();
    const threads = await withContracts(store.read());
    return threads
      .filter((t) => t.folder !== "trash" && (t.messages.length || t.draft))
      .map((t) => {
        const last = t.messages.at(-1);
        const other = last && last.from.email !== MAILBOX.email ? last.from.name : last?.to[0]?.name;
        const folder: MailFolder = t.scheduledFor ? "scheduled" : !t.messages.length ? "drafts" : t.folder;
        return {
          detail: [other ?? t.draft?.to[0]?.name, t.record?.label].filter(Boolean).join(" · "),
          href: threadHref(t.id, folder),
          key: `mail:${t.id}`,
          keywords: [...t.messages.flatMap((m) => [m.from.name, m.from.email]), t.assignee ?? "", t.record?.label ?? "", "mail", "email", folder],
          kind: "mail" as const,
          title: t.subject || t.draft?.subject || "No subject",
        };
      });
  },
  keepDraft: async (threadId, draft) => {
    await latency();
    const all = store.read();
    const had = all.find((t) => t.id === threadId);
    if (!draft) {
      if (!had) return;
      store.write(had.messages.length ? all.map((t) => (t.id === threadId ? { ...t, draft: undefined } : t)) : all.filter((t) => t.id !== threadId));
      return;
    }
    const kept = checkedDraft(draft);
    if (had) store.write(all.map((t) => (t.id === threadId ? { ...t, draft: kept, subject: t.messages.length ? t.subject : kept.subject } : t)));
    else store.write([{ draft: kept, folder: "drafts", id: threadId, messages: [], subject: kept.subject }, ...all]);
  },
  label: async (threadId, labels) => {
    await latency();
    if (labels.some((l) => !LABEL_IDS.has(l))) throw new Error("That label no longer exists.");
    change(threadId, (t) => ({ ...t, labels: [...new Set(labels)] }));
  },
  mailbox: async () => {
    await latency();
    deliverDue();
    const threads = await withContracts(store.read());
    const next = threads
      .map((t) => t.scheduledFor)
      .filter((at): at is string => Boolean(at))
      .toSorted()[0];
    return { labels: LABELS, mailbox: MAILBOX, me: STAFF.includes(me()) ? me() : YOU, nextScheduled: next ?? null, now: nowLocal(), snippets: SNIPPETS, team: STAFF, threads: threads.toSorted((a, b) => lastAt(b).localeCompare(lastAt(a))) };
  },
  move: async (threadIds, folder) => {
    await latency();
    if (!FOLDERS.has(folder) || folder === "drafts" || folder === "scheduled") throw new Error("Conversations move to the inbox, Sent, Archive or Trash.");
    const ids = new Set(threadIds);
    store.update((all) => all.map((t) => (ids.has(t.id) ? { ...t, folder } : t)));
  },
  read: async (threadId, read) => {
    await latency();
    change(threadId, (t) => ({ ...t, unread: !read }));
  },
  schedule: async (threadId, draft, at) => {
    await latency();
    const key = `mail:scheduled:${threadId}`;
    if (at === null) {
      change(threadId, (t) => {
        const { scheduledFor: _at, ...rest } = t;
        return { ...rest, folder: t.folder === "scheduled" ? "drafts" : t.folder };
      });
      await inboxService.withdraw(key);
      return;
    }
    if (!isLocal(at)) throw new Error("Pick a day and a time.");
    if (at <= nowLocal()) throw new Error("Pick a time that hasn't passed.");
    if (!draft.to.length) throw new Error("Add someone to send it to.");
    const kept = checkedDraft(draft);
    const all = store.read();
    const had = all.find((t) => t.id === threadId);
    if (had) store.write(all.map((t) => (t.id === threadId ? { ...t, draft: kept, scheduledFor: at, subject: t.messages.length ? t.subject : kept.subject } : t)));
    else store.write([{ draft: kept, folder: "scheduled", id: threadId, messages: [], scheduledFor: at, subject: kept.subject }, ...all]);
    // Arrives in the inbox when the mail goes; taken back if it's unscheduled first.
    await inboxService.post({ at: realIso(at), href: threadHref(threadId, "sent"), icon: "sent", key, module: "mail", text: `Your scheduled mail to ${firstTo(kept)} went out` });
  },
  send: async ({ draft, message, threadId }) => {
    await latency();
    if (!message.to.length) throw new Error("Add someone to send it to.");
    const kept = checkedDraft(draft);
    const sent = checkedMessage(message);
    const all = store.read();
    const had = all.find((t) => t.id === threadId);
    if (had) {
      const folder: MailFolder = had.folder === "drafts" || had.folder === "scheduled" || had.folder === "trash" ? "sent" : had.folder;
      store.write(all.map((t) => (t.id === threadId ? { ...t, draft: undefined, folder, messages: [...t.messages, sent], scheduledFor: undefined, subject: t.messages.length ? t.subject : kept.subject } : t)));
    } else store.write([{ folder: "sent", id: threadId, messages: [sent], subject: kept.subject }, ...all]);
    if (had?.scheduledFor) await inboxService.withdraw(`mail:scheduled:${threadId}`);
    await inboxService.post({ href: threadHref(threadId, had && had.folder !== "drafts" && had.folder !== "trash" ? had.folder : "sent"), icon: "sent", key: `mail:sent:${sent.id}`, module: "mail", read: true, text: `You mailed ${firstTo(kept)}: ${kept.subject || had?.subject || "No subject"}` });
  },
  star: async (threadId, starred) => {
    await latency();
    change(threadId, (t) => ({ ...t, starred }));
  },
  unread: async () => {
    await latency();
    return store.read().filter((t) => t.folder === "inbox" && t.unread).length;
  },
};

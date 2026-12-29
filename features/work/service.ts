import type { DataViewState } from "@/components/blocks/data-view";
import type { MeetingBusy, MeetingPerson, MeetingRoom, NewMeeting } from "@/components/blocks/meeting-wizard";
import type { MediaFile, MediaKind } from "@/components/screens/media-library";
import { NOTE_KINDS, type HubNote, type NotePatch, type NotesHubFilters } from "@/components/screens/notes-hub";
import type { BoardTask, TaskComment, TaskPatch, TaskPriority } from "@/components/screens/task-board";
import type { DocComment } from "@/components/screens/doc-editor";
import type { WeekEvent } from "@/components/screens/team-week";
import { authService } from "@/features/auth/service";
import { bookingsService } from "@/features/bookings/service";
import { contractsService } from "@/features/contracts/service";
import { inboxService } from "@/features/shell/inbox-service";
import { createMockStore, latency } from "@/lib/mock/store";
import { DOC_FILE, docHref, isDocFile, meetingsHref, noteHref, recordHref, taskHref } from "./links";
import { BASE_FILES, LOCATIONS, ROLES, STAFF, seedAway, seedDocs, seedMeetings, seedNotes, seedTasks, TODAY, YOU } from "./mock-seed";
import { contactsOf, readRecords } from "./records";
import { type BoardsService, boardsMock } from "./boards";
import { type TimelineService, timelineMock } from "./timeline";
import type {
  AwayDay,
  DocChange,
  DocDetail,
  DocRow,
  DocsData,
  DocSnapshot,
  DocStatus,
  DocThread,
  FilePrefs,
  FilesData,
  Meeting,
  MeetingPatch,
  MeetingSetup,
  NotePrefs,
  NotesData,
  StoredFile,
  TaskPrefs,
  TasksData,
  WeekData,
  WeekEventKind,
  WeekMeeting,
  WorkDoc,
  WorkRecord,
} from "./types";

/** What the work area needs from a backend. Swap `workService` for a real one. The timeline's part is in `timeline.ts`, the boards' in `boards.ts`. */
export interface WorkService extends TimelineService, BoardsService {
  /** Records tasks, notes and meetings can be about. */
  records(): Promise<WorkRecord[]>;
  /** The page a linked record opens; a booking opens its month. */
  hrefOf(record: WorkRecord): Promise<string>;

  // Tasks
  /** Every task, with the staff, the records they link to and how the board was left. */
  tasks(): Promise<TasksData>;
  /** Adds a task from the quick add. One given to someone else goes in the inbox. */
  createTask(task: BoardTask): Promise<void>;
  /** Changes fields on a task, undo included. Handing it to someone else goes in the inbox. */
  updateTask(id: string, patch: TaskPatch): Promise<void>;
  deleteTask(id: string): Promise<void>;
  /** Puts a deleted task back as it was, for undo. */
  restoreTask(task: BoardTask): Promise<void>;
  commentTask(id: string, comment: TaskComment): Promise<void>;
  /** Keeps the layout, grouping or scope for the next visit. */
  setTaskPrefs(prefs: Partial<TaskPrefs>): Promise<void>;

  // Notes
  notes(): Promise<NotesData>;
  /** Saves a new note. Teammates it mentions go in the inbox. */
  createNote(note: HubNote): Promise<void>;
  /** Changes a note as the editor saves it, or pins it. New mentions go in the inbox. */
  updateNote(id: string, patch: NotePatch): Promise<void>;
  deleteNote(id: string): Promise<void>;
  /** Puts a deleted note back as it was, for undo. */
  restoreNote(note: HubNote): Promise<void>;
  /** Keeps the view, tab or filters for the next visit. */
  setNotePrefs(prefs: Partial<NotePrefs>): Promise<void>;

  // Meetings
  /** The team's week from a Monday (YYYY-MM-DD), Monday to Friday. */
  week(monday: string): Promise<WeekData>;
  /** Who and where a new meeting can have, busy times included, for a record or none. */
  meetingSetup(record: WorkRecord | null): Promise<MeetingSetup>;
  /** Books a meeting from the wizard. Throws when its room is taken. Says so in the inbox; an invitee accepts a minute later. */
  createMeeting(meeting: NewMeeting): Promise<Meeting>;
  /** Keeps a meeting drawn, copied or booked from a free time on the week. No room or guests yet. */
  addMeeting(meeting: WeekMeeting): Promise<void>;
  /** Moves, resizes, renames or re-staffs a meeting. Throws when its room is taken at the new time. */
  changeMeeting(id: string, patch: MeetingPatch): Promise<void>;
  /** Takes a meeting off the week and its posts out of the inbox; `restoreMeeting` puts it back. */
  deleteMeeting(id: string): Promise<void>;
  restoreMeeting(id: string): Promise<void>;

  // Documents
  /** Written documents, with where the list was left. */
  docs(): Promise<DocsData>;
  /** One document for the editor, or null when there is none. */
  doc(id: string): Promise<DocDetail | null>;
  /** A blank draft of yours at your workspace's location; resolves to its id. */
  createDoc(): Promise<string>;
  /** Saves what the editor changed. Content keeps a version per sitting: half an hour of your own edits is one version. */
  changeDoc(id: string, change: DocChange): Promise<void>;
  /** Keeps a new comment thread. Teammates it mentions go in the inbox. */
  commentDoc(id: string, comment: DocComment): Promise<void>;
  replyDoc(id: string, commentId: string, reply: DocComment["replies"][number]): Promise<void>;
  /** Resolves a thread, or opens it again for undo. */
  resolveDoc(id: string, commentId: string, resolved: boolean): Promise<void>;
  /** Sets the status, location or owner of several documents, all or none, undo included. */
  changeDocs(changes: { id: string; patch: Partial<Pick<WorkDoc, "status" | "location" | "owner">> }[]): Promise<void>;
  deleteDocs(ids: string[]): Promise<void>;
  restoreDocs(ids: string[]): Promise<void>;
  /** Keeps the documents list's filters, sort and columns. */
  rememberDocs(state: DataViewState): Promise<void>;
  /** Plans, photos, videos and PDFs, and every written document, for the media library, with how it was left. */
  files(): Promise<FilesData>;
  /** Keeps dropped or picked files. The browser's files stay viewable until the page closes. */
  uploadFiles(files: MediaFile[], raw: File[]): Promise<void>;
  /** Moves files to a location. A written document moves with its file. */
  moveFiles(ids: string[], location: string): Promise<void>;
  /** Renames a file; renaming a written document's file retitles the document. */
  renameFile(id: string, name: string): Promise<void>;
  starFile(id: string, starred: boolean): Promise<void>;
  tagFile(id: string, tags: string[]): Promise<void>;
  /** Puts files in Trash; a written document leaves the documents list with its file. */
  trashFiles(ids: string[]): Promise<void>;
  restoreFiles(ids: string[]): Promise<void>;
  /** Keeps the media library's folder, sort or layout for the next visit. */
  setFilePrefs(prefs: Partial<FilePrefs>): Promise<void>;
  /** Where an uploaded file can be opened this session, or null. */
  fileUrl(id: string): Promise<string | null>;
}

const DEFAULT_TASK_PREFS: TaskPrefs = { group: "due", layout: "board", scope: "everyone" };
const DEFAULT_NOTE_PREFS: NotePrefs = { filters: { authors: [], kinds: [], records: [] }, tab: "all", view: "table" };
const DEFAULT_FILE_PREFS: FilePrefs = { folder: "all", sort: "newest", view: "grid" };

const tasks = createMockStore<BoardTask[]>("work-tasks", seedTasks);
const taskPrefs = createMockStore<TaskPrefs>("work-task-prefs", () => DEFAULT_TASK_PREFS);
const notes = createMockStore<HubNote[]>("work-notes", seedNotes);
const notePrefs = createMockStore<NotePrefs>("work-note-prefs", () => DEFAULT_NOTE_PREFS);
const meetings = createMockStore<Meeting[]>("work-meetings", seedMeetings);
const away = createMockStore<AwayDay[]>("work-away", seedAway);
const docs = createMockStore<WorkDoc[]>("work-docs", seedDocs);
const docsState = createMockStore<Partial<DataViewState> | null>("work-docs-view", () => null);
const files = createMockStore<StoredFile[] | null>("work-files", () => null);
const filePrefs = createMockStore<FilePrefs>("work-files-view", () => DEFAULT_FILE_PREFS);
/** Uploaded files' contents, for this page only, the way a backend would hand out a download link. */
const sessionUrls = new Map<string, string>();

const PRIORITIES = new Set<TaskPriority>(["urgent", "high", "normal", "low"]);
const STATUSES = new Set<DocStatus>(["Draft", "In review", "Published"]);
const NOTE_KIND_IDS = new Set(NOTE_KINDS.map((k) => k.id));
const LAYOUTS = new Set(["board", "list"]);
const GROUPS = new Set(["due", "owner", "record", "priority"]);
const MAX_TITLE = 200;
const MAX_NOTE = 20_000;
const MAX_SUBTASKS = 40;
const MAX_DOC = 200_000;
const MAX_COMMENT = 4000;
const MAX_TAGS = 12;
const MAX_VERSIONS = 25;
/** Your own edits closer together than this are one version. */
const SITTING_MS = 30 * 60_000;
const SHOWN = new Set<WeekEventKind>(["tour", "meeting", "event", "focus"]);
const MEDIA_KINDS = new Set<MediaKind>(["photo", "plan", "video", "document"]);
const PLACES = new Set(["all", "recent", "starred", "trash"]);
/** How long after booking the mock's invitee accepts. */
const ACCEPTS_AFTER_MS = 60_000;
const DAY = 86_400_000;
const OPENS = 8 * 60;
const CLOSES = 19 * 60;

const pad = (n: number) => String(n).padStart(2, "0");
const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const addDays = (d: string, n: number) => iso(ms(d) + n * DAY);
const isDate = (d: unknown): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(ms(d));
const toMinutes = (t: string) => {
  const [h = 0, m = 0] = t.split(":").map(Number);
  return h * 60 + m;
};
const clock = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
const clean = (text: string) => text.trim().replace(/\s+/g, " ");
const freshId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
/** Who is signed in, the way a backend would know the author of a change. */
const you = () => authService.current()?.user.name ?? YOU;
/** Now on this device as an ISO date and time to the minute, in the demo's day. */
const nowStamp = () => {
  const d = new Date();
  return `${TODAY}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const monday = (d: string) => addDays(d, -((new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7));
const dayName = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", timeZone: "UTC", weekday: "short" });
const shortDay = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC", weekday: "short" });
const monthDay = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en", { day: "numeric", month: "short", timeZone: "UTC" });

function checkTitle(title: string, what: string) {
  const t = clean(title);
  if (!t) throw new Error(`Give the ${what} a title.`);
  if (t.length > MAX_TITLE) throw new Error(`Keep the title under ${MAX_TITLE} characters.`);
  return t;
}
function checkOwner(owner: string) {
  if (!STAFF.includes(owner)) throw new Error("Pick someone from the team.");
}
function checkRecord(record: WorkRecord | null | undefined) {
  if (record && !["client", "lead", "contract", "booking"].includes(record.kind)) throw new Error("That record can't be linked.");
}

/** Gives each linked record its current name, as the module that owns it has it now. */
async function relink<T extends { record?: WorkRecord | null }>(items: T[]): Promise<{ items: T[]; records: WorkRecord[] }> {
  const records = await readRecords(TODAY);
  const byKey = new Map(records.map((r) => [`${r.kind}:${r.id}`, r]));
  return {
    items: items.map((item) => {
      const now = item.record && byKey.get(`${item.record.kind}:${item.record.id}`);
      return now && now.name !== item.record?.name ? { ...item, record: now } : item;
    }),
    records,
  };
}

function cleanTaskPatch(patch: TaskPatch): TaskPatch {
  const out: TaskPatch = { ...patch };
  if (patch.title !== undefined) out.title = checkTitle(patch.title, "task");
  if (patch.owner !== undefined) checkOwner(patch.owner);
  if (patch.priority !== undefined && !PRIORITIES.has(patch.priority)) throw new Error("Pick a priority.");
  if (patch.due !== undefined && patch.due !== null && !isDate(patch.due)) throw new Error("That due date isn't a day.");
  if (patch.notes !== undefined && patch.notes.length > MAX_NOTE) throw new Error("Those notes are too long.");
  if (patch.subtasks !== undefined) {
    if (patch.subtasks.length > MAX_SUBTASKS) throw new Error(`A task can have up to ${MAX_SUBTASKS} steps.`);
    out.subtasks = patch.subtasks.map((s) => ({ ...s, title: s.title.slice(0, MAX_TITLE) }));
  }
  checkRecord(patch.record);
  return out;
}

function findTask(id: string) {
  const found = tasks.read().find((t) => t.id === id);
  if (!found) throw new Error("That task no longer exists.");
  return found;
}

/** A task handed to someone else waits in their inbox, and in yours as sent. */
function postHandOff(task: BoardTask) {
  if (task.owner === you()) return;
  void inboxService.post({ href: taskHref(task.id), icon: "sent", key: `work:task:${task.id}`, module: "work", read: true, text: `You gave ${task.owner} “${task.title}”` });
}

/** A name as it can sit in an inbox key, which takes no spaces or accents. */
const keyName = (name: string) => name.normalize("NFD").replace(/[^\w.-]+/g, "-");
/** Staff names a note's body mentions with @. */
const mentionsIn = (body: string) => STAFF.filter((s) => body.includes(`@${s}`));
function postMentions(note: HubNote, before: string) {
  const had = new Set(mentionsIn(before));
  for (const name of mentionsIn(note.body)) {
    if (had.has(name) || name === you()) continue;
    void inboxService.post({ href: noteHref(note.id), key: `work:note:${note.id}:${keyName(name)}`, module: "work", read: true, text: `You mentioned ${name} in “${note.title}”` });
  }
}

function checkNote(note: Partial<HubNote>) {
  if (note.title !== undefined && note.title.length > MAX_TITLE) throw new Error(`Keep the title under ${MAX_TITLE} characters.`);
  if (note.body !== undefined && note.body.length > MAX_NOTE) throw new Error("That note is too long.");
  if (note.kind !== undefined && !NOTE_KIND_IDS.has(note.kind)) throw new Error("Pick a kind of note.");
  if (note.author !== undefined) checkOwner(note.author);
  checkRecord(note.record);
}

// Meetings

const KIND_OF: Record<Meeting["kind"], WeekEvent["kind"]> = { "check-in": "meeting", internal: "meeting", renewal: "meeting", tour: "tour" };
const staffName = (id: string) => (id.startsWith("s:") ? id.slice(2) : null);

const liveMeetings = () => meetings.read().filter((m) => !m.deleted);

/** Today's room board bookings, as busy times on today's date, and the stored meetings but `except`. */
async function roomsWithBusy(except?: string): Promise<MeetingRoom[]> {
  const board = await bookingsService.rooms();
  const stored = liveMeetings().filter((m) => m.id !== except);
  return board.locations.flatMap((loc) =>
    loc.rooms.map((room) => {
      const id = `${loc.id}:${room.id}`;
      const busy: MeetingBusy[] = [
        ...loc.bookings.filter((b) => b.room === room.id).map((b) => ({ date: TODAY, end: clock(b.end), start: clock(b.start) })),
        ...stored.filter((m) => m.roomId === id).map((m) => ({ date: m.date, end: m.end, start: m.start })),
      ];
      return { busy, id, location: loc.name, name: room.name, screen: room.has.includes("Screen") && room.has.includes("Video"), seats: room.seats };
    }),
  );
}

const busyFor = (name: string, list: Meeting[]): MeetingBusy[] => list.filter((m) => m.staff.includes(name) || m.guests.includes(name)).map((m) => ({ date: m.date, end: m.end, start: m.start }));
function findMeeting(id: string) {
  const found = meetings.read().find((m) => m.id === id && !m.deleted);
  if (!found) throw new Error("That meeting no longer exists.");
  return found;
}

/** A day and a time inside opening hours; the times in minutes. */
function checkTimes(date: string, start: string, end: string) {
  if (!isDate(date)) throw new Error("Pick a day.");
  const from = toMinutes(start);
  const to = toMinutes(end);
  if (!(to > from)) throw new Error("A meeting has to end after it starts.");
  if (from < OPENS || to > CLOSES) throw new Error(`Meetings run between ${clock(OPENS)} and ${clock(CLOSES)}.`);
  return { from, to };
}

/** Throws when the room is taken then by anything but the meeting `except`. A room that's gone is left alone. */
async function checkRoom(roomId: string | null, date: string, from: number, to: number, except?: string) {
  if (!roomId) return null;
  const found = (await roomsWithBusy(except)).find((r) => r.id === roomId);
  if (!found) return null;
  const taken = found.busy?.find((b) => b.date === date && toMinutes(b.start) < to && toMinutes(b.end) > from);
  if (taken) throw new Error(`${found.name} is taken from ${taken.start} to ${taken.end}.`);
  return found;
}

function checkStaff(names: string[]) {
  for (const name of names) checkOwner(name);
  return [...new Set(names)];
}

/** A meeting anyone else is in waits in the inbox as booked, with its current title and time. */
function postBooked(m: Meeting) {
  const key = `work:meeting:${m.id}`;
  if (m.staff.length < 2 && m.guests.length === 0) return void inboxService.withdraw(key);
  void inboxService.post({ href: meetingsHref(monday(m.date)), icon: "booked", key, module: "work", read: true, text: `You booked “${m.title}”, ${shortDay(m.date)} at ${m.start}` });
}

const awayBusy = (name: string): MeetingBusy[] => away.read().filter((a) => a.person === name).map((a) => ({ date: a.date, end: clock(CLOSES), start: clock(OPENS) }));

// Documents

const words = (html: string) => html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
const rowOfDoc = (d: WorkDoc): DocRow => ({
  comments: d.comments.filter((c) => !c.resolved).length,
  edited: d.edited.slice(0, 10),
  editedBy: d.editedBy,
  folder: d.folder,
  id: d.id,
  location: d.location,
  owner: d.owner,
  status: d.status,
  tags: d.tags,
  title: d.title || UNTITLED,
  words: words(d.content),
});
/** "4 min ago", "today at 10:42", "Dec 22". */
function editedLabel(at: string) {
  const day = at.slice(0, 10);
  if (day === TODAY) {
    const t = new Date(at);
    return `today at ${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}`;
  }
  return monthDay(day);
}
const liveDocs = () => docs.read().filter((d) => !d.deleted).toSorted((a, b) => b.edited.localeCompare(a.edited));
const UNTITLED = "Untitled";
/** An edit time in the demo's day, to the minute, the way `edited` is kept. */
const editStamp = () => `${nowStamp()}:00.000Z`;
/** "Dec 28, 14:05", the way versions read. */
const versionLabel = (at: string) => `${monthDay(at.slice(0, 10))}, ${at.slice(11, 16)}`;
/** "now", "5m", "2h", "3d" since a real ISO time. */
function ago(at: string) {
  const minutes = Math.floor((Date.now() - Date.parse(at)) / 60_000);
  if (!(minutes >= 1)) return "now";
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h`;
  return `${Math.floor(minutes / 1440)}d`;
}
/** A document as the editor reads it, comment times counted from when they were posted. */
const shownDoc = (d: WorkDoc): WorkDoc => ({
  ...d,
  comments: d.comments.map((c) => ({ ...c, ...(c.posted && { at: ago(c.posted) }), replies: c.replies.map((r) => (r.posted ? { ...r, at: ago(r.posted) } : r)) })),
});
function findDoc(id: string) {
  const found = docs.read().find((d) => d.id === id && !d.deleted);
  if (!found) throw new Error("That document no longer exists.");
  return found;
}
const saveDoc = (next: WorkDoc) => docs.update((all) => all.map((d) => (d.id === next.id ? next : d)));
function checkComment(text: string) {
  const t = text.trim();
  if (!t) throw new Error("Write something first.");
  if (t.length > MAX_COMMENT) throw new Error("Keep comments under 4,000 characters.");
  return t;
}
/** Teammates a comment mentions with @ wait in the inbox, once each. */
function postDocMentions(doc: WorkDoc, thread: string, text: string) {
  for (const name of mentionsIn(text)) {
    if (name === you()) continue;
    void inboxService.post({ href: docHref(doc.id), key: `work:doc:${doc.id}:${thread}:${keyName(name)}`, module: "work", read: true, text: `You mentioned ${name} in “${doc.title || UNTITLED}”` });
  }
}
/**
 * The versions after saving `content`: a restore starts its own version
 * (and an undo of it drops that version again), your own edits within a
 * sitting stay one version, and anything else starts a new one.
 */
function nextVersions(versions: DocSnapshot[], content: string, restored: boolean, me: string, at: string): DocSnapshot[] {
  const [head, below] = versions;
  const fresh: DocSnapshot = { at: versionLabel(at), author: me, content, id: freshId("v"), saved: at, ...(restored && { restored: true }) };
  if (restored && head?.restored && below?.content === content) return versions.slice(1);
  if (!restored && head && head.author === me && head.saved && Date.parse(at) - Date.parse(head.saved) < SITTING_MS) return [{ ...head, at: versionLabel(at), content, saved: at }, ...versions.slice(1)];
  return [fresh, ...versions].slice(0, MAX_VERSIONS);
}

// Files

const docOfFile = (id: string) => id.slice(DOC_FILE.length);
const daysSince = (day: string) => Math.max(0, Math.round((ms(TODAY) - ms(day)) / DAY));
/** A small stable number from an id, for a thumbnail's look. */
const seedOf = (id: string) => [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7);
/** A written document in the media library, so it can be found, moved, starred and opened among the files. */
const fileOfDoc = (d: WorkDoc): StoredFile => ({
  added: monthDay(d.edited.slice(0, 10)),
  age: daysSince(d.edited.slice(0, 10)),
  by: d.owner,
  id: `${DOC_FILE}${d.id}`,
  kind: "document",
  location: d.location,
  name: d.title || UNTITLED,
  seed: seedOf(d.id),
  size: Math.max(1, Math.round(d.content.length / 1024) * 2 + 8),
  starred: !!d.starred,
  tags: d.tags,
  trashed: !!d.deleted,
});
async function storedFiles(): Promise<StoredFile[]> {
  const list = files.read();
  if (list) return list;
  const seeded = await seedFiles();
  files.write(seeded);
  return seeded;
}
/** Splits ids into stored files and written documents, after checking every one exists. */
async function sortIds(ids: string[]) {
  const stored = await storedFiles();
  const all = docs.read();
  const fileIds = new Set<string>();
  const docIds = new Set<string>();
  for (const id of ids) {
    if (isDocFile(id) && all.some((d) => d.id === docOfFile(id))) docIds.add(docOfFile(id));
    else if (stored.some((f) => f.id === id)) fileIds.add(id);
    else throw new Error("That file no longer exists.");
  }
  return { docIds, fileIds };
}
async function patchFiles(ids: string[], file: Partial<StoredFile>, doc: Partial<WorkDoc>) {
  const { docIds, fileIds } = await sortIds(ids);
  if (fileIds.size) files.update((all) => (all ?? []).map((f) => (fileIds.has(f.id) ? { ...f, ...file } : f)));
  if (docIds.size) docs.update((all) => all.map((d) => (docIds.has(d.id) ? { ...d, ...doc } : d)));
}
const cleanTags = (tags: string[]) => [...new Set(tags.map((t) => clean(t).slice(0, 40)).filter(Boolean))].slice(0, MAX_TAGS);

/** The media library's files: the base set, plus a signed PDF for each contract running now. */
async function seedFiles(): Promise<MediaFile[]> {
  const list = await contractsService.contracts();
  const signed = list.rows
    .filter((c) => c.status === "active" || c.status === "expiring")
    .map((c, i) => ({
      age: 3 + i * 2,
      by: c.owner,
      kind: "document" as const,
      location: c.location,
      name: `${c.number.toLowerCase()}-${c.client.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-signed.pdf`,
      size: 180 + ((i * 37) % 220),
      tags: ["contract", c.client],
    }));
  return [...BASE_FILES, ...signed]
    .toSorted((a, b) => a.age - b.age)
    .map((f, i) => ({ ...f, added: monthDay(addDays(TODAY, -f.age)), id: `file-${i + 1}`, seed: i * 7 + 3, tags: "tags" in f && f.tags ? [...f.tags] : undefined }));
}

export const workService: WorkService = {
  ...timelineMock,
  ...boardsMock,
  async addMeeting(input) {
    await latency();
    if (meetings.read().some((m) => m.id === input.id)) throw new Error("That meeting is already there.");
    const { from, to } = checkTimes(input.date, input.start, input.end);
    if (input.date < TODAY) throw new Error("That day has passed.");
    if (!SHOWN.has(input.shown)) throw new Error("Pick a kind of event.");
    const staff = checkStaff(input.staff);
    const meeting: Meeting = {
      agenda: "",
      attendees: staff.map((s) => `s:${s}`),
      by: you(),
      created: new Date().toISOString(),
      date: input.date,
      duration: to - from,
      end: input.end,
      guests: [],
      id: input.id,
      kind: input.shown === "tour" ? "tour" : "internal",
      mode: "room",
      record: null,
      reminders: [10],
      room: null,
      roomId: null,
      shown: input.shown,
      staff,
      start: input.start,
      title: checkTitle(input.title, "meeting"),
      videoLink: null,
    };
    meetings.update((all) => [...all, meeting]);
    postBooked(meeting);
  },
  async changeDoc(id, change) {
    await latency();
    const was = findDoc(id);
    const me = you();
    const at = editStamp();
    const next: WorkDoc = { ...was };
    let edited = false;
    if (change.content !== undefined) {
      if (change.content.length > MAX_DOC) throw new Error("That document is too long to save.");
      next.content = change.content;
      next.versions = nextVersions(was.versions, change.content, !!change.restored, me, at);
      edited = true;
    }
    if (change.title !== undefined) {
      const title = clean(change.title);
      if (title.length > MAX_TITLE) throw new Error(`Keep the title under ${MAX_TITLE} characters.`);
      next.title = title;
      edited = true;
    }
    if (change.status !== undefined) {
      if (!STATUSES.has(change.status)) throw new Error("Pick a status.");
      next.status = change.status;
      edited = true;
    }
    if (change.access !== undefined) {
      const access = change.access.map((a) => ({ name: clean(a.name).slice(0, 80), role: clean(a.role).slice(0, 40) })).filter((a) => a.name && a.role);
      if (!access.length) throw new Error("Someone has to be able to open it.");
      next.access = access;
    }
    if (change.linkShared !== undefined) next.linkShared = change.linkShared;
    if (edited) {
      next.edited = at;
      next.editedBy = me;
    }
    saveDoc(next);
  },
  async changeMeeting(id, patch) {
    await latency();
    const was = findMeeting(id);
    const next: Meeting = { ...was };
    if (patch.title !== undefined) next.title = checkTitle(patch.title, "meeting");
    if (patch.shown !== undefined) {
      if (!SHOWN.has(patch.shown)) throw new Error("Pick a kind of event.");
      next.shown = patch.shown;
      // A tour stays a tour only while it's shown as one.
      next.kind = patch.shown === "tour" ? "tour" : was.kind === "tour" ? "internal" : was.kind;
    }
    if (patch.staff !== undefined) {
      next.staff = checkStaff(patch.staff);
      next.attendees = [...next.staff.map((s) => `s:${s}`), ...was.attendees.filter((a) => !a.startsWith("s:"))];
    }
    const timed = patch.date !== undefined || patch.start !== undefined || patch.end !== undefined;
    if (timed) {
      Object.assign(next, { date: patch.date ?? was.date, end: patch.end ?? was.end, start: patch.start ?? was.start });
      const { from, to } = checkTimes(next.date, next.start, next.end);
      next.duration = to - from;
      await checkRoom(next.roomId, next.date, from, to, id);
    }
    meetings.update((all) => all.map((m) => (m.id === id ? next : m)));
    if (timed || patch.title !== undefined || patch.staff !== undefined) postBooked(next);
  },
  async changeDocs(changes) {
    await latency();
    const all = docs.read();
    for (const { id, patch } of changes) {
      if (!all.some((d) => d.id === id && !d.deleted)) throw new Error("That document no longer exists.");
      if (patch.status !== undefined && !STATUSES.has(patch.status)) throw new Error("Pick a status.");
      if (patch.location !== undefined && !LOCATIONS.includes(patch.location)) throw new Error("Pick one of the locations.");
      if (patch.owner !== undefined) checkOwner(patch.owner);
    }
    const by = new Map(changes.map((c) => [c.id, c.patch]));
    docs.write(all.map((d) => (by.has(d.id) ? { ...d, ...by.get(d.id) } : d)));
  },
  async commentTask(id, comment) {
    await latency();
    const text = comment.text.trim();
    if (!text) throw new Error("Write something first.");
    if (text.length > 4000) throw new Error("Keep comments under 4,000 characters.");
    findTask(id);
    tasks.update((all) => all.map((t) => (t.id === id ? { ...t, comments: [...(t.comments ?? []).filter((c) => c.id !== comment.id), { ...comment, author: you(), text }] } : t)));
  },
  async createMeeting(input) {
    await latency();
    const { from, to } = checkTimes(input.date, input.start, input.end);
    if (input.date < TODAY) throw new Error("That day has passed.");
    const title = checkTitle(input.title, "meeting");
    const organiser = you();
    const staff = [organiser, ...input.attendees.map(staffName).filter((n): n is string => !!n && n !== organiser)];
    for (const name of staff) checkOwner(name);
    const guestIds = new Set(input.attendees.filter((a) => !a.startsWith("s:")));
    const contacts = input.record && guestIds.size ? await contactsOf(input.record) : [];
    const guests = contacts.filter((c) => guestIds.has(`ct:${c.id}`)).map((c) => c.name);
    let room: string | null = null;
    if (input.mode === "room") {
      const found = await checkRoom(input.roomId, input.date, from, to);
      if (!found) throw new Error("Pick a room.");
      room = `${found.name} · ${found.location}`;
    }
    const meeting: Meeting = {
      ...input,
      agenda: input.agenda.slice(0, MAX_NOTE),
      by: organiser,
      created: new Date().toISOString(),
      guests,
      id: freshId("mt"),
      room,
      roomId: input.mode === "room" ? input.roomId : null,
      staff,
      title,
      videoLink: input.mode === "video" ? input.videoLink : null,
    };
    meetings.update((all) => [...all, meeting]);
    const href = meetingsHref(monday(meeting.date));
    postBooked(meeting);
    const accepts = guests[0] ?? staff.find((s) => s !== organiser);
    if (accepts) {
      void inboxService.post({ at: new Date(Date.now() + ACCEPTS_AFTER_MS).toISOString(), href, icon: "joined", key: `work:meeting:${meeting.id}:accepted`, module: "work", text: `accepted “${title}”`, who: accepts });
    }
    return meeting;
  },
  async commentDoc(id, comment) {
    await latency();
    const doc = findDoc(id);
    const text = checkComment(comment.text);
    const thread: DocThread = { ...comment, author: you(), posted: new Date().toISOString(), replies: [], resolved: false, text };
    saveDoc({ ...doc, comments: [...doc.comments.filter((c) => c.id !== comment.id), thread] });
    postDocMentions(doc, comment.id, text);
  },
  async createDoc() {
    await latency();
    const me = you();
    const at = editStamp();
    const here = authService.current()?.workspace.name;
    const doc: WorkDoc = {
      access: [{ name: me, role: "Owner" }],
      comments: [],
      content: "",
      edited: at,
      editedBy: me,
      folder: "Drafts",
      id: freshId("doc"),
      location: LOCATIONS.find((l) => l === here) ?? LOCATIONS[0] ?? "",
      owner: me,
      status: "Draft",
      tags: [],
      title: "",
      versions: [{ at: versionLabel(at), author: me, content: "", id: freshId("v"), saved: at }],
    };
    docs.update((all) => [doc, ...all]);
    return doc.id;
  },
  async createNote(note) {
    await latency();
    checkNote(note);
    const stored: HubNote = { ...note, author: note.author || you(), title: clean(note.title) || "Untitled note", updated: note.updated || nowStamp() };
    notes.update((all) => [stored, ...all.filter((n) => n.id !== note.id)]);
    postMentions(stored, "");
  },
  async createTask(task) {
    await latency();
    const patch = cleanTaskPatch(task);
    if (tasks.read().some((t) => t.id === task.id)) throw new Error("That task is already there.");
    const stored = { ...task, ...patch, title: patch.title ?? task.title } as BoardTask;
    tasks.update((all) => [...all, stored]);
    postHandOff(stored);
  },
  async deleteDocs(ids) {
    await latency();
    const set = new Set(ids);
    docs.update((all) => all.map((d) => (set.has(d.id) ? { ...d, deleted: true } : d)));
  },
  async deleteMeeting(id) {
    await latency();
    findMeeting(id);
    meetings.update((all) => all.map((m) => (m.id === id ? { ...m, deleted: true } : m)));
    void inboxService.withdraw(`work:meeting:${id}`);
    void inboxService.withdraw(`work:meeting:${id}:accepted`);
  },
  async deleteNote(id) {
    await latency();
    const note = notes.read().find((n) => n.id === id);
    if (!note) return;
    notes.update((all) => all.filter((n) => n.id !== id));
    for (const name of mentionsIn(note.body)) void inboxService.withdraw(`work:note:${id}:${keyName(name)}`);
  },
  async deleteTask(id) {
    await latency();
    tasks.update((all) => all.filter((t) => t.id !== id));
    void inboxService.withdraw(`work:task:${id}`);
  },
  async doc(id) {
    await latency();
    const list = liveDocs();
    const at = list.findIndex((d) => d.id === id);
    const doc = list[at];
    if (!doc) return null;
    const prev = list[at - 1];
    const next = list[at + 1];
    const me = you();
    // Someone else who can edit it is in it with you, the way a shared document would show.
    const viewers = doc.access.map((a) => a.name).filter((n) => n !== me && n === doc.editedBy);
    return {
      doc: shownDoc(doc),
      editedAt: editedLabel(doc.edited),
      me,
      viewers,
      ...(prev && { prev: { id: prev.id, title: prev.title || UNTITLED } }),
      ...(next && { next: { id: next.id, title: next.title || UNTITLED } }),
    };
  },
  async docs() {
    await latency();
    return { locations: LOCATIONS, rows: liveDocs().map(rowOfDoc), staff: STAFF, state: docsState.read(), today: TODAY };
  },
  async fileUrl(id) {
    return sessionUrls.get(id) ?? null;
  },
  async files() {
    await latency();
    const list = await storedFiles();
    return { files: [...list, ...docs.read().map(fileOfDoc)], locations: LOCATIONS, me: you(), prefs: filePrefs.read() };
  },
  async hrefOf(record) {
    if (record.kind !== "booking") return recordHref(record);
    const list = await bookingsService.list();
    return recordHref(record, list.bookings.find((b) => b.id === record.id)?.start.slice(0, 7));
  },
  async meetingSetup(record) {
    await latency();
    const stored = liveMeetings();
    const contacts = record ? await contactsOf(record) : [];
    const people: MeetingPerson[] = [
      ...STAFF.map((name) => ({ busy: [...busyFor(name, stored), ...awayBusy(name)], group: "staff" as const, id: `s:${name}`, name, role: ROLES[name] })),
      ...contacts.map((c) => ({ busy: busyFor(c.name, stored), group: "contact" as const, id: `ct:${c.id}`, name: c.name, ...(c.role && { role: c.role }) })),
    ];
    return { dayEnd: clock(CLOSES), dayStart: clock(OPENS), me: `s:${you()}`, people, record, rooms: await roomsWithBusy(), today: TODAY };
  },
  async moveFiles(ids, location) {
    await latency();
    if (!LOCATIONS.includes(location)) throw new Error("Pick one of the locations.");
    await patchFiles(ids, { location }, { location });
  },
  async notes() {
    await latency();
    const { items, records } = await relink(notes.read());
    return { notes: items, now: nowStamp(), prefs: notePrefs.read(), records, staff: STAFF, you: you() };
  },
  async records() {
    await latency();
    return readRecords(TODAY);
  },
  async renameFile(id, name) {
    await latency();
    const next = clean(name);
    if (!next) throw new Error("Give it a name.");
    if (next.length > MAX_TITLE) throw new Error(`Keep the name under ${MAX_TITLE} characters.`);
    if (isDocFile(id)) {
      const doc = findDoc(docOfFile(id));
      saveDoc({ ...doc, edited: editStamp(), editedBy: you(), title: next });
      return;
    }
    await patchFiles([id], { name: next }, {});
  },
  async rememberDocs(state) {
    docsState.write(state);
  },
  async restoreDocs(ids) {
    await latency();
    const set = new Set(ids);
    docs.update((all) => all.map((d) => (set.has(d.id) ? { ...d, deleted: false } : d)));
  },
  async replyDoc(id, commentId, reply) {
    await latency();
    const doc = findDoc(id);
    const text = checkComment(reply.text);
    if (!doc.comments.some((c) => c.id === commentId)) throw new Error("That comment no longer exists.");
    const kept = { ...reply, author: you(), posted: new Date().toISOString(), text };
    saveDoc({ ...doc, comments: doc.comments.map((c) => (c.id === commentId ? { ...c, replies: [...c.replies, kept] } : c)) });
    postDocMentions(doc, commentId, text);
  },
  async resolveDoc(id, commentId, resolved) {
    await latency();
    const doc = findDoc(id);
    saveDoc({ ...doc, comments: doc.comments.map((c) => (c.id === commentId ? { ...c, resolved } : c)) });
  },
  async restoreFiles(ids) {
    await latency();
    await patchFiles(ids, { trashed: false }, { deleted: false });
  },
  async restoreMeeting(id) {
    await latency();
    const was = meetings.read().find((m) => m.id === id);
    if (!was) throw new Error("That meeting can't come back.");
    const back = { ...was, deleted: false };
    meetings.update((all) => all.map((m) => (m.id === id ? back : m)));
    postBooked(back);
  },
  async restoreNote(note) {
    await latency();
    checkNote(note);
    notes.update((all) => [note, ...all.filter((n) => n.id !== note.id)]);
  },
  async restoreTask(task) {
    await latency();
    tasks.update((all) => [...all.filter((t) => t.id !== task.id), task]);
    postHandOff(task);
  },
  async setFilePrefs(prefs) {
    if (prefs.folder !== undefined && !PLACES.has(prefs.folder) && !LOCATIONS.includes(prefs.folder)) return;
    if (prefs.sort !== undefined && !["newest", "name", "size"].includes(prefs.sort)) return;
    if (prefs.view !== undefined && !["grid", "list"].includes(prefs.view)) return;
    filePrefs.update((p) => ({ ...p, ...prefs }));
  },
  async setNotePrefs(prefs) {
    const filters: NotesHubFilters | undefined = prefs.filters && { authors: prefs.filters.authors.filter((a) => STAFF.includes(a)), kinds: prefs.filters.kinds.filter((k) => NOTE_KIND_IDS.has(k)), records: prefs.filters.records };
    notePrefs.update((p) => ({ ...p, ...prefs, ...(filters && { filters }) }));
  },
  async setTaskPrefs(prefs) {
    if (prefs.layout && !LAYOUTS.has(prefs.layout)) return;
    if (prefs.group && !GROUPS.has(prefs.group)) return;
    taskPrefs.update((p) => ({ ...p, ...prefs }));
  },
  async starFile(id, starred) {
    await latency();
    await patchFiles([id], { starred }, { starred });
  },
  async tagFile(id, tags) {
    await latency();
    const next = cleanTags(tags);
    await patchFiles([id], { tags: next }, { tags: next });
  },
  async tasks() {
    await latency();
    const { items, records } = await relink(tasks.read());
    return { prefs: taskPrefs.read(), records, staff: STAFF, tasks: items, today: TODAY, you: you() };
  },
  async trashFiles(ids) {
    await latency();
    await patchFiles(ids, { trashed: true }, { deleted: true });
  },
  async updateNote(id, patch) {
    await latency();
    checkNote(patch);
    const was = notes.read().find((n) => n.id === id);
    if (!was) throw new Error("That note no longer exists.");
    const next: HubNote = { ...was, ...patch, ...(patch.title !== undefined && { title: clean(patch.title) || "Untitled note" }) };
    notes.update((all) => all.map((n) => (n.id === id ? next : n)));
    if (patch.body !== undefined || patch.title !== undefined) postMentions(next, was.body);
  },
  async updateTask(id, patch) {
    await latency();
    const was = findTask(id);
    const fields = cleanTaskPatch(patch);
    const next = { ...was, ...fields };
    tasks.update((all) => all.map((t) => (t.id === id ? next : t)));
    if (fields.owner !== undefined && fields.owner !== was.owner) {
      if (fields.owner === you()) void inboxService.withdraw(`work:task:${id}`);
      else postHandOff(next);
    }
  },
  async uploadFiles(list, raw) {
    await latency();
    const stored = await storedFiles();
    const taken = new Set(stored.map((f) => f.id));
    const kept: StoredFile[] = list.map((f) => {
      if (taken.has(f.id) || isDocFile(f.id)) throw new Error("That file is already there.");
      const name = clean(f.name);
      if (!name || name.length > MAX_TITLE) throw new Error("A file needs a name under 200 characters.");
      if (!LOCATIONS.includes(f.location)) throw new Error("Pick one of the locations.");
      if (!MEDIA_KINDS.has(f.kind)) throw new Error("That kind of file can't be kept.");
      return { added: monthDay(TODAY), age: 0, by: you(), id: f.id, kind: f.kind, location: f.location, name, seed: f.seed, size: Math.max(1, Math.round(f.size)) };
    });
    files.write([...kept, ...stored]);
    list.forEach((f, i) => {
      const file = raw[i];
      if (file) sessionUrls.set(f.id, URL.createObjectURL(file));
    });
  },
  async week(start) {
    await latency();
    const thisMonday = monday(TODAY);
    const first = isDate(start) ? monday(start) : thisMonday;
    const dates = Array.from({ length: 5 }, (_, i) => addDays(first, i));
    const last = dates[4] ?? first;
    const list = liveMeetings()
      .filter((m) => m.date >= first && m.date <= last)
      .toSorted((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`));
    const now = new Date();
    const events: WeekEvent[] = list.map((m) => ({ day: dates.indexOf(m.date), end: toMinutes(m.end), id: m.id, kind: m.shown ?? KIND_OF[m.kind], people: m.staff, start: toMinutes(m.start), title: m.title }));
    const off = away
      .read()
      .filter((a) => dates.includes(a.date))
      .map((a) => ({ day: dates.indexOf(a.date), note: a.note, person: a.person }));
    return {
      meetings: list,
      monday: first,
      thisMonday,
      week: {
        away: off,
        closes: CLOSES,
        days: dates.map(dayName),
        events,
        // Only this week has a now line.
        now: dates.includes(TODAY) ? now.getHours() * 60 + now.getMinutes() : undefined,
        opens: OPENS,
        team: STAFF,
        today: dates.indexOf(TODAY),
        week: `${monthDay(first)} to ${monthDay(last)}`,
        you: you(),
      },
    };
  },
};


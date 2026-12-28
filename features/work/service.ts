import type { DataViewState } from "@/components/blocks/data-view";
import type { MeetingBusy, MeetingPerson, MeetingRoom, NewMeeting } from "@/components/blocks/meeting-wizard";
import type { MediaFile } from "@/components/screens/media-library";
import { NOTE_KINDS, type HubNote, type NotePatch, type NotesHubFilters } from "@/components/screens/notes-hub";
import type { BoardTask, TaskComment, TaskPatch, TaskPriority } from "@/components/screens/task-board";
import type { WeekEvent } from "@/components/screens/team-week";
import { authService } from "@/features/auth/service";
import { bookingsService } from "@/features/bookings/service";
import { contractsService } from "@/features/contracts/service";
import { inboxService } from "@/features/shell/inbox-service";
import { createMockStore, latency } from "@/lib/mock/store";
import { meetingsHref, noteHref, recordHref, taskHref } from "./links";
import { BASE_FILES, LOCATIONS, ROLES, STAFF, seedAway, seedDocs, seedMeetings, seedNotes, seedTasks, TODAY, YOU } from "./mock-seed";
import { contactsOf, readRecords } from "./records";
import type { AwayDay, DocDetail, DocRow, DocsData, DocStatus, FilesData, Meeting, MeetingSetup, NotePrefs, NotesData, TaskPrefs, TasksData, WeekData, WorkDoc, WorkRecord } from "./types";

/** What the work area needs from a backend. Swap `workService` for a real one. */
export interface WorkService {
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

  // Documents
  /** Written documents, with where the list was left. */
  docs(): Promise<DocsData>;
  /** One document for the editor, or null when there is none. */
  doc(id: string): Promise<DocDetail | null>;
  /** Sets the status, location or owner of several documents, all or none, undo included. */
  changeDocs(changes: { id: string; patch: Partial<Pick<WorkDoc, "status" | "location" | "owner">> }[]): Promise<void>;
  deleteDocs(ids: string[]): Promise<void>;
  restoreDocs(ids: string[]): Promise<void>;
  /** Keeps the documents list's filters, sort and columns. */
  rememberDocs(state: DataViewState): Promise<void>;
  /** Plans, photos, videos and PDFs, for the media library. */
  files(): Promise<FilesData>;
}

const DEFAULT_TASK_PREFS: TaskPrefs = { group: "due", layout: "board", scope: "everyone" };
const DEFAULT_NOTE_PREFS: NotePrefs = { filters: { authors: [], kinds: [], records: [] }, tab: "all", view: "table" };

const tasks = createMockStore<BoardTask[]>("work-tasks", seedTasks);
const taskPrefs = createMockStore<TaskPrefs>("work-task-prefs", () => DEFAULT_TASK_PREFS);
const notes = createMockStore<HubNote[]>("work-notes", seedNotes);
const notePrefs = createMockStore<NotePrefs>("work-note-prefs", () => DEFAULT_NOTE_PREFS);
const meetings = createMockStore<Meeting[]>("work-meetings", seedMeetings);
const away = createMockStore<AwayDay[]>("work-away", seedAway);
const docs = createMockStore<WorkDoc[]>("work-docs", seedDocs);
const docsState = createMockStore<Partial<DataViewState> | null>("work-docs-view", () => null);
const files = createMockStore<MediaFile[] | null>("work-files", () => null);

const PRIORITIES = new Set<TaskPriority>(["urgent", "high", "normal", "low"]);
const STATUSES = new Set<DocStatus>(["Draft", "In review", "Published"]);
const NOTE_KIND_IDS = new Set(NOTE_KINDS.map((k) => k.id));
const LAYOUTS = new Set(["board", "list"]);
const GROUPS = new Set(["due", "owner", "record", "priority"]);
const MAX_TITLE = 200;
const MAX_NOTE = 20_000;
const MAX_SUBTASKS = 40;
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

/** Staff names a note's body mentions with @. */
const mentionsIn = (body: string) => STAFF.filter((s) => body.includes(`@${s}`));
function postMentions(note: HubNote, before: string) {
  const had = new Set(mentionsIn(before));
  for (const name of mentionsIn(note.body)) {
    if (had.has(name) || name === you()) continue;
    void inboxService.post({ href: noteHref(note.id), key: `work:note:${note.id}:${name}`, module: "work", read: true, text: `You mentioned ${name} in “${note.title}”` });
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

/** Today's room board bookings, as busy times on today's date. */
async function roomsWithBusy(): Promise<MeetingRoom[]> {
  const board = await bookingsService.rooms();
  const stored = meetings.read();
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
  title: d.title,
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
    if (!isDate(input.date)) throw new Error("Pick a day.");
    if (input.date < TODAY) throw new Error("That day has passed.");
    const from = toMinutes(input.start);
    const to = toMinutes(input.end);
    if (!(to > from)) throw new Error("A meeting has to end after it starts.");
    if (from < OPENS || to > CLOSES) throw new Error(`Meetings run between ${clock(OPENS)} and ${clock(CLOSES)}.`);
    const title = checkTitle(input.title, "meeting");
    const organiser = you();
    const staff = [organiser, ...input.attendees.map(staffName).filter((n): n is string => !!n && n !== organiser)];
    for (const name of staff) checkOwner(name);
    const guestIds = new Set(input.attendees.filter((a) => !a.startsWith("s:")));
    const contacts = input.record && guestIds.size ? await contactsOf(input.record) : [];
    const guests = contacts.filter((c) => guestIds.has(`ct:${c.id}`)).map((c) => c.name);
    let room: string | null = null;
    if (input.mode === "room") {
      const rooms = await roomsWithBusy();
      const found = rooms.find((r) => r.id === input.roomId);
      if (!found) throw new Error("Pick a room.");
      const taken = found.busy?.find((b) => b.date === input.date && toMinutes(b.start) < to && toMinutes(b.end) > from);
      if (taken) throw new Error(`${found.name} is taken from ${taken.start} to ${taken.end}.`);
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
    void inboxService.post({ href, icon: "booked", key: `work:meeting:${meeting.id}`, module: "work", read: true, text: `You booked “${title}”, ${shortDay(meeting.date)} at ${meeting.start}` });
    const accepts = guests[0] ?? staff.find((s) => s !== organiser);
    if (accepts) {
      void inboxService.post({ at: new Date(Date.now() + ACCEPTS_AFTER_MS).toISOString(), href, icon: "joined", key: `work:meeting:${meeting.id}:accepted`, module: "work", text: `accepted “${title}”`, who: accepts });
    }
    return meeting;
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
  async deleteNote(id) {
    await latency();
    const note = notes.read().find((n) => n.id === id);
    if (!note) return;
    notes.update((all) => all.filter((n) => n.id !== id));
    for (const name of mentionsIn(note.body)) void inboxService.withdraw(`work:note:${id}:${name}`);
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
      doc,
      editedAt: editedLabel(doc.edited),
      me,
      viewers,
      ...(prev && { prev: { id: prev.id, title: prev.title } }),
      ...(next && { next: { id: next.id, title: next.title } }),
    };
  },
  async docs() {
    await latency();
    return { locations: LOCATIONS, rows: liveDocs().map(rowOfDoc), staff: STAFF, state: docsState.read(), today: TODAY };
  },
  async files() {
    await latency();
    let list = files.read();
    if (!list) {
      list = await seedFiles();
      files.write(list);
    }
    return { files: list, locations: LOCATIONS, me: you() };
  },
  async hrefOf(record) {
    if (record.kind !== "booking") return recordHref(record);
    const list = await bookingsService.list();
    return recordHref(record, list.bookings.find((b) => b.id === record.id)?.start.slice(0, 7));
  },
  async meetingSetup(record) {
    await latency();
    const stored = meetings.read();
    const contacts = record ? await contactsOf(record) : [];
    const people: MeetingPerson[] = [
      ...STAFF.map((name) => ({ busy: [...busyFor(name, stored), ...awayBusy(name)], group: "staff" as const, id: `s:${name}`, name, role: ROLES[name] })),
      ...contacts.map((c) => ({ busy: busyFor(c.name, stored), group: "contact" as const, id: `ct:${c.id}`, name: c.name, ...(c.role && { role: c.role }) })),
    ];
    return { dayEnd: clock(CLOSES), dayStart: clock(OPENS), me: `s:${you()}`, people, record, rooms: await roomsWithBusy(), today: TODAY };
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
  async rememberDocs(state) {
    docsState.write(state);
  },
  async restoreDocs(ids) {
    await latency();
    const set = new Set(ids);
    docs.update((all) => all.map((d) => (set.has(d.id) ? { ...d, deleted: false } : d)));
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
  async setNotePrefs(prefs) {
    const filters: NotesHubFilters | undefined = prefs.filters && { authors: prefs.filters.authors.filter((a) => STAFF.includes(a)), kinds: prefs.filters.kinds.filter((k) => NOTE_KIND_IDS.has(k)), records: prefs.filters.records };
    notePrefs.update((p) => ({ ...p, ...prefs, ...(filters && { filters }) }));
  },
  async setTaskPrefs(prefs) {
    if (prefs.layout && !LAYOUTS.has(prefs.layout)) return;
    if (prefs.group && !GROUPS.has(prefs.group)) return;
    taskPrefs.update((p) => ({ ...p, ...prefs }));
  },
  async tasks() {
    await latency();
    const { items, records } = await relink(tasks.read());
    return { prefs: taskPrefs.read(), records, staff: STAFF, tasks: items, today: TODAY, you: you() };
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
  async week(start) {
    await latency();
    const thisMonday = monday(TODAY);
    const first = isDate(start) ? monday(start) : thisMonday;
    const dates = Array.from({ length: 5 }, (_, i) => addDays(first, i));
    const last = dates[4] ?? first;
    const list = meetings
      .read()
      .filter((m) => m.date >= first && m.date <= last)
      .toSorted((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`));
    const now = new Date();
    const events: WeekEvent[] = list.map((m) => ({ day: dates.indexOf(m.date), end: toMinutes(m.end), id: m.id, kind: KIND_OF[m.kind], people: m.staff, start: toMinutes(m.start), title: m.title }));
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


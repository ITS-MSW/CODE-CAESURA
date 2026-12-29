import type { DataViewState } from "@/components/blocks/data-view";
import type { MeetingKind, MeetingRecord, MeetingWizardProps, NewMeeting } from "@/components/blocks/meeting-wizard";
import type { DocComment, DocStatus, DocVersion } from "@/components/screens/doc-editor";
import type { MediaFile, MediaPlace, MediaSort, MediaView } from "@/components/screens/media-library";
import type { HubNote, NotesHubFilters, NotesHubTab, NotesHubView } from "@/components/screens/notes-hub";
import type { TimelineProject, TimelineTask, TimelineZoom } from "@/components/screens/project-timeline";
import type { BoardTask, TaskBoardGroup, TaskBoardLayout, TaskBoardScope, TaskRecord } from "@/components/screens/task-board";
import type { TeamWeekProps, WeekEventKind } from "@/components/screens/team-week";

export type { DocStatus, MediaFile, MeetingKind, MeetingRecord, NewMeeting, WeekEventKind };

/**
 * A client, lead, contract or booking that work can be about. Tasks,
 * notes and meetings all link to the same records, read from the
 * modules that own them.
 */
export type WorkRecord = TaskRecord;

/** How the task board was left. */
export interface TaskPrefs {
  layout: TaskBoardLayout;
  group: TaskBoardGroup;
  scope: TaskBoardScope;
}

export interface TasksData {
  tasks: BoardTask[];
  staff: string[];
  you: string;
  today: string;
  records: WorkRecord[];
  prefs: TaskPrefs;
}

/** How the timeline was left. */
export interface TimelinePrefs {
  zoom: TimelineZoom;
  /** Folded projects' ids. */
  collapsed: string[];
}

/** The building work on one timeline: projects, their tasks and who can own them. */
export interface TimelineData {
  projects: TimelineProject[];
  tasks: TimelineTask[];
  people: string[];
  today: string;
  prefs: TimelinePrefs;
}

/** How the notes were left. */
export interface NotePrefs {
  view: NotesHubView;
  tab: NotesHubTab;
  filters: NotesHubFilters;
}

export interface NotesData {
  notes: HubNote[];
  staff: string[];
  you: string;
  /** ISO date and time, minutes only. */
  now: string;
  records: WorkRecord[];
  prefs: NotePrefs;
}

/** A meeting as stored: what the wizard reported, the names behind its ids, and who booked it. */
export interface Meeting extends NewMeeting {
  id: string;
  /** Staff names among the attendees, the organiser first. */
  staff: string[];
  /** Contact names among the attendees. */
  guests: string[];
  /** The room's name and location, when it's in a room. */
  room: string | null;
  by: string;
  /** ISO time it was booked. */
  created: string;
  /** How the week draws it, once someone picked a kind there; otherwise it follows `kind`. */
  shown?: WeekEventKind;
  /** Deleted from the week, kept so an undo can bring it back. */
  deleted?: boolean;
}

/** A meeting drawn on the week itself: a time, a title and the staff in it, no room or guests yet. */
export interface WeekMeeting {
  id: string;
  /** YYYY-MM-DD. */
  date: string;
  /** "HH:mm". */
  start: string;
  end: string;
  title: string;
  shown: WeekEventKind;
  staff: string[];
}

/** What the week can change on a stored meeting. */
export type MeetingPatch = Partial<Pick<Meeting, "date" | "start" | "end" | "title" | "shown" | "staff">>;

/** A whole day someone on the team is away. */
export interface AwayDay {
  person: string;
  /** YYYY-MM-DD. */
  date: string;
  note: string;
}

/** One week of the team's meetings, Monday to Friday, ready for the Team Week screen. */
export interface WeekData {
  week: Omit<TeamWeekProps, "className">;
  /** The Monday, YYYY-MM-DD. */
  monday: string;
  /** This week's Monday, for coming back. */
  thisMonday: string;
  /** Stored meetings in the week, by the Team Week event ids they show as. */
  meetings: Meeting[];
}

/** Everything the meeting wizard needs, for one record or none. */
export type MeetingSetup = Omit<MeetingWizardProps, "open" | "onOpenChange" | "onCreate" | "onDiscard" | "className" | "initialValues">;

/** A reply as stored: `posted` (ISO) gives it its "2h" when read. */
export type DocReply = DocComment["replies"][number] & { posted?: string };

/** A comment thread as stored. Seeded ones carry their "3d" as written; new ones carry `posted`. */
export interface DocThread extends Omit<DocComment, "replies"> {
  replies: DocReply[];
  posted?: string;
}

/** A saved version as stored: `saved` (ISO) says when it was last written, `restored` that it came from another. */
export interface DocSnapshot extends DocVersion {
  saved?: string;
  restored?: boolean;
}

/** A written document, the kind the doc editor opens. */
export interface WorkDoc {
  id: string;
  title: string;
  location: string;
  folder: string;
  status: DocStatus;
  owner: string;
  /** ISO time. */
  edited: string;
  editedBy: string;
  /** HTML; comments are `<span data-comment="id">` ranges. */
  content: string;
  comments: DocThread[];
  /** Newest first; the first is the current one. */
  versions: DocSnapshot[];
  access: { name: string; role: string }[];
  /** Whether anyone at the company can open it by link. Left out is on. */
  linkShared?: boolean;
  /** Starred in the media library. */
  starred?: boolean;
  /** Words a search should find besides the title, like the record it's about. */
  tags: string[];
  deleted?: boolean;
}

/** A row in the documents list. */
export interface DocRow {
  id: string;
  title: string;
  location: string;
  folder: string;
  status: DocStatus;
  owner: string;
  edited: string;
  editedBy: string;
  comments: number;
  words: number;
  tags: string[];
}

export interface DocsData {
  rows: DocRow[];
  locations: string[];
  staff: string[];
  today: string;
  state: Partial<DataViewState> | null;
}

/** One document open in the editor. */
export interface DocDetail {
  doc: WorkDoc;
  /** The signed-in person. */
  me: string;
  /** "4 min ago". */
  editedAt: string;
  /** Teammates with it open, for the demo. */
  viewers: string[];
  prev?: { id: string; title: string };
  next?: { id: string; title: string };
}

/** What can change on a written document from its editor. */
export interface DocChange {
  content?: string;
  title?: string;
  status?: DocStatus;
  access?: WorkDoc["access"];
  linkShared?: boolean;
  /** The content comes from a restored version, so it starts a version of its own. */
  restored?: boolean;
}

/** A file as stored; `trashed` ones sit in the media library's Trash. */
export type StoredFile = MediaFile & { trashed?: boolean };

/** How the media library was left. */
export interface FilePrefs {
  folder: MediaPlace;
  sort: MediaSort;
  view: MediaView;
}

export interface FilesData {
  /** Uploaded and seeded files, and every written document as a `doc:<id>` file. */
  files: StoredFile[];
  locations: string[];
  me: string;
  prefs: FilePrefs;
}

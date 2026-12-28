import type { DataViewState } from "@/components/blocks/data-view";
import type { MeetingKind, MeetingRecord, MeetingWizardProps, NewMeeting } from "@/components/blocks/meeting-wizard";
import type { DocComment, DocStatus, DocVersion } from "@/components/screens/doc-editor";
import type { MediaFile } from "@/components/screens/media-library";
import type { HubNote, NotesHubFilters, NotesHubTab, NotesHubView } from "@/components/screens/notes-hub";
import type { BoardTask, TaskBoardGroup, TaskBoardLayout, TaskBoardScope, TaskRecord } from "@/components/screens/task-board";
import type { TeamWeekProps } from "@/components/screens/team-week";

export type { DocStatus, MediaFile, MeetingKind, MeetingRecord, NewMeeting };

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
}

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
  comments: DocComment[];
  versions: DocVersion[];
  access: { name: string; role: string }[];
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

export interface FilesData {
  files: MediaFile[];
  locations: string[];
  me: string;
}

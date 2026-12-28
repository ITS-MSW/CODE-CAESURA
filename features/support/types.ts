import type { HelpArticle, HelpCenterProps, HelpFilter } from "@/components/screens/help-center";
import type { Issue, IssueComment, IssueFilters, IssueGroupBy, IssueTrackerProps } from "@/components/screens/issue-tracker";
import type { InboxEntry, InboxFolder, InboxMessage, InboxTopic, MemberInboxProps } from "@/components/screens/member-inbox";
import type { ChatChannel, ChatMessage, ChatReply, TeamChatProps } from "@/components/screens/team-chat";

export type { HelpArticle, HelpFilter, Issue, IssueComment, IssueFilters, IssueGroupBy, InboxEntry, InboxFolder, InboxMessage, InboxTopic, ChatChannel, ChatMessage, ChatReply };

// Requests

/** An entry as kept: its time as an ISO stamp, shown as words on every read. */
export type StoredEntry = Omit<InboxEntry, "at"> & { sentAt: string };

/**
 * A member request as kept. Times are ISO stamps, so "Yesterday" and how
 * long they've waited stay true; `member` is read from clients each time.
 */
export interface StoredRequest {
  id: string;
  from: string;
  company: string;
  location: string;
  subject: string;
  body: string;
  topic: InboxTopic;
  /** When the newest message from the member came in. */
  arrivedAt: string;
  /** Since when the member has waited; a reply starts it again. */
  waitingSince: string;
  earlier: StoredEntry[];
  followUps: StoredEntry[];
  folder: InboxFolder;
  /** When a snoozed request comes back to the inbox. */
  wakesAt?: string;
  assignee?: string;
  starred?: boolean;
}

export interface RequestsData extends Omit<MemberInboxProps, "className" | "initialFolder" | "initialMessageId" | `on${Capitalize<string>}`> {
  folder: InboxFolder;
}

// Issues

/** An issue as kept: when it opened, so its age grows, and comment times as stamps. */
export type StoredIssue = Omit<Issue, "opened" | "comments"> & { openedAt: string; comments: (Omit<IssueComment, "at"> & { sentAt: string })[] };

export interface IssuePrefs {
  groupBy: IssueGroupBy;
  filters: IssueFilters;
}

export type IssuesData = Omit<IssueTrackerProps, "className" | "initialIssueId" | "initialGroupBy" | "initialFilters" | `on${Capitalize<string>}`> & { prefs: IssuePrefs };

// Chat

/** A message as kept: when it was sent, shown as a day and a clock time on every read. */
export type StoredChatReply = Omit<ChatReply, "at"> & { sentAt: string };
export type StoredChatMessage = Omit<ChatMessage, "at" | "day" | "replies"> & { sentAt: string; replies?: StoredChatReply[] };
export type StoredChannel = Omit<ChatChannel, "messages"> & { messages: StoredChatMessage[] };

export type ChatData = Omit<TeamChatProps, "className" | "initialChannelId" | "initialThreadId" | `on${Capitalize<string>}`>;

// Help center

export interface HelpPrefs {
  collection: string | null;
  filter: HelpFilter | null;
}

export type HelpData = Omit<HelpCenterProps, "className" | "initialArticleId" | "initialMode" | "initialCollection" | "initialFilter" | `on${Capitalize<string>}`> & { prefs: HelpPrefs };

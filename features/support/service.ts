import type { HelpArticle, HelpBlock } from "@/components/screens/help-center";
import type { Issue, IssueComment, IssuePatch, IssuePriority, IssueStatus } from "@/components/screens/issue-tracker";
import type { InboxEntry, InboxFolder, InboxMember, InboxMessage, InboxSnooze, InboxTopic } from "@/components/screens/member-inbox";
import type { ChatMessage, ChatReply } from "@/components/screens/team-chat";
import { authService } from "@/features/auth/service";
import { clientsService } from "@/features/clients/service";
import { leadsService } from "@/features/leads/service";
import { membersService } from "@/features/members/service";
import { inboxService, workspaceAt } from "@/features/shell/inbox-service";
import { createMockStore, latency } from "@/lib/mock/store";
import { articleHref, channelHref, clientHref, issueHref, leadHref, memberHref, requestHref } from "./links";
import { HELP, ISSUE_PREFIX, LATE_ISSUE, LATE_MENTION, LATE_REQUEST, LOCATIONS, ONLINE, REPLIES, seedChannels, seedIssues, seedRequests, STAFF, TODAY, YOU } from "./mock-seed";
import type {
  ChatData,
  HelpData,
  HelpFilter,
  HelpPrefs,
  IssuePrefs,
  IssuesData,
  RequestsData,
  StoredChannel,
  StoredChatMessage,
  StoredEntry,
  StoredIssue,
  StoredRequest,
} from "./types";

/** One support record ⌘K can find. */
export interface SupportRecord {
  key: string;
  kind: "request" | "issue" | "article";
  title: string;
  detail: string;
  href: string;
  keywords: string[];
}

/** What support needs from a backend. Swap `supportService` for a real one. */
export interface SupportService {
  // Requests
  /** Member requests in every folder, newest first, with who the member is from clients. Snoozed ones whose time came are back in the inbox. */
  requests(): Promise<RequestsData>;
  /** Keeps the folder for the next visit. */
  setRequestFolder(folder: InboxFolder): Promise<void>;
  /** Sends a reply. The request moves to Done through `moveRequest`, as the screen reports it. */
  reply(id: string, entry: InboxEntry): Promise<void>;
  /** Adds an internal note. */
  note(id: string, entry: InboxEntry): Promise<void>;
  /** Closes, reopens, snoozes or wakes a request. A snooze comes back on its own at its time. */
  moveRequest(id: string, folder: InboxFolder, until?: InboxSnooze): Promise<void>;
  /** Puts a request back exactly as the screen's undo restored it. */
  restoreRequest(message: InboxMessage): Promise<void>;
  star(id: string, starred: boolean): Promise<void>;
  /** Gives a request to someone on the team. Giving it to someone else goes in the inbox. */
  assign(id: string, assignee: string): Promise<void>;
  setTopic(id: string, topic: InboxTopic): Promise<void>;
  /** Where the sender's company opens: its client page, else its member page, else its lead. Null when it is none of them. */
  companyHref(company: string): Promise<string | null>;

  // Issues
  /** Building issues, ages as of now, with how the tracker was left. */
  issues(): Promise<IssuesData>;
  /** Adds an issue. An urgent one goes in the inbox. */
  createIssue(issue: Issue): Promise<void>;
  /** Changes one or many issues, all or none. Raising one to urgent goes in the inbox. */
  updateIssues(ids: string[], patch: IssuePatch): Promise<void>;
  commentIssue(id: string, comment: IssueComment): Promise<void>;
  deleteIssues(ids: string[]): Promise<void>;
  /** Puts issues back as they were and takes away the ones the undo removed. */
  undoIssues(restored: Issue[], removed: string[]): Promise<void>;
  /** Keeps the grouping or filters for the next visit. */
  setIssuePrefs(prefs: Partial<IssuePrefs>): Promise<void>;

  // Chat
  /** Every channel and direct message, with days and times as of now. */
  chat(): Promise<ChatData>;
  /** Clears a conversation's "New" line. */
  readChannel(id: string): Promise<void>;
  /** Posts a message. Teammates it mentions go in the inbox; a scripted answer follows where the demo has one. */
  send(channelId: string, message: ChatMessage): Promise<void>;
  edit(channelId: string, messageId: string, text: string): Promise<void>;
  deleteMessage(channelId: string, messageId: string): Promise<void>;
  /** Puts a deleted message back where it was, for undo. */
  restoreMessage(channelId: string, message: ChatMessage, index: number): Promise<void>;
  react(channelId: string, messageId: string, emoji: string, reacted: boolean): Promise<void>;
  pin(channelId: string, messageId: string, pinned: boolean): Promise<void>;
  /** Replies in a thread, and posts the copy to the channel when there is one. */
  replyInThread(channelId: string, messageId: string, reply: ChatReply, alsoSent?: ChatMessage): Promise<void>;

  // Help center
  /** Articles, collections and searches that found nothing. Scheduled articles whose day came are live. */
  help(): Promise<HelpData>;
  /** Saves an edit. Edits to a live article wait in `live` until published. */
  saveArticle(article: HelpArticle): Promise<void>;
  /** Puts an article, or its waiting edits, live. Says so in the inbox. */
  publishArticle(article: HelpArticle): Promise<void>;
  scheduleArticle(id: string, publishAt: string): Promise<void>;
  unpublishArticle(id: string): Promise<void>;
  /** Starts a draft; one from a failed search takes that search off the gaps. */
  createArticle(article: HelpArticle, fromSearch?: string): Promise<void>;
  resolveComment(id: string, index: number): Promise<void>;
  /** Puts an article back exactly as the screen's undo restored it. */
  restoreArticle(article: HelpArticle): Promise<void>;
  setHelpPrefs(prefs: Partial<HelpPrefs>): Promise<void>;

  /** Requests, issues and articles, for ⌘K. */
  index(): Promise<SupportRecord[]>;
}

// Stores

interface RequestsState {
  requests: StoredRequest[];
  folder: InboxFolder;
  /** Waits for its time, then joins the list. */
  late?: { at: string; request: StoredRequest };
}
interface IssuesState {
  issues: StoredIssue[];
  prefs: IssuePrefs;
  late?: { at: string; issue: StoredIssue };
}
interface ChatState {
  channels: StoredChannel[];
  late?: { at: string; channel: string; message: StoredChatMessage };
}
interface HelpState {
  articles: HelpArticle[];
  gaps: { term: string; count: number }[];
  prefs: HelpPrefs;
}

const MIN = 60_000;
const later = (minutes: number) => new Date(Date.now() + minutes * MIN).toISOString();
const now = () => new Date().toISOString();

const requestsStore = createMockStore<RequestsState>("support-requests", () => {
  const t = Date.now();
  const at = later(LATE_REQUEST.afterMinutes);
  const request: StoredRequest = { ...LATE_REQUEST.request, arrivedAt: at, earlier: [], folder: "open", followUps: [], waitingSince: at };
  void inboxService.post({ at, href: requestHref(request.id), key: `support:request:${request.id}`, module: "support", text: `asked: “${request.subject}”`, who: request.from, workspace: workspaceAt(request.location) ?? null });
  return { folder: "open", late: { at, request }, requests: seedRequests(t) };
});
const issuesStore = createMockStore<IssuesState>("support-issues", () => {
  const at = later(LATE_ISSUE.afterMinutes);
  const issue: StoredIssue = { ...LATE_ISSUE.issue, comments: [], openedAt: at };
  void inboxService.post({ at, href: issueHref(issue.id), icon: "failed", key: `support:urgent:${issue.id}`, module: "support", text: `${issue.key} opened by the leak sensor: ${issue.title}`, workspace: workspaceAt(issue.location) ?? null });
  return { issues: seedIssues(Date.now()), late: { at, issue }, prefs: { filters: { location: null, people: [], query: "" }, groupBy: "status" } };
});
const chatStore = createMockStore<ChatState>("support-chat", () => {
  const at = later(LATE_MENTION.afterMinutes);
  const { author, id, text } = LATE_MENTION.message;
  void inboxService.post({ at, href: channelHref(LATE_MENTION.channel), key: `support:mention:${id}`, mention: true, module: "support", text: "mentioned you in #building-ops", who: author, workspace: null });
  return { channels: seedChannels(Date.now()), late: { at, channel: LATE_MENTION.channel, message: { author, id, sentAt: at, text } } };
});
const helpStore = createMockStore<HelpState>("support-help", () => ({ articles: HELP.articles, gaps: HELP.gaps, prefs: { collection: null, filter: null } }));

/** Who is signed in, the way a backend would know the author of a change. */
const you = () => authService.current()?.user.name ?? YOU;
/** A name as it can sit in an inbox key. */
const slug = (name: string) => name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
const first = (name: string) => name.split(" ")[0] ?? name;
const clean = (text: string) => text.trim();
const MAX_TEXT = 10_000;
const MAX_TITLE = 200;
const TOPICS = new Set<InboxTopic>(["access", "billing", "space", "guests"]);
const FOLDERS = new Set<InboxFolder>(["open", "snoozed", "done"]);
const STATUSES = new Set<IssueStatus>(["backlog", "todo", "doing", "done"]);
const PRIORITIES = new Set<IssuePriority>([1, 2, 3, 4]);
const FILTERS = new Set<HelpFilter>(["published", "draft", "scheduled", "stale"]);

// Time in words

const pad = (n: number) => String(n).padStart(2, "0");
const localDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** Today on this device, never before the demo's day. */
const today = () => {
  const real = localDay(new Date());
  return real > TODAY ? real : TODAY;
};
const dayGap = (iso: string) => Math.round((Date.parse(`${localDay(new Date())}T00:00:00`) - Date.parse(`${localDay(new Date(iso))}T00:00:00`)) / 86_400_000);
const clockOf = (iso: string) => {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const monthDay = (iso: string) => new Date(iso).toLocaleDateString("en", { day: "numeric", month: "short" });
/** "10:52", "Yesterday", "Mon", "Dec 2". */
function whenWords(iso: string) {
  const gap = dayGap(iso);
  if (gap <= 0) return clockOf(iso);
  if (gap === 1) return "Yesterday";
  if (gap < 7) return new Date(iso).toLocaleDateString("en", { weekday: "short" });
  return monthDay(iso);
}
/** "Today", "Yesterday", "Monday", "Dec 2", for chat's day lines. */
function dayLine(iso: string) {
  const gap = dayGap(iso);
  if (gap <= 0) return "Today";
  if (gap === 1) return "Yesterday";
  if (gap < 7) return new Date(iso).toLocaleDateString("en", { weekday: "long" });
  return monthDay(iso);
}
/** "now", "12m", "3h", "2d", "3w". */
function age(iso: string) {
  const m = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / MIN));
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  if (m < 1440) return `${Math.floor(m / 60)}h`;
  if (m < 14 * 1440) return `${Math.floor(m / 1440)}d`;
  return `${Math.floor(m / (7 * 1440))}w`;
}
const minutesSince = (iso: string) => Math.max(0, Math.round((Date.now() - Date.parse(iso)) / MIN));

/** When a snooze ends: three hours on, tomorrow at 8, or next Monday at 8. */
function wakeAt(until: InboxSnooze | undefined) {
  const d = new Date();
  if (until === "In 3 hours" || !until) return new Date(d.getTime() + 3 * 60 * MIN).toISOString();
  d.setHours(8, 0, 0, 0);
  d.setDate(d.getDate() + (until === "Tomorrow" ? 1 : ((8 - d.getDay()) % 7 || 7)));
  return d.toISOString();
}

// Requests

/** Moves a late arrival in when its time came, and wakes snoozed requests whose time came. */
function settleRequests(): RequestsState {
  const state = requestsStore.read();
  const t = Date.now();
  const due = state.late && Date.parse(state.late.at) <= t;
  const woke = state.requests.some((r) => r.folder === "snoozed" && r.wakesAt && Date.parse(r.wakesAt) <= t);
  if (!due && !woke) return state;
  return requestsStore.update((s) => ({
    ...s,
    late: due ? undefined : s.late,
    requests: [...(due && s.late ? [s.late.request] : []), ...s.requests].map((r) => (r.folder === "snoozed" && r.wakesAt && Date.parse(r.wakesAt) <= t ? { ...r, folder: "open", wakesAt: undefined } : r)),
  }));
}

function changeRequest(id: string, change: (r: StoredRequest) => StoredRequest) {
  settleRequests();
  if (!requestsStore.read().requests.some((r) => r.id === id)) throw new Error("That request is no longer here.");
  requestsStore.update((s) => ({ ...s, requests: s.requests.map((r) => (r.id === id ? change(r) : r)) }));
}

const toEntry = (e: StoredEntry): InboxEntry => ({ at: whenWords(e.sentAt), id: e.id, kind: e.kind, text: e.text, who: e.who });
const fromEntry = (e: InboxEntry): StoredEntry => ({ id: e.id, kind: e.kind, sentAt: now(), text: e.text, who: e.who });
function checkEntry(entry: InboxEntry) {
  const text = clean(entry.text);
  if (!text) throw new Error("Write something first.");
  if (text.length > MAX_TEXT) throw new Error("That message is too long.");
  return { ...fromEntry(entry), text };
}

const money = new Intl.NumberFormat("en", { currency: "EUR", maximumFractionDigits: 0, style: "currency" });
const monthYear = (ym: string) => new Date(`${ym.slice(0, 7)}-01T12:00:00Z`).toLocaleDateString("en", { month: "short", timeZone: "UTC", year: "numeric" });

/** Who each company is, as clients and members have it now. */
async function membersByCompany(): Promise<Map<string, InboxMember>> {
  const [clients, members] = await Promise.all([clientsService.list(), membersService.list()]);
  const since = new Map(members.members.map((m) => [m.name, m.since]));
  return new Map(
    clients.rows
      .filter((c) => !c.archived)
      .map((c) => [
        c.name,
        {
          contact: c.contact?.name ?? "",
          owes: c.outstanding > 0 ? money.format(c.outstanding) : undefined,
          plan: c.plan,
          seats: c.seats.total,
          since: since.get(c.name) ? monthYear(since.get(c.name) as string) : "",
        },
      ]),
  );
}

function toMessage(r: StoredRequest, member: InboxMember | undefined): InboxMessage {
  return {
    assignee: r.assignee,
    at: whenWords(r.arrivedAt),
    body: r.body,
    company: r.company,
    earlier: r.earlier.map(toEntry),
    folder: r.folder,
    followUps: r.followUps.map(toEntry),
    from: r.from,
    id: r.id,
    location: r.location,
    member,
    starred: r.starred,
    subject: r.subject,
    topic: r.topic,
    waiting: r.folder === "done" ? 0 : minutesSince(r.waitingSince),
  };
}

// Issues

function settleIssues(): IssuesState {
  const state = issuesStore.read();
  if (!state.late || Date.parse(state.late.at) > Date.now()) return state;
  return issuesStore.update((s) => {
    if (!s.late) return s;
    // A key taken since by an issue added here moves the arrival to the next free number.
    const taken = new Set(s.issues.map((i) => i.key));
    const next = Math.max(0, ...s.issues.map((i) => Number(i.key.split("-")[1]) || 0)) + 1;
    const issue = taken.has(s.late.issue.key) ? { ...s.late.issue, key: `${ISSUE_PREFIX}-${next}` } : s.late.issue;
    return { ...s, issues: [issue, ...s.issues], late: undefined };
  });
}

const toIssue = (i: StoredIssue): Issue => ({
  assignee: i.assignee,
  comments: i.comments.map((c) => ({ at: age(c.sentAt), id: c.id, text: c.text, who: c.who })),
  description: i.description,
  id: i.id,
  key: i.key,
  location: i.location,
  opened: age(i.openedAt),
  priority: i.priority,
  status: i.status,
  title: i.title,
});
/** An issue from the screen as kept: its age kept as it was, comments as stamps. */
function fromIssue(issue: Issue, was?: StoredIssue): StoredIssue {
  const { opened, comments = [], ...rest } = issue;
  void opened;
  const kept = new Map((was?.comments ?? []).map((c) => [c.id, c]));
  return { ...rest, comments: comments.map((c) => kept.get(c.id) ?? { id: c.id, sentAt: now(), text: c.text, who: c.who }), openedAt: was?.openedAt ?? now() };
}

function checkIssuePatch(patch: IssuePatch): IssuePatch {
  const out = { ...patch };
  if (patch.title !== undefined) {
    out.title = clean(patch.title);
    if (!out.title) throw new Error("Give the issue a title.");
    if (out.title.length > MAX_TITLE) throw new Error(`Keep the title under ${MAX_TITLE} characters.`);
  }
  if (patch.status !== undefined && !STATUSES.has(patch.status)) throw new Error("Pick a status.");
  if (patch.priority !== undefined && !PRIORITIES.has(patch.priority)) throw new Error("Pick a priority.");
  if (patch.assignee !== undefined && !STAFF.includes(patch.assignee)) throw new Error("Pick someone from the team.");
  if (patch.location !== undefined && !LOCATIONS.includes(patch.location)) throw new Error("Pick a location.");
  if (patch.description !== undefined && patch.description.length > MAX_TEXT) throw new Error("That description is too long.");
  return out;
}

/** An urgent issue is worth finding again, so it goes in the inbox, read since you did it. */
function postUrgent(issue: Pick<StoredIssue, "id" | "key" | "title" | "location">) {
  void inboxService.post({ href: issueHref(issue.id), icon: "failed", key: `support:urgent:${issue.id}`, module: "support", read: true, text: `You marked ${issue.key} urgent: ${issue.title}`, workspace: workspaceAt(issue.location) ?? null });
}

// Chat

function settleChat(): ChatState {
  const state = chatStore.read();
  if (!state.late || Date.parse(state.late.at) > Date.now()) return state;
  return chatStore.update((s) => {
    if (!s.late) return s;
    const late = s.late;
    return {
      channels: s.channels.map((c) => (c.id === late.channel ? { ...c, messages: [...c.messages, late.message], unreadFrom: c.unreadFrom ?? c.messages.length } : c)),
      late: undefined,
    };
  });
}

const toChat = (m: StoredChatMessage): ChatMessage => ({
  at: clockOf(m.sentAt),
  author: m.author,
  day: dayLine(m.sentAt),
  edited: m.edited,
  id: m.id,
  pinned: m.pinned,
  reactions: m.reactions,
  replies: m.replies?.map((r) => ({ at: clockOf(r.sentAt), author: r.author, id: r.id, text: r.text })),
  text: m.text,
});
function fromChat(m: ChatMessage, was?: StoredChatMessage): StoredChatMessage {
  const replies = new Map((was?.replies ?? []).map((r) => [r.id, r]));
  return {
    author: m.author,
    edited: m.edited,
    id: m.id,
    pinned: m.pinned,
    reactions: m.reactions,
    replies: m.replies?.map((r) => replies.get(r.id) ?? { author: r.author, id: r.id, sentAt: now(), text: r.text }),
    sentAt: was?.sentAt ?? now(),
    text: m.text,
  };
}
function changeChannel(id: string, change: (c: StoredChannel) => StoredChannel) {
  settleChat();
  if (!chatStore.read().channels.some((c) => c.id === id)) throw new Error("That conversation is gone.");
  chatStore.update((s) => ({ ...s, channels: s.channels.map((c) => (c.id === id ? change(c) : c)) }));
}
const changeMessage = (channelId: string, messageId: string, change: (m: StoredChatMessage) => StoredChatMessage) =>
  changeChannel(channelId, (c) => {
    if (!c.messages.some((m) => m.id === messageId)) throw new Error("That message was deleted.");
    return { ...c, messages: c.messages.map((m) => (m.id === messageId ? change(m) : m)) };
  });
function checkText(text: string) {
  const t = clean(text);
  if (!t) throw new Error("Write something first.");
  if (t.length > MAX_TEXT) throw new Error("That message is too long.");
  return t;
}
/** Teammates a message names with @ and their first name, never you. */
const mentioned = (text: string) => STAFF.filter((s) => s !== you() && new RegExp(`@${first(s)}\\b`, "i").test(text));
function postMentions(channel: StoredChannel, messageId: string, text: string, thread?: string) {
  const where = channel.kind === "dm" ? channel.name : `#${channel.name}`;
  for (const name of mentioned(text)) {
    void inboxService.post({ href: channelHref(channel.id, thread), key: `support:mention:${messageId}:${slug(name)}`, module: "support", read: true, text: `You mentioned ${name} in ${where}`, workspace: null });
  }
}

// Help center

function settleHelp(): HelpState {
  const state = helpStore.read();
  const day = today();
  const due = state.articles.filter((a) => a.status === "scheduled" && a.publishAt && a.publishAt <= day);
  if (!due.length) return state;
  for (const a of due) void inboxService.post({ href: articleHref(a.id), key: `support:article:${a.id}`, module: "support", text: `“${a.title}” went live`, workspace: null });
  return helpStore.update((s) => ({ ...s, articles: s.articles.map((a) => (due.some((d) => d.id === a.id) ? { ...a, live: undefined, publishAt: undefined, status: "published", updated: a.publishAt ?? day } : a)) }));
}
function changeArticle(id: string, change: (a: HelpArticle) => HelpArticle) {
  settleHelp();
  if (!helpStore.read().articles.some((a) => a.id === id)) throw new Error("That article is gone.");
  helpStore.update((s) => ({ ...s, articles: s.articles.map((a) => (a.id === id ? change(a) : a)) }));
}
const sizeOf = (blocks: HelpBlock[]) => JSON.stringify(blocks).length;
function checkArticle(article: HelpArticle): HelpArticle {
  if (article.title.length > MAX_TITLE) throw new Error(`Keep the title under ${MAX_TITLE} characters.`);
  if (sizeOf(article.blocks) > 50_000) throw new Error("That article is too long.");
  if (!HELP.collections.some((c) => c.id === article.collection)) throw new Error("Pick a collection.");
  return article;
}
const isDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(`${d}T00:00:00Z`));

const FOLDER_WORD: Record<InboxFolder, string> = { done: "Done", open: "Open", snoozed: "Snoozed" };
const STATUS_WORD: Record<IssueStatus, string> = { backlog: "Backlog", doing: "In progress", done: "Done", todo: "To do" };
const ARTICLE_WORD: Record<HelpArticle["status"], string> = { draft: "Draft", published: "Live", scheduled: "Scheduled" };

export const supportService: SupportService = {
  // Requests

  async requests() {
    await latency();
    const state = settleRequests();
    const members = await membersByCompany();
    return {
      folder: state.folder,
      me: you(),
      messages: state.requests.toSorted((a, b) => b.arrivedAt.localeCompare(a.arrivedAt)).map((r) => toMessage(r, members.get(r.company))),
      replies: REPLIES,
      team: STAFF,
    };
  },
  async setRequestFolder(folder) {
    if (!FOLDERS.has(folder)) return;
    requestsStore.update((s) => ({ ...s, folder }));
  },
  async reply(id, entry) {
    await latency();
    const e = checkEntry(entry);
    changeRequest(id, (r) => ({ ...r, followUps: [...r.followUps, e], waitingSince: e.sentAt }));
  },
  async note(id, entry) {
    await latency();
    const e = checkEntry(entry);
    changeRequest(id, (r) => ({ ...r, followUps: [...r.followUps, e] }));
  },
  async moveRequest(id, folder, until) {
    await latency();
    if (!FOLDERS.has(folder)) throw new Error("Pick a folder.");
    changeRequest(id, (r) => ({ ...r, folder, wakesAt: folder === "snoozed" ? wakeAt(until) : undefined }));
  },
  async restoreRequest(message) {
    await latency();
    changeRequest(message.id, (r) => {
      const kept = new Map([...r.earlier, ...r.followUps].map((e) => [e.id, e]));
      const back = (list: InboxEntry[] | undefined) => (list ?? []).map((e) => kept.get(e.id) ?? fromEntry(e));
      const folder = message.folder ?? "open";
      return {
        ...r,
        assignee: message.assignee,
        earlier: back(message.earlier),
        folder,
        followUps: back(message.followUps),
        starred: message.starred,
        topic: message.topic,
        // A reply taken back leaves the member waiting from where they were.
        waitingSince: message.waiting > 0 ? new Date(Date.now() - message.waiting * MIN).toISOString() : r.waitingSince,
        wakesAt: folder === "snoozed" ? (r.wakesAt ?? wakeAt(undefined)) : undefined,
      };
    });
  },
  async star(id, starred) {
    changeRequest(id, (r) => ({ ...r, starred }));
  },
  async assign(id, assignee) {
    await latency();
    if (!STAFF.includes(assignee)) throw new Error("Pick someone from the team.");
    let request: StoredRequest | undefined;
    changeRequest(id, (r) => (request = { ...r, assignee }));
    if (request && assignee !== you()) {
      void inboxService.post({ href: requestHref(id), icon: "sent", key: `support:assigned:${id}`, module: "support", read: true, text: `You gave ${assignee} “${request.subject}”`, workspace: workspaceAt(request.location) ?? null });
    } else void inboxService.withdraw(`support:assigned:${id}`);
  },
  async setTopic(id, topic) {
    if (!TOPICS.has(topic)) throw new Error("Pick a topic.");
    changeRequest(id, (r) => ({ ...r, topic }));
  },
  async companyHref(company) {
    const [clients, members, leads] = await Promise.all([clientsService.list(), membersService.list(), leadsService.list()]);
    const client = clients.rows.find((c) => c.name === company && !c.archived);
    if (client) return clientHref(client.id);
    const member = members.members.find((m) => m.name === company);
    if (member) return memberHref(member.id);
    const lead = leads.rows.find((l) => l.name === company);
    return lead ? leadHref(lead.id) : null;
  },

  // Issues

  async issues() {
    await latency();
    const state = settleIssues();
    return { issues: state.issues.map(toIssue), me: you(), people: STAFF, prefix: ISSUE_PREFIX, prefs: state.prefs, project: "Building operations" };
  },
  async createIssue(issue) {
    await latency();
    settleIssues();
    const title = clean(issue.title);
    if (!title) throw new Error("Give the issue a title.");
    if (issuesStore.read().issues.some((i) => i.id === issue.id || i.key === issue.key)) throw new Error(`${issue.key} is already taken. Reload to see it.`);
    const patch = checkIssuePatch({ assignee: issue.assignee, location: issue.location, priority: issue.priority, status: issue.status, title });
    const stored = fromIssue({ ...issue, ...patch });
    issuesStore.update((s) => ({ ...s, issues: [stored, ...s.issues] }));
    if (stored.priority === 1) postUrgent(stored);
  },
  async updateIssues(ids, patch) {
    await latency();
    settleIssues();
    const fields = checkIssuePatch(patch);
    const picked = issuesStore.read().issues.filter((i) => ids.includes(i.id));
    if (picked.length !== new Set(ids).size) throw new Error("One of those issues was deleted.");
    issuesStore.update((s) => ({ ...s, issues: s.issues.map((i) => (ids.includes(i.id) ? { ...i, ...fields } : i)) }));
    if (fields.priority === 1) for (const i of picked.filter((p) => p.priority !== 1)) postUrgent({ ...i, ...fields });
    if (fields.priority !== undefined && fields.priority !== 1) for (const i of picked) void inboxService.withdraw(`support:urgent:${i.id}`);
  },
  async commentIssue(id, comment) {
    await latency();
    const text = checkText(comment.text);
    settleIssues();
    if (!issuesStore.read().issues.some((i) => i.id === id)) throw new Error("That issue was deleted.");
    issuesStore.update((s) => ({ ...s, issues: s.issues.map((i) => (i.id === id ? { ...i, comments: [...i.comments, { id: comment.id, sentAt: now(), text, who: comment.who }] } : i)) }));
  },
  async deleteIssues(ids) {
    await latency();
    issuesStore.update((s) => ({ ...s, issues: s.issues.filter((i) => !ids.includes(i.id)) }));
  },
  async undoIssues(restored, removed) {
    await latency();
    issuesStore.update((s) => {
      const was = new Map(s.issues.map((i) => [i.id, i]));
      const back = new Map(restored.map((i) => [i.id, fromIssue(i, was.get(i.id))]));
      const kept = s.issues.filter((i) => !removed.includes(i.id)).map((i) => back.get(i.id) ?? i);
      const returning = [...back.values()].filter((i) => !was.has(i.id));
      return { ...s, issues: [...returning, ...kept] };
    });
    for (const id of removed) void inboxService.withdraw(`support:urgent:${id}`);
  },
  async setIssuePrefs(prefs) {
    issuesStore.update((s) => ({ ...s, prefs: { ...s.prefs, ...prefs, filters: { ...s.prefs.filters, ...prefs.filters } } }));
  },

  // Chat

  async chat() {
    await latency();
    const state = settleChat();
    return {
      channels: state.channels.map((c) => ({ ...c, messages: c.messages.map(toChat) })),
      me: you(),
      online: ONLINE,
      team: STAFF,
    };
  },
  async readChannel(id) {
    changeChannel(id, ({ unreadFrom, ...c }) => {
      void unreadFrom;
      return c;
    });
  },
  async send(channelId, message) {
    await latency();
    const text = checkText(message.text);
    const stored = { ...fromChat(message), text };
    let answer: StoredChannel["answer"];
    let channel: StoredChannel | undefined;
    changeChannel(channelId, (c) => {
      answer = c.answer;
      channel = { ...c, answer: undefined, messages: [...c.messages, stored] };
      return channel;
    });
    if (channel) postMentions(channel, stored.id, text);
    // The demo's scripted answer lands as the screen shows it, a few seconds on.
    if (answer) {
      const reply = answer;
      changeChannel(channelId, (c) => ({ ...c, messages: [...c.messages, { author: reply.author, id: `${stored.id}-answer`, sentAt: new Date(Date.now() + 3_000).toISOString(), text: reply.text }] }));
    }
  },
  async edit(channelId, messageId, text) {
    await latency();
    const t = checkText(text);
    changeMessage(channelId, messageId, (m) => ({ ...m, edited: true, text: t }));
  },
  async deleteMessage(channelId, messageId) {
    await latency();
    changeChannel(channelId, (c) => ({ ...c, messages: c.messages.filter((m) => m.id !== messageId) }));
  },
  async restoreMessage(channelId, message, index) {
    await latency();
    changeChannel(channelId, (c) => {
      if (c.messages.some((m) => m.id === message.id)) return c;
      const messages = [...c.messages];
      messages.splice(Math.max(0, Math.min(index, messages.length)), 0, fromChat(message));
      return { ...c, messages };
    });
  },
  async react(channelId, messageId, emoji, reacted) {
    const me = you();
    changeMessage(channelId, messageId, (m) => {
      const who = (m.reactions?.[emoji] ?? []).filter((p) => p !== me);
      const reactions = { ...m.reactions, [emoji]: reacted ? [...who, me] : who };
      if (!reactions[emoji]?.length) delete reactions[emoji];
      return { ...m, reactions };
    });
  },
  async pin(channelId, messageId, pinned) {
    changeMessage(channelId, messageId, (m) => ({ ...m, pinned }));
  },
  async replyInThread(channelId, messageId, reply, alsoSent) {
    await latency();
    const text = checkText(reply.text);
    changeMessage(channelId, messageId, (m) => ({ ...m, replies: [...(m.replies ?? []), { author: reply.author, id: reply.id, sentAt: now(), text }] }));
    if (alsoSent) changeChannel(channelId, (c) => ({ ...c, messages: [...c.messages, { ...fromChat(alsoSent), text }] }));
    const channel = chatStore.read().channels.find((c) => c.id === channelId);
    if (channel) postMentions(channel, reply.id, text, messageId);
  },

  // Help center

  async help() {
    await latency();
    const state = settleHelp();
    return { articles: state.articles, collections: HELP.collections, gaps: state.gaps, prefs: state.prefs, today: today(), you: you() };
  },
  async saveArticle(article) {
    const a = checkArticle(article);
    changeArticle(a.id, () => ({ ...a, updated: today() }));
  },
  async publishArticle(article) {
    await latency();
    const a = checkArticle(article);
    changeArticle(a.id, () => ({ ...a, live: undefined, publishAt: undefined, status: "published", updated: today() }));
    void inboxService.post({ href: articleHref(a.id), key: `support:article:${a.id}`, module: "support", read: true, text: `You published “${a.title || "Untitled"}”`, workspace: null });
  },
  async scheduleArticle(id, publishAt) {
    await latency();
    if (!isDate(publishAt) || publishAt <= today()) throw new Error("Pick a day after today.");
    changeArticle(id, (a) => ({ ...a, publishAt, status: "scheduled" }));
  },
  async unpublishArticle(id) {
    await latency();
    changeArticle(id, (a) => ({ ...a, live: undefined, publishAt: undefined, status: "draft" }));
    void inboxService.withdraw(`support:article:${id}`);
  },
  async createArticle(article, fromSearch) {
    await latency();
    const a = checkArticle(article);
    helpStore.update((s) => ({
      ...s,
      articles: s.articles.some((x) => x.id === a.id) ? s.articles : [{ ...a, updated: today() }, ...s.articles],
      gaps: fromSearch ? s.gaps.filter((g) => g.term !== fromSearch) : s.gaps,
    }));
  },
  async resolveComment(id, index) {
    changeArticle(id, (a) => ({ ...a, comments: (a.comments ?? []).filter((_, i) => i !== index) }));
  },
  async restoreArticle(article) {
    await latency();
    const a = checkArticle(article);
    changeArticle(a.id, () => a);
    if (a.status !== "published") void inboxService.withdraw(`support:article:${a.id}`);
  },
  async setHelpPrefs(prefs) {
    const filter = prefs.filter;
    if (filter !== undefined && filter !== null && !FILTERS.has(filter)) return;
    helpStore.update((s) => ({ ...s, prefs: { ...s.prefs, ...prefs } }));
  },

  async index() {
    const requests = settleRequests().requests;
    const issues = settleIssues().issues;
    const articles = settleHelp().articles;
    const collection = new Map(HELP.collections.map((c) => [c.id, c.name]));
    return [
      ...requests.map((r) => ({
        detail: [r.company, FOLDER_WORD[r.folder], r.assignee].filter(Boolean).join(" · "),
        href: requestHref(r.id),
        key: `request:${r.id}`,
        keywords: [r.from, r.company, r.location, r.topic, r.assignee ?? "", "request", "member"],
        kind: "request" as const,
        title: r.subject,
      })),
      ...issues.map((i) => ({
        detail: [i.location, STATUS_WORD[i.status], i.assignee].join(" · "),
        href: issueHref(i.id),
        key: `issue:${i.id}`,
        keywords: [i.key, i.location, i.assignee, i.priority === 1 ? "urgent" : "", "issue", "building"],
        kind: "issue" as const,
        title: `${i.key} · ${i.title}`,
      })),
      ...articles.map((a) => ({
        detail: [collection.get(a.collection), ARTICLE_WORD[a.status]].filter(Boolean).join(" · "),
        href: articleHref(a.id),
        key: `article:${a.id}`,
        keywords: [...a.searches, a.status, "help", "article"],
        kind: "article" as const,
        title: a.title || "Untitled",
      })),
    ];
  },
};

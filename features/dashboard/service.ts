import type { OpsDashboardProps, OpsDay, OpsIssue, OpsLocation, OpsMetric, OpsRange } from "@/components/screens/ops-dashboard";
import { opsDashboard } from "@/demo/screens/ops-dashboard";
import { inboxService } from "@/features/shell/inbox-service";
import { createMockStore, latency } from "@/lib/mock/store";

/** What the screen is drawn from: its props without callbacks, initial view state and styling. */
export type DashboardData = Pick<OpsDashboardProps, "days" | "issues" | "locations" | "me">;

/** How a person last left the dashboard: the place ("all" or a location id), the range in days, the chart's metric and Compare. */
export interface DashboardView {
  place: string;
  range: OpsRange;
  metric: OpsMetric;
  compare: boolean;
}

export const DEFAULT_VIEW: DashboardView = { compare: false, metric: "checkIns", place: "all", range: 30 };
export const RANGES: readonly OpsRange[] = [7, 30, 90];
export const METRICS: readonly OpsMetric[] = ["occupancy", "checkIns", "bookings", "issues"];

/** What the dashboard needs from a backend. Swap `dashboardService` for a real one. */
export interface DashboardService {
  /**
   * Today's operations: the days up to today, who is inside right now and
   * the open issues. The workspace's own location comes first; `me` is
   * who takes an issue.
   */
  overview(options: { workspace: string; me: string }): Promise<DashboardData>;
  /** How this person last left the dashboard, by their email; the defaults for someone new. */
  view(person: string): Promise<DashboardView>;
  /** Keeps a change to how this person sees the dashboard, after checking it. */
  saveView(person: string, change: Partial<DashboardView>): Promise<DashboardView>;
  /** `who` takes an open issue, or nobody has it with `who` undefined. Taking it is noted in the inbox; letting go takes that back. */
  take(issueId: string, who: string | undefined): Promise<OpsIssue>;
  /** Closes an open issue, noted in the inbox. Resolved issues stay stored, out of the list and the counts. */
  resolve(issueId: string): Promise<OpsIssue>;
  /** Opens a resolved issue again, as undo does, and takes back its inbox note. */
  reopen(issueId: string): Promise<OpsIssue>;
}

const DAY = 86_400_000;
const HOUR = 3_600_000;

/** An issue as kept: when it was opened, so its age grows, and when it was resolved. */
type StoredIssue = Omit<OpsIssue, "age"> & { openedAt: string; resolvedAt?: string };

const ageMs = (age: string) => {
  const n = Number.parseInt(age, 10) || 0;
  return age.endsWith("d") ? n * DAY : age.endsWith("m") ? n * 60_000 : n * HOUR;
};
const ageOf = (iso: string, now: number) => {
  const ms = Math.max(0, now - Date.parse(iso));
  const hours = Math.round(ms / HOUR);
  if (hours < 1) return `${Math.max(1, Math.round(ms / 60_000))}m`;
  if (hours < 24) return `${hours}h`;
  return `${Math.round(ms / DAY)}d`;
};
const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const shift = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
// Two peaks, late morning and mid afternoon, over a quiet floor.
const shape = (h: number) => Math.exp(-((h - 11) ** 2) / 6) * 0.9 + Math.exp(-((h - 15) ** 2) / 5) * 0.8 + 0.08;

const store = createMockStore<{ issues: StoredIssue[] }>("dashboard", () => {
  const now = Date.now();
  return { issues: opsDashboard.issues.map(({ age, ...issue }) => ({ ...issue, openedAt: new Date(now - ageMs(age)).toISOString() })) };
});
/** Each person's view, by lowercased email. */
const views = createMockStore<Record<string, DashboardView>>("dashboard:views", () => ({}));

const personKey = (person: string) => {
  const key = person.trim().toLowerCase();
  if (!key) throw new Error("Sign in to keep your view.");
  return key;
};
const isPlace = (place: unknown): place is string => place === "all" || opsDashboard.locations.some((l) => l.id === place);
/** A stored view read field by field, so anything kept in an older shape falls back to the default for that field. */
function viewOf(saved: Partial<DashboardView> | undefined): DashboardView {
  return {
    compare: typeof saved?.compare === "boolean" ? saved.compare : DEFAULT_VIEW.compare,
    metric: METRICS.includes(saved?.metric as OpsMetric) ? (saved?.metric as OpsMetric) : DEFAULT_VIEW.metric,
    place: isPlace(saved?.place) ? saved.place : DEFAULT_VIEW.place,
    range: RANGES.includes(saved?.range as OpsRange) ? (saved?.range as OpsRange) : DEFAULT_VIEW.range,
  };
}

/** An issue as the screen takes it: its age now instead of when it opened. */
function shownIssue(stored: StoredIssue, now: number): OpsIssue {
  const { openedAt, resolvedAt: _, ...issue } = stored;
  return { ...issue, age: ageOf(openedAt, now) };
}

function readIssues() {
  // Anything kept in an older shape starts again from the demo.
  if (!Array.isArray(store.read().issues)) store.reset();
  return store.read().issues;
}
function findIssue(id: string) {
  const issue = readIssues().find((i) => i.id === id);
  if (!issue) throw new Error(`${id} is no longer here.`);
  return issue;
}
function changeIssue(id: string, change: (issue: StoredIssue) => StoredIssue): OpsIssue {
  const next = change(findIssue(id));
  store.update((s) => ({ ...s, issues: s.issues.map((i) => (i.id === id ? next : i)) }));
  return shownIssue(next, Date.now());
}
/** A title read mid-sentence: "Heating off" becomes "heating off", "HVAC down" stays. */
const sentenceCase = (title: string) => (/^[A-Z][a-z]/.test(title) ? title.charAt(0).toLowerCase() + title.slice(1) : title);
/** Opens the dashboard at the issue's location, in the workspace there. */
const notePost = (issue: StoredIssue, what: "took" | "resolved") =>
  inboxService.post({
    href: `/dashboard?place=${encodeURIComponent(issue.location)}`,
    key: `dashboard:${what === "took" ? "taken" : "resolved"}:${issue.id}`,
    module: "dashboard",
    read: true,
    text: `You ${what} ${issue.id}, ${sentenceCase(issue.title)}`,
    workspace: opsDashboard.locations.some((l) => l.id === issue.location) ? issue.location : undefined,
  });

/**
 * The demo's days moved so the last one is today, in whole weeks so the
 * working-week rhythm keeps its weekdays; the days a whole week can't
 * reach repeat the week before them.
 */
function daysToToday(days: OpsDay[], now: Date): OpsDay[] {
  const last = days.at(-1)?.date;
  if (!last) return days;
  const gap = Math.round((midnight(now) - midnight(last)) / DAY);
  const weeks = Math.floor(gap / 7);
  const rest = gap - weeks * 7;
  const list = days.map((d) => ({ ...d, date: shift(d.date, weeks * 7) }));
  for (let i = 0; i < rest; i++) {
    const weekBefore = list[list.length - 7];
    if (weekBefore) list.push({ ...weekBefore, date: shift(weekBefore.date, 7) });
  }
  return list.slice(rest);
}

/** How full a place is at this hour: 0 at night, 1 at the late-morning peak, a quarter of that at weekends. */
function fullNow(now: Date) {
  const hour = now.getHours() + now.getMinutes() / 60;
  if (hour < 7 || hour >= 22) return 0;
  const weekend = now.getDay() === 0 || now.getDay() === 6;
  return Math.min(1, shape(hour) / shape(11)) * (weekend ? 0.25 : 1);
}

export const dashboardService: DashboardService = {
  overview: async ({ workspace, me }) => {
    await latency();
    const now = new Date();
    const full = fullNow(now);
    const locations: OpsLocation[] = opsDashboard.locations
      .map((l) => ({ ...l, inside: Math.round(l.inside * full), roomsBooked: Math.min(l.rooms, Math.round(l.roomsBooked * full)) }))
      .toSorted((a, b) => Number(b.id === workspace) - Number(a.id === workspace));
    const issues = readIssues()
      .toSorted((a, b) => Number(b.location === workspace) - Number(a.location === workspace))
      .map((issue) => shownIssue(issue, now.getTime()));
    return { days: daysToToday(opsDashboard.days, now), issues, locations, me };
  },
  reopen: async (issueId) => {
    await latency();
    const next = changeIssue(issueId, (issue) => {
      if (!issue.resolved) throw new Error(`${issue.id} is already open.`);
      const { resolvedAt: _, ...rest } = issue;
      return { ...rest, resolved: false };
    });
    await inboxService.withdraw(`dashboard:resolved:${issueId}`);
    return next;
  },
  resolve: async (issueId) => {
    await latency();
    const next = changeIssue(issueId, (issue) => {
      if (issue.resolved) throw new Error(`${issue.id} is already resolved.`);
      return { ...issue, resolved: true, resolvedAt: new Date().toISOString() };
    });
    await notePost(findIssue(issueId), "resolved");
    return next;
  },
  saveView: async (person, change) => {
    await latency();
    const key = personKey(person);
    if (change.place !== undefined && !isPlace(change.place)) throw new Error("That location isn't one of Meridian's.");
    if (change.range !== undefined && !RANGES.includes(change.range)) throw new Error("Pick 7, 30 or 90 days.");
    if (change.metric !== undefined && !METRICS.includes(change.metric)) throw new Error("That chart can't be shown.");
    if (change.compare !== undefined && typeof change.compare !== "boolean") throw new Error("Compare is on or off.");
    const next = viewOf({ ...viewOf(views.read()[key]), ...change });
    views.update((all) => ({ ...all, [key]: next }));
    return next;
  },
  take: async (issueId, who) => {
    await latency();
    const name = who?.trim();
    if (who !== undefined && !name) throw new Error("Say who takes it.");
    const next = changeIssue(issueId, (issue) => {
      if (issue.resolved) throw new Error(`${issue.id} is resolved; reopen it first.`);
      const { assignee: _, ...rest } = issue;
      return name ? { ...rest, assignee: name } : rest;
    });
    if (name) await notePost(findIssue(issueId), "took");
    else await inboxService.withdraw(`dashboard:taken:${issueId}`);
    return next;
  },
  view: async (person) => {
    await latency();
    // Someone with no email yet sees the defaults; only keeping a view needs one.
    return viewOf(person.trim() ? views.read()[personKey(person)] : undefined);
  },
};

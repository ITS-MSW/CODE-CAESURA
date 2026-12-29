import type { TimelineStatus, TimelineTask, TimelineZoom } from "@/components/screens/project-timeline";
import { authService } from "@/features/auth/service";
import { inboxService } from "@/features/shell/inbox-service";
import { createMockStore, latency } from "@/lib/mock/store";
import { TIMELINE_ID, timelineHref } from "./links";
import { STAFF, TODAY, YOU } from "./mock-seed";
import { seedTimeline, TIMELINE_PROJECTS } from "./timeline-seed";
import type { TimelineData, TimelinePrefs } from "./types";

/**
 * The work area's timeline mock: fit-outs, openings and upkeep at the
 * three locations. Only `service.ts` reads this file; screens go through
 * `workService`.
 */
export interface TimelineService {
  /** Every project and its tasks, the team and how the timeline was left. */
  timeline(): Promise<TimelineData>;
  /** Keeps a task made on the timeline, or brings back one undo restores. One given to someone else goes in the inbox. */
  createTimelineTask(task: TimelineTask): Promise<void>;
  /** Keeps a task as it now stands: moved, resized, edited or put back by undo. */
  changeTimelineTask(task: TimelineTask): Promise<void>;
  /** Takes a task off the timeline; `createTimelineTask` with the same id brings it back in its place. */
  deleteTimelineTask(id: string): Promise<void>;
  /** Keeps the zoom or the folded projects for the next visit. */
  setTimelinePrefs(prefs: Partial<TimelinePrefs>): Promise<void>;
}

/** A deleted task keeps its place, so undo puts it back where it was. */
type Stored = TimelineTask & { deleted?: boolean };

const DEFAULT_PREFS: TimelinePrefs = { collapsed: ["upkeep"], zoom: "week" };
const store = createMockStore<Stored[]>("work-timeline", seedTimeline);
const prefsStore = createMockStore<TimelinePrefs>("work-timeline-prefs", () => DEFAULT_PREFS);

const ZOOMS = new Set<TimelineZoom>(["day", "week", "month"]);
const STATUSES = new Set<TimelineStatus>(["planned", "active", "blocked", "done"]);
const PROJECTS = new Set(TIMELINE_PROJECTS.map((p) => p.id));
const MAX_TITLE = 200;
const isDate = (d: unknown): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(`${d}T00:00:00Z`));
const clean = (text: string) => text.trim().replace(/\s+/g, " ");
const you = () => authService.current()?.user.name ?? YOU;
const live = () => store.read().filter((t) => !t.deleted);
const shown = (stored: Stored): TimelineTask => {
  const { deleted: _, ...task } = stored;
  return task;
};

/** A task as the screen sent it, checked and tidied; throws with a plain reason. */
function checked(task: TimelineTask): TimelineTask {
  const title = clean(task.title);
  if (!title) throw new Error("Give the task a title.");
  if (title.length > MAX_TITLE) throw new Error(`Keep the title under ${MAX_TITLE} characters.`);
  if (!PROJECTS.has(task.project)) throw new Error("That project is no longer on the timeline.");
  if (!STAFF.includes(task.owner)) throw new Error("Pick someone from the team.");
  if (!isDate(task.start) || !isDate(task.end)) throw new Error("Pick a first and a last day.");
  if (task.end < task.start) throw new Error("The last day can't come before the first.");
  if (task.milestone && task.end !== task.start) throw new Error("A milestone is one day.");
  if (!STATUSES.has(task.status)) throw new Error("Pick a status.");
  const progress = Math.round(Math.min(100, Math.max(0, Number(task.progress) || 0)));
  const dependsOn = [...new Set((task.dependsOn ?? []).filter((id) => id !== task.id))];
  return {
    ...(dependsOn.length > 0 && { dependsOn }),
    end: task.end,
    id: task.id,
    ...(task.milestone && { milestone: true }),
    owner: task.owner,
    progress: task.status === "done" ? 100 : progress,
    project: task.project,
    start: task.start,
    status: task.status,
    title,
  };
}

/** A task handed to someone else waits in their inbox, and in yours as sent. */
function postHandOff(task: TimelineTask) {
  const key = `work:timeline:${task.id}`;
  if (task.owner === you() || task.milestone) return void inboxService.withdraw(key);
  void inboxService.post({ href: timelineHref(task.id), icon: "sent", key, module: "work", read: true, text: `You gave ${task.owner} “${task.title}”` });
}

export const timelineMock: TimelineService = {
  async changeTimelineTask(task) {
    await latency();
    const next = checked(task);
    const was = live().find((t) => t.id === next.id);
    if (!was) throw new Error("That task is no longer on the timeline.");
    store.update((all) => all.map((t) => (t.id === next.id ? next : t)));
    if (was.owner !== next.owner || was.title !== next.title) postHandOff(next);
  },
  async createTimelineTask(task) {
    await latency();
    if (!task.id.startsWith(TIMELINE_ID)) throw new Error("That task can't be kept.");
    const next = checked(task);
    const all = store.read();
    const at = all.findIndex((t) => t.id === next.id);
    if (at >= 0 && !all[at]?.deleted) throw new Error("That task is already there.");
    // Undo of a delete lands where the task was; a new one goes after its project's last.
    if (at >= 0) store.write(all.map((t, i) => (i === at ? next : t)));
    else {
      const last = all.findLastIndex((t) => t.project === next.project);
      store.write(last < 0 ? [...all, next] : [...all.slice(0, last + 1), next, ...all.slice(last + 1)]);
    }
    postHandOff(next);
  },
  async deleteTimelineTask(id) {
    await latency();
    store.update((all) => all.map((t) => (t.id === id ? { ...t, deleted: true } : t)));
    void inboxService.withdraw(`work:timeline:${id}`);
  },
  async setTimelinePrefs(prefs) {
    const next = { ...prefsStore.read() };
    if (prefs.zoom !== undefined && ZOOMS.has(prefs.zoom)) next.zoom = prefs.zoom;
    if (prefs.collapsed !== undefined) next.collapsed = prefs.collapsed.filter((id) => PROJECTS.has(id));
    prefsStore.write(next);
  },
  async timeline() {
    await latency();
    const tasks = live();
    const ids = new Set(tasks.map((t) => t.id));
    return {
      people: STAFF,
      prefs: prefsStore.read(),
      projects: TIMELINE_PROJECTS,
      // A dependency on a deleted task no longer holds anything up.
      tasks: tasks.map(shown).map((t) => (t.dependsOn?.some((d) => !ids.has(d)) ? { ...t, dependsOn: t.dependsOn.filter((d) => ids.has(d)) } : t)),
      today: TODAY,
    };
  },
};

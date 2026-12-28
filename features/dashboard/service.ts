import type { OpsDashboardProps, OpsDay, OpsIssue, OpsLocation } from "@/components/screens/ops-dashboard";
import { opsDashboard } from "@/demo/screens/ops-dashboard";
import { createMockStore, latency } from "@/lib/mock/store";

export type DashboardData = Omit<OpsDashboardProps, "className">;

/** What the dashboard needs from a backend. Swap `dashboardService` for a real one. */
export interface DashboardService {
  /**
   * Today's operations: the days up to today, who is inside right now and
   * the open issues. The workspace's own location comes first; `me` is
   * who takes an issue.
   */
  overview(options: { workspace: string; me: string }): Promise<DashboardData>;
}

const DAY = 86_400_000;
const HOUR = 3_600_000;

/** An open issue as kept: when it was opened, so its age grows. */
type StoredIssue = Omit<OpsIssue, "age"> & { openedAt: string };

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
    // Anything kept in an older shape starts again from the demo.
    if (!Array.isArray(store.read().issues)) store.reset();
    const issues = store
      .read()
      .issues.toSorted((a, b) => Number(b.location === workspace) - Number(a.location === workspace))
      .map(({ openedAt, ...issue }) => ({ ...issue, age: ageOf(openedAt, now.getTime()) }));
    return { days: daysToToday(opsDashboard.days, now), issues, locations, me };
  },
};

import type { TimelineProject, TimelineStatus, TimelineTask } from "@/components/screens/project-timeline";

/**
 * The building work on the timeline, as Meridian Works plans it on its
 * demo day (Dec 28, 2026): the Riverside third floor the Vistula renewal
 * and the Lumen tour need, the Atlas House fifth floor Westbrook's broker
 * asked to have fitted by April, the Canal Studio badge readers, the
 * rooms Bosphorus Systems leaves in January and the winter upkeep. Owners
 * are the team the rest of the app has.
 */

export const TIMELINE_PROJECTS: TimelineProject[] = [
  { id: "riverside-3f", location: "Riverside", name: "Riverside 3rd floor fit-out" },
  { id: "atlas-5f", location: "Atlas House", name: "Atlas House 5th floor for Westbrook" },
  { id: "canal-badges", location: "Canal Studio", name: "Canal Studio door and badge upgrade" },
  { id: "bosphorus-exit", location: "Riverside", name: "Bosphorus Systems move-out" },
  { id: "upkeep", location: "All locations", name: "Winter upkeep" },
];

const SALMA = "Salma Idrissi";
const NOAH = "Noah Berger";
const INES = "Inès Laurent";
const KARIM = "Karim Haddad";
const LENA = "Lena Fischer";
const YUKI = "Yuki Tanaka";

/** A milestone in place of progress: one day, drawn as a diamond. */
const M = "milestone";
type Row = [id: string, title: string, owner: string, start: string, end: string, status: TimelineStatus, progress: number | typeof M, dependsOn?: string[]];

const rows = (project: string, list: Row[]): TimelineTask[] =>
  list.map(([id, title, owner, start, end, status, progress, dependsOn]) => ({
    ...(dependsOn && { dependsOn }),
    end,
    id,
    ...(progress === M && { milestone: true }),
    owner,
    progress: progress === M ? 0 : progress,
    project,
    start,
    status,
    title,
  }));

export function seedTimeline(): TimelineTask[] {
  return [
    ...rows("riverside-3f", [
      ["tl-r1", "Measured survey", KARIM, "2026-12-01", "2026-12-04", "done", 100],
      ["tl-r2", "Layout sign-off with the landlord", SALMA, "2026-12-07", "2026-12-11", "done", 100, ["tl-r1"]],
      ["tl-r3", "Strip-out", KARIM, "2026-12-14", "2026-12-23", "done", 100, ["tl-r2"]],
      ["tl-r4", "Electrical first fix", YUKI, "2026-12-28", "2027-01-08", "active", 30, ["tl-r3"]],
      ["tl-r5", "Data cabling", YUKI, "2027-01-04", "2027-01-13", "planned", 0, ["tl-r3"]],
      ["tl-r6", "Partitions and the locked room", KARIM, "2027-01-11", "2027-01-22", "planned", 0, ["tl-r4"]],
      ["tl-r7", "Acoustic panels for the phone booths", YUKI, "2027-01-25", "2027-01-29", "planned", 0, ["tl-r6"]],
      ["tl-r8", "Furniture delivery", NOAH, "2027-02-01", "2027-02-03", "blocked", 0, ["tl-r6"]],
      ["tl-r9", "Snagging walkround", KARIM, "2027-02-04", "2027-02-05", "planned", 0, ["tl-r5", "tl-r7", "tl-r8"]],
      ["tl-r10", "Handover to members", LENA, "2027-02-08", "2027-02-08", "planned", M, ["tl-r9"]],
    ]),
    ...rows("atlas-5f", [
      ["tl-a1", "Send the 5th floor plan to the broker", SALMA, "2026-12-22", "2026-12-23", "done", 100],
      ["tl-a2", "Price the fit-out", INES, "2026-12-21", "2026-12-30", "active", 60],
      ["tl-a3", "Decision from Westbrook", SALMA, "2027-01-15", "2027-01-15", "planned", M, ["tl-a1", "tl-a2"]],
      ["tl-a4", "Landlord consent for the works", KARIM, "2027-01-18", "2027-02-05", "planned", 0, ["tl-a3"]],
      ["tl-a5", "Design and build tender", KARIM, "2027-01-25", "2027-02-19", "planned", 0, ["tl-a3"]],
      ["tl-a6", "Fit-out works", YUKI, "2027-02-22", "2027-03-26", "planned", 0, ["tl-a4", "tl-a5"]],
      ["tl-a7", "Westbrook moves in", SALMA, "2027-04-01", "2027-04-01", "planned", M, ["tl-a6"]],
    ]),
    ...rows("canal-badges", [
      ["tl-c1", "Reader vendor shortlist", INES, "2026-12-01", "2026-12-10", "done", 100],
      ["tl-c2", "Pilot readers on the ground floor", YUKI, "2026-12-15", "2026-12-24", "done", 100, ["tl-c1"]],
      ["tl-c3", "Pilot review", INES, "2026-12-28", "2026-12-31", "active", 20, ["tl-c2"]],
      ["tl-c4", "Order readers and cards", NOAH, "2027-01-04", "2027-01-08", "blocked", 0, ["tl-c3"]],
      ["tl-c5", "Floor-by-floor rollout", YUKI, "2027-01-11", "2027-01-29", "planned", 0, ["tl-c4"]],
      ["tl-c6", "Re-issue member badges", LENA, "2027-01-18", "2027-02-05", "planned", 0, ["tl-c4"]],
      ["tl-c7", "Old system off", INES, "2027-02-08", "2027-02-08", "planned", M, ["tl-c5", "tl-c6"]],
    ]),
    ...rows("bosphorus-exit", [
      ["tl-b1", "Exit walk-through", LENA, "2026-12-31", "2026-12-31", "planned", 0],
      ["tl-b2", "Collect 11 badges and the storage key", LENA, "2027-01-25", "2027-01-29", "planned", 0, ["tl-b1"]],
      ["tl-b3", "Repaint and repairs", KARIM, "2027-02-01", "2027-02-05", "planned", 0, ["tl-b2"]],
      ["tl-b4", "Deep clean", YUKI, "2027-02-08", "2027-02-09", "planned", 0, ["tl-b3"]],
      ["tl-b5", "Offices back on the market", SALMA, "2027-02-10", "2027-02-10", "planned", M, ["tl-b4"]],
    ]),
    ...rows("upkeep", [
      ["tl-o1", "HVAC service, Riverside", KARIM, "2026-12-21", "2026-12-23", "done", 100],
      ["tl-o2", "Deep clean over the holiday close", YUKI, "2026-12-24", "2026-12-27", "done", 100],
      ["tl-o3", "Heating repair, Atlas House", KARIM, "2027-01-04", "2027-01-05", "planned", 0],
      ["tl-o4", "Lift inspection, Canal Studio", KARIM, "2027-01-12", "2027-01-12", "planned", 0],
      ["tl-o5", "Building insurance renews", INES, "2027-01-15", "2027-01-15", "planned", M],
    ]),
  ];
}

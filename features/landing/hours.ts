/** The hours of the demo day, in page order. Each one after the first is a section with a live window. */
export const HOURS = [
  { at: "07:00", id: "open", module: "dashboard", name: "Open" },
  { art: "02-reception", at: "08:30", id: "rooms", line: "Drag across a free hour to book it.", module: "bookings", name: "Front desk", title: "Fill the rooms." },
  { art: "03-meeting-room", at: "09:30", id: "sales", line: "Drag a deal onto Won.", module: "leads", name: "Sales", title: "Win the deal." },
  { art: "04-corner-office", at: "11:00", id: "contracts", line: "Add a seat and watch the total.", module: "contracts", name: "Contracts", title: "Put it in writing." },
  { art: "05-back-office", at: "14:00", id: "finance", line: "Send the invoice. The money lands.", module: "finance", name: "Finance", title: "Get paid." },
  { art: "06-open-floor", at: "16:00", id: "team", line: "Close a task, pin a note, answer a member.", module: "work", name: "Team", title: "Run the room." },
  { art: "07-conveyor", at: "18:00", id: "automations", line: "Approve what’s waiting on you.", module: "automations", name: "Automations", title: "Let it run." },
  { at: "21:00", id: "close", module: null, name: "Close" },
] as const;

export type HourId = (typeof HOURS)[number]["id"];

export const hourOf = (id: HourId) => HOURS.find((h) => h.id === id) ?? HOURS[0];

/** Brings an hour's section to the top, smoothly unless motion is reduced. */
export function goTo(id: string) {
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.getElementById(id)?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
}

import { docEditor } from "@/demo/screens/doc-editor";
import { memberDirectory } from "@/demo/screens/member-directory";
import type { HubNote } from "@/components/screens/notes-hub";
import type { BoardTask } from "@/components/screens/task-board";
import type { AwayDay, Meeting, WorkDoc, WorkRecord } from "./types";

/**
 * The first work a fresh workspace holds: the team's tasks, notes,
 * meetings and documents, each linked to records the other modules
 * really have (clients c01..c18, leads ld-10xx, contracts ct-20xx,
 * bookings b1..b18). Names here are only a fallback; the service reads
 * the current ones from the modules that own them.
 */

export const TODAY = "2026-12-28";
export const STAFF = memberDirectory.staff;
export const YOU = memberDirectory.you;
export const LOCATIONS = ["Atlas House", "Riverside", "Canal Studio"];
export const ROLES: Record<string, string> = {
  "Inès Laurent": "Finance Lead",
  "Karim Haddad": "Operations",
  "Lena Fischer": "Member Success",
  "Noah Berger": "Community Manager",
  "Salma Idrissi": "Head of Sales",
  "Yuki Tanaka": "Facilities",
};

const client = (id: string, name: string): WorkRecord => ({ id, kind: "client", name });
const lead = (id: string, name: string): WorkRecord => ({ id, kind: "lead", name });
const contract = (id: string, name: string): WorkRecord => ({ id, kind: "contract", name });
const booking = (id: string, name: string): WorkRecord => ({ id, kind: "booking", name });

const northwind = client("c01", "Northwind Analytics");
const bosphorus = client("c02", "Bosphorus Systems");
const fjord = client("c06", "Fjord Robotics");
const lotus = client("c08", "Lotus Commerce");
const saffron = client("c10", "Saffron Foods");
const atlasLegal = client("c11", "Atlas Legal");
const kestrel = client("c12", "Kestrel Design");
const tidewater = client("c18", "Tidewater Analytics");

const halcyon = lead("ld-1042", "Halcyon Bio");
const pebble = lead("ld-1036", "Pebble Hill Games");
const quillstone = lead("ld-1037", "Quillstone Publishing");
const bramble = lead("ld-1035", "Bramble Coffee Co.");
const lumen = lead("ld-1033", "Lumen Health Partners");
const westbrook = lead("ld-1025", "Westbrook Capital Advisors");
const amal = lead("ld-1046", "Amal Benali");

const vistulaTerm = contract("ct-2033", "CT-2033 · Vistula Software");
const fjordTerm = contract("ct-2031", "CT-2031 · Fjord Robotics");
const lotusTerm = contract("ct-2035", "CT-2035 · Lotus Commerce");
const tidewaterTerm = contract("ct-2044", "CT-2044 · Tidewater Analytics");
const marlowTerm = contract("ct-2043", "CT-2043 · Marlow & Finch");
const bosphorusTerm = contract("ct-2019", "CT-2019 · Bosphorus Systems");

const haldenBoard = booking("b8", "Board meeting · Halden Health");
const newYear = booking("b9", "New Year's Eve · Meridian Works");
const quantumUpdate = booking("b11", "Investor update · Quantum Innovations");
const marlowTour = booking("b12", "Private office tour · Marlow & Finch");
const fjordDemo = booking("b13", "Hardware demo · Fjord Robotics");

export function seedTasks(): BoardTask[] {
  return [
    {
      comments: [{ at: "2026-12-23T16:20", author: "Inès Laurent", id: "cm-1", text: "Second reminder bounced. Trying their finance inbox." }],
      due: "2026-12-23",
      id: "t-1001",
      owner: "Inès Laurent",
      priority: "urgent",
      record: fjord,
      subtasks: [
        { done: true, id: "st-1", title: "Resend the December invoice" },
        { done: false, id: "st-2", title: "Call the office manager" },
        { done: false, id: "st-3", title: "Offer two instalments" },
      ],
      title: "Chase the overdue December invoice",
    },
    { due: "2026-12-24", id: "t-1002", owner: "Salma Idrissi", priority: "high", record: halcyon, title: "Send the revised quote for 12 desks" },
    {
      due: "2026-12-28",
      id: "t-1003",
      notes: "The side entrance closer slams. The supplier has the part in stock.",
      owner: "Yuki Tanaka",
      priority: "high",
      subtasks: [
        { done: true, id: "st-4", title: "Order the replacement closer" },
        { done: false, id: "st-5", title: "Book the fitter" },
      ],
      title: "Fix the side entrance door at Canal Studio",
    },
    { due: "2026-12-28", id: "t-1004", owner: "Salma Idrissi", priority: "normal", record: tidewater, title: "Welcome call: first week at Canal Studio" },
    { due: "2026-12-28", id: "t-1005", owner: "Noah Berger", priority: "normal", record: haldenBoard, title: "Confirm lunch for 16 and the screen" },
    {
      comments: [
        { at: "2026-12-22T10:02", author: "Salma Idrissi", id: "cm-2", text: "They want two more desks from February." },
        { at: "2026-12-22T11:40", author: "Karim Haddad", id: "cm-3", text: "Riverside third floor has room for both." },
      ],
      due: "2026-12-30",
      id: "t-1006",
      owner: "Karim Haddad",
      priority: "high",
      record: vistulaTerm,
      title: "Draft the renewal with two extra desks",
    },
    { due: "2026-12-31", id: "t-1007", owner: "Lena Fischer", priority: "normal", record: bosphorusTerm, title: "Exit walk-through before they move out" },
    { due: "2027-01-04", id: "t-1008", owner: "Salma Idrissi", priority: "low", record: northwind, title: "Quarterly check-in: ask about the new team" },
    { due: "2026-12-29", id: "t-1009", owner: "Yuki Tanaka", priority: "normal", title: "Replace the badge reader batteries at Atlas House" },
    { due: "2027-01-08", id: "t-1010", owner: "Inès Laurent", priority: "normal", record: atlasLegal, title: "Index the 2027 rent" },
    { due: "2027-01-15", id: "t-1011", owner: "Noah Berger", priority: "low", title: "Plan the January members' breakfast" },
    { due: null, id: "t-1012", owner: "Lena Fischer", priority: "low", title: "Refresh the welcome pack" },
    {
      due: "2026-12-29",
      id: "t-1013",
      owner: "Salma Idrissi",
      priority: "high",
      record: pebble,
      subtasks: [
        { done: false, id: "st-6", title: "Hold the Loft for the tour" },
        { done: false, id: "st-7", title: "Print the floor plan" },
      ],
      title: "Prepare the Riverside tour",
    },
    { due: "2026-12-30", id: "t-1014", owner: "Yuki Tanaka", priority: "normal", record: quillstone, title: "Send the proposal with the quiet room option" },
    { due: "2027-01-05", id: "t-1015", owner: "Noah Berger", priority: "normal", record: bramble, title: "Follow up on the 6-desk proposal" },
    { due: "2026-12-29", id: "t-1016", owner: "Lena Fischer", priority: "high", record: lumen, title: "Confirm who's coming to Tuesday's tour" },
    { due: "2027-01-06", id: "t-1017", owner: "Salma Idrissi", priority: "high", record: westbrook, title: "Answer the broker's questions on the break clause" },
    { due: "2026-12-30", id: "t-1018", owner: "Inès Laurent", priority: "normal", record: tidewaterTerm, title: "Chase the second signature" },
    { due: "2027-01-07", id: "t-1019", owner: "Noah Berger", priority: "normal", record: marlowTour, title: "Book a parking space for the tour" },
    { due: "2026-12-31", id: "t-1020", owner: "Karim Haddad", priority: "urgent", record: newYear, title: "Fire marshal sign-off for the party" },
    { due: "2027-01-06", id: "t-1021", owner: "Yuki Tanaka", priority: "normal", record: quantumUpdate, title: "Test the Atrium video link" },
    { due: "2027-01-07", id: "t-1022", owner: "Karim Haddad", priority: "normal", record: fjordDemo, title: "Power points and a bench for the demo" },
    { due: "2027-01-11", id: "t-1023", owner: "Lena Fischer", priority: "low", record: lotusTerm, title: "Renewal options for Lotus Commerce" },
    { due: "2027-01-04", id: "t-1024", owner: "Salma Idrissi", priority: "normal", record: amal, title: "First call: a desk from February" },
    { due: "2026-12-30", id: "t-1025", owner: "Karim Haddad", priority: "normal", record: marlowTerm, title: "Check the draft against the accepted quote" },
    { done: true, due: "2026-12-23", id: "t-1026", owner: "Salma Idrissi", priority: "normal", record: northwind, title: "Send the year-end thank-you note" },
    { done: true, due: "2026-12-24", id: "t-1027", owner: "Karim Haddad", priority: "high", title: "Heating check before the holidays" },
    { done: true, due: "2026-12-22", id: "t-1028", owner: "Inès Laurent", priority: "normal", record: fjordTerm, title: "Send the renewal reminder" },
  ];
}

export function seedNotes(): HubNote[] {
  return [
    {
      author: "Salma Idrissi",
      body: "Twelve people now, eighteen by March. One floor, quiet rooms and a kitchen for Friday lunches.\n- Budget around €5,000 a month\n- Decision by mid January\n- @Karim Haddad to check the Riverside third floor",
      id: "nt-1001",
      kind: "discovery",
      pinned: true,
      record: halcyon,
      title: "Discovery call with Halcyon Bio",
      updated: "2026-12-28T09:40",
    },
    {
      author: "Lena Fischer",
      body: "Moving out end of January after a merger with a team in Lyon. They loved the community.\n- Offer a virtual office\n- Ask for a testimonial\n- Collect 11 badges and the storage key",
      id: "nt-1002",
      kind: "meeting",
      record: bosphorus,
      title: "Exit meeting",
      updated: "2026-12-27T16:10",
    },
    {
      author: "Inès Laurent",
      body: "Their office manager approved the December invoice. Payment goes out on the 4th.\n- No payment plan needed\n- Send reminders to the finance inbox from now on",
      id: "nt-1003",
      kind: "call",
      record: fjord,
      title: "Payment call with Fjord Robotics",
      updated: "2026-12-27T11:25",
    },
    {
      author: "Karim Haddad",
      body: "Renewal for 2027 with two more dedicated desks from February, same price per desk.\n- Draft at €320 a desk, 12 months\n- Riverside third floor has room",
      id: "nt-1004",
      kind: "meeting",
      pinned: true,
      record: vistulaTerm,
      title: "Renewal check-in: Vistula Software",
      updated: "2026-12-23T14:30",
    },
    {
      author: "Salma Idrissi",
      body: "First week went smoothly. Four people, mostly mornings.\n- They'd like a second monitor at two desks\n- Ask again on 8 January",
      id: "nt-1005",
      kind: "call",
      record: tidewater,
      title: "First week at Canal Studio",
      updated: "2026-12-26T10:05",
    },
    {
      author: "Noah Berger",
      body: "Board meeting on the 29th: 14 people, lunch for 16, screen and a whiteboard. Setup from 12:15.",
      id: "nt-1006",
      kind: "internal",
      record: haldenBoard,
      title: "Boardroom setup for Halden Health",
      updated: "2026-12-22T17:45",
    },
    {
      author: "Salma Idrissi",
      body: "Mornings in the quiet zone, afternoons in the project room. Their CEO is in on Tuesdays and Thursdays.",
      id: "nt-1007",
      kind: "internal",
      record: northwind,
      title: "How Northwind likes to work",
      updated: "2026-12-18T09:12",
    },
    {
      author: "Yuki Tanaka",
      body: "Atlas House heating cuts out after 22:00 at weekends. The contractor comes on 4 January.\n- Warn late-night members\n- Heaters in the phone booths until then",
      id: "nt-1008",
      kind: "internal",
      title: "Weekend heating at Atlas House",
      updated: "2026-12-21T08:30",
    },
    {
      author: "Lena Fischer",
      body: "Studio of six, used to working from home. They want a wall to pin things on and a big table.\n- Interested in a private office for the summer",
      id: "nt-1009",
      kind: "discovery",
      record: kestrel,
      title: "Growing out of the studio",
      updated: "2026-12-15T15:00",
    },
    {
      author: "Salma Idrissi",
      body: "Game studio of nine, two of them part time. They want Riverside for the light and the river room for playtests.\n- Tour on the 29th at 10:00\n- @Noah Berger to show the Loft",
      id: "nt-1010",
      kind: "discovery",
      record: pebble,
      title: "Discovery call with Pebble Hill Games",
      updated: "2026-12-24T11:15",
    },
    {
      author: "Salma Idrissi",
      body: "Broker for a 40-person office. Wants a break clause at 18 months and fit-out by April.\n- Send the Atlas House 5th floor plan\n- @Inès Laurent to price the fit-out",
      id: "nt-1011",
      kind: "call",
      record: westbrook,
      title: "Broker call: Westbrook Capital",
      updated: "2026-12-22T15:40",
    },
    {
      author: "Inès Laurent",
      body: "Investor update in the Atrium on 6 January, 30 people. They pay for catering themselves.\n- Video link to Lisbon\n- Invoice the room on the day",
      id: "nt-1012",
      kind: "internal",
      record: quantumUpdate,
      title: "Quantum's investor update",
      updated: "2026-12-21T12:00",
    },
    {
      author: "Noah Berger",
      body: "They were happy with the deli boxes at the last two events and want the same for the members' lunch.\n- 40 boxes, 8 vegetarian",
      id: "nt-1013",
      kind: "call",
      record: saffron,
      title: "Catering for the January lunch",
      updated: "2026-12-19T10:20",
    },
    {
      author: "Karim Haddad",
      body: "Three new cafés asked about a shared kitchen. Worth a pilot at Canal Studio in spring?\n- Check the extraction hood\n- Talk to @Yuki Tanaka about the insurance",
      id: "nt-1014",
      kind: "internal",
      title: "Shared kitchen idea",
      updated: "2026-12-17T16:45",
    },
    {
      author: "Lena Fischer",
      body: "Lab team of seven. Needs a room that locks, and deliveries before 8:00.\n- Tour on Tuesday\n- Riverside nook could work as the locked room",
      id: "nt-1015",
      kind: "discovery",
      record: lumen,
      title: "Discovery call with Lumen Health",
      updated: "2026-12-23T09:05",
    },
    {
      author: "Lena Fischer",
      body: "Happy, but the kitchen is crowded at lunch. They'd pay for a small private kitchen corner.\n- Ask facilities for a quote",
      id: "nt-1016",
      kind: "meeting",
      record: lotus,
      title: "Check-in with Lotus Commerce",
      updated: "2026-12-14T13:30",
    },
  ];
}

const staffId = (name: string) => `s:${name}`;

/** A seeded meeting, with ids the wizard would have given it. */
function meeting(id: string, m: Omit<Meeting, "attendees" | "by" | "created" | "duration" | "id" | "reminders" | "videoLink" | "agenda" | "roomId"> & { roomId?: string | null; agenda?: string; videoLink?: string | null }): Meeting {
  const [sh = 0, sm = 0] = m.start.split(":").map(Number);
  const [eh = 0, em = 0] = m.end.split(":").map(Number);
  return {
    agenda: m.agenda ?? "",
    attendees: m.staff.map(staffId),
    by: m.staff[0] ?? YOU,
    created: `${m.date}T08:00:00.000Z`,
    duration: eh * 60 + em - (sh * 60 + sm),
    id,
    reminders: [10],
    roomId: m.roomId ?? null,
    videoLink: m.videoLink ?? null,
    ...m,
  };
}

export function seedMeetings(): Meeting[] {
  return [
    // The week before.
    meeting("mt-1001", { date: "2026-12-21", end: "09:30", guests: [], kind: "internal", mode: "room", record: null, room: "The Library · Atlas House", roomId: "atlas:library", staff: ["Noah Berger", "Inès Laurent", "Karim Haddad", "Salma Idrissi"], start: "09:00", title: "Week ahead" }),
    meeting("mt-1002", { date: "2026-12-22", end: "11:00", guests: ["Yassine Chraibi"], kind: "tour", mode: "room", record: lead("ld-1032", "Moraga Health Tech"), room: "The Studio · Canal Studio", roomId: "canal:studio", staff: ["Karim Haddad"], start: "10:30", title: "Tour · Moraga Health Tech" }),
    meeting("mt-1003", { date: "2026-12-23", end: "15:15", guests: ["Miguel Ferreira"], kind: "renewal", mode: "room", record: vistulaTerm, room: "River Room · Riverside", roomId: "riverside:river", staff: ["Karim Haddad", "Salma Idrissi"], start: "14:30", title: "Renewal · Vistula Software" }),
    meeting("mt-1004", { date: "2026-12-24", end: "12:00", guests: [], kind: "internal", mode: "room", record: null, room: "The Loft · Riverside", roomId: "riverside:loft", staff: ["Lena Fischer", "Noah Berger", "Yuki Tanaka"], start: "11:00", title: "Front desk rota" }),
    // This week.
    meeting("mt-1005", { date: "2026-12-28", end: "09:30", guests: [], kind: "internal", mode: "room", record: null, room: "The Library · Atlas House", roomId: "atlas:library", staff: ["Salma Idrissi", "Noah Berger", "Inès Laurent", "Karim Haddad", "Lena Fischer", "Yuki Tanaka"], start: "09:00", title: "Week ahead" }),
    meeting("mt-1006", { date: "2026-12-28", end: "14:30", guests: ["Femke de Boer"], kind: "check-in", mode: "video", record: tidewater, room: null, staff: ["Salma Idrissi"], start: "14:00", title: "Check-in · Tidewater Analytics", videoLink: "meet.meridian.works/tidewater-check-in" }),
    meeting("mt-1007", { agenda: "The Loft, the river room for playtests, bike storage.", date: "2026-12-29", end: "10:30", guests: ["Jonas Weber"], kind: "tour", mode: "room", record: pebble, room: "The Loft · Riverside", roomId: "riverside:loft", staff: ["Salma Idrissi", "Noah Berger"], start: "10:00", title: "Tour · Pebble Hill Games" }),
    meeting("mt-1008", { date: "2026-12-29", end: "15:30", guests: ["Aisha Rahman"], kind: "tour", mode: "room", record: lumen, room: "The Nook · Riverside", roomId: "riverside:nook", staff: ["Lena Fischer"], start: "15:00", title: "Tour · Lumen Health Partners" }),
    meeting("mt-1009", { date: "2026-12-29", end: "12:00", guests: [], kind: "internal", mode: "room", record: newYear, room: "The Studio · Canal Studio", roomId: "canal:studio", staff: ["Karim Haddad", "Yuki Tanaka", "Noah Berger"], start: "11:00", title: "New Year's Eve run-through" }),
    meeting("mt-1010", { agenda: "Two extra desks from February, same price a desk, 12 months.", date: "2026-12-30", end: "10:45", guests: ["Miguel Ferreira"], kind: "renewal", mode: "room", record: vistulaTerm, room: "River Room · Riverside", roomId: "riverside:river", staff: ["Karim Haddad", "Salma Idrissi"], start: "10:00", title: "Renewal · Vistula Software" }),
    meeting("mt-1011", { date: "2026-12-30", end: "14:30", guests: ["Femke Meijer"], kind: "check-in", mode: "video", record: fjord, room: null, staff: ["Inès Laurent"], start: "14:00", title: "Check-in · Fjord Robotics", videoLink: "meet.meridian.works/fjord-check-in" }),
    meeting("mt-1012", { date: "2026-12-30", end: "17:00", guests: [], kind: "internal", mode: "room", record: null, room: "Room 4A · Atlas House", roomId: "atlas:4a", staff: ["Inès Laurent", "Salma Idrissi"], start: "16:00", title: "January invoicing" }),
    meeting("mt-1013", { date: "2026-12-31", end: "11:00", guests: ["Catarina Oliveira"], kind: "check-in", mode: "room", record: bosphorusTerm, room: "The Loft · Riverside", roomId: "riverside:loft", staff: ["Lena Fischer"], start: "10:00", title: "Exit walk-through · Bosphorus Systems" }),
    // The week after.
    meeting("mt-1014", { date: "2027-01-04", end: "09:30", guests: [], kind: "internal", mode: "room", record: null, room: "The Library · Atlas House", roomId: "atlas:library", staff: ["Salma Idrissi", "Noah Berger", "Inès Laurent", "Karim Haddad", "Lena Fischer", "Yuki Tanaka"], start: "09:00", title: "Week ahead" }),
    meeting("mt-1015", { date: "2027-01-05", end: "11:30", guests: ["Olivia Grant"], kind: "tour", mode: "room", record: westbrook, room: "The Atrium · Atlas House", roomId: "atlas:atrium", staff: ["Salma Idrissi", "Inès Laurent"], start: "10:30", title: "Tour · Westbrook Capital Advisors" }),
    meeting("mt-1016", { date: "2027-01-06", end: "15:45", guests: ["Imane Benali"], kind: "check-in", mode: "room", record: northwind, room: "Room 2B · Atlas House", roomId: "atlas:2b", staff: ["Salma Idrissi"], start: "15:15", title: "Quarterly check-in · Northwind Analytics" }),
    meeting("mt-1017", { date: "2027-01-07", end: "16:30", guests: ["Grace Marlow"], kind: "tour", mode: "room", record: marlowTour, room: "The Loft · Riverside", roomId: "riverside:loft", staff: ["Noah Berger"], start: "16:00", title: "Tour · Marlow & Finch" }),
    meeting("mt-1018", { date: "2027-01-08", end: "13:00", guests: [], kind: "internal", mode: "room", record: null, room: "The Dock · Canal Studio", roomId: "canal:dock", staff: ["Yuki Tanaka", "Karim Haddad"], start: "12:00", title: "Heating service plan" }),
  ];
}

export function seedAway(): AwayDay[] {
  return [
    { date: "2026-12-24", note: "Off for the holiday", person: "Lena Fischer" },
    { date: "2026-12-30", note: "Off", person: "Yuki Tanaka" },
    { date: "2026-12-31", note: "Off", person: "Yuki Tanaka" },
    ...STAFF.map((person) => ({ date: "2027-01-01", note: "New Year's Day", person })),
    { date: "2027-01-05", note: "At Canal Studio", person: "Noah Berger" },
  ];
}

const atlasRules = `<p>How Atlas House works, for members and their guests.</p>
<h2>Getting in</h2>
<p>Badges open the main door from 7:00 to 23:00. Guests sign in at the front desk and wear a day badge.</p>
<ul><li><p>Lost badge: tell the front desk, a new one is <span data-comment="ah1">€20</span>.</p></li><li><p>Bikes go in the courtyard racks, never in the hall.</p></li></ul>
<h2>Meeting rooms</h2>
<p>Book in the app. The Atrium needs a day's notice and is set up by the team.</p>
<h2>Quiet areas</h2>
<p>The Library is silent. Calls go in the phone booth on the 2nd floor.</p>`;

const onboarding = `<p>Everything a new member needs in their first week.</p>
<h2>Before day one</h2>
<ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p>Badge and Wi-Fi details sent</p></li><li data-type="taskItem" data-checked="false"><p>Desk or office ready, name on the door</p></li><li data-type="taskItem" data-checked="false"><p>Invite to the members' chat</p></li></ul>
<h2>Day one</h2>
<p>A tour of the building, the kitchen and the meeting rooms, then coffee with <span data-comment="ob1">the community team</span>.</p>
<h2>First month</h2>
<p>A check-in after two weeks, and an invite to the next members' breakfast.</p>`;

const frontDesk = `<h2>Opening</h2>
<ul data-type="taskList"><li data-type="taskItem" data-checked="true"><p>Lights, heating and the coffee machine</p></li><li data-type="taskItem" data-checked="false"><p>Check today's room bookings and tours</p></li><li data-type="taskItem" data-checked="false"><p>Guest badges printed</p></li></ul>
<h2>Closing</h2>
<ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p>Meeting rooms reset</p></li><li data-type="taskItem" data-checked="false"><p>Kitchen dishwasher on</p></li><li data-type="taskItem" data-checked="false"><p>Doors set to night mode</p></li></ul>`;

const roomPolicy = `<p>Meeting room hours come with every plan and reset on the first of the month.</p>
<h2>Hours by plan</h2>
<ul><li><p>Private office: 10 hours a month</p></li><li><p>Dedicated desk: 6 hours</p></li><li><p>Hot desk: 4 hours</p></li></ul>
<h2>Cancelling</h2>
<p>Cancel up to 2 hours before and the hours come back. <span data-comment="rp1">No-shows</span> lose the hours.</p>`;

const tourScript = `<h2>Before</h2>
<p>Look the company up, hold a room and print the floor plan of the space they asked about.</p>
<h2>The walk</h2>
<ol><li><p>Front desk and the kitchen</p></li><li><p>The space they asked about, then one size up</p></li><li><p>Meeting rooms and the quiet zone</p></li></ol>
<h2>After</h2>
<p>A note in Work the same day, and a quote within 48 hours.</p>`;

/** Who can open a document: its owner, and three teammates who can edit. */
const team = (owner: string) => [
  { name: owner, role: "Owner" },
  ...STAFF.filter((s) => s !== owner)
    .slice(0, 3)
    .map((name) => ({ name, role: "Can edit" })),
];

export function seedDocs(): WorkDoc[] {
  return [
    {
      access: docEditor.access,
      comments: docEditor.comments,
      content: docEditor.content,
      edited: "2026-12-28T10:42:00.000Z",
      editedBy: "Inès Laurent",
      folder: "Guides",
      id: "doc-riverside-rules",
      location: "Riverside",
      owner: "Inès Laurent",
      status: docEditor.status,
      tags: ["house rules", "members"],
      title: docEditor.title,
      versions: docEditor.versions,
    },
    {
      access: team("Noah Berger"),
      comments: [{ at: "3d", author: "Inès Laurent", id: "ah1", replies: [], text: "Badges went up to €20 in December, keep this." }],
      content: atlasRules,
      edited: "2026-12-22T09:15:00.000Z",
      editedBy: "Noah Berger",
      folder: "Guides",
      id: "doc-atlas-rules",
      location: "Atlas House",
      owner: "Noah Berger",
      status: "Published",
      tags: ["house rules", "members"],
      title: "Atlas House house rules",
      versions: [{ at: "Dec 22, 09:15", author: "Noah Berger", content: atlasRules, id: "v1" }],
    },
    {
      access: team("Lena Fischer"),
      comments: [{ at: "1d", author: "Salma Idrissi", id: "ob1", replies: [{ at: "20h", author: "Lena Fischer", text: "Yes, whoever is on the desk that morning." }], text: "Name a person here?" }],
      content: onboarding,
      edited: "2026-12-27T15:30:00.000Z",
      editedBy: "Lena Fischer",
      folder: "Members",
      id: "doc-onboarding",
      location: "Atlas House",
      owner: "Lena Fischer",
      status: "In review",
      tags: ["onboarding", "new member", "welcome"],
      title: "Member onboarding guide",
      versions: [{ at: "Dec 27, 15:30", author: "Lena Fischer", content: onboarding, id: "v1" }],
    },
    {
      access: team("Yuki Tanaka"),
      comments: [],
      content: frontDesk,
      edited: "2026-12-18T08:05:00.000Z",
      editedBy: "Yuki Tanaka",
      folder: "Operations",
      id: "doc-front-desk",
      location: "Canal Studio",
      owner: "Yuki Tanaka",
      status: "Published",
      tags: ["checklist", "opening", "closing"],
      title: "Front desk opening and closing",
      versions: [{ at: "Dec 18, 08:05", author: "Yuki Tanaka", content: frontDesk, id: "v1" }],
    },
    {
      access: team("Karim Haddad"),
      comments: [{ at: "5d", author: "Lena Fischer", id: "rp1", replies: [], text: "Do we really enforce this?" }],
      content: roomPolicy,
      edited: "2026-12-21T17:20:00.000Z",
      editedBy: "Karim Haddad",
      folder: "Operations",
      id: "doc-room-policy",
      location: "Riverside",
      owner: "Karim Haddad",
      status: "Draft",
      tags: ["meeting rooms", "hours", "plans"],
      title: "Meeting room hours",
      versions: [{ at: "Dec 21, 17:20", author: "Karim Haddad", content: roomPolicy, id: "v1" }],
    },
    {
      access: team("Salma Idrissi"),
      comments: [],
      content: tourScript,
      edited: "2026-12-12T11:00:00.000Z",
      editedBy: "Salma Idrissi",
      folder: "Sales",
      id: "doc-tour-script",
      location: "Atlas House",
      owner: "Salma Idrissi",
      status: "Published",
      tags: ["tours", "sales", "leads"],
      title: "How we give a tour",
      versions: [{ at: "Dec 12, 11:00", author: "Salma Idrissi", content: tourScript, id: "v1" }],
    },
  ];
}

/** Files that never change from one workspace to the next: plans, photos and the guides as PDFs. Contract PDFs are added from the contracts there are. */
export const BASE_FILES = [
  { age: 4, by: "Inès Laurent", kind: "photo", location: "Riverside", name: "riverside-atrium.jpg", size: 2840, starred: true, tags: ["website", "atrium"] },
  { age: 6, by: "Karim Haddad", kind: "plan", location: "Riverside", name: "riverside-floor-3.svg", size: 96, tags: ["floor plan", "Vistula"] },
  { age: 6, by: "Inès Laurent", kind: "photo", location: "Atlas House", name: "atlas-library.jpg", size: 3120 },
  { age: 9, by: "Yuki Tanaka", kind: "video", location: "Canal Studio", name: "canal-studio-tour.mp4", size: 48200, tags: ["tour"] },
  { age: 0, by: "Inès Laurent", kind: "document", location: "Riverside", name: "riverside-house-rules-2027.pdf", size: 420, starred: true, tags: ["house rules"] },
  { age: 6, by: "Noah Berger", kind: "document", location: "Atlas House", name: "atlas-house-rules.pdf", size: 380, tags: ["house rules"] },
  { age: 1, by: "Lena Fischer", kind: "document", location: "Atlas House", name: "member-onboarding-guide.pdf", size: 1240, tags: ["onboarding"] },
  { age: 12, by: "Karim Haddad", kind: "plan", location: "Atlas House", name: "atlas-floor-5.svg", size: 104, tags: ["floor plan", "Westbrook"] },
  { age: 13, by: "Yuki Tanaka", kind: "photo", location: "Canal Studio", name: "canal-kitchen.jpg", size: 2210 },
  { age: 14, by: "Noah Berger", kind: "photo", location: "Riverside", name: "riverside-loft.jpg", size: 1980, tags: ["Pebble Hill"] },
  { age: 15, by: "Lena Fischer", kind: "video", location: "Atlas House", name: "atlas-atrium-event.mp4", size: 61400 },
  { age: 16, by: "Karim Haddad", kind: "plan", location: "Canal Studio", name: "canal-floor-1.svg", size: 88, tags: ["floor plan"] },
  { age: 18, by: "Salma Idrissi", kind: "document", location: "Atlas House", name: "price-list-january.pdf", size: 210 },
  { age: 20, by: "Inès Laurent", kind: "photo", location: "Riverside", name: "riverside-booths.jpg", size: 1760 },
  { age: 22, by: "Karim Haddad", kind: "plan", location: "Riverside", name: "riverside-floor-1.svg", size: 92, tags: ["floor plan"] },
] as const;

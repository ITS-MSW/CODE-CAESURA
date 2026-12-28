import { dataViewToday } from "@/demo/data-view";
import { helpCenter } from "@/demo/screens/help-center";
import { memberInbox } from "@/demo/screens/member-inbox";
import { memberDirectory } from "@/demo/screens/member-directory";
import type { HelpArticle, StoredChannel, StoredChatMessage, StoredEntry, StoredIssue, StoredRequest } from "./types";

/**
 * What support starts with: requests from the clients' own contacts, the
 * building issues behind them, the team's chat about both, and the help
 * articles members read. Times are minutes before the first read, so the
 * waits and "Yesterday" stay true however late the demo is opened.
 */

export const TODAY = dataViewToday;
export const STAFF = memberDirectory.staff;
export const YOU = memberDirectory.you;
export const LOCATIONS = ["Atlas House", "Riverside", "Canal Studio"];
export const REPLIES = memberInbox.replies;
export const ISSUE_PREFIX = "OPS";

const MIN = 60_000;
/** A stamp `minutes` before `now`. */
const ago = (now: number, minutes: number) => new Date(now - minutes * MIN).toISOString();
const entry = (now: number, id: string, kind: StoredEntry["kind"], who: string, minutes: number, text: string): StoredEntry => ({ id, kind, sentAt: ago(now, minutes), text, who });

type RequestSeed = Omit<StoredRequest, "arrivedAt" | "waitingSince" | "earlier" | "followUps" | "folder" | "wakesAt"> & {
  minutes: number;
  waited?: number;
  folder?: StoredRequest["folder"];
  wakesIn?: number;
  earlier?: [StoredEntry["kind"], string, number, string][];
  followUps?: [StoredEntry["kind"], string, number, string][];
};

// Senders are each company's own contacts, as clients has them.
const REQUESTS: RequestSeed[] = [
  {
    body: "Hi! My badge stopped opening the 4th floor this morning. I can still get into the building, just not our office. Could you take a look before our 2pm?\n\nThanks,\nAmina",
    company: "Quantum Innovations",
    from: "Amina Benali",
    id: "rq-1",
    location: "Atlas House",
    minutes: 28,
    subject: "Badge won't open the 4th floor",
    topic: "access",
  },
  {
    assignee: "Inès Laurent",
    body: "Our invoice MW-2377 still bills 18 seats, but we went down to 15 at the start of the month. Can you send a corrected one so we can pay it?",
    company: "Fjord Robotics",
    earlier: [
      ["in", "Karin Jansen", 37_000, "We'd like to go from 18 to 15 seats from December, please."],
      ["out", "Noah Berger", 36_900, "Done, 15 seats from December 1. Thanks Karin!"],
      ["note", "Noah Berger", 36_850, "Changed in the contract but not in billing yet. Need to tell finance."],
    ],
    from: "Karin Jansen",
    id: "rq-2",
    location: "Canal Studio",
    minutes: 155,
    starred: true,
    subject: "Invoice MW-2377 has 18 seats, we have 15",
    topic: "billing",
  },
  {
    body: "Three investors are visiting tomorrow at 10. Can you add them to the guest list? Names: Daniel Ortega, Priya Nair, Lucas Weber.",
    company: "Synergy Tech",
    from: "Rachid Haddad",
    id: "rq-3",
    location: "Atlas House",
    minutes: 70,
    subject: "Three guests tomorrow at 10",
    topic: "guests",
  },
  {
    assignee: "Lena Fischer",
    body: "The heating in office 3.2 has been off since this morning. It's about 17 degrees in here. Is someone able to come by?",
    company: "Lotus Commerce",
    followUps: [["note", "Lena Fischer", 1_380, "OPS-479. Contractor booked for 14:00."]],
    from: "Tiago Ferreira",
    id: "rq-4",
    location: "Riverside",
    minutes: 1_500,
    subject: "Heating off in office 3.2",
    topic: "space",
  },
  {
    body: "We're growing and would love two more dedicated desks near our team from January. Is anything free on the 1st floor?",
    company: "Vistula Software",
    from: "Miguel Ferreira",
    id: "rq-5",
    location: "Riverside",
    minutes: 1_320,
    subject: "Two more desks from January",
    topic: "space",
  },
  {
    body: "Could we book the Studio for a demo on the 30th, 9 to 12? About 10 people.",
    company: "Fjord Robotics",
    from: "Sanne Smit",
    id: "rq-6",
    location: "Canal Studio",
    minutes: 4_300,
    subject: "Studio for a demo on the 30th",
    topic: "space",
  },
  {
    body: "The member Wi-Fi password from the help page doesn't work any more, and the network name looks different. Has something changed?",
    company: "Halden Health",
    from: "Mehdi Alami",
    id: "rq-7",
    location: "Atlas House",
    minutes: 46,
    subject: "Wi-Fi password doesn't work",
    topic: "access",
  },
  {
    body: "A client is driving in on Wednesday. Is there a parking space we can hold for them from 9 to 13?",
    company: "Northwind Analytics",
    from: "Zineb Sqalli",
    id: "rq-8",
    location: "Atlas House",
    minutes: 240,
    subject: "Parking for a visitor on Wednesday",
    topic: "guests",
  },
  {
    body: "Two new starters join us on January 4. Could they each have a locker near our desks?",
    company: "Kestrel Design",
    folder: "snoozed",
    from: "Thijs Bos",
    id: "rq-9",
    location: "Canal Studio",
    minutes: 2_900,
    subject: "Lockers for two new starters",
    topic: "space",
    wakesIn: 2_400,
  },
  {
    body: "Could you send us a copy of MW-2244 with our new address on it? Our accountant needs it before the year ends.",
    company: "Oakline Studio",
    folder: "done",
    followUps: [["out", "Inès Laurent", 5_600, "Hi Leila, here's MW-2244 with the new address. Have a lovely break!"]],
    from: "Leila Meijer",
    id: "rq-10",
    location: "Canal Studio",
    minutes: 5_700,
    subject: "Copy of MW-2244 with our new address",
    topic: "billing",
  },
  {
    body: "Is the kitchen fridge on the ground floor ok to use for our catering on Thursday? It's for 20 people.",
    company: "Saffron Foods",
    folder: "done",
    followUps: [["out", "Noah Berger", 3_100, "Hi Rachid, of course. The second shelf is yours on Thursday, we'll put a label on it."]],
    from: "Rachid Alami",
    id: "rq-11",
    location: "Atlas House",
    minutes: 3_200,
    subject: "Fridge space for Thursday's catering",
    topic: "space",
  },
  {
    body: "Hi, we're thinking of joining in January. Could I try a day pass at Riverside this week before we decide?",
    company: "Brightloom Studio",
    from: "Ada Mensah",
    id: "rq-12",
    location: "Riverside",
    minutes: 95,
    subject: "A day pass before we join",
    topic: "guests",
  },
];

export function seedRequests(now: number): StoredRequest[] {
  return REQUESTS.map(({ minutes, waited, earlier = [], followUps = [], folder = "open", wakesIn, ...r }) => ({
    ...r,
    arrivedAt: ago(now, minutes),
    earlier: earlier.map(([kind, who, m, text], i) => entry(now, `${r.id}-e${i}`, kind, who, m, text)),
    folder,
    followUps: followUps.map(([kind, who, m, text], i) => entry(now, `${r.id}-f${i}`, kind, who, m, text)),
    waitingSince: ago(now, waited ?? (folder === "done" ? 0 : minutes)),
    wakesAt: wakesIn === undefined ? undefined : ago(now, -wakesIn),
  }));
}

/** A request that comes in a couple of minutes after the demo first opens. */
export const LATE_REQUEST = {
  afterMinutes: 2,
  request: {
    body: "The screen in the River Room won't pick up our laptops, neither by cable nor wireless. We have a client call there at 3. Can someone look at it?",
    company: "Bosphorus Systems",
    from: "Rui Santos",
    id: "rq-13",
    location: "Riverside",
    subject: "River Room screen won't connect",
    topic: "space" as const,
  },
};

// Issues

type IssueSeed = Omit<StoredIssue, "openedAt" | "comments"> & { minutes: number; comments?: [string, number, string][] };

const H = 60;
const D = 24 * H;
const ISSUES: IssueSeed[] = [
  {
    assignee: "Karim Haddad",
    comments: [
      ["Karim Haddad", 2 * H, "Reader resets after a power cut. Called the supplier."],
      ["Yuki Tanaka", H, "Fjord Robotics are using the main door for now."],
    ],
    description: "Since Monday the side door reader at Canal Studio refuses badges that work at the main door.",
    id: "is-482",
    key: "OPS-482",
    location: "Canal Studio",
    minutes: 3 * D,
    priority: 1,
    status: "doing",
    title: "Side door reader refuses valid badges",
  },
  {
    assignee: "Lena Fischer",
    comments: [["Lena Fischer", 4 * H, "Contractor confirmed for 14:00 today."]],
    description: "No heating in office 3.2 since this morning. Lotus Commerce has 15 people in there.",
    id: "is-479",
    key: "OPS-479",
    location: "Riverside",
    minutes: D,
    priority: 2,
    status: "doing",
    title: "Heating off in office 3.2",
  },
  { assignee: "Karim Haddad", id: "is-481", key: "OPS-481", location: "Atlas House", minutes: 3 * H, priority: 2, status: "todo", title: "4th floor readers refuse Quantum badges" },
  { assignee: "Yuki Tanaka", description: "The provider changed on December 1. Help article and printed cards still show the old network.", id: "is-480", key: "OPS-480", location: "Atlas House", minutes: 5 * H, priority: 3, status: "todo", title: "Update Wi-Fi details on the room cards" },
  { assignee: "Karim Haddad", id: "is-476", key: "OPS-476", location: "Atlas House", minutes: 2 * D, priority: 2, status: "todo", title: "Projector in the Atrium flickers during long sessions" },
  { assignee: "Noah Berger", id: "is-471", key: "OPS-471", location: "Riverside", minutes: 4 * D, priority: 3, status: "todo", title: "Replace the coffee machine filter" },
  { assignee: "Lena Fischer", id: "is-468", key: "OPS-468", location: "Atlas House", minutes: 5 * D, priority: 3, status: "todo", title: "Two chairs broken in room 2B" },
  { assignee: "Salma Idrissi", id: "is-466", key: "OPS-466", location: "Riverside", minutes: 6 * D, priority: 4, status: "todo", title: "Order more phone booth headsets" },
  { assignee: "Karim Haddad", id: "is-460", key: "OPS-460", location: "Canal Studio", minutes: 7 * D, priority: 4, status: "backlog", title: "Repaint the bike room wall" },
  { assignee: "Noah Berger", id: "is-455", key: "OPS-455", location: "Riverside", minutes: 14 * D, priority: 4, status: "backlog", title: "New signage for the 2nd floor, matching the lift lobby" },
  { assignee: "Yuki Tanaka", id: "is-452", key: "OPS-452", location: "Canal Studio", minutes: 15 * D, priority: 3, status: "backlog", title: "Second fridge for the studio kitchen" },
  { assignee: "Inès Laurent", id: "is-450", key: "OPS-450", location: "Canal Studio", minutes: 16 * D, priority: 3, status: "backlog", title: "Lockers for the mezzanine" },
  { assignee: "Lena Fischer", id: "is-451", key: "OPS-451", location: "Atlas House", minutes: 21 * D, priority: 2, status: "done", title: "Lift stuck on the 3rd floor" },
  { assignee: "Karim Haddad", id: "is-447", key: "OPS-447", location: "Riverside", minutes: 22 * D, priority: 3, status: "done", title: "Wi-Fi drops in the Library" },
];

export function seedIssues(now: number): StoredIssue[] {
  return ISSUES.map(({ minutes, comments = [], ...issue }) => ({
    ...issue,
    comments: comments.map(([who, m, text], i) => ({ id: `${issue.id}-c${i}`, sentAt: ago(now, m), text, who })),
    openedAt: ago(now, minutes),
  }));
}

/** An urgent issue the building's sensors open a few minutes after the demo first opens. */
export const LATE_ISSUE = {
  afterMinutes: 4,
  issue: {
    assignee: "Yuki Tanaka",
    description: "The leak sensor under the Riverside kitchen sink went off. Water is reaching the corridor.",
    id: "is-483",
    key: "OPS-483",
    location: "Riverside",
    priority: 1 as const,
    status: "todo" as const,
    title: "Water leak under the kitchen sink",
  },
};

// Chat

type MessageSeed = [id: string, author: string, minutes: number, text: string, extra?: Partial<StoredChatMessage> & { thread?: [string, number, string][] }];

function channel(now: number, base: Omit<StoredChannel, "messages">, seeds: MessageSeed[]): StoredChannel {
  return {
    ...base,
    messages: seeds.map(([id, author, minutes, text, extra = {}]) => {
      const { thread, ...rest } = extra;
      return {
        author,
        id,
        sentAt: ago(now, minutes),
        text,
        ...rest,
        ...(thread ? { replies: thread.map(([who, m, t], i) => ({ author: who, id: `${id}-r${i}`, sentAt: ago(now, m), text: t })) } : {}),
      };
    }),
  };
}

export function seedChannels(now: number): StoredChannel[] {
  return [
    channel(
      now,
      { answer: { author: "Lena Fischer", text: "On it. The contractor is here early, heating should be back in an hour." }, id: "riverside", kind: "channel", name: "riverside", topic: "Day-to-day at Riverside", unreadFrom: 6 },
      [
        ["c-r0", "Noah Berger", 17 * H, "Booth 2 is booked every weekday morning by Lotus from January."],
        ["c-r1", "Lena Fischer", 150, "Heating in 3.2 is off again. Lotus Commerce are working in coats.", { reactions: { "👀": ["Karim Haddad"] } }],
        [
          "c-r2",
          "Karim Haddad",
          147,
          "Called the contractor, they're sending someone today. OPS-479.",
          {
            pinned: true,
            thread: [
              ["Lena Fischer", 140, "They can come at 14:00. I'll let Tiago know."],
              ["Noah Berger", 138, "I can offer Lotus the Library until then."],
            ],
          },
        ],
        ["c-r3", "Noah Berger", 112, "Riviera Labs signed for 6 desks from February!", { reactions: { "🎉": ["Salma Idrissi", "Lena Fischer", "Inès Laurent"] } }],
        ["c-r4", "Noah Berger", 111, "Contract is in, first invoice goes out Feb 1."],
        ["c-r5", "Inès Laurent", 77, "Reminder: winter drinks tonight at 17:00 in the Loft. Snacks are on the way."],
        ["c-r6", "Inès Laurent", 74, "@Salma can you add the drinks to the members' newsletter too?"],
      ],
    ),
    channel(now, { id: "atlas", kind: "channel", name: "atlas-house", topic: "Atlas House front desk", unreadFrom: 2 }, [
      ["c-a1", "Salma Idrissi", 200, "Product lunch in the Atrium at 12:30, 40 seats. Synergy Tech is hosting."],
      ["c-a2", "Karim Haddad", 196, "Projector is acting up again, I'll bring the spare. OPS-476."],
      ["c-a3", "Yuki Tanaka", 40, "Halden Health can't get on the Wi-Fi with the old password. Updating the cards today.", { reactions: { "🙏": ["Lena Fischer"] } }],
    ]),
    channel(now, { id: "canal", kind: "channel", name: "canal-studio", topic: "Canal Studio, floor and mezzanine", unreadFrom: 0 }, [
      ["c-c1", "Yuki Tanaka", 26 * H, "Fjord asked about the Studio on the 30th for a demo."],
      ["c-c2", "Lena Fischer", 25 * H, "It's free 9 to 12. I'll hold it until they confirm."],
    ]),
    channel(now, { id: "ops", kind: "channel", name: "building-ops", topic: "Issues, contractors and works", unreadFrom: 0 }, [
      ["c-o1", "Karim Haddad", 19 * H, "Canal Studio side door reader is acting up again. Ticket OPS-482.", { pinned: true }],
      ["c-o2", "Yuki Tanaka", 18 * H, "Supplier can come Tuesday morning."],
    ]),
    channel(now, { id: "dm-ines", kind: "dm", name: "Inès Laurent", unreadFrom: 0 }, [["c-d1", "Inès Laurent", 63, "Thanks for sorting the drinks. Can you send me the headcount by noon?"]]),
    channel(now, { id: "dm-yuki", kind: "dm", name: "Yuki Tanaka" }, [["c-d2", "Yuki Tanaka", 18 * H, "Fjord asked about a second studio, I'll forward the email."]]),
    channel(now, { answer: { author: "Noah Berger", text: "Yes, I'll walk them round at 11." }, id: "dm-noah", kind: "dm", name: "Noah Berger" }, [["c-d3", "Noah Berger", 26 * H, "Brightloom want a day pass before they join."]]),
  ];
}

/** A teammate mentions you in a channel a little after the demo first opens. */
export const LATE_MENTION = {
  afterMinutes: 3,
  channel: "ops",
  message: { author: "Karim Haddad", id: "c-o3", text: "@Salma the side door supplier wants a yes on the €240 part before tomorrow." },
};

export const ONLINE = ["Inès Laurent", "Lena Fischer", "Karim Haddad"];

// Help center

const EXTRA_ARTICLES: HelpArticle[] = [
  {
    blocks: [
      { text: "Each location has a few parking spaces for members' visitors. Ask the front desk a day ahead and we'll hold one for the morning or the afternoon.", type: "text" },
      { text: "Spaces are free for the first four hours.", type: "note" },
    ],
    collection: "access",
    helpful: [0, 0],
    id: "a8",
    searches: ["parking", "car"],
    status: "draft",
    title: "Parking for visitors",
    updated: "2026-12-26",
    views: [0, 0, 0, 0, 0, 0, 0],
  },
];

export const HELP = {
  articles: [...helpCenter.articles, ...EXTRA_ARTICLES],
  collections: helpCenter.collections,
  // "parking" became the draft above, so its gap is gone.
  gaps: [...helpCenter.gaps.filter((g) => g.term !== "parking"), { count: 9, term: "locker" }, { count: 6, term: "day pass" }],
};

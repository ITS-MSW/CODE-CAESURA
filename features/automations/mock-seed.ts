import { agentApprovals } from "@/demo/screens/agent-approvals";
import { agentRuns } from "@/demo/screens/agent-runs";
import { memberDirectory } from "@/demo/screens/member-directory";
import { receivables } from "@/demo/screens/receivables";
import { workflowReplay } from "@/demo/screens/workflow-replay";
import type { AgentDecision, AgentProposal, AgentRule } from "@/components/screens/agent-approvals";
import type { AgentStep } from "@/components/screens/agent-runs";
import type { AgentRun, FlowNode, StoredRun, Workflow } from "./types";

/**
 * What automations start with: the workflows that run the buildings and
 * the money, and the agents that work beside the team. Invoices, members
 * and issues are the ones Finance, Clients and Support really have.
 */

export const STAFF = memberDirectory.staff;
export const YOU = memberDirectory.you;
export const LOCATIONS = ["Atlas House", "Riverside", "Canal Studio"];
export const ALL_LOCATIONS = "All locations";

const MIN = 60_000;
const H = 60;
const D = 24 * H;
const ago = (now: number, minutes: number) => new Date(now - minutes * MIN).toISOString();

type RunSeed = Omit<StoredRun, "ranAt"> & { minutes: number };
type WorkflowSeed = Omit<Workflow, "runs" | "updatedAt" | "filter"> & { runs: RunSeed[]; updated: number };

const n = (id: string, kind: FlowNode["kind"], col: number, row: number, title: string, does: string, to?: FlowNode["to"]): FlowNode => ({ col, does, id, kind, row, title, to });

const invoice = (customer: string) => receivables.invoices.find((r) => r.customer === customer && r.late > 0);
const euro = (amount: number) => `€${amount.toLocaleString("en")}`;
const fjord = invoice("Fjord Robotics");
const vistula = invoice("Vistula Software");
const synergy = invoice("Synergy Tech");

/** The replay demo's badge workflow, which this module tells for its own members. */
const badgeDemo = workflowReplay.workflows?.find((w) => w.id === "wf-badge") ?? workflowReplay.workflows?.[0];
if (!badgeDemo) throw new Error("The workflow demo has no workflows.");
const badgeRuns = badgeDemo.runs;

const WORKFLOWS: WorkflowSeed[] = [
  {
    enabled: true,
    id: "wf-badge",
    location: ALL_LOCATIONS,
    name: badgeDemo.name,
    nodes: badgeDemo.nodes,
    owner: "Karim Haddad",
    // The demo's runs, told for the members and staff the other modules have.
    runs: [
      { ...run(badgeRuns[0]), label: "Amina Benali, Atlas House 4th floor", minutes: 40, path: badgeRuns[0]?.path.map((s) => (s.node === "active" ? { ...s, note: "Quantum Innovations, active" } : s)) ?? [] },
      { ...run(badgeRuns[1]), minutes: 78 },
      { ...run(badgeRuns[2]), label: "Sanne Smit, Canal Studio side door", minutes: 144 },
      { ...run(badgeRuns[3]), minutes: 23 * H },
      { ...run(badgeRuns[4]), minutes: 6 * D },
    ],
    source: "Door system",
    updated: 9 * D,
  },
  {
    enabled: true,
    id: "wf-late",
    location: ALL_LOCATIONS,
    name: "When an invoice is a week late",
    nodes: [
      n("start", "trigger", 1, 0, "Invoice 7 days late", "Starts when an open invoice passes 7 days past its due date.", [{ node: "card" }]),
      n("card", "check", 1, 1, "Card on file?", "Looks for a saved card that hasn't expired.", [
        { label: "Yes", node: "retry" },
        { label: "No", node: "ledger" },
      ]),
      n("retry", "action", 0, 2, "Retry the charge", "Charges the card again for what is left to pay.", [{ node: "paid" }]),
      n("ledger", "action", 2, 2, "Ask Ledger for a reminder", "Ledger drafts a reminder; it waits for a person before it goes.", [{ node: "wait" }]),
      n("paid", "check", 0, 3, "Paid?", "Reads the payment back from the provider.", [
        { label: "Yes", node: "receipt" },
        { label: "No", node: "ledger" },
      ]),
      n("receipt", "action", 0, 4, "Send the receipt", "Emails the receipt to the billing contact."),
      n("wait", "wait", 2, 3, "Wait 7 days", "Gives the member a week to pay.", [{ node: "owner" }]),
      n("owner", "action", 2, 4, "Tell the account owner", "Puts it in the owner's inbox with the invoice and the history."),
    ],
    owner: "Inès Laurent",
    runs: [
      {
        error: "The card was declined: expired 11/26.",
        id: "late-1",
        label: `Fjord Robotics, ${fjord?.number ?? "MW-2377"}`,
        minutes: 52,
        outcome: "failed",
        path: [
          { at: "09:00", node: "start", note: `${euro(fjord?.amount ?? 5760)}, ${fjord?.late ?? 38} days late` },
          { at: "09:00", node: "card", note: "Visa ending 0417" },
          { at: "09:01", node: "retry", note: "Declined: card expired" },
        ],
        retry: [
          { at: "Now", node: "ledger", note: "Reminder drafted for Karin Jansen" },
          { at: "Now", node: "wait", note: "Waiting until next week" },
        ],
      },
      {
        id: "late-2",
        label: `Vistula Software, ${vistula?.number ?? "MW-2402"}`,
        minutes: 3 * H,
        outcome: "waiting",
        path: [
          { at: "09:00", node: "start", note: `${euro(vistula?.amount ?? 1080)}, ${vistula?.late ?? 23} days late` },
          { at: "09:00", node: "card", note: "No card on file, pays by transfer" },
          { at: "09:01", node: "ledger", note: "Reminder waiting for approval" },
          { at: "09:01", node: "wait", note: "Until Jan 4" },
        ],
      },
      {
        id: "late-3",
        label: `Synergy Tech, ${synergy?.number ?? "MW-2306"}`,
        minutes: 2 * D,
        outcome: "done",
        path: [
          { at: "09:00", node: "start", note: `${euro(synergy?.amount ?? 12900)}, ${(synergy?.late ?? 71) - 2} days late` },
          { at: "09:00", node: "card", note: "No card on file" },
          { at: "09:02", node: "ledger", note: "Reminder approved by Inès" },
          { at: "Dec 19", node: "wait", note: "Waited 7 days" },
          { at: "Dec 26", node: "owner", note: "In Salma's inbox" },
        ],
      },
      {
        id: "late-4",
        label: "Halden Health, December invoice",
        minutes: 5 * D,
        outcome: "done",
        path: [
          { at: "09:00", node: "start", note: "€3,800, 7 days late" },
          { at: "09:00", node: "card", note: "Mastercard ending 2210" },
          { at: "09:00", node: "retry", note: "Charged €3,800" },
          { at: "09:01", node: "paid", note: "Paid in full" },
          { at: "09:01", node: "receipt", note: "Receipt sent to Mehdi Alami" },
        ],
      },
    ],
    source: "Finance",
    updated: 21 * D,
  },
  {
    enabled: true,
    id: "wf-noshow",
    location: ALL_LOCATIONS,
    name: "When nobody turns up for a room",
    nodes: [
      n("start", "trigger", 1, 0, "Booking starts", "Starts at the start time of every meeting room booking.", [{ node: "wait" }]),
      n("wait", "wait", 1, 1, "Wait 15 minutes", "Gives people time to arrive and check in.", [{ node: "in" }]),
      n("in", "check", 1, 2, "Checked in?", "Reads the room panel and the booking.", [
        { label: "Yes", node: "keep" },
        { label: "No", node: "release" },
      ]),
      n("keep", "action", 0, 3, "Keep the room", "Leaves the booking as it is."),
      n("release", "action", 2, 3, "Release the room", "Frees the rest of the slot for anyone to book.", [{ node: "tell" }]),
      n("tell", "action", 2, 4, "Tell the booker", "Sends a short note; the hours still count."),
    ],
    owner: "Lena Fischer",
    runs: [
      {
        id: "ns-1",
        label: "Halden Health, Room 2B",
        minutes: 35,
        outcome: "done",
        path: [
          { at: "13:00", node: "start", note: "Room 2B, 13:00 to 14:00" },
          { at: "13:15", node: "wait", note: "15 minutes" },
          { at: "13:15", node: "in", note: "Not checked in" },
          { at: "13:15", node: "release", note: "Room 2B free from 13:15" },
          { at: "13:15", node: "tell", note: "Note sent to Mehdi Alami" },
        ],
      },
      {
        id: "ns-2",
        label: "Fjord Robotics, The Studio",
        minutes: 4 * H,
        outcome: "done",
        path: [
          { at: "10:00", node: "start", note: "The Studio, 10:00 to 11:30" },
          { at: "10:15", node: "wait", note: "15 minutes" },
          { at: "10:15", node: "in", note: "Checked in at 10:04" },
          { at: "10:15", node: "keep", note: "Kept" },
        ],
      },
      {
        id: "ns-3",
        label: "Lotus Commerce, The Loft",
        minutes: 2 * H,
        outcome: "waiting",
        path: [
          { at: "13:30", node: "start", note: "The Loft, 13:30 to 15:00" },
          { at: "13:30", node: "wait", note: "Waiting until 13:45" },
        ],
      },
    ],
    source: "Bookings",
    updated: 40 * D,
  },
  {
    enabled: true,
    id: "wf-guest",
    location: ALL_LOCATIONS,
    name: "When a guest signs in",
    nodes: [
      n("start", "trigger", 1, 0, "Guest signs in", "Starts when a guest taps in on the front desk tablet.", [{ node: "host" }]),
      n("host", "action", 1, 1, "Message the host", "Tells the member who invited them, by app and email.", [{ node: "wait" }]),
      n("wait", "wait", 1, 2, "Wait 10 minutes", "Waits for the host to come down.", [{ node: "met" }]),
      n("met", "check", 1, 3, "Host came down?", "Reads the host's badge at the lobby gate.", [
        { label: "Yes", node: "done" },
        { label: "No", node: "desk" },
      ]),
      n("done", "action", 0, 4, "Close the visit", "Marks the guest as met."),
      n("desk", "action", 2, 4, "Call the host's desk", "Asks the front desk to call up."),
    ],
    owner: "Noah Berger",
    runs: [
      {
        id: "gu-1",
        label: "Daniel Ortega for Synergy Tech",
        minutes: 18,
        outcome: "waiting",
        path: [
          { at: "10:02", node: "start", note: "Signed in at Atlas House" },
          { at: "10:02", node: "host", note: "Rachid Haddad told" },
          { at: "10:02", node: "wait", note: "Waiting until 10:12" },
        ],
      },
      {
        id: "gu-2",
        label: "Astrid Lindqvist for Vistula Software",
        minutes: 26 * H,
        outcome: "done",
        path: [
          { at: "09:58", node: "start", note: "Signed in at Riverside" },
          { at: "09:58", node: "host", note: "Miguel Ferreira told" },
          { at: "10:08", node: "wait", note: "10 minutes" },
          { at: "10:08", node: "met", note: "Not at the gate" },
          { at: "10:08", node: "desk", note: "Front desk called up" },
        ],
      },
    ],
    source: "Front desk",
    updated: 60 * D,
  },
  {
    enabled: true,
    id: "wf-cold",
    location: "Riverside",
    name: "When an office goes cold",
    nodes: [
      n("start", "trigger", 1, 0, "Room below 18°C", "Starts when a room sensor reads under 18°C for 30 minutes in opening hours.", [{ node: "let" }]),
      n("let", "check", 1, 1, "Office let?", "Looks up who rents the room.", [
        { label: "Yes", node: "issue" },
        { label: "No", node: "log" },
      ]),
      n("issue", "action", 0, 2, "Open an urgent issue", "Opens an issue for building operations at priority urgent.", [{ node: "member" }]),
      n("member", "action", 0, 3, "Tell the member", "Lets the office manager know it's being fixed."),
      n("log", "action", 2, 2, "Log it for facilities", "Adds it to the weekly facilities report."),
    ],
    owner: "Karim Haddad",
    runs: [
      {
        id: "co-1",
        label: "Office 3.2, Lotus Commerce",
        minutes: 26 * H,
        outcome: "done",
        path: [
          { at: "06:40", node: "start", note: "16°C since 06:10" },
          { at: "06:40", node: "let", note: "Lotus Commerce, 15 seats" },
          { at: "06:41", node: "issue", note: "OPS-479 opened" },
          { at: "06:41", node: "member", note: "Tiago Ferreira told" },
        ],
      },
      {
        id: "co-2",
        label: "Upper bay, Riverside",
        minutes: 3 * D,
        outcome: "done",
        path: [
          { at: "07:12", node: "start", note: "17.4°C since 06:42" },
          { at: "07:12", node: "let", note: "Open desks" },
          { at: "07:12", node: "log", note: "Added to this week's report" },
        ],
      },
    ],
    source: "Sensors",
    updated: 30 * D,
  },
  {
    enabled: false,
    id: "wf-welcome",
    location: ALL_LOCATIONS,
    name: "When a contract is signed",
    nodes: [
      n("start", "trigger", 1, 0, "Contract signed", "Starts when the last signer signs.", [{ node: "badges" }]),
      n("badges", "action", 1, 1, "Order badges", "Orders one badge per seat, ready on move-in day.", [{ node: "wait" }]),
      n("wait", "wait", 1, 2, "Wait for move-in day", "Waits until the contract starts.", [{ node: "desks" }]),
      n("desks", "check", 1, 3, "Desks placed?", "Looks for desks assigned on the floor plan.", [
        { label: "Yes", node: "welcome" },
        { label: "No", node: "task" },
      ]),
      n("welcome", "action", 0, 4, "Send the welcome email", "Sends the first-week guide and the Wi-Fi details."),
      n("task", "action", 2, 4, "Open a task for ops", "Asks operations to place the desks before 9:00."),
    ],
    owner: "Salma Idrissi",
    runs: [
      {
        id: "we-1",
        label: "Riviera Labs, 6 desks",
        minutes: 2 * H,
        outcome: "waiting",
        path: [
          { at: "16:02", node: "start", note: "Signed by Catarina Costa" },
          { at: "16:02", node: "badges", note: "6 badges ordered" },
          { at: "16:02", node: "wait", note: "Until Feb 1" },
        ],
        test: true,
      },
    ],
    source: "Contracts",
    updated: 2 * D,
  },
];

function run(r: (typeof badgeRuns)[number] | undefined) {
  if (!r) throw new Error("The workflow demo has fewer runs than expected.");
  const { at, ...rest } = r;
  void at;
  return rest;
}

export function seedWorkflows(now: number): Workflow[] {
  return WORKFLOWS.map(({ runs, updated, ...w }) => ({
    ...w,
    filter: "all",
    runs: runs.map(({ minutes, ...r }) => ({ ...r, ranAt: ago(now, minutes) })),
    updatedAt: ago(now, updated),
  }));
}

// Agents

/** Meridian's agents, named the same in runs and approvals. */
export const AGENTS = [
  { ...agent("invoice"), name: "Ledger" },
  { ...agent("booking"), name: "Concierge" },
  { ...agent("facilities"), name: "Keeper" },
  { ...agent("tours"), name: "Quill", purpose: "Writes follow-ups and posts for members" },
];
function agent(id: string) {
  const found = agentRuns.agents.find((a) => a.id === id);
  if (!found) throw new Error(`The agent runs demo has no ${id} agent.`);
  return found;
}

const chase = (customer: string): AgentStep[] => {
  const r = invoice(customer);
  const amount = euro(r?.amount ?? 0);
  return [
    { detail: `${r?.number} is ${r?.late} days late, ${amount}.`, input: `{ "invoice": "${r?.number}", "amount": ${r?.amount}, "currency": "EUR" }`, kind: "read", ms: 420, title: "Read the invoice" },
    { detail: r?.reminded ? `Last reminder went out ${r.reminded}; no reply.` : "No reminder yet.", kind: "read", ms: 610, title: "Checked the payment history" },
    { detail: `${customer} is at ${r?.location}.`, kind: "read", ms: 380, title: "Looked up the account" },
    { detail: "Friendly tone: they usually pay within a week of a reminder.", kind: "think", ms: 1900, title: "Chose how to word it" },
    { detail: `Email to ${r?.contact}, signed by the account owner.`, kind: "draft", ms: 2400, title: "Wrote the email" },
    { detail: "Emails to members wait for a person.", kind: "gate", ms: 0, title: "Waiting for approval" },
    { detail: "Sent from ines@meridian.works.", kind: "send", ms: 700, title: "Send the email" },
    { detail: "Check again in a week.", kind: "schedule", ms: 300, title: "Set a follow-up" },
  ];
};

/** The demo's runs, with the invoice chaser's on the invoices Finance has open. */
export function seedRuns(): AgentRun[] {
  const byId = new Map(agentRuns.runs.map((r) => [r.id, r]));
  const keep = ["r-b31", "r-b30", "r-b29", "r-f12", "r-t4"].map((id) => byId.get(id)).filter((r): r is AgentRun => !!r);
  const heritage = invoice("Heritage Manufacturing");
  return [
    {
      agent: "invoice",
      cost: 0.041,
      draft: {
        body: `Hi Karin,\n\nYour invoice ${fjord?.number} (${euro(fjord?.amount ?? 0)}) didn't go through because the card on file expired in November.\n\nCould you update the card this week? Badges keep working until Jan 3.\n\nThanks,\nInès`,
        subject: `Your invoice ${fjord?.number}`,
        to: fjord?.contact ?? "",
      },
      id: "r-chase-fjord",
      reached: 5,
      started: "09:01",
      status: "waiting",
      steps: chase("Fjord Robotics"),
      title: `Fjord Robotics, ${fjord?.number}`,
      trigger: "schedule",
    },
    {
      agent: "invoice",
      cost: 0.032,
      id: "r-chase-vistula",
      started: "08:40",
      status: "done",
      steps: [
        { detail: `${vistula?.number} is ${vistula?.late} days late.`, kind: "read", ms: 400, title: "Read the invoice" },
        { detail: "Vistula has paid every invoice this year.", kind: "think", ms: 1200, title: "Chose how to word it" },
        { detail: "Approved by Inès Laurent at 08:44.", kind: "gate", ms: 0, title: "Approved" },
        { detail: "Sent from ines@meridian.works.", kind: "send", ms: 600, title: "Sent the email" },
      ],
      title: `Vistula Software, ${vistula?.number}`,
      trigger: "schedule",
    },
    {
      agent: "invoice",
      cost: 0.018,
      error: "The payment provider didn't answer within 20 seconds.",
      id: "r-chase-heritage",
      started: "08:15",
      status: "failed",
      steps: [
        { detail: `${heritage?.number}, ${euro(heritage?.amount ?? 0)}.`, kind: "read", ms: 420, title: "Read the invoice" },
        { detail: "Request timed out after 20 s.", input: `{ "provider": "payments", "invoice": "${heritage?.number}", "timeout": 20000 }`, kind: "fail", ms: 20000, title: "Checked the payment history" },
      ],
      title: `Heritage Manufacturing, ${heritage?.number}`,
      trigger: "schedule",
    },
    ...keep.map((r) => (r.id === "r-f12" ? { ...r, steps: r.steps.map((s) => (s.kind === "read" && s.title === "Read the ticket" ? { ...s, detail: "Lotus Commerce: “Office 3.2 is freezing.”" } : s)) } : r)),
  ];
}
export const INCOMING_RUNS = agentRuns.incoming ?? [];

// Approvals

/** Ledger's reminders, for the late invoices Finance has, oldest reminder first. */
function reminder(id: string, customer: string, first: string, minutesAgo: number, why: string): AgentProposal {
  const r = invoice(customer);
  const amount = euro(r?.amount ?? 0);
  return {
    action: "reminder",
    agent: "Ledger",
    confidence: 0.9,
    draft: `Hi ${first},\n\nA quick reminder that invoice ${r?.number} for ${amount} is ${r?.late} days past due. You can pay it from the member portal.\n\nThanks,\nInès`,
    editable: "To",
    fields: [
      ["Invoice", r?.number ?? ""],
      ["Amount", amount],
      ["Overdue", `${r?.late} days`],
      ["To", r?.contact ?? ""],
    ],
    id,
    minutesAgo,
    risk: "low",
    sources: [r?.number ?? "", `${customer} account`],
    target: customer,
    title: "Send a payment reminder",
    why,
  };
}

const RENAME: Record<string, string> = { Atlas: "Concierge" };
const demoProposal = (id: string) => {
  const p = agentApprovals.proposals.find((x) => x.id === id);
  if (!p) throw new Error(`The approvals demo has no ${id}.`);
  return { ...p, agent: RENAME[p.agent] ?? p.agent };
};

export function seedProposals(): AgentProposal[] {
  return [
    demoProposal("p6"),
    { ...demoProposal("p3"), why: "Office 3.2 had no heating for 2 days (OPS-479). The house rules give a pro-rata credit for an office that can't be used: 2 of 22 working days of €3,400 is about €310 after rounding." },
    reminder("p1", "Fjord Robotics", "Karin", 18, "The card on file expired and the retry was declined. Fjord usually pays within a week of a reminder."),
    demoProposal("p4"),
    reminder("p2", "Vistula Software", "Kasia", 31, "Second reminder for this invoice. Vistula has paid every invoice this year, usually a few days late."),
    demoProposal("p7"),
    reminder("p5", "Heritage Manufacturing", "Ahmet", 52, "No reply to the last reminder, and their plan is paused."),
    { ...demoProposal("d1"), fields: [["Person", "Pierre Martin, Synergy Tech"], ["Badge", "Atlas House, weekdays"], ["From", "Jan 2"]] },
    demoProposal("d2"),
  ];
}
export const INCOMING_PROPOSALS: AgentProposal[] = [{ ...reminder("p8", "Oakline Studio", "Leila", 0, "Oakline usually pays within two days of a reminder."), confidence: 0.93 }];
export const SEED_DECIDED: AgentDecision[] = agentApprovals.decided ?? [];
export const SEED_RULES: AgentRule[] = agentApprovals.rules ?? [];

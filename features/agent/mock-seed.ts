import type { ChatAgent } from "@/components/screens/agent-chat";

/** What Settings keeps for each agent beyond its access, by agent id. */
export const LIMITS: Record<string, { instructions: string; dailyRuns: number; sendLimit: number }> = {
  concierge: { dailyRuns: 20, instructions: "Hold rooms for tours and meetings. Ask before booking anything that costs a member money.", sendLimit: 10 },
  ledger: { dailyRuns: 12, instructions: "Chase invoices 7 days late. Be warm on the first reminder, firm on the third.", sendLimit: 20 },
};

/** Meridian's agents and what each can run in this demo. Replies are scripted; the adapter in `service.ts` is where a real model goes. */
export const AGENTS: ChatAgent[] = [
  {
    access: [
      { id: "invoices", label: "Invoices", mode: "auto" },
      { id: "mail", label: "Send email", mode: "ask" },
      { id: "refunds", label: "Refunds", mode: "off" },
    ],
    id: "ledger",
    name: "Ledger",
    prompts: [
      {
        label: "Chase what Fjord Robotics owes",
        sources: ["MW-2201", "MW-2377", "Fjord Robotics"],
        steps: [
          { kind: "think", text: "Two invoices are open and two reminders went unanswered. This one should go to the billing contact and offer a split." },
          { input: "client: Fjord Robotics, status: overdue", kind: "tool", name: "Search invoices", result: "2 invoices, €10,180, oldest 118 days" },
          { input: "last 90 days", kind: "tool", name: "Check past reminders", result: "Reminded Nov 18 and Dec 3, no reply" },
          {
            action: "Send a reminder to Fjord Robotics",
            kind: "approve",
            preview: "Hi Karin,\n\nMW-2201 (€4,420) and MW-2377 (€5,760) are still open. Could you tell me when they'll be paid? We can split them if that helps.\n\nSalma",
            targets: [
              { id: "m-fjord", kind: "member", label: "Fjord Robotics" },
              { id: "MW-2201", kind: "invoice" },
              { id: "MW-2377", kind: "invoice" },
            ],
          },
          { kind: "text", text: "Sent. I'll look for a reply on Monday and flag [[member:m-fjord|Fjord Robotics]] if nothing comes back." },
        ],
      },
      {
        label: "Send a final reminder to Synergy Tech",
        sources: ["MW-2306", "Synergy Tech"],
        steps: [
          { input: "client: Synergy Tech, status: overdue", kind: "tool", name: "Search invoices", result: "MW-2306, €12,900, 71 days late" },
          { kind: "think", text: "Two reminders went out with no reply. A final one should name a date and say what happens after it." },
          {
            action: "Send a final reminder to Synergy Tech",
            kind: "approve",
            preview: "Hi Omar,\n\nMW-2306 (€12,900) is now 71 days late. Could you settle it by January 9? After that we'll need to pause the meeting room credits on the account.\n\nSalma",
            targets: [
              { id: "MW-2306", kind: "invoice" },
              { id: "m-synergy", kind: "member", label: "Synergy Tech" },
            ],
          },
          { kind: "text", text: "Sent. I'll check for payment on January 9 and tell you before anything is paused for [[member:m-synergy|Synergy Tech]]." },
        ],
      },
      {
        label: "What's overdue this week?",
        sources: ["Receivables"],
        steps: [
          { input: "status: overdue", kind: "tool", name: "Search invoices", result: "8 invoices, €48,630" },
          { kind: "text", text: "Eight invoices are overdue, €48,630 in all. The largest is [[invoice:MW-2306]] from Synergy Tech at €12,900, 71 days late." },
        ],
      },
    ],
    role: "Finance",
  },
  {
    access: [
      { id: "bookings", label: "Bookings", mode: "auto" },
      { id: "leads", label: "Leads", mode: "auto" },
      { id: "mail", label: "Send email", mode: "ask" },
    ],
    id: "concierge",
    name: "Concierge",
    prompts: [
      {
        label: "Book a room for Kestrel's tour",
        sources: ["Kestrel Labs", "Rooms"],
        steps: [
          { input: "Monday, 8 seats, Riverside", kind: "tool", name: "Find free rooms", result: "Wharf, 10:00 to 11:30" },
          { action: "Hold the Wharf for Kestrel Labs", kind: "approve", preview: "Wharf · Monday 10:00 to 11:30 · 8 seats\nTour for Kestrel Labs", targets: [{ id: "r-wharf", kind: "room", label: "Wharf" }, { id: "l-kestrel", kind: "lead", label: "Kestrel Labs" }] },
          { kind: "text", text: "The [[room:r-wharf|Wharf]] is held for Monday at 10:00. I added it to [[lead:l-kestrel|Kestrel Labs]]." },
        ],
      },
      {
        label: "Move Tuesday's board meeting to the Boardroom",
        sources: ["Boardroom", "Bookings"],
        steps: [
          { input: "Tuesday, 14 seats, Atlas House", kind: "tool", name: "Find free rooms", result: "Boardroom, 14:00 to 16:00" },
          { action: "Move the board meeting to the Boardroom", kind: "approve", preview: "Boardroom · Tuesday 14:00 to 16:00 · 14 seats\nMoved from Room 2B; guests get the new room by mail.", targets: [{ id: "r-boardroom", kind: "room", label: "Boardroom" }] },
          { kind: "text", text: "Moved to the [[room:r-boardroom|Boardroom]]. Guests have the new room in their invite." },
        ],
      },
    ],
    role: "Front desk",
  },
];

/** Earlier chats, newest first, `ago` minutes back. Each replays one of its agent's prompts. */
export const HISTORY = [
  { agent: "ledger", ago: 12, id: "w1", preview: "Waiting for you to approve the reminder.", prompt: "Send a final reminder to Synergy Tech", status: "waiting" as const, waiting: true },
  { agent: "concierge", ago: 60, id: "w2", preview: "Waiting for you to approve the move.", prompt: "Move Tuesday's board meeting to the Boardroom", status: "waiting" as const, waiting: true },
  { agent: "ledger", ago: 25, id: "h1", preview: "Sent. I'll look for a reply on Monday.", prompt: "Chase what Fjord Robotics owes", status: "done" as const },
  { agent: "concierge", ago: 130, id: "h2", preview: "The Wharf is held for Monday at 10:00.", prompt: "Book a room for Kestrel's tour", status: "done" as const },
  { agent: "ledger", ago: 1500, id: "h3", preview: "Eight invoices are overdue, €48,630 in all.", prompt: "What's overdue this week?", status: "done" as const },
];

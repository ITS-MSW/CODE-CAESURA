import type { Board } from "@/components/screens/whiteboard";

/** The team's first boards: a floor layout, an opening plan and a season of events. Ids stay the same across visits. */
export function seedBoards(): Board[] {
  return [
    {
      id: "bd-canal-3",
      items: [
        { h: 64, id: "c-title", kind: "text", text: "Canal Studio · floor 3", w: 320, x: 0, y: -120 },
        { h: 230, id: "c-west", kind: "rect", text: "West wing", w: 300, x: 0, y: -40 },
        { h: 230, id: "c-east", kind: "rect", text: "East wing", w: 300, x: 370, y: -40 },
        { h: 100, id: "c-quiet", kind: "note", text: "Quiet desks along the canal windows, 18 seats", tone: "sage", w: 130, x: 20, y: 10 },
        { h: 100, id: "c-booths", kind: "note", text: "Four phone booths by the stairs", tone: "paper", w: 130, x: 150, y: 70 },
        { h: 100, id: "c-kitchen", kind: "note", text: "Kitchen on the east wall, a bigger table", tone: "sand", w: 130, x: 390, y: 10 },
        { h: 100, id: "c-halcyon", kind: "note", text: "Halcyon Bio asks for a closed office for 12", tone: "lavender", w: 130, x: 520, y: 70 },
        { h: 110, id: "c-lounge", kind: "ellipse", text: "Lounge", w: 170, x: 250, y: 250 },
        { h: 100, id: "c-lockers", kind: "note", text: "Lockers or a bike room?", tone: "mist", w: 130, x: 40, y: 250 },
        { h: 100, id: "c-budget", kind: "note", text: "Budget check with Inès before Jan 15", tone: "ink", w: 130, x: 500, y: 250 },
      ],
      links: [
        { from: "c-booths", id: "c-l1", to: "c-lounge" },
        { from: "c-kitchen", id: "c-l2", to: "c-lounge" },
        { from: "c-lockers", id: "c-l3", to: "c-lounge" },
        { from: "c-halcyon", id: "c-l4", to: "c-budget" },
      ],
      name: "Canal Studio 3rd floor layout",
      owner: "Inès Laurent",
    },
    {
      id: "bd-riverside-open",
      items: [
        { h: 64, id: "r-title", kind: "text", text: "Riverside opening", w: 280, x: 0, y: -100 },
        { h: 90, id: "r-1", kind: "rect", text: "Fit-out done", w: 160, x: 0, y: 0 },
        { h: 90, id: "r-2", kind: "rect", text: "Soft opening for members", w: 160, x: 220, y: 0 },
        { h: 90, id: "r-3", kind: "rect", text: "Open house", w: 160, x: 440, y: 0 },
        { h: 100, id: "r-n1", kind: "note", text: "Invite the brokers who brought Westbrook", tone: "lavender", w: 140, x: 440, y: 130 },
        { h: 100, id: "r-n2", kind: "note", text: "Badge readers tested on every door", tone: "sage", w: 140, x: 0, y: 130 },
        { h: 100, id: "r-n3", kind: "note", text: "Coffee partner for the first month", tone: "sand", w: 140, x: 220, y: 130 },
      ],
      links: [
        { from: "r-1", id: "r-l1", to: "r-2" },
        { from: "r-2", id: "r-l2", to: "r-3" },
      ],
      name: "Riverside opening plan",
      owner: "Noah Berger",
    },
    {
      id: "bd-q1-events",
      items: [
        { h: 100, id: "q-1", kind: "note", text: "January: members' breakfast at Atlas House", tone: "sand", w: 150, x: 0, y: 0 },
        { h: 100, id: "q-2", kind: "note", text: "February: founders' talk at Canal Studio", tone: "lavender", w: 150, x: 180, y: 0 },
        { h: 100, id: "q-3", kind: "note", text: "March: Riverside open house", tone: "sage", w: 150, x: 360, y: 0 },
        { h: 100, id: "q-4", kind: "note", text: "Ask members what they'd come to", tone: "mist", w: 150, x: 180, y: 150 },
      ],
      links: [{ from: "q-4", id: "q-l1", to: "q-2" }],
      name: "Q1 member events",
      owner: "Salma Idrissi",
    },
  ];
}

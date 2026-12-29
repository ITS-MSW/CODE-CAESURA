import type { MailLabel, MailPerson, MailSnippet } from "@/components/screens/mail-client";
import { STAFF, YOU } from "@/features/clients/mock-seed";
import { staffEmail } from "@/features/contracts/mock-seed";
import type { StoredThread } from "./types";

export { STAFF, YOU };

/** The shared address the team writes from. */
export const MAILBOX: MailPerson = { email: "hello@meridian.works", name: "Meridian Works" };

export const LABELS: MailLabel[] = [
  { id: "billing", name: "Billing", tone: "amber" },
  { id: "tours", name: "Tours", tone: "teal" },
  { id: "renewals", name: "Renewals", tone: "violet" },
  { id: "access", name: "Access", tone: "orange" },
  { id: "urgent", name: "Urgent", tone: "red" },
];

export const SNIPPETS: MailSnippet[] = [
  { body: "Hi {first},\n\nThanks for getting in touch. I'll come back to you today with the details.\n\nBest,", id: "sn-thanks", name: "Thanks, on it" },
  { body: "Hi {first},\n\nYour tour is confirmed. Ask for us at the front desk when you arrive; visitor passes are ready from 08:30.\n\nSee you soon,", id: "sn-tour", name: "Tour confirmed" },
  { body: "Hi {first},\n\nThe invoice is attached. Payment is due within 14 days by card or transfer.\n\nThanks,", id: "sn-invoice", name: "Invoice attached" },
  { body: "Hi {first},\n\nYour renewal is coming up. Shall I send over the updated terms for another twelve months?\n\nBest,", id: "sn-renewal", name: "Renewal check-in" },
];

const pad = (n: number) => String(n).padStart(2, "0");
/** Local "YYYY-MM-DDTHH:MM" of a real moment. */
export const localAt = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const ago = (minutes: number) => localAt(Date.now() - minutes * 60_000);
const H = 60;
const D = 24 * H;
const staff = (name: string): MailPerson => ({ email: staffEmail(name), name });
const p = (name: string, email: string): MailPerson => ({ email, name });

const imane = p("Imane Benali", "imane@northwind.io");
const catarina = p("Catarina Oliveira", "catarina@bosphorus.com.tr");
const youssef = p("Youssef Alami", "youssef@quantum-innov.ma");
const karin = p("Karin Jansen", "karin@fjordrobotics.no");
const leila = p("Leila Meijer", "leila@oaklinestudio.com");
const zineb = p("Zineb Haddad", "zineb@saffronfoods.com");
const mariana = p("Mariana Martins", "mariana@atlaslegal.pt");
const eva = p("Eva de Vries", "eva@kestreldesign.nl");
const ines = p("Inés Varga", "ines.varga@halcyon.bio");
const felix = p("Felix Brandt", "felix@saltmarshrobotics.pt");
const daniel = p("Daniel Achterberg", "daniel@orchardlegal.nl");
const marta = p("Marta Nowak", "marta@ferrouslogistics.ma");
const tom = p("Tom Okafor", "tom@juniperledger.pt");

const [salma = YOU, noah = YOU, inesL = YOU, karim = YOU, lena = YOU, yuki = YOU] = STAFF;

/**
 * The shared mailbox on a first visit: conversations with clients, leads
 * and contracts the other modules know, by their ids. Times are relative
 * to the first visit, so the mailbox always opens fresh. A contract
 * conversation names its client; the service finds that client's contract.
 */
export function seedThreads(): StoredThread[] {
  return [
    {
      assignee: lena,
      folder: "inbox",
      id: "ml-1001",
      labels: ["access", "urgent"],
      messages: [{ at: ago(18), body: "Hi team,\n\nTwo of our new starters can't get through the Riverside turnstiles this morning. Their badges show as active in the portal. Could someone check before our 11:00 client visit?\n\nThanks,\nKarin", from: karin, id: "ml-1001-1", to: [MAILBOX] }],
      record: { id: "c06", kind: "client", label: "Fjord Robotics" },
      subject: "Badges not opening the turnstiles",
      unread: true,
    },
    {
      folder: "inbox",
      id: "ml-1002",
      labels: ["tours"],
      messages: [
        { at: ago(2 * D + 3 * H), body: "Hello,\n\nWe're a team of nine looking for a private office from February. Could we see Atlas House this week?\n\nInés", from: ines, id: "ml-1002-1", to: [MAILBOX] },
        { at: ago(2 * D + 2 * H), body: "Hi Inés,\n\nOf course. Thursday at 10:00 or Friday at 14:00 both work on our side. Which suits you?\n\nBest,\nSalma", by: salma, from: MAILBOX, id: "ml-1002-2", to: [ines] },
        { at: ago(52), body: "Thursday at 10:00 is perfect. I'll bring our office manager along.\n\nInés", from: ines, id: "ml-1002-3", to: [MAILBOX] },
      ],
      record: { id: "ld-1042", kind: "lead", label: "Halcyon Bio" },
      subject: "Private office for nine from February",
      unread: true,
    },
    {
      assignee: noah,
      folder: "inbox",
      id: "ml-1003",
      labels: ["renewals"],
      messages: [{ at: ago(3 * H + 10), body: "Hi,\n\nBefore we sign the renewal, can you confirm the two extra lockers are included at the same rate?\n\nCatarina", attachments: [{ id: "ml-1003-a1", name: "Bosphorus renewal markup.pdf", size: 284_000 }], from: catarina, id: "ml-1003-1", to: [MAILBOX], cc: [staff(lena)] }],
      record: { id: "c02", kind: "contract", label: "Bosphorus Systems" },
      subject: "Renewal: lockers at the same rate?",
      unread: true,
    },
    {
      assignee: karim,
      folder: "inbox",
      id: "ml-1004",
      labels: ["billing"],
      messages: [
        { at: ago(D + 5 * H), body: "Hello,\n\nWe were charged twice for meeting room hours in December. Could you look into it?\n\nEva", from: eva, id: "ml-1004-1", to: [MAILBOX] },
        { at: ago(D + 4 * H), body: "Hi Eva,\n\nYou're right, one charge was duplicated. A credit note is on its way and will show on your next invoice.\n\nKarim", by: karim, from: MAILBOX, id: "ml-1004-2", to: [eva] },
        { at: ago(6 * H), body: "Thanks Karim, much appreciated.", from: eva, id: "ml-1004-3", to: [MAILBOX] },
      ],
      record: { id: "c12", kind: "client", label: "Kestrel Design" },
      starred: true,
      subject: "Meeting room hours charged twice",
    },
    {
      folder: "inbox",
      id: "ml-1005",
      labels: ["tours"],
      messages: [{ at: ago(5 * H), body: "Hi there,\n\nCould we move our Canal Studio tour to next Tuesday? Our founder is travelling this week.\n\nFelix", from: felix, id: "ml-1005-1", to: [MAILBOX] }],
      record: { id: "ld-1027", kind: "lead", label: "Saltmarsh Robotics" },
      subject: "Moving our tour to Tuesday",
      unread: true,
    },
    {
      assignee: salma,
      folder: "inbox",
      id: "ml-1006",
      messages: [{ at: ago(D + 2 * H), body: "Hi Salma,\n\nWe're hosting an investor breakfast on the 14th for about thirty people. Is the Atlas House event space free from 08:00 to 10:30?\n\nImane", from: imane, id: "ml-1006-1", to: [MAILBOX] }],
      record: { id: "c01", kind: "client", label: "Northwind Analytics" },
      subject: "Event space on the 14th",
    },
    {
      assignee: inesL,
      folder: "inbox",
      id: "ml-1007",
      labels: ["renewals"],
      messages: [{ at: ago(2 * D + 6 * H), body: "Hello,\n\nWe'd like to add four desks from March. Does that change our contract term?\n\nLeila", from: leila, id: "ml-1007-1", to: [MAILBOX] }],
      record: { id: "c09", kind: "contract", label: "Oakline Studio" },
      subject: "Four more desks from March",
    },
    {
      folder: "inbox",
      id: "ml-1008",
      labels: ["billing"],
      messages: [{ at: ago(3 * D + 2 * H), body: "Hi,\n\nCould you send our VAT number on the invoices from now on? It's in the attached letter.\n\nZineb", attachments: [{ id: "ml-1008-a1", name: "VAT registration.pdf", size: 96_000 }], from: zineb, id: "ml-1008-1", to: [MAILBOX] }],
      record: { id: "c10", kind: "client", label: "Saffron Foods" },
      subject: "VAT number on invoices",
    },
    {
      assignee: inesL,
      folder: "inbox",
      id: "ml-1009",
      messages: [
        { at: ago(4 * D), body: "Hi Inès,\n\nWe've reviewed the proposal. Is the 8% discount still available if we sign by Friday?\n\nDaniel", from: daniel, id: "ml-1009-1", to: [MAILBOX] },
        { at: ago(4 * D - 3 * H), body: "Hi Daniel,\n\nYes, it holds until Friday. I'll send the contract over as soon as you confirm.\n\nInès", by: inesL, from: MAILBOX, id: "ml-1009-2", to: [daniel] },
      ],
      record: { id: "ld-1019", kind: "lead", label: "Orchard Legal" },
      subject: "Proposal discount",
    },
    {
      assignee: yuki,
      folder: "sent",
      id: "ml-1010",
      messages: [{ at: ago(D + 7 * H), body: "Hi Tom,\n\nThanks for your interest in Meridian Works. Would a short call on Wednesday help you compare our plans?\n\nYuki", by: yuki, from: MAILBOX, id: "ml-1010-1", to: [tom] }],
      record: { id: "ld-1024", kind: "lead", label: "Juniper Ledger" },
      subject: "Plans for Juniper Ledger",
    },
    {
      assignee: lena,
      draft: { attachments: [], body: "Hi Marta,\n\nAttached is the floor plan for the Riverside suite we discussed. ", cc: [], mode: "reply", subject: "Re: Floor plan for the Riverside suite", to: [marta] },
      folder: "inbox",
      id: "ml-1011",
      messages: [{ at: ago(D + 9 * H), body: "Hi Lena,\n\nCould you share the floor plan before our board meets on Monday?\n\nMarta", from: marta, id: "ml-1011-1", to: [MAILBOX] }],
      record: { id: "ld-1034", kind: "lead", label: "Ferrous Logistics" },
      subject: "Floor plan for the Riverside suite",
    },
    {
      folder: "archive",
      id: "ml-1012",
      messages: [{ at: ago(9 * D), body: "Hi,\n\nThe new parking permits arrived, thank you! All sorted.\n\nMariana", from: mariana, id: "ml-1012-1", to: [MAILBOX] }],
      record: { id: "c11", kind: "client", label: "Atlas Legal" },
      subject: "Parking permits",
    },
    {
      assignee: salma,
      folder: "inbox",
      id: "ml-1013",
      labels: ["access"],
      messages: [{ at: ago(4 * H), body: "Hi,\n\nOur CTO starts on Monday. Can we have a key card and a desk by the window at Atlas House?\n\nYoussef", from: youssef, id: "ml-1013-1", to: [MAILBOX] }],
      record: { id: "c04", kind: "client", label: "Quantum Innovations" },
      subject: "Key card for our new CTO",
    },
  ];
}

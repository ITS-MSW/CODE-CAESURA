import type { RenewalSignal } from "@/components/screens/member-profile";
import { memberProfile } from "@/demo/screens/member-profile";
import { hash } from "@/lib/names";
import type { Member, MemberContact, MemberProfileData, Plan } from "./types";

/**
 * Builds the full profile of a member company from its directory record,
 * the way a backend would join invoices, badges and activity. Only the
 * mock service uses this; a real backend returns the profile itself.
 */

type Profile = MemberProfileData;

const DAY = 86_400_000;
const FIRST = ["Amara", "Jonas", "Mei", "Oskar", "Ingrid", "Rafael", "Sana", "Theo", "Lucía", "Emeka", "Hanne", "Kofi", "Priya", "Mateus", "Elif", "Noor", "Viktor", "Aiko", "Bruno", "Clara"];
const LAST = ["Okafor", "Eide", "Chen", "Dahl", "Moe", "Duarte", "Rahman", "Brandt", "Ortega", "Mensah", "Riis", "Asante", "Nair", "Costa", "Yılmaz", "Haddad", "Novak", "Sato", "Ferreira", "Lindqvist"];
const ROLES = ["Engineer", "Designer", "Operations", "Finance", "Sales", "Product", "Research", "Marketing"];
const SEEN = ["Today", "Today", "Today", "Yesterday", "Dec 23", "Dec 18", "Dec 9"];
const BRANDS = ["Visa", "Mastercard", "Amex"];

function seeded(seed: number) {
  let t = seed;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
const longDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { day: "numeric", month: "short", timeZone: "UTC", year: "numeric" });
const monthYear = (ym: string) => new Date(`${ym}-01T12:00:00Z`).toLocaleDateString("en-US", { month: "short", timeZone: "UTC", year: "numeric" });
const desks = (n: number) => `${n} ${n === 1 ? "desk" : "desks"}`;
const money = (n: number) => new Intl.NumberFormat("en-IE", { currency: "EUR", maximumFractionDigits: 0, style: "currency" }).format(n);
const shortDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { day: "numeric", month: "short", timeZone: "UTC" });

/** A plausible contact for a seeded member, on a domain made from its name. */
export function seedContact(member: Member): MemberContact {
  const rand = seeded(hash(member.id));
  const first = FIRST[Math.floor(rand() * FIRST.length)] ?? "Alex";
  const last = LAST[Math.floor(rand() * LAST.length)] ?? "Moreau";
  const domain = member.name.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "").slice(0, 24);
  return { email: `${first.toLowerCase().normalize("NFD").replace(/[^a-z]/g, "")}@${domain || "member"}.com`, name: `${first} ${last}`, role: "Office manager" };
}

function signalsFor(member: Member, lateDays: number, prices: Record<Plan, number>): RenewalSignal[] {
  const [used, paid] = member.seats;
  const ratio = paid ? used / paid : 1;
  const out: RenewalSignal[] = [];
  // The first signal is always about desk use, the second about payment when they are late:
  // the profile ties its card link to the second one.
  if (used === 0) out.push({ action: "Hand out badges and book a welcome tour", effect: 12, label: "No one has moved in yet", tone: "bad" });
  else if (ratio < 0.8) out.push({ action: `Offer to resize to ${desks(used)} before they ask`, effect: Math.max(8, Math.round((1 - ratio) * 60)), label: `${used} of ${desks(paid)} in use`, tone: "bad" });
  else if (ratio >= 0.95) out.push({ action: "Offer more desks before they look elsewhere", effect: -8, label: "Every desk in use", tone: "good" });
  else out.push({ action: "Check in on their hiring plans", effect: -4, label: "Steady desk use", tone: "good" });
  if (member.tags.includes("Late payer")) out.push({ action: "Send the card update link again", effect: 22, label: `Latest invoice is ${lateDays} days late`, tone: "bad" });
  if (member.status === "Ending") out.push({ action: "Book a call with the owner this week", effect: 28, label: "Gave notice to leave", tone: "bad" });
  if (member.status === "Paused") out.push({ action: "Ask what would bring them back", effect: 15, label: "Membership paused", tone: "bad" });
  if (member.status === "Trial") out.push({ action: "Book an onboarding walk-through", effect: 10, label: "Still on trial", tone: "bad" });
  if (member.tags.includes("Key account")) out.push({ action: "Invite them to the members' dinner", effect: -12, label: `Key account since ${monthYear(member.since)}`, tone: "good" });
  if (member.tags.includes("Growing")) out.push({ action: `Offer the next plan up from ${member.plan.toLowerCase()}`, effect: -10, label: "Added desks this year", tone: "good" });
  if (member.plan !== "Virtual office" && member.mrr > prices[member.plan as Plan] * paid * 1.05) out.push({ action: "Review their add-ons at renewal", effect: -6, label: "Pays for add-ons", tone: "good" });
  return out;
}

/** The profile of one member, as of `today` (YYYY-MM-DD). */
export function buildProfile(member: Member, contact: MemberContact, staff: string[], today: string, prices: Record<Plan, number>): Profile {
  const rand = seeded(hash(`${member.id}:${member.name}`));
  const [used, paid] = member.seats;
  const deskPrice = paid ? Math.round(member.mrr / paid) || prices[member.plan as Plan] || 0 : 0;
  const late = member.tags.includes("Late payer");
  const lateDays = 26 - Math.floor(rand() * 8);

  // Badge holders: the contact first, then made-up colleagues.
  const people: Profile["people"] = [{ name: contact.name, role: contact.role, seen: "Today" }];
  const taken = new Set([contact.name]);
  while (people.length < Math.max(1, used)) {
    const name = `${FIRST[Math.floor(rand() * FIRST.length)]} ${LAST[Math.floor(rand() * LAST.length)]}`;
    if (taken.has(name)) continue;
    taken.add(name);
    people.push({ name, role: ROLES[Math.floor(rand() * ROLES.length)] ?? "Engineer", seen: SEEN[Math.floor(rand() * SEEN.length)] ?? "Today" });
  }

  // Monthly invoices back to when they joined, at most four.
  const months = Math.max(0, Math.round((ms(`${today.slice(0, 7)}-01`) - ms(`${member.since}-01`)) / (30.44 * DAY)));
  const invoices: Profile["invoices"] = member.mrr
    ? Array.from({ length: Math.min(4, months + 1) }, (_, i) => {
        const due = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1 - i, 1)).toISOString().slice(0, 10);
        const id = `INV-${due.slice(0, 4)}-${String(1000 + (hash(`${member.id}${i}`) % 900)).padStart(4, "0")}`;
        return { amount: money(member.mrr), due: shortDate(due), id, status: i === 0 && late ? "late" : "paid" };
      })
    : [];

  const daysLeft = Math.round((ms(member.renews) - ms(today)) / DAY);
  const brand = BRANDS[Math.floor(rand() * BRANDS.length)] ?? "Visa";
  const last4 = String(1000 + Math.floor(rand() * 9000));
  const scale = paid ? used / 11 : 0;

  const activity: Profile["activity"] = [];
  if (late && invoices[0]) activity.push({ kind: "invoice", text: `Invoice ${invoices[0].id} for ${invoices[0].amount} went ${lateDays} days late.`, when: "Today" });
  else if (invoices[0]) activity.push({ kind: "invoice", text: `Paid ${invoices[0].id} for ${invoices[0].amount}.`, when: invoices[0].due });
  if (used > 2) activity.push({ kind: "booking", text: `Booked a meeting room for ${Math.min(used, 2 + Math.floor(rand() * 8))} at ${member.location}.`, when: "Dec 21" });
  activity.push({ kind: "visit", text: `Rated their last visit ${7 + Math.floor(rand() * 3)} out of 10.`, when: "Dec 12" });
  if (member.status === "Ending") activity.push({ kind: "email", text: `${contact.name} sent notice to end the membership.`, when: "Dec 4" });
  if (member.status === "Trial") activity.push({ kind: "note", text: `Started a trial on ${member.plan.toLowerCase()}.`, when: monthYear(member.since) });
  activity.push({ kind: "ticket", text: "Asked for a second monitor. Done the same day.", when: "Nov 14" });

  return {
    // Ids from the entry itself, so a pin still finds it when entries come and go around it.
    activity: activity.map((a) => ({ ...a, id: `e${hash(`${a.kind}:${a.text}`).toString(36)}` })),
    card: { brand, expired: late, last4, until: late ? "11/26" : `0${1 + Math.floor(rand() * 9)}/2${8 + Math.floor(rand() * 2)}` },
    checkIns: memberProfile.checkIns.map((week) => week.map((n) => Math.round(n * scale))),
    contact,
    deskPrice,
    desks: { paid, used },
    invoices,
    location: member.plan === "Virtual office" ? `${member.location}, mail only` : `${member.location}, floor ${1 + Math.floor(rand() * 4)}`,
    memberSince: monthYear(member.since),
    name: member.name,
    owner: member.owner,
    people,
    plan: member.plan,
    renewal: { date: longDate(member.renews), daysLeft },
    signals: signalsFor(member, lateDays, prices),
    staff: staff.includes(member.owner) ? staff : [member.owner, ...staff],
    tags: member.tags,
  };
}

import type { Integration } from "@/components/screens/integrations";

const sync = (id: string, label: string, on = true) => ({ id, label, on });
const key = (label = "API key", pattern = "^[A-Za-z0-9_-]{16,}$") => ({ id: "key", kind: "secret" as const, label, pattern, placeholder: "Paste the key" });
const LOCATIONS = [
  { label: "Atlas House", value: "atlas" },
  { label: "Riverside", value: "riverside" },
  { label: "Canal Studio", value: "canal" },
];

/**
 * Made-up apps a flexible-workspace operator plugs in, as the first visit
 * finds them. One connected app is already failing so the retry shows.
 */
export function seedApps(lastSync: (minutesAgo: number) => string): Integration[] {
  return [
    { account: "All three locations", category: "access", connected: true, id: "doorly", lastSync: lastSync(4), name: "Doorly", popular: true, scopes: ["Badges and their doors", "Who came in, when"], setup: [key()], syncs: [sync("badges", "Issue badges to new members"), sync("revoke", "Revoke badges when a contract ends"), sync("visitors", "Visitor passes from bookings", false)], tagline: "Key cards and turnstiles follow member status" },
    { category: "access", id: "latchkey", name: "Latchkey", scopes: ["Smart locks", "Door events"], setup: [key("Site token"), { id: "site", kind: "choice", label: "Location", options: LOCATIONS }], syncs: [sync("rooms", "Unlock rooms for their booking"), sync("events", "Door events to the activity log", false)], tagline: "Meeting room locks open for the booked hour" },
    { account: "meridian-works", category: "accounting", connected: true, id: "ledgerline", lastSync: lastSync(38), name: "Ledgerline", popular: true, scopes: ["Invoices and credit notes", "Payments received"], setup: [{ id: "org", kind: "text", label: "Organisation id", pattern: "^[a-z0-9-]{3,}$", placeholder: "meridian-works" }, key()], syncs: [sync("invoices", "Send invoices as they're issued"), sync("payments", "Mark invoices paid"), sync("vat", "VAT codes per location", false)], tagline: "Invoices and payments land in the books" },
    { category: "accounting", id: "tallybook", name: "Tallybook", scopes: ["Journal entries"], setup: [key()], syncs: [sync("journal", "Monthly revenue journal")], tagline: "Monthly revenue by location as journal entries" },
    { account: "hello@meridian.works", category: "calendar", connected: true, error: "The calendar refused the last sync. Reconnect or retry.", id: "daybook", lastSync: lastSync(3 * 60 + 12), name: "Daybook", scopes: ["Room calendars", "Free and busy"], syncs: [sync("rooms", "Room bookings as calendar events"), sync("tours", "Tours on the sales calendar")], tagline: "Room bookings show on the team's calendars" },
    { category: "payments", id: "paydock", name: "Paydock", popular: true, scopes: ["Card and debit payments", "Refunds"], setup: [{ id: "account", kind: "text", label: "Account id", pattern: "^acct_[A-Za-z0-9]{8,}$", placeholder: "acct_..." }, key("Secret key", "^sk_[A-Za-z0-9]{16,}$")], syncs: [sync("collect", "Collect invoices by card"), sync("debit", "Monthly direct debit for members"), sync("refunds", "Refunds from credit notes", false)], tagline: "Members pay invoices by card or direct debit" },
    { account: "#front-desk", category: "chat", connected: true, id: "chirp", lastSync: lastSync(1), name: "Chirp", scopes: ["Post to channels"], syncs: [sync("requests", "New support requests"), sync("arrivals", "Visitor arrivals"), sync("deals", "Won deals", false)], tagline: "Front desk alerts in the team's channels" },
    { category: "network", id: "meshwave", name: "Meshwave", scopes: ["Wi-Fi accounts", "Usage per member"], setup: [key("Controller key"), { id: "site", kind: "choice", label: "Location", options: LOCATIONS }], syncs: [sync("accounts", "Wi-Fi login per member"), sync("guest", "Guest Wi-Fi for visitors")], tagline: "Every member gets their own Wi-Fi login" },
    { category: "crm", id: "pipewell", name: "Pipewell", scopes: ["Leads and deals", "Contacts"], setup: [key()], syncs: [sync("leads", "Leads both ways"), sync("won", "Won deals become clients")], tagline: "Leads from the website arrive in Sales" },
    { category: "sensors", id: "roomsense", name: "Roomsense", scopes: ["Desk and room sensors"], setup: [key("Gateway key"), { id: "site", kind: "choice", label: "Location", options: LOCATIONS }], syncs: [sync("occupancy", "Occupancy by floor"), sync("noshow", "Free rooms after a no-show", false)], tagline: "Desk occupancy and no-show rooms freed" },
  ];
}

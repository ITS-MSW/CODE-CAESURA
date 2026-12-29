import type { ContactTouch, TouchKind } from "@/components/screens/contact-network";
import { memberDirectory } from "@/demo/screens/member-directory";
import type { StoredContact } from "./types";

/**
 * Everyone Meridian Works knows outside its team, on its demo day
 * (Dec 28, 2026): the brokers who bring tenants, the landlords of the
 * three buildings, the admins of member companies (each linked to its
 * client, c01..c18, under the contact name Clients has) and the
 * suppliers on the fit-outs the timeline plans. Touches are counted
 * back from today, so strength reads the same on every first visit.
 */

export const TODAY = "2026-12-28";
export const STAFF = memberDirectory.staff;
export const YOU = memberDirectory.you;
export const LOCATIONS = ["Atlas House", "Riverside", "Canal Studio"];

const SALMA = "Salma Idrissi";
const NOAH = "Noah Berger";
const INES = "Inès Laurent";
const KARIM = "Karim Haddad";
const LENA = "Lena Fischer";
const YUKI = "Yuki Tanaka";

const DAY = 86_400_000;
const daysBefore = (n: number) => new Date(Date.parse(`${TODAY}T00:00:00Z`) - n * DAY).toISOString().slice(0, 10);

type Touch = [kind: TouchKind, daysAgo: number, by: string, note?: string];
type Seed = Omit<StoredContact, "touches"> & { touches: Touch[] };

/** Touch ids are the contact's id and a count, so they stay the same on every seed. */
const withTouches = ({ touches, ...c }: Seed): StoredContact => ({
  ...c,
  touches: touches.map(([kind, ago, by, note], i): ContactTouch => ({ by, date: daysBefore(ago), id: `${c.id}-t${i + 1}`, kind, ...(note && { note }) })),
});

const SEED: Seed[] = [
  // Brokers
  {
    company: "Halberd Property Partners",
    connections: ["nw-05", "nw-04", "nw-10"],
    email: "margaux@halberd-property.example",
    id: "nw-01",
    kind: "broker",
    knownBy: [SALMA, INES],
    location: "Atlas House",
    name: "Margaux Delacroix",
    phone: "+33 1 84 60 21 77",
    role: "Partner",
    since: "2023-02-14",
    touches: [
      ["call", 2, SALMA, "Westbrook want a break clause at 18 months"],
      ["email", 6, SALMA, "Sent the Atlas House 5th floor plan"],
      ["meeting", 13, SALMA, "Walked the 5th floor with Westbrook's COO"],
      ["email", 19, INES, "Fit-out budget range for 40 desks"],
      ["meeting", 48, SALMA, "Quarterly lunch"],
    ],
  },
  {
    company: "Tessera Commercial",
    connections: ["nw-06", "nw-12"],
    email: "d.okafor@tessera-commercial.example",
    id: "nw-02",
    kind: "broker",
    knownBy: [NOAH, SALMA],
    location: "Riverside",
    name: "Daniel Okafor",
    role: "Associate Director",
    since: "2024-04-09",
    touches: [
      ["email", 9, NOAH, "Asked for Riverside 3rd floor dates"],
      ["call", 24, NOAH, "A 15-person studio looking from March"],
      ["meeting", 70, SALMA],
    ],
  },
  {
    company: "Crescent Office Agency",
    connections: ["nw-07"],
    email: "pilar@crescent-offices.example",
    id: "nw-03",
    kind: "broker",
    knownBy: [SALMA],
    location: "Canal Studio",
    name: "Pilar Esteban",
    phone: "+34 911 23 45 80",
    role: "Senior Broker",
    since: "2024-09-30",
    touches: [
      ["email", 33, SALMA, "January availability sheet"],
      ["call", 41, SALMA],
    ],
  },
  {
    company: "Northlight Tenant Advisory",
    connections: ["nw-01"],
    email: "owen.gallagher@northlight-advisory.example",
    id: "nw-04",
    kind: "broker",
    knownBy: [NOAH],
    location: "Atlas House",
    name: "Owen Gallagher",
    role: "Director",
    since: "2023-11-02",
    touches: [["meeting", 118, NOAH, "Coffee after the Atlas House open day"]],
  },

  // Landlords
  {
    company: "Varenne Estates",
    connections: ["nw-01", "nw-26"],
    email: "h.vos@varenne-estates.example",
    id: "nw-05",
    kind: "landlord",
    knownBy: [KARIM, INES, SALMA],
    location: "Atlas House",
    name: "Henrietta Vos",
    phone: "+31 20 794 18 02",
    role: "Asset Manager",
    since: "2021-06-01",
    touches: [
      ["email", 5, KARIM, "Heads-up on the heating repair on 4 January"],
      ["call", 11, INES, "Service charge for 2027"],
      ["meeting", 27, SALMA, "Asked about consent for 5th floor works"],
      ["email", 52, KARIM],
    ],
  },
  {
    company: "Riverbend Holdings",
    connections: ["nw-02", "nw-21"],
    email: "marco@riverbend-holdings.example",
    id: "nw-06",
    kind: "landlord",
    knownBy: [KARIM, SALMA],
    location: "Riverside",
    name: "Marco Bellandi",
    phone: "+39 02 8732 1149",
    role: "Property Manager",
    since: "2022-03-15",
    touches: [
      ["meeting", 17, SALMA, "Signed off the 3rd floor layout"],
      ["call", 8, KARIM, "Strip-out finished, skips gone"],
      ["email", 3, KARIM, "Electrician's access times for January"],
      ["meeting", 60, SALMA],
    ],
  },
  {
    company: "Canalside Real Estate",
    connections: ["nw-03", "nw-24"],
    email: "a.morimoto@canalside-re.example",
    id: "nw-07",
    kind: "landlord",
    knownBy: [YUKI, KARIM],
    location: "Canal Studio",
    name: "Aiko Morimoto",
    role: "Building Manager",
    since: "2022-10-10",
    touches: [
      ["email", 21, YUKI, "Lift inspection booked for 12 January"],
      ["call", 39, KARIM, "Badge reader wiring in the risers"],
    ],
  },

  // Member companies' admins, each linked to its client
  {
    client: "c01",
    company: "Northwind Analytics",
    connections: ["nw-01"],
    email: "imane@northwind.io",
    id: "nw-10",
    kind: "admin",
    knownBy: [SALMA],
    location: "Atlas House",
    name: "Imane Benali",
    role: "COO",
    since: "2024-01-08",
    touches: [
      ["meeting", 4, SALMA, "Wants four more desks from March"],
      ["email", 12, SALMA],
      ["call", 30, SALMA],
    ],
  },
  {
    client: "c02",
    company: "Bosphorus Systems",
    email: "catarina@bosphorus.com.tr",
    id: "nw-11",
    kind: "admin",
    knownBy: [LENA],
    location: "Riverside",
    name: "Catarina Oliveira",
    role: "COO",
    since: "2023-05-22",
    touches: [
      ["meeting", 6, LENA, "Moving out end of January"],
      ["email", 15, LENA],
    ],
  },
  {
    client: "c05",
    company: "Vistula Software",
    connections: ["nw-02"],
    email: "miguel@vistula.pl",
    id: "nw-12",
    kind: "admin",
    knownBy: [KARIM, SALMA],
    location: "Riverside",
    name: "Miguel Ferreira",
    role: "COO",
    since: "2024-02-19",
    touches: [
      ["meeting", 5, KARIM, "Renewal with two more desks from February"],
      ["email", 9, SALMA, "Draft renewal at €320 a desk"],
      ["call", 18, KARIM],
    ],
  },
  {
    client: "c06",
    company: "Fjord Robotics",
    email: "sanne@fjordrobotics.no",
    id: "nw-13",
    kind: "admin",
    knownBy: [INES, LENA],
    location: "Canal Studio",
    name: "Sanne Smit",
    role: "Office manager",
    since: "2024-07-01",
    touches: [
      ["email", 5, INES, "Second reminder for the December invoice"],
      ["call", 1, INES, "Asked about paying in two instalments"],
    ],
  },
  {
    client: "c08",
    company: "Lotus Commerce",
    email: "tiago@lotuscommerce.com",
    id: "nw-14",
    kind: "admin",
    knownBy: [NOAH],
    location: "Riverside",
    name: "Tiago Ferreira",
    role: "Office manager",
    since: "2024-10-14",
    touches: [["email", 44, NOAH, "Guest passes for their offsite"]],
  },
  {
    client: "c10",
    company: "Saffron Foods",
    email: "zineb@saffronfoods.com",
    id: "nw-15",
    kind: "admin",
    knownBy: [YUKI],
    location: "Atlas House",
    name: "Zineb Haddad",
    role: "COO",
    since: "2025-03-03",
    touches: [
      ["call", 14, YUKI, "Kitchen fridge space for tastings"],
      ["meeting", 35, YUKI],
    ],
  },
  {
    client: "c11",
    company: "Atlas Legal",
    email: "teresa@atlaslegal.pt",
    id: "nw-16",
    kind: "admin",
    knownBy: [SALMA],
    location: "Riverside",
    name: "Teresa Oliveira",
    role: "Office manager",
    since: "2023-09-12",
    touches: [["email", 76, SALMA]],
  },
  {
    client: "c12",
    company: "Kestrel Design",
    connections: ["nw-19"],
    email: "thijs@kestreldesign.nl",
    id: "nw-17",
    kind: "admin",
    knownBy: [KARIM],
    location: "Canal Studio",
    name: "Thijs Bos",
    role: "Office manager",
    since: "2024-05-27",
    touches: [
      ["call", 10, KARIM, "Pilot badge readers work on the ground floor"],
      ["email", 26, KARIM],
    ],
  },
  {
    client: "c13",
    company: "Halden Health",
    email: "mehdi@haldenhealth.ma",
    id: "nw-18",
    kind: "admin",
    knownBy: [LENA],
    location: "Atlas House",
    name: "Mehdi Alami",
    role: "Office manager",
    since: "2025-01-20",
    touches: [
      ["email", 7, LENA, "Board meeting room for the 30th"],
      ["meeting", 22, LENA],
      ["call", 29, LENA],
    ],
  },
  {
    client: "c14",
    company: "Marlow & Finch",
    email: "duarte@marlowandfinch.pt",
    id: "nw-20",
    kind: "admin",
    knownBy: [NOAH],
    location: "Riverside",
    name: "Duarte Santos",
    role: "COO",
    since: "2025-06-09",
    touches: [["call", 16, NOAH, "Private office tour on 7 January"]],
  },
  {
    client: "c18",
    company: "Tidewater Analytics",
    connections: ["nw-17"],
    email: "femke@tidewateranalytics.nl",
    id: "nw-19",
    kind: "admin",
    knownBy: [LENA, INES],
    location: "Canal Studio",
    name: "Femke de Boer",
    role: "COO",
    since: "2024-11-11",
    touches: [
      ["meeting", 20, LENA, "Contract terms for 2027"],
      ["email", 25, INES],
    ],
  },

  // Suppliers on the fit-outs and the upkeep
  {
    company: "Brightwire Electrical",
    connections: ["nw-06"],
    email: "ruth@brightwire.example",
    id: "nw-21",
    kind: "supplier",
    knownBy: [YUKI, KARIM],
    location: "Riverside",
    name: "Ruth Abernethy",
    phone: "+44 161 496 0732",
    role: "Contracts Manager",
    since: "2025-08-18",
    touches: [
      ["meeting", 0, YUKI, "First fix started on the 3rd floor"],
      ["call", 4, YUKI],
      ["email", 10, KARIM, "Quote for the data cabling"],
    ],
  },
  {
    company: "Quietform Acoustics",
    email: "stefan@quietform.example",
    id: "nw-22",
    kind: "supplier",
    knownBy: [YUKI],
    location: "Riverside",
    name: "Stefan Král",
    role: "Sales Engineer",
    since: "2026-10-05",
    touches: [["email", 23, YUKI, "Panel samples for the phone booths"]],
  },
  {
    company: "Fold & Frame Furniture",
    email: "nadia@foldandframe.example",
    id: "nw-23",
    kind: "supplier",
    knownBy: [NOAH],
    location: "Riverside",
    name: "Nadia Ferhat",
    phone: "+33 4 72 55 10 93",
    role: "Account Manager",
    since: "2024-03-11",
    touches: [
      ["call", 3, NOAH, "Desks held at the depot until we confirm a slot"],
      ["email", 9, NOAH],
    ],
  },
  {
    company: "Keystone Access Systems",
    connections: ["nw-07"],
    email: "gareth@keystone-access.example",
    id: "nw-24",
    kind: "supplier",
    knownBy: [INES, YUKI],
    location: "Canal Studio",
    name: "Gareth Pryce",
    role: "Project Lead",
    since: "2026-11-24",
    touches: [
      ["meeting", 1, INES, "Pilot review booked for this week"],
      ["email", 8, YUKI],
      ["call", 15, INES, "Lead time on readers is three weeks"],
    ],
  },
  {
    company: "Clearwater Cleaning",
    email: "lucia@clearwater-cleaning.example",
    id: "nw-25",
    kind: "supplier",
    knownBy: [YUKI],
    location: "Atlas House",
    name: "Lucía Romero",
    role: "Operations Lead",
    since: "2022-01-17",
    touches: [
      ["call", 2, YUKI, "Holiday deep clean done, invoice to follow"],
      ["meeting", 31, YUKI],
    ],
  },
  {
    company: "Tempo HVAC Services",
    connections: ["nw-05"],
    email: "ilse@tempo-hvac.example",
    id: "nw-26",
    kind: "supplier",
    knownBy: [KARIM],
    location: "Atlas House",
    name: "Ilse Brandt",
    phone: "+49 30 2093 4417",
    role: "Service Coordinator",
    since: "2021-09-06",
    touches: [
      ["call", 6, KARIM, "Heating repair confirmed for 4 January"],
      ["email", 7, KARIM],
    ],
  },
  {
    company: "Ember Roasters",
    email: "ravi@emberroasters.example",
    id: "nw-27",
    kind: "supplier",
    knownBy: [LENA],
    location: "Canal Studio",
    name: "Ravi Menon",
    role: "Wholesale",
    since: "2023-04-03",
    touches: [["email", 95, LENA]],
  },
];

export function seedContacts(): StoredContact[] {
  return SEED.map(withTouches);
}

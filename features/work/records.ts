import { bookingsService } from "@/features/bookings/service";
import { clientsService } from "@/features/clients/service";
import { contractsService } from "@/features/contracts/service";
import { leadsService } from "@/features/leads/service";
import type { WorkRecord } from "./types";

/**
 * The records tasks, notes and meetings link to, read from the modules
 * that own them: live clients, open and won leads, contracts that still
 * run, and bookings from today on. This is the one place work reads
 * other modules' services; removing one of them means dropping its line.
 */
export async function readRecords(today: string): Promise<WorkRecord[]> {
  const [clients, leads, contracts, bookings] = await Promise.all([clientsService.list(), leadsService.list(), contractsService.contracts(), bookingsService.list()]);
  return [
    ...clients.rows.filter((c) => !c.archived).map((c) => ({ id: c.id, kind: "client" as const, name: c.name })),
    ...leads.rows.filter((l) => l.stage !== "lost").map((l) => ({ id: l.id, kind: "lead" as const, name: l.name })),
    ...contracts.rows.filter((c) => c.status !== "ended").map((c) => ({ id: c.id, kind: "contract" as const, name: `${c.number} · ${c.client}` })),
    ...bookings.bookings
      .filter((b) => !b.cancelled && (b.end ?? b.repeat?.until ?? b.start) >= today)
      .toSorted((a, b) => a.start.localeCompare(b.start))
      .map((b) => ({ id: b.id, kind: "booking" as const, name: b.member ? `${b.title} · ${b.member}` : b.title })),
  ];
}

/** A contact at a record, for inviting to a meeting. */
export interface RecordContact {
  id: string;
  name: string;
  role?: string;
}

/** The people at the company behind a record: a client's contacts, a lead's contact, a contract's or booking's client. */
async function ofClient(id: string | undefined): Promise<RecordContact[]> {
  if (!id) return [];
  const detail = await clientsService.get(id);
  return (detail?.record.contacts ?? []).filter((c) => !c.invited).map((c) => ({ id: `${id}:${c.id}`, name: c.name, role: c.role }));
}

async function clientByName(name: string | undefined) {
  if (!name) return undefined;
  const list = await clientsService.list();
  return list.rows.find((c) => c.name === name)?.id;
}

export async function contactsOf(record: WorkRecord): Promise<RecordContact[]> {
  if (record.kind === "client") return ofClient(record.id);
  if (record.kind === "lead") {
    const lead = await leadsService.get(record.id);
    if (!lead) return [];
    if (lead.row.clientId) return ofClient(lead.row.clientId);
    return [{ id: `${record.id}:contact`, name: lead.row.contact.name, role: lead.record.lead.contact.role || undefined }];
  }
  if (record.kind === "contract") {
    const list = await contractsService.contracts();
    return ofClient(list.rows.find((c) => c.id === record.id)?.clientId);
  }
  const list = await bookingsService.list();
  return ofClient(await clientByName(list.bookings.find((b) => b.id === record.id)?.member));
}

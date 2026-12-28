import { leadStore } from "./store";

/**
 * Who a lead is, for modules that only need to name one: contracts reads
 * it to start a quote and to label a contract. It imports nothing outside
 * leads, so the leads service can use those modules without a loop.
 */

/** A lead as another module names it. */
export interface LeadCard {
  id: string;
  name: string;
  /** The person you deal with. */
  contact: string;
  /** The location it prefers. */
  location?: string;
  seats: number;
  owner: string;
  /** The client it became, when it was won. */
  clientId?: string;
}

/** Every lead, won and lost ones included. */
export async function leadCards(): Promise<LeadCard[]> {
  return leadStore.read().map((l) => ({
    contact: l.contact.name,
    id: l.id,
    name: l.name,
    owner: l.owner,
    seats: l.needs.teamSize,
    ...(l.needs.locations[0] && { location: l.needs.locations[0] }),
    ...(l.clientId && { clientId: l.clientId }),
  }));
}

/** One lead, or null when there is no such lead. */
export async function leadCard(id: string): Promise<LeadCard | null> {
  return (await leadCards()).find((l) => l.id === id) ?? null;
}

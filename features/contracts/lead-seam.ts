import { leadCard, leadCards } from "@/features/leads/directory";

/**
 * Everything contracts reads from leads, in one file: who a lead is,
 * through the leads directory (which imports nothing back, so Leads can
 * use the contracts service for its quotes). Contracts owns every quote,
 * a lead's included. Removing Leads means pointing both functions at
 * nothing (null and an empty list).
 */

/** A lead as a quote starts from it. */
export interface QuoteLead {
  id: string;
  /** The lead's name, for the record's lead link. */
  name: string;
  /** Who the quote is for. */
  company: string;
  contact?: string;
  /** The client it already is, when it was won. */
  clientId?: string | null;
  location?: string;
  seats?: number;
  owner?: string;
}

const quoteLeadOf = (c: Awaited<ReturnType<typeof leadCards>>[number]): QuoteLead => ({ clientId: c.clientId ?? null, company: c.name, contact: c.contact, id: c.id, location: c.location, name: c.name, owner: c.owner, seats: c.seats });

/** The lead behind `?lead=`, or null when Leads doesn't know it. */
export async function leadForQuote(id: string): Promise<QuoteLead | null> {
  const found = await leadCard(id);
  return found ? quoteLeadOf(found) : null;
}

/** Every lead Leads knows, for the quotes seeded for them. */
export async function quoteLeads(): Promise<QuoteLead[]> {
  return (await leadCards()).map(quoteLeadOf);
}

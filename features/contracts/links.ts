/**
 * Where contracts sends people, in this module and in others. Only
 * addresses cross modules, never imports, so any of them can be removed.
 */

export const QUOTES_HREF = "/contracts";
export const CONTRACTS_HREF = "/contracts?view=contracts";

export const quoteHref = (id: string) => `/contracts/quotes/${encodeURIComponent(id)}`;
export const contractHref = (id: string, tab?: string | null) => `/contracts/${encodeURIComponent(id)}${tab && tab !== "overview" ? `?tab=${tab}` : ""}`;

/** A new quote, for a client or a lead when one is named. */
export function newQuoteHref(from: { client?: string | null; lead?: string | null } = {}) {
  const q = new URLSearchParams();
  if (from.client) q.set("client", from.client);
  if (from.lead) q.set("lead", from.lead);
  const query = q.toString();
  return `/contracts/quotes/new${query ? `?${query}` : ""}`;
}

/** A new contract, from an accepted quote, for a client, or both when the quote has no client yet. */
export function newContractHref(from: { quote?: string | null; client?: string | null } = {}) {
  const q = new URLSearchParams();
  if (from.quote) q.set("quote", from.quote);
  if (from.client) q.set("client", from.client);
  const query = q.toString();
  return `/contracts/new${query ? `?${query}` : ""}`;
}

export const clientHref = (id: string) => `/clients/${encodeURIComponent(id)}`;
export const leadHref = (id: string) => `/leads/${encodeURIComponent(id)}`;

/** An invoice finance keeps opens there; any other one, like an old paid month, opens finance's invoice list. */
export const invoiceHref = (id: string, kept: boolean) => (kept ? `/finance/invoices/${encodeURIComponent(id)}` : "/finance?view=invoices");

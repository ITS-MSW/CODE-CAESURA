/**
 * Where the leads area sends people in other modules. Only addresses
 * cross modules here; the one service import is converting, which makes
 * the client through the clients service.
 */

export const leadHref = (id: string, tab?: string | null) => `/leads/${encodeURIComponent(id)}${tab && tab !== "overview" ? `?tab=${tab}` : ""}`;

/** A new quote for the lead, made in contracts. */
export const newQuoteHref = (leadId: string) => `/contracts/quotes/new?lead=${encodeURIComponent(leadId)}`;

/** One of the lead's quotes, kept by contracts. */
export const quoteHref = (quoteId: string) => `/contracts/quotes/${encodeURIComponent(quoteId)}`;

/** The client a won lead became. */
export const clientHref = (clientId: string) => `/clients/${encodeURIComponent(clientId)}`;

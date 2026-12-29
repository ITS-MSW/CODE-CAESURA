/**
 * Where the network sends people, in this module and in others. Only
 * addresses cross modules here; clients are read through their service.
 */

export const NETWORK_HREF = "/network";
/** The network with one contact's peek open. */
export const contactHref = (id: string) => `${NETWORK_HREF}?contact=${encodeURIComponent(id)}`;
/** The client a member company's admin works at. */
export const clientHref = (id: string) => `/clients/${encodeURIComponent(id)}`;

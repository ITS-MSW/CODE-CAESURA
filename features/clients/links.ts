/**
 * Where the clients area sends people in other modules. Only addresses
 * cross modules, never imports, so any of them can be removed.
 */

export const clientHref = (id: string, tab?: string | null) => `/clients/${encodeURIComponent(id)}${tab && tab !== "overview" ? `?tab=${tab}` : ""}`;

/** A new invoice for the company, made in finance. */
export const invoiceHref = (company: string) => `/finance/invoices/new?member=${encodeURIComponent(company)}`;

/** An invoice billing keeps opens there; one it doesn't keep, like an old paid month, opens finance's invoice list. */
export const openInvoiceHref = (id: string, billed: boolean) => (billed ? `/finance/invoices/${encodeURIComponent(id)}` : "/finance?view=invoices");

/** A new booking for the company. */
export const bookingHref = (company: string) => `/bookings?new=1&member=${encodeURIComponent(company)}`;

export const memberHref = (id: string) => `/members/${encodeURIComponent(id)}`;

import type { MailFolder, MailRecord } from "@/components/screens/mail-client";

export const MAIL_HREF = "/mail";
/** The mailbox on one folder, with a conversation open. */
export const threadHref = (id: string, folder: MailFolder = "inbox") => `${MAIL_HREF}?${folder === "inbox" ? "" : `folder=${folder}&`}thread=${encodeURIComponent(id)}`;
/** The mailbox with a new message open. */
export const COMPOSE_HREF = `${MAIL_HREF}?compose=1`;
/** Where a conversation's record chip goes. */
export const recordHref = (r: MailRecord) => `/${{ client: "clients", contract: "contracts", lead: "leads" }[r.kind]}/${encodeURIComponent(r.id)}`;

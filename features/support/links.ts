/**
 * Where support sends people, in this module and in others. Only
 * addresses cross modules here.
 */

export const SUPPORT_HREF = "/support";
export const requestHref = (id: string) => `/support?request=${encodeURIComponent(id)}`;
export const issueHref = (id: string) => `/support?view=issues&issue=${encodeURIComponent(id)}`;
export const channelHref = (id: string, thread?: string) => `/support?view=chat&channel=${encodeURIComponent(id)}${thread ? `&thread=${encodeURIComponent(thread)}` : ""}`;
export const articleHref = (id: string, mode?: "edit" | "insights") => `/support?view=help&article=${encodeURIComponent(id)}${mode ? `&mode=${mode}` : ""}`;

export const clientHref = (id: string) => `/clients/${encodeURIComponent(id)}`;
export const memberHref = (id: string) => `/members/${encodeURIComponent(id)}`;
export const leadHref = (id: string) => `/leads/${encodeURIComponent(id)}`;

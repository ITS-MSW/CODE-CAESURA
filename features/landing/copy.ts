import { modules } from "@/features/modules";

/** The page's words, besides what the app itself says. */
export const NAME = "Caesura";
/** The headline, with the word that takes the brand's colour in the middle. */
export const HEADLINE = { before: "The storm", accent: "stops", after: "at your desk." };
export const SUBTITLE = `${modules.length} back-office modules, already built.`;
export const ACTION = "Open the demo";
export const NAV_ACTION = "Open demo";

export const GITHUB = "https://github.com/ITS-MSW";
export const X = "https://x.com/ITS_MSW";
/** The links that leave the page, in the nav and the footer. */
export const AWAY = [
  { href: GITHUB, label: "GitHub" },
  { href: X, label: "X" },
];
/** The closing line, which answers the headline. */
export const CLOSING = "Now it’s quiet.";
/** Where "What's new" goes: the template's real history. */
export const HISTORY = "https://github.com/ITS-MSW/CODE-CAESURA/commits/main";

export type FeatureId = "rooms" | "contracts" | "invoices" | "mail" | "pipeline" | "approvals";

export interface Feature {
  id: FeatureId;
  title: string;
  line: string;
  /** The module whose screen the window holds, and what its title bar calls it. */
  module: string;
  crumb: string;
  /** The part of the storm dithered behind it. */
  cut: { top: number; mirror?: boolean };
}

export const FEATURES: Feature[] = [
  { crumb: "Rooms", cut: { top: 0.14 }, id: "rooms", line: "Drag across a free hour to hold it.", module: "bookings", title: "Book a room." },
  { crumb: "Contract", cut: { mirror: true, top: 0.2 }, id: "contracts", line: "Send it for signature and follow it to the last one.", module: "contracts", title: "Get it signed." },
  { crumb: "Invoice", cut: { top: 0.3 }, id: "invoices", line: "Send an invoice and see when it is opened.", module: "finance", title: "Get paid." },
  { crumb: "Mail", cut: { mirror: true, top: 0.08 }, id: "mail", line: "Every thread has an owner, so the team answers once.", module: "mail", title: "One inbox." },
  { crumb: "Pipeline", cut: { top: 0.24 }, id: "pipeline", line: "Drag a deal along and the forecast follows.", module: "leads", title: "Win the deal." },
  { crumb: "Approvals", cut: { mirror: true, top: 0.34 }, id: "approvals", line: "Your agents line up their work and wait for your yes.", module: "automations", title: "You decide." },
];

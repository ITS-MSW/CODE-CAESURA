import type { DirectoryMember, DirectorySavedView, MemberDirectoryProps } from "@/components/screens/member-directory";
import type { MemberProfileProps, MemberProfileTab } from "@/components/screens/member-profile";

export type { MemberProfileTab };

export const PLANS = ["Hot desk", "Dedicated desk", "Private office", "Virtual office"] as const;
export type Plan = (typeof PLANS)[number];

/** One member company, as the directory lists it. */
export type Member = DirectoryMember;

/** The person a member company signs and pays through. */
export interface MemberContact {
  name: string;
  role: string;
  email: string;
}

/** Filters saved under a name, shown after the directory's built-in views. */
export type SavedView = DirectorySavedView;

/** Everything the directory needs: the members, who can own them and the saved views. */
export type MemberList = Pick<MemberDirectoryProps, "currency" | "members" | "staff" | "you" | "today"> & { savedViews: SavedView[] };

/** The profile's data, without its callbacks. */
export type MemberProfileData = Pick<
  MemberProfileProps,
  "name" | "plan" | "location" | "memberSince" | "owner" | "staff" | "contact" | "desks" | "deskPrice" | "people" | "renewal" | "signals" | "invoices" | "card" | "activity" | "tags" | "checkIns" | "cardLinkSent" | "resizeOffer"
>;

/** The renewal offer's desk count and what it would cost a month. */
export interface ResizeOffer {
  desks: number;
  monthly: number;
}

/** One member, with its full profile and its neighbours in the list. */
export interface MemberDetail {
  member: Member;
  profile: MemberProfileData;
  plans: readonly Plan[];
  prev?: { id: string; name: string };
  next?: { id: string; name: string };
}

export interface MemberPatch {
  owner?: string;
  tags?: string[];
  plan?: Plan;
}

export interface InviteInput {
  name: string;
  location: string;
  plan: Plan;
  owner: string;
  seats: number;
  contact: { name: string; email: string };
}

/** What the invite form offers to choose from. */
export interface InviteOptions {
  locations: string[];
  plans: readonly Plan[];
  staff: string[];
  you: string;
  /** Monthly price of one seat on each plan. */
  prices: Record<Plan, number>;
  currency: string;
}

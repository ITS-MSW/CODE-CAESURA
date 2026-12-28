import type { DirectoryMember, MemberDirectoryProps } from "@/components/screens/member-directory";
import type { MemberProfileProps } from "@/components/screens/member-profile";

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

/** Everything the directory needs: the members and who can own them. */
export type MemberList = Omit<MemberDirectoryProps, "className">;

/** One member, with its full profile and its neighbours in the list. */
export interface MemberDetail {
  member: Member;
  profile: Omit<MemberProfileProps, "className">;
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

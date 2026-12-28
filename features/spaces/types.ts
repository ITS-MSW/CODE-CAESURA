import type { DeskAsk, PlannerColour, PlannerDesk, PlannerMember, PlannerZone, SpacePlannerProps } from "@/components/screens/space-planner";
import type { MemberPortalProps, PortalBooking, PortalGuest, PortalNotice, PortalPerson, PortalSection } from "@/components/screens/member-portal";

export type { DeskAsk, PlannerColour, PlannerDesk, PlannerMember, PlannerZone, PortalBooking, PortalGuest, PortalNotice, PortalPerson, PortalSection };

/**
 * The floor plan as kept. Desks, offices and asks name their company by
 * name, the key every module shares; the screen gets the client's id.
 */
export interface FloorState {
  desks: PlannerDesk[];
  zones: PlannerZone[];
  asks: DeskAsk[];
  prefs: { location: string | null; floors: Record<string, string>; colour: PlannerColour };
}

export type FloorData = Omit<SpacePlannerProps, "className" | "initialLocationId" | "initialFloorId" | "initialColour" | `on${Capitalize<string>}`> & {
  location?: string;
  floor?: string;
  colour: PlannerColour;
};

/** One company's portal as kept: what its people changed there. Bookings live in Bookings. */
export interface PortalState {
  guests: PortalGuest[];
  /** The team as the portal last changed it; until then it's the client's contacts. */
  team?: PortalPerson[];
  /** Desks added from the portal, waiting on the floor plan. */
  added: string[];
  going: string[];
  dismissed: string[];
  card?: MemberPortalProps["card"];
  /** Bookings cancelled late: the room is free, the hours still count. */
  late: PortalBooking[];
  /** The calendar booking each portal booking became, by the portal's id. */
  booked: Record<string, string>;
  /** The room and person each calendar booking made here is for. */
  rooms: Record<string, { roomId: string; by: string }>;
  /** Hours used earlier this month and last, before the calendar's bookings. */
  spent: Record<string, number>;
}

export interface PortalCompanyOption {
  id: string;
  name: string;
  location: string;
}

export type PortalData = Omit<MemberPortalProps, "className" | "initialSection" | "initialGoing" | `on${Capitalize<string>}`> & {
  clientId: string;
  going: string[];
};

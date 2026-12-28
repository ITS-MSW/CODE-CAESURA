"use client";

import Link from "next/link";
import * as React from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/base/button";
import { Empty, EmptyContent, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/base/empty";
import { GradientAvatar } from "@/components/base/gradient-avatar";
import { BuildingIcon } from "@/components/base/icons";
import { Select, SelectContent, SelectInput, SelectItem, SelectList, SelectTrigger, SelectValue } from "@/components/base/select";
import { MemberPortal, type MemberPortalProps, type PortalBooking, type PortalGuest, type PortalNotice, type PortalPerson, type PortalSection } from "@/components/screens/member-portal";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";
import { useSave } from "@/lib/use-saver";
import { spacesService } from "./service";
import type { PortalCompanyOption, PortalData } from "./types";

const loadCompanies = () => spacesService.portalCompanies();
const SECTIONS = new Set<string | null>(["home", "book", "guests", "team", "billing"]);
export const isSection = (value: string | null): value is PortalSection => SECTIONS.has(value);

/**
 * The member portal as one client company's main contact sees it, picked
 * in the bar. Desks come from the floor plan, rooms and bookings from
 * Bookings (a room booked here shows there, and the other way round),
 * invoices and the card from Clients. Everything a member changes is
 * stored; the company lives in `?company=` and the section in `?section=`.
 */
export function PortalView({ companyId, section, slot, onCompany, onSection }: { companyId: string | null; section: PortalSection; slot: HTMLElement | null; onCompany: (id: string) => void; onSection: (section: PortalSection) => void }) {
  const companies = useResource(loadCompanies);
  return (
    <ScreenState resource={companies}>
      {({ companies: list, last }) => {
        const id = list.some((c) => c.id === companyId) ? (companyId as string) : (last ?? list[0]?.id ?? null);
        return (
          <>
            {slot && id && createPortal(<CompanyPicker companies={list} onPick={onCompany} value={id} />, slot)}
            {id ? <CompanyPortal clientId={id} key={id} onSection={onSection} section={section} /> : <NoCompany />}
          </>
        );
      }}
    </ScreenState>
  );
}

/** No client to preview: none yet, or the one asked for was archived. */
function NoCompany() {
  return (
    <Empty className="h-full">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <BuildingIcon />
        </EmptyMedia>
        <EmptyTitle>No client to preview</EmptyTitle>
      </EmptyHeader>
      <EmptyContent>
        <Button render={<Link href="/clients?new=1" />} size="sm" variant="outline">
          New client
        </Button>
      </EmptyContent>
    </Empty>
  );
}

function CompanyPicker({ companies, value, onPick }: { companies: PortalCompanyOption[]; value: string; onPick: (id: string) => void }) {
  const name = (id: unknown) => companies.find((c) => c.id === id)?.name ?? "";
  return (
    <Select
      items={companies.map((c) => c.id)}
      onValueChange={(v) => {
        if (typeof v !== "string" || v === value) return;
        onPick(v);
        void spacesService.setPortalCompany(v);
      }}
      value={value}
    >
      <SelectTrigger aria-label="Company" className="w-36 min-w-0 sm:w-56" size="sm">
        <SelectValue>
          {(state) => (
            <span className="flex min-w-0 items-center gap-2">
              <GradientAvatar className="shrink-0" name={name(state.value)} size="xs" />
              <span className="truncate">{name(state.value)}</span>
            </span>
          )}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectInput aria-label="Find a company" placeholder="Find a company" />
        <SelectList>
          {companies.map((c) => (
            <SelectItem key={c.id} value={c.id}>
              <GradientAvatar className="shrink-0" name={c.name} size="xs" />
              <span className="min-w-0 flex-1 truncate">{c.name}</span>
              <span className="shrink-0 text-muted-foreground text-xs max-sm:hidden">{c.location}</span>
            </SelectItem>
          ))}
        </SelectList>
      </SelectContent>
    </Select>
  );
}

function CompanyPortal({ clientId, section, onSection }: { clientId: string; section: PortalSection; onSection: (section: PortalSection) => void }) {
  const load = React.useCallback(() => spacesService.portal(clientId), [clientId]);
  const resource = useResource(load);
  return <ScreenState resource={resource}>{(data) => (data ? <Portal data={data} onSection={onSection} reload={resource.reload} section={section} /> : <NoCompany />)}</ScreenState>;
}

function Portal({ data, section, onSection, reload }: { data: PortalData; section: PortalSection; onSection: (section: PortalSection) => void; reload: () => void }) {
  const save = useSave(reload);
  const id = data.clientId;
  const box = React.useRef<HTMLDivElement>(null);
  const [start] = React.useState(section);
  React.useEffect(() => {
    const root = box.current?.querySelector<HTMLElement>(":scope > [tabindex='-1']");
    if (root && document.activeElement === document.body) root.focus({ preventScroll: true });
  }, []);
  const { clientId, going, ...props } = data;
  void clientId;

  return (
    <div className="flex min-h-0 flex-1 flex-col" ref={box}>
      <MemberPortal
        {...props}
        className="min-h-0 flex-1 rounded-none border-0"
        initialGoing={going}
        initialSection={start}
        onAddDesk={save((label: string) => spacesService.addDesk(id, label))}
        onAddGuest={save((guest: PortalGuest) => spacesService.saveGuest(id, guest))}
        onBook={save((booking: PortalBooking) => spacesService.book(id, booking))}
        onCancelBooking={save((booking: PortalBooking, late: boolean) => spacesService.cancelBooking(id, booking, late))}
        onCancelGuest={save((guest: string) => spacesService.cancelGuest(id, guest))}
        onCardChange={save((card: MemberPortalProps["card"]) => spacesService.setCard(id, card))}
        onDismissNotice={save((notice: string) => spacesService.dismissNotice(id, notice, true))}
        onGoing={save((event: string, on: boolean) => spacesService.setGoing(id, event, on))}
        onGuestArrived={save((guest: string, at: string) => spacesService.guestArrived(id, guest, at))}
        onRemoveDesk={save((label: string) => spacesService.removeDesk(id, label))}
        onRemoveGuest={save((guest: string) => spacesService.removeGuest(id, guest))}
        onRestoreNotice={save((notice: PortalNotice) => spacesService.dismissNotice(id, notice.id, false))}
        onSectionChange={onSection}
        onTeamChange={save((team: PortalPerson[]) => spacesService.setTeam(id, team))}
      />
    </div>
  );
}

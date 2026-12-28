"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/base/button";
import { ArrowLeftIcon, ChevronLeftIcon, ChevronRightIcon, UsersIcon } from "@/components/base/icons";
import { toast } from "@/components/base/toast";
import { Tooltip, TooltipContent, TooltipShortcut, TooltipTrigger } from "@/components/base/tooltip";
import { NotFound } from "@/components/blocks/not-found";
import { ClientRecord, type ClientRecordContact, type ClientRecordNote, type ClientRecordTab, type ClientRecordUpdate } from "@/components/screens/client-record";
import { ScreenState } from "@/features/shell/screen-state";
import { useKeys } from "@/lib/use-keys";
import { useResource } from "@/lib/use-resource";
import { setParam, useSave } from "@/lib/use-saver";
import { bookingHref, clientHref, invoiceHref, memberHref, openInvoiceHref } from "./links";
import { clientsService } from "./service";
import type { ClientDetail, ClientRow } from "./types";

const TABS = new Set<string>(["overview", "people", "billing", "activity", "notes"] satisfies ClientRecordTab[]);
const isTab = (value: string | null): value is ClientRecordTab => value !== null && TABS.has(value);
/** Keeps the open tab in `?tab=`. */
const showTab = (tab: ClientRecordTab) => setParam("tab", tab === "overview" ? null : tab);
const mail = (email: string) => {
  window.location.href = `mailto:${email}`;
};

export function ClientDetailScreen({ id }: { id: string }) {
  const load = React.useCallback(() => clientsService.get(id), [id]);
  const detail = useResource(load);
  return <ScreenState resource={detail}>{(found) => (found ? <ClientDetailView detail={found} key={found.client.id} reload={detail.reload} /> : <NoSuchClient id={id} />)}</ScreenState>;
}

/**
 * One client's record under a bar that steps to the previous or next
 * client (K, J) and opens the member profile. Every change inside the
 * record is saved as it happens, undo included, and handed back on the
 * next visit; the open tab lives in `?tab=`. New invoices go to finance,
 * new bookings to bookings, both filled in for the client (I, B).
 */
function ClientDetailView({ detail, reload }: { detail: ClientDetail; reload: () => void }) {
  const router = useRouter();
  const params = useSearchParams();
  const asked = params.get("tab");
  const tab = isTab(asked) ? asked : "overview";
  const save = useSave(reload);
  const { client, prev, next, billed } = detail;
  const id = client.id;
  const go = (to: { id: string }) => router.push(clientHref(to.id, tab));
  const newInvoice = () => router.push(invoiceHref(client.name));
  const newBooking = () => router.push(bookingHref(client.name));

  // The record answers these while it has focus; these catch them from anywhere else on the page.
  useKeys({ b: newBooking, i: newInvoice, j: () => next && go(next), k: () => prev && go(prev) });

  return (
    <div className="flex min-h-full flex-col">
      <div className="sticky top-0 z-10 flex h-11 shrink-0 items-center gap-1 border-b bg-background/95 px-3 backdrop-blur">
        <Button render={<Link href={client.archived ? "/clients?archived=1" : "/clients"} />} size="sm" variant="ghost">
          <ArrowLeftIcon className="size-3.5" variant="stroke" /> <span className="max-sm:sr-only">Clients</span>
        </Button>
        <div className="flex items-center">
          <Step label={prev ? `Previous: ${prev.name}` : undefined} onClick={() => prev && go(prev)} shortcut="K">
            <ChevronLeftIcon className="size-4" />
          </Step>
          <Step label={next ? `Next: ${next.name}` : undefined} onClick={() => next && go(next)} shortcut="J">
            <ChevronRightIcon className="size-4" />
          </Step>
        </div>
        {client.memberId && (
          <Tooltip>
            <TooltipTrigger render={<Button aria-label={`${client.name} in Members`} className="ms-auto" render={<Link href={memberHref(client.memberId)} />} size="icon-sm" variant="ghost" />}>
              <UsersIcon className="size-3.5" />
            </TooltipTrigger>
            <TooltipContent>Member profile</TooltipContent>
          </Tooltip>
        )}
      </div>
      <ClientRecord
        {...detail.record}
        className="flex-1 rounded-none border-0"
        initialTab={tab}
        onApplyCredit={save((invoiceId: string, amount: number) => clientsService.applyCredit(id, invoiceId, amount))}
        onApplyCreditUndo={save((invoiceId: string, amount: number) => clientsService.undoCredit(id, invoiceId, amount))}
        onAttentionDismiss={save((key: string, dismissed: boolean) => clientsService.dismiss(id, key, dismissed))}
        onContactInvite={save((contact: ClientRecordContact) => clientsService.invite(id, contact))}
        onContactMain={save((contactId: string) => clientsService.setMainContact(id, contactId))}
        onContactRemove={save((contactId: string) => clientsService.removeContact(id, contactId))}
        onContactRestore={save((contact: ClientRecordContact, index: number) => clientsService.restoreContact(id, contact, index))}
        onContactRoleChange={save((contactId: string, role: string) => clientsService.setContactRole(id, contactId, role))}
        onEmail={mail}
        onNewBooking={newBooking}
        onNewInvoice={newInvoice}
        onNoteAdd={save((note: ClientRecordNote) => clientsService.addNote(id, note))}
        onNoteDelete={save((noteId: string) => clientsService.deleteNote(id, noteId))}
        onNoteEdit={save((noteId: string, text: string) => clientsService.editNote(id, noteId, text))}
        onNotePin={save((noteId: string, pinned: boolean) => clientsService.pinNote(id, noteId, pinned))}
        onNoteRestore={save((note: ClientRecordNote, index: number) => clientsService.restoreNote(id, note, index))}
        onOpenInvoice={(invoiceId) => router.push(openInvoiceHref(invoiceId, billed.includes(invoiceId)))}
        onPanelChange={save(clientsService.setPanel)}
        onRemindInvoice={save((invoiceId: string, email: string) => clientsService.remind(id, invoiceId, email))}
        onTabChange={showTab}
        onUpdate={save((fields: ClientRecordUpdate) => clientsService.update(id, fields))}
        onUpdatePaymentMethod={save(async () => toast(`Card request sent to ${await clientsService.requestCard(id)}`))}
      />
    </div>
  );
}

function Step({ label, onClick, shortcut, children }: { label?: string; onClick: () => void; shortcut: string; children: React.ReactNode }) {
  if (!label) {
    return (
      <Button aria-hidden disabled size="icon-sm" tabIndex={-1} variant="ghost">
        {children}
      </Button>
    );
  }
  return (
    <Tooltip>
      <TooltipTrigger render={<Button aria-keyshortcuts={shortcut} aria-label={label} onClick={onClick} size="icon-sm" variant="ghost" />}>{children}</TooltipTrigger>
      <TooltipContent>
        <span className="max-w-52 truncate">{label}</span> <TooltipShortcut>{shortcut}</TooltipShortcut>
      </TooltipContent>
    </Tooltip>
  );
}

const loadAll = () => clientsService.list();

/** An address with no client behind it, measured against the clients there are. */
function NoSuchClient({ id }: { id: string }) {
  const list = useResource(loadAll);
  return <ScreenState resource={list}>{({ rows }) => <Missing id={id} rows={rows} />}</ScreenState>;
}

function Missing({ id, rows }: { id: string; rows: ClientRow[] }) {
  return (
    <div className="grid min-h-full place-items-center p-6">
      <NotFound className="w-full max-w-lg" homeHref="/dashboard" pages={[{ path: "/clients", title: "Clients" }, ...rows.map((r) => ({ path: clientHref(r.id), title: r.name }))]} path={clientHref(id)} />
    </div>
  );
}

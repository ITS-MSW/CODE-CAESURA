"use client";

import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/base/button";
import { ArrowUpRightIcon, BuildingIcon } from "@/components/base/icons";
import { Kbd } from "@/components/base/kbd";
import type { DataViewState } from "@/components/blocks/data-view";
import { ContactNetwork } from "@/components/screens/contact-network";
import { ScreenState } from "@/features/shell/screen-state";
import { useKeys } from "@/lib/use-keys";
import { useResource } from "@/lib/use-resource";
import { setParam, useSaver } from "@/lib/use-saver";
import { clientHref } from "./links";
import { CONTACT_ID, networkService } from "./service";
import type { NetworkContact, NetworkData } from "./types";
import { usePeekSize } from "@/features/shell/peek-size";

/** How long the list waits after the last change before it remembers where it was. */
const REMEMBER_AFTER_MS = 600;
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
/** A letter typed inside an open menu or list picks from it. */
const picking = () => !!document.activeElement?.closest("[role=menu], [role=listbox]");
const suffix = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
/** Kept ids for what the screen adds, so a stored one never meets a fresh one of the same name. */
const createId = (kind: "contact" | "touch") => (kind === "contact" ? `${CONTACT_ID}${suffix()}` : `tch-${suffix()}`);
const setOpen = (id: string | null) => setParam("contact", id);

/**
 * Everyone the business knows on the library's Contact Network. New
 * contacts, logged touches, deletes and every undo are stored as they
 * happen; filters, sort and columns come back on the next visit. The
 * open contact lives in `?contact=`, so ⌘K and the inbox land on it.
 */
export function NetworkScreen() {
  const params = useSearchParams();
  const resource = useResource(load);
  return (
    <ScreenState resource={resource}>
      {(data) => <Network data={data} newAsked={params.get("new") === "1"} openId={params.get("contact")} reload={resource.reload} />}
    </ScreenState>
  );
}

const load = () => networkService.network();

function Network({ data, openId, newAsked, reload }: { data: NetworkData; openId: string | null; newAsked: boolean; reload: () => void }) {
  const router = useRouter();
  const save = useSaver(reload);
  const box = React.useRef<HTMLDivElement>(null);
  // Every contact as it now stands, kept current with what the screen reports, for O.
  const [list, setList] = React.useState(() => new Map(data.contacts.map((c) => [c.id, c])));
  const keep = (c: NetworkContact) => setList((all) => new Map(all).set(c.id, c));

  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  React.useEffect(() => () => clearTimeout(timer.current), []);
  const onStateChange = (state: DataViewState) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void networkService.remember(state), REMEMBER_AFTER_MS);
  };

  /** The client a contact works at: the stored link, or a client by their company's name. */
  const clientOf = (c: NetworkContact) => data.clients[c.id] ?? data.companies.find((x) => same(x.name, c.company))?.id;
  const open = openId ? list.get(openId) : undefined;
  const openClient = open && clientOf(open);

  // The add-contact panel is the page's: N from outside the screen, ⌘K and `?new=1` open it through state.
  const [adding, setAdding] = React.useState(false);
  const [seenNew, setSeenNew] = React.useState(false);
  if (newAsked !== seenNew) {
    setSeenNew(newAsked);
    if (newAsked) setAdding(true);
  }
  // Inside the screen N is its own; from anywhere else on the page it reaches it here.
  useKeys({
    n: () => !picking() && !box.current?.firstElementChild?.contains(document.activeElement) && setAdding(true),
    o: () => openClient && !picking() && router.push(clientHref(openClient)),
  });

  // The list's keys answer from the moment it shows.
  React.useEffect(() => {
    if (document.activeElement === document.body) box.current?.querySelector<HTMLElement>("[data-slot=data-view]")?.focus({ preventScroll: true });
  }, []);
  // `?new=1` opens the form once, on arrival or while the list is already here, then leaves the address.
  React.useEffect(() => {
    if (newAsked) setParam("new", null);
  }, [newAsked]);

  const contactAction = (c: NetworkContact) => {
    const client = clientOf(c);
    if (!client) return null;
    return (
      <Button className="w-full min-w-0 justify-start" onClick={() => router.push(clientHref(client))} size="sm" title={c.company} variant="ghost">
        <BuildingIcon className="size-3.5" />
        <span className="min-w-0 flex-1 truncate text-left">{c.company}</span>
        <ArrowUpRightIcon className="size-3.5 text-muted-foreground" variant="stroke" />
        <Kbd className="max-sm:hidden">O</Kbd>
      </Button>
    );
  };

  const sheetSize = usePeekSize("network");
  return (
    <div className="flex h-full min-h-0 flex-col" ref={box}>
      <ContactNetwork
        {...sheetSize}
        adding={adding}
        className="min-h-0 flex-1 rounded-none border-0"
        contactAction={contactAction}
        contacts={data.contacts}
        createId={createId}
        heading={false}
        initialState={data.state}
        locations={data.locations}
        onAddingChange={setAdding}
        onContactChange={(c) => {
          keep(c);
          save(() => networkService.changeContact(c));
        }}
        onContactCreate={(c) => {
          keep(c);
          save(() => networkService.createContact(c));
        }}
        onContactDelete={(id) => {
          setList((all) => {
            const next = new Map(all);
            next.delete(id);
            return next;
          });
          save(() => networkService.deleteContact(id));
        }}
        onOpenChange={setOpen}
        onStateChange={onStateChange}
        onTouchLog={(contactId, touch) => {
          setList((all) => {
            const was = all.get(contactId);
            return was ? new Map(all).set(contactId, { ...was, touches: [touch, ...was.touches] }) : all;
          });
          save(() => networkService.logTouch(contactId, touch));
        }}
        openId={openId}
        team={data.team}
        today={data.today}
        you={data.you}
      />
    </div>
  );
}

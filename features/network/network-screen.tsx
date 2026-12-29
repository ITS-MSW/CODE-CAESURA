"use client";

import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { createPortal } from "react-dom";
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
import { networkService } from "./service";
import type { ContactTouch, NetworkContact, NetworkData } from "./types";

/** How long the list waits after the last change before it remembers where it was. */
const REMEMBER_AFTER_MS = 600;
/** Names the screen gives what it adds; each is swapped for a kept id before it's stored. */
const SCREEN_MADE = /^(new|log|first)-/;
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
/** A letter typed inside an open menu or list picks from it. */
const picking = () => !!document.activeElement?.closest("[role=menu], [role=listbox]");

/** Maps the screen's names for what it adds to ids of our own while it's mounted. */
function useKeptIds(prefix: string) {
  const map = React.useRef(new Map<string, string>());
  return React.useMemo(
    () => ({
      /** The kept id behind a screen's name, made the first time a screen-made name shows up. */
      of: (local: string) => {
        const kept = map.current.get(local);
        if (kept) return kept;
        if (!SCREEN_MADE.test(local)) return local;
        const id = `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
        map.current.set(local, id);
        return id;
      },
    }),
    [prefix],
  );
}

/**
 * Everyone the business knows on the library's Contact Network. New
 * contacts, logged touches and every change and undo are stored as they
 * happen; filters, sort and columns come back on the next visit. The
 * open contact lives in `?contact=`, and one named from outside (⌘K, the
 * inbox) opens afresh with the filters cleared so it shows.
 */
export function NetworkScreen() {
  const params = useSearchParams();
  const asked = params.get("contact");
  // What the screen reported as open; anything else in the address came from outside.
  const [reported, setReported] = React.useState<string | null>(asked);
  const [seen, setSeen] = React.useState(asked);
  const [round, setRound] = React.useState(0);
  if (asked !== seen) {
    setSeen(asked);
    if (asked !== reported) {
      setReported(asked);
      setRound((r) => r + 1);
    }
  }
  const report = React.useCallback((id: string | null) => {
    setReported(id);
    setParam("contact", id);
  }, []);
  // A new round reads the network again, so what changed since shows.
  return <Loaded key={round} newAsked={params.get("new") === "1"} onPeek={report} openId={asked} />;
}

const load = () => networkService.network();

function Loaded({ openId, newAsked, onPeek }: { openId: string | null; newAsked: boolean; onPeek: (id: string | null) => void }) {
  const resource = useResource(load);
  return <ScreenState resource={resource}>{(data) => <Network data={data} newAsked={newAsked} onPeek={onPeek} openId={openId} reload={resource.reload} />}</ScreenState>;
}

function Network({ data, openId, newAsked, onPeek, reload }: { data: NetworkData; openId: string | null; newAsked: boolean; onPeek: (id: string | null) => void; reload: () => void }) {
  const router = useRouter();
  const save = useSaver(reload);
  const contactIds = useKeptIds("nw");
  const touchIds = useKeptIds("tch");
  const box = React.useRef<HTMLDivElement>(null);
  // Every contact as stored, under kept ids, kept current with what the screen reports.
  const mirror = React.useRef(new Map(data.contacts.map((c) => [c.id, c])));
  const [initialState] = React.useState<Partial<DataViewState> | undefined>(() => (openId ? { ...data.state, filters: {} } : data.state));

  /** The contact under kept ids: its own, its touches' and the contacts it knows. */
  const kept = (c: NetworkContact): NetworkContact => ({
    ...c,
    ...(c.connections && { connections: c.connections.map(contactIds.of) }),
    id: contactIds.of(c.id),
    touches: c.touches.map((t) => ({ ...t, id: touchIds.of(t.id) })),
  });
  const remember = (c: NetworkContact) => mirror.current.set(c.id, c);

  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  React.useEffect(() => () => clearTimeout(timer.current), []);
  const onStateChange = (state: DataViewState) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void networkService.remember(state), REMEMBER_AFTER_MS);
  };

  /** The client a contact works at: the stored link, or a client by their company's name. */
  const clientOf = React.useCallback(
    (c: NetworkContact) => data.clients[c.id] ?? data.companies.find((x) => same(x.name, c.company))?.id,
    [data.clients, data.companies],
  );

  // The contact whose peek is open, read from the screen, which keeps it to itself.
  const [peek, setPeek] = React.useState<{ id: string; panel: HTMLElement; company: string; client?: string } | null>(null);
  const last = React.useRef<string | null>(openId);
  React.useEffect(() => {
    const el = box.current;
    if (!el) return;
    const read = () => {
      const panel = el.querySelector<HTMLElement>("[data-slot=data-view] [data-peek]");
      const name = panel?.getAttribute("aria-label") ?? "";
      // The panel names its contact; two of the same name are told apart by the row it's open on.
      const named = panel ? [...mirror.current.values()].filter((c) => c.name === name) : [];
      const match = named.length > 1 ? (named.find((c) => el.querySelector(`[data-row="${CSS.escape(c.id)}"]`)?.className.includes("bg-accent")) ?? named[0]) : named[0];
      const client = match && clientOf(match);
      setPeek((now) => (match && panel ? (now?.id === match.id && now.panel === panel ? now : { client, company: match.company, id: match.id, panel }) : null));
      const id = match?.id ?? null;
      if (id === last.current || (panel && !match)) return;
      last.current = id;
      onPeek(id);
    };
    const watch = new MutationObserver(read);
    watch.observe(el, { attributeFilter: ["aria-label"], attributes: true, childList: true, subtree: true });
    return () => watch.disconnect();
  }, [onPeek, clientOf]);

  // The contact the address named on arrival opens once its row is in; one that isn't there leaves the address.
  const [arrival] = React.useState(openId);
  React.useEffect(() => {
    if (!arrival) return;
    const frame = requestAnimationFrame(() => {
      const row = box.current?.querySelector<HTMLElement>(`[data-slot=data-view] [data-row="${CSS.escape(arrival)}"]`);
      if (!row) {
        last.current = null;
        onPeek(null);
        return;
      }
      row.click();
      row.scrollIntoView({ block: "nearest" });
    });
    return () => cancelAnimationFrame(frame);
  }, [arrival, onPeek]);

  const client = peek?.client;
  const toClient = () => client && router.push(clientHref(client));
  /** Presses one of the screen's own keys, as N for a new contact, when focus is somewhere else on the page. */
  const press = React.useCallback((key: string) => {
    box.current?.firstElementChild?.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key }));
  }, []);
  // Inside the screen N is its own; from anywhere else on the page it reaches it here.
  useKeys({ n: () => !picking() && !box.current?.firstElementChild?.contains(document.activeElement) && press("n"), o: () => client && !picking() && toClient() });

  // The list's keys answer from the moment it shows; `?new=1` opens the new contact form once.
  const [wantsNew] = React.useState(newAsked);
  React.useEffect(() => {
    if (document.activeElement === document.body) box.current?.querySelector<HTMLElement>("[data-slot=data-view]")?.focus({ preventScroll: true });
    if (!wantsNew) return;
    setParam("new", null);
    press("n");
  }, [wantsNew, press]);

  return (
    <div className="flex h-full min-h-0 flex-col" ref={box}>
      <ContactNetwork
        className="min-h-0 flex-1 rounded-none border-0"
        contacts={data.contacts}
        initialState={initialState}
        locations={data.locations}
        onContactChange={(c) => {
          const next = kept(c);
          remember(next);
          save(() => networkService.changeContact(next));
        }}
        onContactCreate={(c) => {
          const next = kept(c);
          remember(next);
          save(() => networkService.createContact(next));
        }}
        onStateChange={onStateChange}
        onTouchLog={(contactId, touch: ContactTouch) => {
          const id = contactIds.of(contactId);
          const logged = { ...touch, id: touchIds.of(touch.id) };
          const was = mirror.current.get(id);
          if (was) remember({ ...was, touches: [logged, ...was.touches] });
          save(() => networkService.logTouch(id, logged));
        }}
        team={data.team}
        today={data.today}
        you={data.you}
      />
      {peek &&
        client &&
        createPortal(
          <div className="flex shrink-0 items-center border-t p-2">
            <Button className="w-full min-w-0 justify-start" onClick={toClient} size="sm" title={peek.company} variant="ghost">
              <BuildingIcon className="size-3.5" />
              <span className="min-w-0 flex-1 truncate text-left">{peek.company}</span>
              <ArrowUpRightIcon className="size-3.5 text-muted-foreground" variant="stroke" />
              <Kbd className="max-sm:hidden">O</Kbd>
            </Button>
          </div>,
          peek.panel,
        )}
    </div>
  );
}

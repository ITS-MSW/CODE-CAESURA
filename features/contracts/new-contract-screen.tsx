"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/base/button";
import { DatePicker } from "@/components/base/date-picker";
import { Empty, EmptyContent, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/base/empty";
import { ArrowLeftIcon, FileTextIcon, ScrollTextIcon } from "@/components/base/icons";
import { toast } from "@/components/base/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/base/tooltip";
import { ContractBuilder, type ContractDraft } from "@/components/screens/contract-builder";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";
import { useSaver } from "@/lib/use-saver";
import { ClientPicker } from "./client-picker";
import { CONTRACTS_HREF, contractHref, newContractHref, quoteHref } from "./links";
import { contractsService } from "./service";
import type { ContractStart } from "./types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** The builder's first day in words, and its months from that one on. */
const startingOn = (iso: string) => {
  const first = Number(iso.slice(5, 7)) - 1;
  return { months: [...MONTHS.slice(first), ...MONTHS.slice(0, first)], start: new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { day: "numeric", month: "long", timeZone: "UTC", year: "numeric" }) };
};

/** A new contract, from an accepted quote (`?quote=`), for a client (`?client=`), or for one picked here. */
export function NewContractScreen({ quoteId, clientId }: { quoteId: string | null; clientId: string | null }) {
  const load = React.useCallback(() => contractsService.contractDraft({ clientId, quoteId }), [clientId, quoteId]);
  const draft = useResource(load);
  return <ScreenState resource={draft}>{(data) => <NewContract data={data} key={`${data.client?.id ?? ""}:${data.quote?.id ?? ""}`} reload={draft.reload} />}</ScreenState>;
}

/**
 * The library's contract builder for the client, under a bar that keeps
 * the contract: who it's for, its first day, and Create. The builder's
 * choices are kept as they settle, per quote (or per client without
 * one), so a reload opens them again; Create makes the contract from
 * them and opens its record. Sending from the builder makes it and sends
 * it for signature at once; its undo throws that contract away again.
 */
function NewContract({ data, reload }: { data: ContractStart; reload: () => void }) {
  const router = useRouter();
  const [start, setStart] = React.useState<string | null>(data.start);
  const [busy, setBusy] = React.useState(false);
  const { client, quote } = data;
  /** The contract this page made, by Create or by the builder's send. */
  const [made, setMade] = React.useState<{ id: string; number: string } | null>(quote?.contractId ? { id: quote.contractId, number: "" } : null);
  const latest = React.useRef<ContractDraft | null>(data.builder?.initialDraft ?? null);
  const run = useSaver(reload);
  const key = { clientId: client?.id ?? null, quoteId: quote?.id ?? null };
  const blocked = !client ? "Pick a client" : quote && quote.status !== "accepted" ? `${quote.number} isn't accepted` : !start ? "Pick the first day" : null;
  const input = () => (client && start ? { clientId: client.id, start, ...(quote && { quoteId: quote.id }), ...(latest.current && { draft: latest.current }) } : null);

  const keepDraft = (draft: ContractDraft) => {
    latest.current = draft;
    run(() => contractsService.saveContractDraft(key, draft));
  };
  // Sent from the builder: made and out for signature in one go; the builder shows its signers.
  const sendNow = () =>
    run(async () => {
      const ready = input();
      if (!ready || blocked) throw new Error(blocked ?? "Pick the first day");
      const contract = await contractsService.createContract(ready);
      await contractsService.sendForSignature(contract.id);
      setMade({ id: contract.id, number: contract.number });
      toast(`${contract.number} sent for signature`, { action: { label: "Open", onAction: () => router.push(contractHref(contract.id, "signers")) } });
    });
  const unsend = () =>
    run(async () => {
      if (!made) return;
      await contractsService.discardContract(made.id);
      setMade(null);
      // The draft goes back to being the builder's own.
      if (latest.current) await contractsService.saveContractDraft(key, latest.current);
    });

  const create = async () => {
    const ready = input();
    if (!ready || busy || blocked) return;
    setBusy(true);
    try {
      const contract = await contractsService.createContract(ready);
      toast(`${contract.number} drafted`);
      router.push(contractHref(contract.id, "signers"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The contract didn't save.");
      setBusy(false);
    }
  };

  // A quote that names its client keeps it; one from a lead that isn't a client yet takes the one picked.
  const fixed = !!quote && !!client && data.clientFixed;
  const pickClient = (id: string) => router.replace(newContractHref({ client: id, quote: quote?.id }));

  return (
    <div className="flex min-h-full flex-col">
      <div className="sticky top-0 z-10 flex min-h-11 shrink-0 flex-wrap items-center gap-1.5 border-b bg-background/95 px-3 py-1.5 backdrop-blur">
        <Button render={<Link href={CONTRACTS_HREF} />} size="sm" variant="ghost">
          <ArrowLeftIcon className="size-3.5" variant="stroke" /> <span className="max-sm:sr-only">Contracts</span>
        </Button>
        <ClientPicker className="w-56 max-sm:w-full max-sm:flex-1" clients={data.clients} disabled={fixed || busy} onChange={pickClient} value={client?.id ?? null} />
        {quote && (
          <Button render={<Link href={quoteHref(quote.id)} />} size="sm" variant="ghost">
            <FileTextIcon className="size-3.5" /> <span className="font-mono text-xs tabular-nums">{quote.number}</span>
          </Button>
        )}
        <DatePicker aria-label="First day" className="w-36" disabled={busy || !!made} min={data.today} onValueChange={setStart} today={data.today} value={start} />
        <div className="ms-auto">
          {made ? (
            <Button render={<Link href={contractHref(made.id)} />} size="sm" variant="outline">
              <ScrollTextIcon className="size-3.5" /> {made.number ? <span className="font-mono text-xs tabular-nums">{made.number}</span> : "Open contract"}
            </Button>
          ) : (
            <Tooltip>
              <TooltipTrigger render={<span className="inline-flex" />}>
                <Button disabled={busy || !!blocked} onClick={() => void create()} size="sm">
                  <ScrollTextIcon className="size-3.5" /> Create
                </Button>
              </TooltipTrigger>
              {blocked && <TooltipContent>{blocked}</TooltipContent>}
            </Tooltip>
          )}
        </div>
      </div>
      {data.builder ? (
        <ContractBuilder {...data.builder} {...(start && startingOn(start))} className="flex-1 rounded-none border-0" onChange={keepDraft} onSend={sendNow} onUnsend={unsend} />
      ) : (
        <div className="grid flex-1 place-items-center p-6">
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ScrollTextIcon />
              </EmptyMedia>
              <EmptyTitle>Who is it for?</EmptyTitle>
            </EmptyHeader>
            <EmptyContent>
              <ClientPicker className="w-72 max-w-full" clients={data.clients} onChange={pickClient} value={null} />
            </EmptyContent>
          </Empty>
        </div>
      )}
    </div>
  );
}

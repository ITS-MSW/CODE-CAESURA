"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/base/button";
import { ArrowLeftIcon, ChevronLeftIcon, ChevronRightIcon, FileTextIcon } from "@/components/base/icons";
import { toast } from "@/components/base/toast";
import { Tooltip, TooltipContent, TooltipShortcut, TooltipTrigger } from "@/components/base/tooltip";
import { NotFound } from "@/components/blocks/not-found";
import { type ContractAmendment, ContractRecord, type ContractRecordTab, type ContractRecordUpdate, type ContractSeatChange, type ContractSigner } from "@/components/screens/contract-record";
import { ScreenState } from "@/features/shell/screen-state";
import { useKeys } from "@/lib/use-keys";
import { useResource } from "@/lib/use-resource";
import { setParam, useSave } from "@/lib/use-saver";
import { CONTRACTS_HREF, clientHref, contractHref, invoiceHref, leadHref, quoteHref } from "./links";
import { contractsService } from "./service";
import type { ContractDetail, ContractRow } from "./types";

const TABS = new Set<string>(["overview", "items", "invoices", "signers", "activity"] satisfies ContractRecordTab[]);
const isTab = (value: string | null): value is ContractRecordTab => value !== null && TABS.has(value);
/** Keeps the open tab in `?tab=`. */
const showTab = (tab: ContractRecordTab) => setParam("tab", tab === "overview" ? null : tab);
const mail = (email: string) => {
  window.location.href = `mailto:${email}`;
};

/** Hands a file to the browser as a download. */
function download(file: Blob, name: string) {
  const href = URL.createObjectURL(file);
  Object.assign(document.createElement("a"), { download: name, href }).click();
  setTimeout(() => URL.revokeObjectURL(href), 0);
}

export function ContractDetailScreen({ id }: { id: string }) {
  const load = React.useCallback(() => contractsService.contract(id), [id]);
  const detail = useResource(load);
  return <ScreenState resource={detail}>{(found) => (found ? <ContractDetailView detail={found} key={found.contract.id} reload={detail.reload} /> : <NoSuchContract id={id} />)}</ScreenState>;
}

/**
 * One contract's record under a bar that steps to the previous or next
 * contract (K, J) and opens the quote it came from. Every change inside
 * the record is saved as it happens, undo included: fields, seats,
 * amendments, renewal, the end, signers and reminders. The open tab
 * lives in `?tab=`; invoices open in finance, the client in clients.
 */
function ContractDetailView({ detail, reload }: { detail: ContractDetail; reload: () => void }) {
  const router = useRouter();
  const params = useSearchParams();
  const asked = params.get("tab");
  const tab = isTab(asked) ? asked : "overview";
  const save = useSave(reload);
  const { contract, prev, next, billed } = detail;
  const id = contract.id;
  const go = (to: { id: string }) => router.push(contractHref(to.id, tab));

  // The record answers its own keys while it has focus; these step from anywhere else on the page.
  useKeys({ j: () => next && go(next), k: () => prev && go(prev) });

  const pdf = async () => {
    try {
      const { file, name } = await contractsService.contractFile(id);
      download(file, name);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "That PDF didn't download.");
    }
  };

  return (
    <div className="flex min-h-full flex-col">
      <div className="sticky top-0 z-10 flex h-11 shrink-0 items-center gap-1 border-b bg-background/95 px-3 backdrop-blur">
        <Button render={<Link href={CONTRACTS_HREF} />} size="sm" variant="ghost">
          <ArrowLeftIcon className="size-3.5" variant="stroke" /> <span className="max-sm:sr-only">Contracts</span>
        </Button>
        <div className="flex items-center">
          <Step label={prev && `Previous: ${prev.number}`} onClick={() => prev && go(prev)} shortcut="K">
            <ChevronLeftIcon className="size-4" />
          </Step>
          <Step label={next && `Next: ${next.number}`} onClick={() => next && go(next)} shortcut="J">
            <ChevronRightIcon className="size-4" />
          </Step>
        </div>
        {contract.quoteId && (
          <Button className="ms-auto" render={<Link href={quoteHref(contract.quoteId)} />} size="sm" variant="ghost">
            <FileTextIcon className="size-3.5" /> <span className="max-sm:sr-only">Quote</span>
          </Button>
        )}
      </div>
      <ContractRecord
        {...detail.record}
        className="flex-1 rounded-none border-0"
        initialTab={tab}
        onAmend={save((amendment: ContractAmendment) => contractsService.amend(id, amendment))}
        onAmendCancel={save((amendmentId: string) => contractsService.cancelAmendment(id, amendmentId))}
        onDownload={() => void pdf()}
        onEmailSigner={mail}
        onOpenClient={() => router.push(clientHref(contract.clientId))}
        onOpenInvoice={(invoiceId) => router.push(invoiceHref(invoiceId, billed.includes(invoiceId)))}
        {...(contract.leadId && { onOpenLead: () => router.push(leadHref(contract.leadId as string)) })}
        onRemindInvoice={save((invoiceId: string, email: string) => contractsService.remindInvoice(id, invoiceId, email))}
        onSeatsChange={save((change: ContractSeatChange) => contractsService.changeSeats(id, change))}
        onSendForSignature={save(() => contractsService.sendForSignature(id))}
        onSignerAdd={save((signer: ContractSigner) => contractsService.addSigner(id, signer))}
        onSignerRemove={save((signerId: string) => contractsService.removeSigner(id, signerId))}
        onSignerResend={save((signerId: string, email: string) => contractsService.resendTo(id, signerId, email))}
        onSignerRestore={save((signer: ContractSigner, index: number) => contractsService.restoreSigner(id, signer, index))}
        onTabChange={showTab}
        onUpdate={save((fields: ContractRecordUpdate) => contractsService.update(id, fields))}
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
        {label} <TooltipShortcut>{shortcut}</TooltipShortcut>
      </TooltipContent>
    </Tooltip>
  );
}

const loadAll = () => contractsService.contracts();

/** An address with no contract behind it, measured against the contracts there are. */
function NoSuchContract({ id }: { id: string }) {
  const list = useResource(loadAll);
  return <ScreenState resource={list}>{({ rows }) => <Missing id={id} rows={rows} />}</ScreenState>;
}

function Missing({ id, rows }: { id: string; rows: ContractRow[] }) {
  return (
    <div className="grid min-h-full place-items-center p-6">
      <NotFound className="w-full max-w-lg" homeHref="/dashboard" pages={[{ path: CONTRACTS_HREF, title: "Contracts" }, ...rows.map((r) => ({ path: contractHref(r.id), title: `${r.number} ${r.client}` }))]} path={contractHref(id)} />
    </div>
  );
}

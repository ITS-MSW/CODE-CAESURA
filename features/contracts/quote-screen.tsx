"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/base/button";
import { ContentSwap } from "@/components/base/content-swap";
import { ArrowLeftIcon, BuildingIcon, ChevronLeftIcon, ChevronRightIcon, CircleXIcon, CopyIcon, EllipsisIcon, FileTextIcon, HandshakeIcon, RotateCcwIcon, ScrollTextIcon, SendIcon, Trash2Icon, UserIcon } from "@/components/base/icons";
import { Kbd } from "@/components/base/kbd";
import { Menu, MenuContent, MenuItem, MenuItemIcon, MenuSeparator, MenuTrigger } from "@/components/base/menu";
import { toast } from "@/components/base/toast";
import { Tooltip, TooltipContent, TooltipShortcut, TooltipTrigger } from "@/components/base/tooltip";
import { NotFound } from "@/components/blocks/not-found";
import { QuoteComposer, type QuoteComposerDraft } from "@/components/screens/quote-composer";
import { ScreenState } from "@/features/shell/screen-state";
import { useKeys } from "@/lib/use-keys";
import { useResource } from "@/lib/use-resource";
import { useSaver } from "@/lib/use-saver";
import { ClientPicker } from "./client-picker";
import { clientHref, contractHref, leadHref, newContractHref, newQuoteHref, QUOTES_HREF, quoteHref } from "./links";
import { QuoteStatusPill, relDay, shortDate } from "./quote-columns";
import { contractsService } from "./service";
import { isOpen } from "./status";
import type { QuoteDetail, QuoteRow, QuoteStart } from "./types";

/** A quote by its id, or a new one started for a client or a lead. */
export function QuoteScreen({ id, start }: { id?: string; start?: QuoteStart }) {
  const clientId = start?.clientId ?? null;
  const leadId = start?.leadId ?? null;
  const load = React.useCallback(() => (id ? contractsService.quote(id) : contractsService.quoteDraft({ clientId, leadId })), [id, clientId, leadId]);
  const detail = useResource(load);
  return (
    <ScreenState resource={detail}>
      {(found) => (found ? <QuoteView detail={found} key={`${found.quote?.id ?? "new"}:${found.quote?.clientId ?? clientId ?? ""}`} leadId={leadId} reload={detail.reload} /> : <NoSuchQuote id={id ?? ""} />)}
    </ScreenState>
  );
}

const errorText = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback);

/**
 * The library's quote composer under a bar that keeps the quote: who it
 * is for, where it stands and what comes next. Everything chosen in the
 * composer (options, prices, discount, billing, validity, note) is kept
 * on the quote as it settles, with its status and version, and it opens
 * that way again. A new quote is kept the first time it's saved, sent or
 * sent for approval, numbered next in the run. Sending, recording the
 * client's answer and starting a new version from the bar each offer
 * undo; an accepted quote becomes a contract from here. J and K step
 * through quotes, S sends a draft.
 */
function QuoteView({ detail: first, leadId, reload }: { detail: QuoteDetail; leadId: string | null; reload: () => void }) {
  const router = useRouter();
  const [detail, setDetail] = React.useState(first);
  const [busy, setBusy] = React.useState(false);
  const { quote, clients, prev, next, contract, lead } = detail;
  const [clientId, setClientId] = React.useState<string | null>(quote?.clientId ?? clients.find((c) => c.name === first.composer.customer)?.id ?? null);
  // The composer's changes save in order; a refusal says why and reads the quote again.
  const run = useSaver(reload);
  /** A new quote's draft so far, kept with it the first time it's saved. */
  const latest = React.useRef<{ draft: QuoteComposerDraft; figures: { monthly: number; margin: number } } | null>(null);
  /** Bumped when the bar changes the quote, so the composer opens again the way it's now stored. */
  const [generation, setGeneration] = React.useState(0);
  const keep = (row: QuoteRow | undefined) => row && setDetail((d) => ({ ...d, quote: row }));

  /** Reads the quote again without a loading screen, and opens the composer on it. */
  const refresh = async (id: string) => {
    const fresh = await contractsService.quote(id);
    if (!fresh) return reload();
    setDetail(fresh);
    setGeneration((g) => g + 1);
  };
  /** Runs one change, shows the stored quote, and offers to take it back. */
  const act = async (change: () => Promise<QuoteRow>, done?: string, undoable = true) => {
    if (busy) return;
    setBusy(true);
    try {
      const row = await change();
      await refresh(row.id);
      if (done)
        toast(done, {
          ...(undoable && {
            action: {
              label: "Undo",
              onAction: () => {
                contractsService.undoQuotes([row.id]).then(
                  () => refresh(row.id),
                  (error: unknown) => toast.error(errorText(error, "That couldn't be taken back.")),
                );
              },
            },
          }),
        });
    } catch (error) {
      toast.error(errorText(error, "That didn't save."));
    } finally {
      setBusy(false);
    }
  };

  const create = async (send: boolean, approval?: "asked") => {
    if (busy) return;
    setBusy(true);
    try {
      const made = await contractsService.createQuote({ clientId, leadId, send, ...latest.current, ...(approval && { approval }) });
      toast(send ? `${made.number} sent` : approval ? `${made.number} sent for approval` : `${made.number} saved as a draft`);
      router.replace(quoteHref(made.id));
    } catch (error) {
      toast.error(errorText(error, "The quote didn't save."));
      setBusy(false);
    }
  };

  const pickClient = async (id: string) => {
    setClientId(id);
    if (!quote) {
      router.replace(newQuoteHref({ client: id, lead: leadId }));
      return;
    }
    try {
      await contractsService.setQuoteClient(quote.id, id);
      await refresh(quote.id);
    } catch (error) {
      setClientId(quote.clientId);
      toast.error(errorText(error, "That client didn't stick."));
    }
  };

  const send = () => {
    if (!quote) return create(true);
    if (quote.status === "draft") return act(async () => (await contractsService.sendQuotes([quote.id]))[0] as QuoteRow, `${quote.number} sent`);
  };
  const answer = (to: "accepted" | "declined") => quote && act(async () => (await contractsService.decideQuotes([quote.id], to))[0] as QuoteRow, to === "accepted" ? `${quote.number} accepted` : `${quote.number} declined`);
  const revise = () => quote && act(() => contractsService.reviseQuote(quote.id), `Version ${quote.version + 1} started`);
  const duplicate = async () => {
    if (!quote) return;
    try {
      const copy = await contractsService.duplicateQuote(quote.id);
      toast(`${copy.number} copied from ${quote.number}`);
      router.push(quoteHref(copy.id));
    } catch (error) {
      toast.error(errorText(error, "That didn't copy."));
    }
  };
  const remove = async () => {
    if (!quote) return;
    try {
      await contractsService.deleteQuotes([quote.id]);
      toast(`${quote.number} deleted`, {
        action: {
          label: "Undo",
          onAction: () => {
            contractsService.restoreQuotes([quote.id]).then(
              () => router.push(quoteHref(quote.id)),
              (error: unknown) => toast.error(errorText(error, "That draft can't come back.")),
            );
          },
        },
      });
      router.push(QUOTES_HREF);
    } catch (error) {
      toast.error(errorText(error, "That didn't delete."));
    }
  };
  const copyNumber = () => {
    if (!quote) return;
    navigator.clipboard?.writeText(quote.number).catch(() => {});
    toast(`Copied ${quote.number}`);
  };

  useKeys({
    j: () => next && router.push(quoteHref(next.id)),
    k: () => prev && router.push(quoteHref(prev.id)),
    s: () => (!quote || quote.status === "draft") && void send(),
  });

  const status = quote?.status ?? "draft";
  const editable = !quote || quote.status === "draft";
  const when = quote ? [quote.sent ? `Sent ${shortDate(quote.sent)}` : `Written ${shortDate(quote.created)}`, quote.decided ? `${quote.status === "accepted" ? "Accepted" : "Declined"} ${relDay(quote.decided, first.composer.today)}` : `Expires ${shortDate(quote.expires)}`].join(" · ") : null;

  return (
    <div className="flex min-h-full flex-col">
      <div className="sticky top-0 z-10 flex h-11 shrink-0 items-center gap-1.5 border-b bg-background/95 px-3 backdrop-blur">
        <Button render={<Link href={QUOTES_HREF} />} size="sm" variant="ghost">
          <ArrowLeftIcon className="size-3.5" variant="stroke" /> <span className="max-sm:sr-only">Quotes</span>
        </Button>
        {quote && (
          <div className="flex items-center max-sm:hidden">
            <Step label={prev && `Previous: ${prev.number}`} onClick={() => prev && router.push(quoteHref(prev.id))} shortcut="K">
              <ChevronLeftIcon className="size-4" />
            </Step>
            <Step label={next && `Next: ${next.number}`} onClick={() => next && router.push(quoteHref(next.id))} shortcut="J">
              <ChevronRightIcon className="size-4" />
            </Step>
          </div>
        )}
        <span className="shrink-0 font-mono text-xs tabular-nums">{quote?.number ?? first.composer.reference}</span>
        <Tooltip>
          <TooltipTrigger render={<span className="shrink-0" />}>
            <ContentSwap id={status}>
              <QuoteStatusPill status={status} />
            </ContentSwap>
          </TooltipTrigger>
          {when && <TooltipContent>{when}</TooltipContent>}
        </Tooltip>
        <ClientPicker className="w-56 max-md:w-40 max-sm:hidden" clients={clients} disabled={!editable || busy} onChange={(id) => void pickClient(id)} value={clientId} />
        <div className="ms-auto flex shrink-0 items-center gap-1.5">
          <ContentSwap className="flex items-center gap-1.5" id={quote ? `${status}:${contract?.id ?? ""}` : "new"}>
            {!quote ? (
              <>
                <Button disabled={busy} onClick={() => void create(false)} size="sm" variant="outline">
                  <span className="max-sm:sr-only">Save draft</span>
                  <FileTextIcon className="size-3.5 sm:hidden" />
                </Button>
                <Button aria-keyshortcuts="S" disabled={busy} onClick={() => void send()} size="sm">
                  <SendIcon className="size-3.5" /> Send <Kbd className="bg-primary-foreground/15 text-primary-foreground max-md:hidden">S</Kbd>
                </Button>
              </>
            ) : quote.status === "draft" ? (
              <Button aria-keyshortcuts="S" disabled={busy || !quote.customer} onClick={() => void send()} size="sm">
                <SendIcon className="size-3.5" /> Send <Kbd className="bg-primary-foreground/15 text-primary-foreground max-md:hidden">S</Kbd>
              </Button>
            ) : isOpen(quote.status) ? (
              <>
                <Button disabled={busy} onClick={() => void answer("declined")} size="sm" variant="outline">
                  <CircleXIcon className="size-3.5" /> <span className="max-sm:sr-only">Declined</span>
                </Button>
                <Button disabled={busy} onClick={() => void answer("accepted")} size="sm">
                  <HandshakeIcon className="size-3.5" /> Accepted
                </Button>
              </>
            ) : quote.status === "accepted" ? (
              contract ? (
                <Button render={<Link href={contractHref(contract.id)} />} size="sm" variant="outline">
                  <ScrollTextIcon className="size-3.5" /> {contract.number}
                </Button>
              ) : (
                <Button render={<Link href={newContractHref({ quote: quote.id })} />} size="sm">
                  <ScrollTextIcon className="size-3.5" /> Make contract
                </Button>
              )
            ) : (
              <Button disabled={busy} onClick={() => void revise()} size="sm">
                <RotateCcwIcon className="size-3.5" /> New version
              </Button>
            )}
          </ContentSwap>
          {quote && (
            <Menu>
              <MenuTrigger render={<Button aria-label="More" size="icon-sm" variant="ghost" />}>
                <EllipsisIcon className="size-4" />
              </MenuTrigger>
              <MenuContent align="end" className="w-48">
                <MenuItem onSelect={() => void duplicate()}>
                  <MenuItemIcon>
                    <CopyIcon />
                  </MenuItemIcon>
                  Duplicate
                </MenuItem>
                <MenuItem onSelect={copyNumber}>
                  <MenuItemIcon>
                    <FileTextIcon />
                  </MenuItemIcon>
                  Copy number
                </MenuItem>
                {(quote.clientId || lead) && <MenuSeparator />}
                {quote.clientId && (
                  <MenuItem onSelect={() => router.push(clientHref(quote.clientId as string))}>
                    <MenuItemIcon>
                      <BuildingIcon />
                    </MenuItemIcon>
                    <span className="min-w-0 truncate">{quote.customer}</span>
                  </MenuItem>
                )}
                {lead && (
                  <MenuItem onSelect={() => router.push(leadHref(lead.id))}>
                    <MenuItemIcon>
                      <UserIcon />
                    </MenuItemIcon>
                    <span className="min-w-0 truncate">{lead.name}</span>
                  </MenuItem>
                )}
                {quote.status === "draft" && (
                  <>
                    <MenuSeparator />
                    <MenuItem data-destructive="" onSelect={() => void remove()}>
                      <MenuItemIcon>
                        <Trash2Icon />
                      </MenuItemIcon>
                      Delete
                    </MenuItem>
                  </>
                )}
              </MenuContent>
            </Menu>
          )}
        </div>
      </div>
      <div className="border-b px-3 py-2 sm:hidden">
        <ClientPicker clients={clients} disabled={!editable || busy} onChange={(id) => void pickClient(id)} value={clientId} />
      </div>
      <ContentSwap className="flex min-h-0 flex-1 flex-col" id={`${quote?.id ?? "new"}:${generation}:${clientId ?? ""}`}>
        <QuoteComposer
          {...detail.composer}
          className="flex-1 rounded-none border-0"
          onAskApproval={() => (quote ? run(async () => keep(await contractsService.askApproval(quote.id))) : void create(false, "asked"))}
          onChange={(draft, figures) => {
            if (!quote) latest.current = { draft, figures };
            else run(async () => keep(await contractsService.saveQuoteDraft(quote.id, draft, figures)));
          }}
          onNewVersion={() => quote && run(async () => keep(await contractsService.reviseQuote(quote.id)))}
          onSend={() => (quote ? run(async () => keep((await contractsService.sendQuotes([quote.id]))[0])) : void create(true))}
          onStatusChange={(to) => to === "approved" && quote && run(async () => keep(await contractsService.approveQuote(quote.id)))}
          onUnsend={() => quote && run(async () => keep(await contractsService.unsendQuote(quote.id)))}
        />
      </ContentSwap>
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

const loadQuotes = () => contractsService.quotes();

/** An address with no quote behind it, measured against the quotes there are. */
function NoSuchQuote({ id }: { id: string }) {
  const list = useResource(loadQuotes);
  return (
    <ScreenState resource={list}>
      {({ rows }) => (
        <div className="grid min-h-full place-items-center p-6">
          <NotFound className="w-full max-w-lg" homeHref="/dashboard" pages={[{ path: QUOTES_HREF, title: "Quotes" }, ...rows.map((r) => ({ path: quoteHref(r.id), title: `${r.number} ${r.customer}`.trim() }))]} path={quoteHref(id)} />
        </div>
      )}
    </ScreenState>
  );
}

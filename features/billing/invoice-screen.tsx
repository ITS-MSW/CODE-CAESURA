"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { confirm } from "@/components/base/alert-dialog";
import { Button } from "@/components/base/button";
import { ArrowLeftIcon, Trash2Icon } from "@/components/base/icons";
import { InvoiceEditor, type InvoiceDocument, type InvoiceStatus } from "@/components/screens/invoice-editor";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";
import { billingService, type InvoiceDraftData, type InvoiceEditorData, type StoredInvoice } from "./service";
import { useSaver } from "@/lib/use-saver";

const BACK = "/billing?view=receivables";
const pathOf = (id: string) => `/billing/invoices/${encodeURIComponent(id)}`;

/**
 * One invoice or credit note in the editor. A new one is kept from its first
 * autosave on, and the address moves to its own page then, so a reload or a
 * link opens it again where it was: draft, scheduled or sent.
 */
export function InvoiceScreen({ id }: { id?: string }) {
  // The kept id, once there is one: a reload after a refused save opens it, not a fresh draft.
  const keptRef = React.useRef(id);
  const load = React.useCallback((): Promise<InvoiceDraftData | InvoiceEditorData> => (keptRef.current ? billingService.openInvoice(keptRef.current) : billingService.invoiceDraft()), []);
  const resource = useResource(load);
  return (
    <ScreenState resource={resource}>
      {(data) => <Editor data={data} keptRef={keptRef} reload={resource.reload} />}
    </ScreenState>
  );
}

function Editor({ data, keptRef, reload }: { data: InvoiceDraftData | InvoiceEditorData; keptRef: React.RefObject<string | undefined>; reload: () => void }) {
  const router = useRouter();
  const save = useSaver(reload);
  const { id: openId, initialInvoice: initial, ...editor } = "initialInvoice" in data ? data : { ...data, id: undefined, initialInvoice: undefined };
  const [status, setStatus] = React.useState<InvoiceStatus>(initial?.status ?? { kind: "draft" });
  const [keptId, setKeptId] = React.useState(openId);
  // The editor saves once more as it goes away; by then the address belongs to the next page.
  const live = React.useRef(true);
  const discarded = React.useRef(false);
  React.useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  const track = React.useCallback(
    (stored: StoredInvoice) => {
      setStatus(stored.invoice.status);
      if (keptRef.current === stored.id) return;
      keptRef.current = stored.id;
      setKeptId(stored.id);
      if (live.current) window.history.replaceState(null, "", pathOf(stored.id));
    },
    [keptRef],
  );
  const need = () => {
    if (!keptRef.current) throw new Error("That invoice was never kept");
    return keptRef.current;
  };
  /** Runs a change in order with the rest; a discarded draft takes no more. */
  const run = React.useCallback(
    (change: () => Promise<StoredInvoice>) =>
      save(async () => {
        if (!discarded.current) track(await change());
      }),
    [save, track],
  );
  // Stable, since the editor's autosave timer restarts whenever this changes.
  const saveDraft = React.useCallback((doc: InvoiceDocument) => run(() => billingService.saveInvoice(doc, keptRef.current)), [keptRef, run]);

  const discard = async () => {
    if (!(await confirm({ cancelLabel: "Keep", confirmLabel: "Discard", title: "Discard this draft?" }))) return;
    save(async () => {
      await billingService.deleteDraft(need());
      discarded.current = true;
      router.push(BACK);
    });
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center gap-2 border-b px-3 py-2">
        <Button render={<Link href={BACK} />} size="sm" variant="ghost">
          <ArrowLeftIcon className="size-3.5" />
          Billing
        </Button>
        {keptId && status.kind === "draft" && (
          <Button aria-label="Discard draft" className="ml-auto" onClick={discard} size="sm" variant="ghost">
            <Trash2Icon className="size-3.5" />
            <span className="max-sm:hidden">Discard</span>
          </Button>
        )}
      </div>
      <div className="flex min-h-0 flex-1 flex-col">
        <InvoiceEditor
          {...editor}
          className="min-h-0 flex-1 rounded-none border-0"
          initialInvoice={initial}
          onCancelSchedule={(doc) => run(() => billingService.cancelSchedule(need(), doc))}
          onCorrect={(doc) => run(() => billingService.correctInvoice(need(), doc))}
          onSaveDraft={saveDraft}
          onSaveSnippet={(text) => save(() => billingService.saveSnippet(text))}
          onSaveVatNumber={(memberId, vat) => save(() => billingService.saveVatNumber(memberId, vat))}
          onSchedule={(doc) => run(() => billingService.scheduleInvoice(doc, keptRef.current))}
          onSend={(doc) => run(() => billingService.sendInvoice(doc, keptRef.current))}
          onSendUndo={(doc) => run(() => billingService.undoSend(need(), doc))}
          onViewed={() => run(() => billingService.markViewed(need()))}
        />
      </div>
    </div>
  );
}

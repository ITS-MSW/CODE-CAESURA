"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { confirm } from "@/components/base/alert-dialog";
import { Button } from "@/components/base/button";
import { ArrowLeftIcon, Trash2Icon } from "@/components/base/icons";
import { StatusPill } from "@/components/base/status-pill";
import { InvoiceEditor, type InvoiceDocument, type InvoiceStatus } from "@/components/screens/invoice-editor";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";
import { financeService, type InvoiceDraftData, type InvoiceEditorData, type StoredInvoice } from "./service";
import { useSaver } from "@/lib/use-saver";
import { invoicePath } from "./invoices-view";

const BACK = "/finance?view=invoices";

/**
 * One invoice or credit note in the editor. A new one is kept from its first
 * autosave on, and the address moves to its own page then, so a reload or a
 * link opens it again where it was: draft, scheduled, sent or void. A new
 * one can start with a member picked, by name (`?member=` on its page).
 */
export function InvoiceScreen({ id, member }: { id?: string; member?: string }) {
  // The kept id, once there is one: a reload after a refused save opens it, not a fresh draft.
  const keptRef = React.useRef(id);
  const load = React.useCallback((): Promise<InvoiceDraftData | InvoiceEditorData> => (keptRef.current ? financeService.openInvoice(keptRef.current) : financeService.invoiceDraft(member)), [member]);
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
  const { id: openId, initialInvoice: initial, voided, ...editor } = "initialInvoice" in data ? data : { ...data, id: undefined, initialInvoice: undefined, voided: false };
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
      if (live.current) window.history.replaceState(null, "", invoicePath(stored.id));
    },
    [keptRef],
  );
  const need = () => {
    if (!keptRef.current) throw new Error("That invoice was never kept.");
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
  const saveDraft = React.useCallback((doc: InvoiceDocument) => run(() => financeService.saveInvoice(doc, keptRef.current)), [keptRef, run]);

  const discard = async () => {
    if (!(await confirm({ cancelLabel: "Keep", confirmLabel: "Discard", title: "Discard this draft?" }))) return;
    save(async () => {
      await financeService.deleteDraft(need());
      discarded.current = true;
      router.push(BACK);
    });
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center gap-2 border-b px-3 py-2">
        <Button render={<Link href={BACK} />} size="sm" variant="ghost">
          <ArrowLeftIcon className="size-3.5" variant="stroke" /> <span className="max-sm:sr-only">Invoices</span>
        </Button>
        {voided && (
          <StatusPill className="ml-auto" tone="gray">
            Void
          </StatusPill>
        )}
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
          onCancelSchedule={(doc) => run(() => financeService.cancelSchedule(need(), doc))}
          onCorrect={(doc) => run(() => financeService.correctInvoice(need(), doc))}
          onSaveDraft={saveDraft}
          onSaveSnippet={(text) => save(() => financeService.saveSnippet(text))}
          onSaveVatNumber={(memberId, vat) => save(() => financeService.saveVatNumber(memberId, vat))}
          onSchedule={(doc) => run(() => financeService.scheduleInvoice(doc, keptRef.current))}
          onSend={(doc) => run(() => financeService.sendInvoice(doc, keptRef.current))}
          onSendUndo={(doc) => run(() => financeService.undoSend(need(), doc))}
          onViewed={() => run(() => financeService.markViewed(need()))}
        />
      </div>
    </div>
  );
}

"use client";

import { InvoiceEditor } from "@/components/screens/invoice-editor";
import { financeService } from "@/features/finance/service";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";

/*
 * The next invoice, shown as the member meets it once it has gone out and been
 * opened: Correct it, then Send, plays the two again. What is done here isn't
 * kept.
 */
const load = () => financeService.invoiceDraft();
const OPENED = { status: { kind: "sent", viewed: true } } as const;

export default function InvoicesWindow() {
  const draft = useResource(load);
  return <ScreenState resource={draft}>{(data) => <InvoiceEditor {...data} className="min-h-0 flex-1 rounded-none border-0" initialInvoice={OPENED} />}</ScreenState>;
}

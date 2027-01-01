"use client";

import { InvoiceEditor } from "@/components/screens/invoice-editor";
import { financeService } from "@/features/finance/service";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";

/* An invoice the member has opened, in the editor. What is done here isn't kept. */
async function load() {
  const { invoices } = await financeService.invoiceList();
  const pick = invoices.find((invoice) => invoice.status === "viewed") ?? invoices[0];
  return pick ? financeService.openInvoice(pick.id) : null;
}

export default function InvoicesWindow() {
  const invoice = useResource(load);
  return (
    <ScreenState resource={invoice}>
      {(found) => {
        if (!found) return null;
        const { id: _id, voided: _voided, ...editor } = found;
        return <InvoiceEditor {...editor} className="min-h-0 flex-1 rounded-none border-0" />;
      }}
    </ScreenState>
  );
}

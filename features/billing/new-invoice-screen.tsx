"use client";

import Link from "next/link";
import { Button } from "@/components/base/button";
import { ArrowLeftIcon } from "@/components/base/icons";
import { InvoiceEditor } from "@/components/screens/invoice-editor";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";
import { billingService } from "./service";

const load = () => billingService.invoiceDraft();

/** A new invoice or credit note, numbered on from every invoice issued. */
export function NewInvoiceScreen() {
  const draft = useResource(load);
  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center border-b px-3 py-2">
        <Button render={<Link href="/billing?view=receivables" />} size="sm" variant="ghost">
          <ArrowLeftIcon className="size-3.5" />
          Billing
        </Button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col">
        <ScreenState resource={draft}>{(data) => <InvoiceEditor {...data} className="min-h-0 flex-1 rounded-none border-0" />}</ScreenState>
      </div>
    </div>
  );
}

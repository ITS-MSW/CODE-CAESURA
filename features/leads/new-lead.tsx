"use client";

import { useRouter } from "next/navigation";
import { toast } from "@/components/base/toast";
import { LeadWizard } from "@/components/blocks/lead-wizard";
import { clientHref, leadHref } from "./links";
import { leadsService } from "./service";
import type { LeadRow, LeadWizardOptions } from "./types";

/**
 * The library's lead wizard, saving through the service. Its duplicate
 * check runs against every lead and client on file, and opens the one it
 * found. A refused create says why and keeps the form open, filled in.
 */
export function NewLead({ open, onOpenChange, options, onCreated }: { open: boolean; onOpenChange: (open: boolean) => void; options: LeadWizardOptions; onCreated: (lead: LeadRow) => void }) {
  const router = useRouter();
  return (
    <LeadWizard
      {...options}
      onCreate={async (input) => {
        try {
          onCreated(await leadsService.create(input));
        } catch (error) {
          toast.error(error instanceof Error ? error.message : "Couldn't add the lead.");
          throw error;
        }
      }}
      onOpenChange={onOpenChange}
      onOpenExisting={(record) => {
        onOpenChange(false);
        router.push(record.kind === "client" ? clientHref(record.id) : leadHref(record.id));
      }}
      open={open}
    />
  );
}

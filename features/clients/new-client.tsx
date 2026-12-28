"use client";

import { ClientWizard } from "@/components/blocks/client-wizard";
import { toast } from "@/components/base/toast";
import { clientsService } from "./service";
import type { ClientRow, ClientWizardOptions } from "./types";

/**
 * The library's client wizard, saving through the service. A refused
 * create says why and keeps the form open with everything filled in.
 */
export function NewClient({ open, onOpenChange, options, onCreated }: { open: boolean; onOpenChange: (open: boolean) => void; options: ClientWizardOptions; onCreated: (client: ClientRow) => void }) {
  return (
    <ClientWizard
      {...options}
      onCreate={async (input) => {
        try {
          const made = await clientsService.create(input);
          onCreated(made);
        } catch (error) {
          toast.error(error instanceof Error ? error.message : "Couldn't add the client.");
          throw error;
        }
      }}
      onOpenChange={onOpenChange}
      open={open}
    />
  );
}

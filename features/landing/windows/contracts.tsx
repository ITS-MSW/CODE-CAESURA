"use client";

import { ContractRecord } from "@/components/screens/contract-record";
import { contractsService } from "@/features/contracts/service";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";

/* One contract that is out for signature, on its Signers tab. What is done here isn't kept. */
async function load() {
  const { rows } = await contractsService.contracts();
  const pick = rows.find((row) => row.status === "awaiting") ?? rows[0];
  return pick ? contractsService.contract(pick.id) : null;
}

export default function ContractsWindow() {
  const detail = useResource(load);
  return (
    <ScreenState resource={detail}>
      {(found) => found && <ContractRecord {...found.record} className="min-h-0 flex-1 rounded-none border-0" initialTab="signers" />}
    </ScreenState>
  );
}

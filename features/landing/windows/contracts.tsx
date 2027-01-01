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

/*
 * In a narrow window the record puts who and what above its tabs, and the
 * panel would show only that. There it opens scrolled to the signers, in a box
 * no taller than the panel shows. Side by side, the section already starts at
 * the top and nothing moves.
 */
function atSigners(box: HTMLDivElement | null) {
  const record = box?.firstElementChild;
  if (!record) return;
  const observer = new ResizeObserver(() => {
    record.scrollTop = record.querySelector<HTMLElement>("section[aria-label='Contract details']")?.offsetTop ?? 0;
  });
  observer.observe(record);
  return () => observer.disconnect();
}

export default function ContractsWindow() {
  const detail = useResource(load);
  return (
    <ScreenState resource={detail}>
      {(found) =>
        found && (
          <div className="flex min-h-0 flex-1 flex-col max-lg:h-[23rem] max-lg:flex-none" ref={atSigners}>
            <ContractRecord {...found.record} className="min-h-0 flex-1 rounded-none border-0" initialTab="signers" />
          </div>
        )
      }
    </ScreenState>
  );
}

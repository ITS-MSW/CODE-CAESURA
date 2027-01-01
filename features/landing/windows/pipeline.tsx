"use client";

import { SalesPipeline } from "@/components/screens/sales-pipeline";
import { leadsService } from "@/features/leads/service";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";

/* The leads as the board, whatever view the demo was left on. What is done here isn't kept. */
const load = () => leadsService.pipeline();
const ALL = {};

export default function PipelineWindow() {
  const pipeline = useResource(load);
  return <ScreenState resource={pipeline}>{(data) => <SalesPipeline {...data} className="min-h-0 flex-1 rounded-none border-0" initialFilters={ALL} initialView="board" />}</ScreenState>;
}

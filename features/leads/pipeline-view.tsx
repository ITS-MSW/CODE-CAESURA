"use client";

import { SalesPipeline } from "@/components/screens/sales-pipeline";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";
import { leadsService } from "./service";

const loadPipeline = () => leadsService.pipeline();

/**
 * The leads as the library's sales pipeline: open stages as columns
 * worth their total and weighted value, a forecast against the monthly
 * targets, won and lost to the side. Read fresh from the leads on every
 * visit, so a move made in the list or a record shows here.
 */
export function PipelineView() {
  const pipeline = useResource(loadPipeline);
  return <ScreenState resource={pipeline}>{(data) => <SalesPipeline {...data} className="min-h-0 flex-1 rounded-none border-0" />}</ScreenState>;
}

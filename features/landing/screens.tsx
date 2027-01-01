"use client";

import dynamic from "next/dynamic";
import { OpsDashboard } from "@/components/screens/ops-dashboard";
import { Spinner } from "@/components/base/spinner";
import { invoiceEditor } from "@/demo/screens/invoice-editor";
import { opsDashboard } from "@/demo/screens/ops-dashboard";
import { roomBoard } from "@/demo/screens/room-board";
import { salesPipeline } from "@/demo/screens/sales-pipeline";

/*
 * What the window can show: the template's own screens on the library's demo
 * data. Nothing here reads a feature's store, so removing a module never
 * breaks the page, and a visit changes nothing the app has saved.
 */

function Loading() {
  return (
    <div aria-busy className="grid h-full place-items-center">
      <Spinner />
    </div>
  );
}

// The dashboard is what the window opens on; the rest load when asked for.
const RoomBoard = dynamic(() => import("@/components/screens/room-board").then((m) => m.RoomBoard), { loading: Loading });
const SalesPipeline = dynamic(() => import("@/components/screens/sales-pipeline").then((m) => m.SalesPipeline), { loading: Loading });
const InvoiceEditor = dynamic(() => import("@/components/screens/invoice-editor").then((m) => m.InvoiceEditor), { loading: Loading });

const FILL = "h-full min-h-0 rounded-none border-0";

export const SCREENS = [
  { id: "dashboard", label: "Dashboard", render: () => <OpsDashboard {...opsDashboard} className={FILL} /> },
  {
    id: "rooms",
    label: "Rooms",
    render: () => (
      <div className="h-full overflow-y-auto">
        <RoomBoard {...roomBoard} className="rounded-none border-0" />
      </div>
    ),
  },
  { id: "pipeline", label: "Pipeline", render: () => <SalesPipeline {...salesPipeline} className={FILL} /> },
  { id: "invoice", label: "Invoice", render: () => <InvoiceEditor {...invoiceEditor} className={FILL} /> },
] as const;

export type ScreenId = (typeof SCREENS)[number]["id"];

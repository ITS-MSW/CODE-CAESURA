"use client";

import * as React from "react";
import { type DeskAsk, type PlannerColour, type PlannerDesk, SpacePlanner } from "@/components/screens/space-planner";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";
import { useSave } from "@/lib/use-saver";
import { spacesService } from "./service";
import type { FloorData } from "./types";

const load = () => spacesService.floor();

/**
 * Who sits where, on the library's Space Planner: desks given, held,
 * moved, swapped, out of order and back, asks counted off and offices
 * let or freed are stored, undo included. Desks belong to the member
 * companies Clients has. The building, each building's floor and the
 * colouring are kept for the next visit.
 */
export function FloorView() {
  const resource = useResource(load);
  return <ScreenState resource={resource}>{(data) => <Planner data={data} reload={resource.reload} />}</ScreenState>;
}

function Planner({ data, reload }: { data: FloorData; reload: () => void }) {
  const save = useSave(reload);
  const box = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const root = box.current?.querySelector<HTMLElement>(":scope > [tabindex='-1']");
    if (root && document.activeElement === document.body) root.focus({ preventScroll: true });
  }, []);

  return (
    <div className="flex min-h-0 flex-1 flex-col" ref={box}>
      <SpacePlanner
        asks={data.asks}
        className="min-h-0 flex-1 rounded-none border-0"
        desks={data.desks}
        initialColour={data.colour}
        initialFloorId={data.floor}
        initialLocationId={data.location}
        locations={data.locations}
        members={data.members}
        onAsksChange={save((asks: DeskAsk[]) => spacesService.changeAsks(asks))}
        onColourChange={(colour: PlannerColour) => spacesService.setFloorPrefs({ colour })}
        onDesksChange={save((desks: PlannerDesk[]) => spacesService.changeDesks(desks))}
        onFloorChange={(location: string, floor: string) => spacesService.setFloorPrefs({ floor: { floor, location } })}
        onLocationChange={(location: string) => spacesService.setFloorPrefs({ location })}
        onOfficeLet={save((office: string, member: string | null) => spacesService.letOffice(office, member))}
        today={data.today}
        zones={data.zones}
      />
    </div>
  );
}

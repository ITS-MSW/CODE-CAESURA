"use client";

import { RoomBoard } from "@/components/screens/room-board";
import { bookingsService } from "@/features/bookings/service";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";

/*
 * The Bookings module's room board. What is done here isn't kept. Its rows take
 * every touch for drag-to-book, so on a touch screen the window is to look at
 * and a swipe over it scrolls the page.
 */
const load = () => bookingsService.rooms();

export default function RoomsWindow() {
  const rooms = useResource(load);
  return (
    <ScreenState resource={rooms}>
      {(data) => (
        <div className="flex min-h-0 flex-1 flex-col pointer-coarse:pointer-events-none">
          <RoomBoard {...data} className="min-h-0 flex-1 rounded-none border-0" />
        </div>
      )}
    </ScreenState>
  );
}

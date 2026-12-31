"use client";

import * as React from "react";
import { Button } from "@/components/base/button";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control";
import { type Slot, SlotPicker } from "@/components/base/slot-picker";
import { type RoomBooking, RoomBoard } from "@/components/screens/room-board";
import { type DayBooking, useDay } from "../day";
import { rooms } from "../service";
import { Window } from "../window";
import { clock } from "./clock-format";

const HOUSE = rooms.locations[0];
const roomName = (id: string) => rooms.locations.flatMap((l) => l.rooms).find((r) => r.id === id)?.name ?? "Room";

/** One room's day on a slot strip, for a phone. */
function Focus({ onBook }: { onBook: (booking: DayBooking) => void }) {
  const { day } = useDay();
  const [room, setRoom] = React.useState("atrium");
  const [slot, setSlot] = React.useState<Slot | null>(null);
  const booked = HOUSE.bookings.filter((b) => b.room === room).map((b) => ({ end: b.end, label: b.title, start: b.start }));
  const mine = day.booking;
  return (
    <div className="flex flex-col gap-4">
      <SegmentedControl
        aria-label="Room"
        className="w-full"
        onValueChange={(v) => {
          if (!v) return;
          setRoom(v);
          setSlot(null);
        }}
        value={room}
      >
        {["atrium", "2b", "library"].map((id) => (
          <SegmentedControlItem key={id} value={id}>
            {roomName(id)}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
      <SlotPicker aria-label={`Free time in ${roomName(room)}`} booked={mine && mine.room === roomName(room) ? [...booked, { end: mine.end, label: "Yours", start: mine.start }] : booked} closes={rooms.closes} onValueChange={setSlot} opens={rooms.opens} value={slot} />
      <Button
        disabled={!slot}
        onClick={() => {
          if (!slot) return;
          onBook({ end: slot.end, id: "phone", room: roomName(room), start: slot.start });
          setSlot(null);
        }}
        size="xl"
      >
        {slot ? `Book ${clock(slot.start)} to ${clock(slot.end)}` : "Pick a time"}
      </Button>
    </div>
  );
}

/** 08:30: the room board. A booking made here is billed at 14:00. */
export function RoomsWindow() {
  const { update, announce } = useDay();
  const book = (booking: DayBooking) => {
    update(() => ({ booking }));
    announce(`${booking.room} is yours`, `${clock(booking.start)} to ${clock(booking.end)}`);
  };
  const drop = (id: string) => update((d) => (d.booking?.id === id ? { booking: null } : {}));
  return (
    <Window focus={<Focus onBook={book} />} module="bookings" time="08:30" title="Rooms">
      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
        <RoomBoard
          {...rooms}
          onCancel={drop}
          onCreate={(b: RoomBooking) => book({ end: b.end, id: b.id, room: roomName(b.room), start: b.start })}
          onCreateUndo={drop}
          onMove={(id, place) => update((d) => (d.booking?.id === id ? { booking: { end: place.end, id, room: roomName(place.room), start: place.start } } : {}))}
          onResize={(id, times) => update((d) => (d.booking?.id === id ? { booking: { ...d.booking, ...times } } : {}))}
        />
      </div>
    </Window>
  );
}

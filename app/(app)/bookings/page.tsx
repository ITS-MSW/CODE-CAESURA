import type { Metadata } from "next";
import { Suspense } from "react";
import { BookingsScreen } from "@/features/bookings/bookings-screen";

export const metadata: Metadata = { title: "Bookings" };

export default function BookingsPage() {
  // The screen reads ?view=, ?month= and ?location= on the client.
  return (
    <Suspense>
      <BookingsScreen />
    </Suspense>
  );
}

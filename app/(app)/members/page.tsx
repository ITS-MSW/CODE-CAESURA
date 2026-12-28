import type { Metadata } from "next";
import { Suspense } from "react";
import { MembersScreen } from "@/features/members/members-screen";

export const metadata: Metadata = { title: "Members" };

export default function MembersPage() {
  // The screen reads ?view= on the client.
  return (
    <Suspense>
      <MembersScreen />
    </Suspense>
  );
}

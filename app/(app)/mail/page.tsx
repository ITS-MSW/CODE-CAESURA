import type { Metadata } from "next";
import { Suspense } from "react";
import { MailScreen } from "@/features/mail/mail-screen";

export const metadata: Metadata = { title: "Mail" };

export default function MailPage() {
  // The screen reads ?folder=, ?thread= and ?compose= on the client.
  return (
    <Suspense>
      <MailScreen />
    </Suspense>
  );
}

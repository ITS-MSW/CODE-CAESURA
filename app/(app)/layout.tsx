import type * as React from "react";
import { Suspense } from "react";
import { AuthGate } from "@/features/auth/auth-gate";
import { AppFrame } from "@/features/shell/app-frame";

// The whole signed-in area reads the address and a browser-side session,
// so it renders on the client inside one Suspense boundary.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense>
      <AuthGate>
        <AppFrame>{children}</AppFrame>
      </AuthGate>
    </Suspense>
  );
}

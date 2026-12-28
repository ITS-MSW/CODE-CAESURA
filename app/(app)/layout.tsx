import type * as React from "react";
import { AuthGate } from "@/features/auth/auth-gate";
import { AppFrame } from "@/features/shell/app-frame";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGate>
      <AppFrame>{children}</AppFrame>
    </AuthGate>
  );
}

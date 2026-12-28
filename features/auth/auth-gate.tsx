"use client";

import { usePathname, useRouter } from "next/navigation";
import * as React from "react";
import { Spinner } from "@/components/base/spinner";
import { useSession } from "./session";

/** Shows its children only to a signed-in person; everyone else goes to sign-in. */
export function AuthGate({ children }: { children: React.ReactNode }) {
  const { state } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  React.useEffect(() => {
    if (state.status === "out") router.replace(`/sign-in?next=${encodeURIComponent(pathname)}`);
  }, [pathname, router, state.status]);
  if (state.status !== "in") {
    return (
      <div aria-busy className="grid h-dvh place-items-center">
        <Spinner />
      </div>
    );
  }
  return children;
}

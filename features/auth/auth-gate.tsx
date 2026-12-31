"use client";

import { motion } from "motion/react";
import { usePathname, useRouter } from "next/navigation";
import * as React from "react";
import { Spinner } from "@/components/base/spinner";
import { duration, ease } from "@/lib/motion";
import { useSession } from "./session";

/** Shows its children only to a signed-in person; everyone else goes to sign-in. */
export function AuthGate({ children }: { children: React.ReactNode }) {
  const { state } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const chose = state.status === "out" && state.reason === "signed-out";
  React.useEffect(() => {
    if (state.status !== "out") return;
    // Someone who signed out starts fresh; a lapsed session comes back to this page.
    router.replace(chose ? "/sign-in" : `/sign-in?next=${encodeURIComponent(pathname)}`);
  }, [chose, pathname, router, state.status]);
  if (chose) return <div className="h-dvh bg-background" />;
  if (state.status !== "in") {
    return (
      <div aria-busy className="grid h-dvh place-items-center">
        {/* Only a slow check shows a spinner; a quick one shows nothing. */}
        <motion.span animate={{ opacity: 1 }} initial={{ opacity: 0 }} transition={{ delay: 0.4, duration: duration.base, ease: ease.out }}>
          <Spinner />
        </motion.span>
      </div>
    );
  }
  return children;
}

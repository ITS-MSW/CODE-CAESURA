"use client";

import { motion, useReducedMotion } from "motion/react";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/base/button";
import { Spinner } from "@/components/base/spinner";
import { Auth } from "@/components/screens/auth";
import { duration, ease } from "@/lib/motion";
import { useResource } from "@/lib/use-resource";
import { authService } from "./service";
import { useSession } from "./session";

const loadScreen = () => authService.screen();

/** The library's sign-in card, wired to the mock session. */
export function SignInScreen() {
  const reduce = useReducedMotion();
  const screen = useResource(loadScreen);
  const { start, state } = useSession();
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next");
  const target = next?.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
  React.useEffect(() => {
    if (state.status === "in") router.replace(target);
  }, [router, state.status, target]);
  if (screen.status === "error") {
    return (
      <div className="grid h-dvh place-items-center">
        <div className="flex flex-col items-center gap-3 text-sm">
          <p className="text-muted-foreground">{screen.error.message}</p>
          <Button onClick={screen.reload} size="sm" variant="outline">
            Try again
          </Button>
        </div>
      </div>
    );
  }
  if (screen.status !== "ready") {
    return (
      <div aria-busy className="grid h-dvh place-items-center">
        {/* A quick load shows nothing rather than a flash of spinner. */}
        <motion.span animate={{ opacity: 1 }} initial={{ opacity: 0 }} transition={{ delay: 0.4, duration: duration.base, ease: ease.out }}>
          <Spinner />
        </motion.span>
      </div>
    );
  }
  return (
    <motion.main animate={{ opacity: 1 }} initial={reduce ? false : { opacity: 0 }} transition={{ duration: duration.slow, ease: ease.out }}>
      <Auth {...screen.data} className="min-h-dvh" onEnter={(workspace) => void start(workspace)} />
    </motion.main>
  );
}

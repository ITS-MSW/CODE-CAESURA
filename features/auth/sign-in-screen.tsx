"use client";

import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { Spinner } from "@/components/base/spinner";
import { Auth } from "@/components/screens/auth";
import { useResource } from "@/lib/use-resource";
import { authService } from "./service";
import { useSession } from "./session";

const loadScreen = () => authService.screen();

/** The library's sign-in card, wired to the mock session. */
export function SignInScreen() {
  const screen = useResource(loadScreen);
  const { start, state } = useSession();
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next");
  const target = next?.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
  React.useEffect(() => {
    if (state.status === "in") router.replace(target);
  }, [router, state.status, target]);
  if (screen.status !== "ready") {
    return (
      <div aria-busy className="grid h-dvh place-items-center">
        <Spinner />
      </div>
    );
  }
  return (
    <main>
      <Auth {...screen.data} className="min-h-dvh" onEnter={(workspace) => void start(workspace)} />
    </main>
  );
}

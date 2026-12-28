"use client";

import * as React from "react";
import { Button } from "@/components/base/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/base/dialog";
import { GradientAvatar } from "@/components/base/gradient-avatar";
import { LockIcon } from "@/components/base/icons";
import { PasswordField } from "@/components/base/password-field";
import { Spinner } from "@/components/base/spinner";
import { cn } from "@/lib/utils";
import type { Session } from "./types";

interface SessionLockProps {
  session: Session;
  onUnlock: (password: string) => Promise<void>;
  onSignOut: () => void;
  /** Fills the password in ahead, for a demo. */
  prefill?: string | null;
}

/**
 * Asks for the password again over the page, after the app sat idle. The
 * page stays as it was behind it, so nothing typed or open is lost; it
 * can't be dismissed, only unlocked or left by signing out.
 */
export function SessionLock({ session, onUnlock, onSignOut, prefill }: SessionLockProps) {
  const [password, setPassword] = React.useState(prefill ?? "");
  const [error, setError] = React.useState("");
  const [tries, setTries] = React.useState(0);
  const [busy, setBusy] = React.useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setError("");
    try {
      await onUnlock(password);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "That didn't work. Try again.");
      setTries((t) => t + 1);
      setPassword("");
      setBusy(false);
    }
  };

  return (
    // Escape and outside presses don't close it: only the password does.
    <Dialog dismissible={false} open>
      <DialogContent className="w-[min(21rem,calc(100%-2rem))] p-6" showClose={false}>
        <form className="flex flex-col items-center gap-4" onSubmit={submit}>
          <span className="relative">
            <GradientAvatar name={session.user.name} size="xl" />
            <span className="absolute -right-1 -bottom-1 flex size-5 items-center justify-center rounded-full bg-popover ring-2 ring-popover">
              <LockIcon className="size-3 text-muted-foreground" />
            </span>
          </span>
          <span className="flex min-w-0 max-w-full flex-col items-center gap-0.5 text-center">
            <DialogTitle className="max-w-full truncate">{session.user.name}</DialogTitle>
            <span className="max-w-full truncate text-muted-foreground text-sm">{session.user.email}</span>
          </span>
          <div className={cn("flex w-full flex-col gap-1.5", tries > 0 && "animate-nudge motion-reduce:animate-none")} key={tries}>
            <PasswordField aria-label="Password" onValueChange={setPassword} value={password} />
            {error && (
              <p className="text-destructive-foreground text-xs" role="alert">
                {error}
              </p>
            )}
          </div>
          <Button className="w-full" disabled={!password || busy} type="submit">
            {busy ? <Spinner /> : "Unlock"}
          </Button>
          <button className="focus-ring rounded-sm text-muted-foreground text-xs transition-colors duration-(--duration-fast) hover:text-foreground" onClick={onSignOut} type="button">
            Sign out
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

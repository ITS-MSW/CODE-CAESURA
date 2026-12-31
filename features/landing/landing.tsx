"use client";

import { useReducedMotion } from "motion/react";
import * as React from "react";
import { Notch, NotchProvider } from "@/components/base/notch";
import { DayProvider } from "./day";
import { Footer } from "./footer";
import { Header } from "./header";
import { artFor, Shot, useNight } from "./stage";
import { Stills } from "./static";
import { useStage } from "./use-stage";

function Page() {
  const size = useStage();
  const night = useNight();
  const calm = useReducedMotion();
  // The server and the first paint can't know the screen: they show the headline alone.
  if (!size) return <Stills phone={false} windows={false} />;
  if (calm) return <Stills phone={size.phone} windows />;
  return <Shot art={artFor(night)} night={night} size={size} />;
}

/** The public page: a building, one lit window, and the app inside it. */
export function Landing() {
  return (
    <NotchProvider>
      <DayProvider>
        <div className="relative overflow-x-clip">
          <Header />
          <Notch />
          <main>
            <Page />
          </main>
          <Footer />
        </div>
      </DayProvider>
    </NotchProvider>
  );
}

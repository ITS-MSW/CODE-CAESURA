"use client";

import NumberFlow, { NumberFlowGroup } from "@number-flow/react";
import { Notch } from "@/components/base/notch";
import { cn } from "@/lib/utils";
import { useDay } from "./day";
import { goTo, hourOf, type HourId } from "./hours";
import { outcomes } from "./outcomes";

const TWO = { minimumIntegerDigits: 2 } as const;

/**
 * The day's clock, resting in the Notch: the hour on screen, then one dot
 * per hour that fills once something was done in it. Dots jump there. When
 * something happens the Notch grows to say it, then comes back to the time.
 */
export function Clock({ hour, night }: { hour: HourId; night: boolean }) {
  const { day } = useDay();
  const { at, name } = hourOf(hour);
  const [h = 7, m = 0] = at.split(":").map(Number);
  return (
    // Over the night sections the Notch turns light, so it doesn't vanish into the ink.
    <div className={cn(night && "dark")}>
      <Notch
        rest={
          <span className="flex items-center gap-3">
            <span className="flex items-baseline gap-2">
              <span aria-label={at} className="font-medium font-mono text-xs tabular-nums" role="img">
                <NumberFlowGroup>
                  <NumberFlow format={TWO} value={h} />
                  <NumberFlow format={TWO} prefix=":" value={m} />
                </NumberFlowGroup>
              </span>
              <span className="w-18 truncate text-xs opacity-60 max-md:hidden">{name}</span>
            </span>
            <span className="flex items-center">
              {outcomes(day).map((o) => (
                <button aria-label={`Go to ${hourOf(o.id).at}, ${hourOf(o.id).name}${o.done ? ", done" : ""}`} className="group/dot grid h-5 w-3.5 cursor-pointer place-items-center outline-none max-sm:w-2.5" key={o.id} onClick={() => goTo(o.id)} type="button">
                  <span
                    className={cn(
                      "h-1.5 rounded-full transition-[width,background-color] duration-(--duration-base) ease-out group-hover/dot:bg-background/70 group-focus-visible/dot:ring-2 group-focus-visible/dot:ring-ring",
                      o.id === hour ? "w-3 bg-background max-sm:w-2" : "w-1.5 bg-background/25",
                      o.done && "bg-primary group-hover/dot:bg-primary",
                    )}
                  />
                </button>
              ))}
            </span>
          </span>
        }
      />
    </div>
  );
}

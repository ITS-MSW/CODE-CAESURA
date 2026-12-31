import Link from "next/link";
import { Button } from "@/components/base/button";
import { CheckIcon } from "@/components/base/icons";
import { Mark } from "./header";

/**
 * The figure the owner sets. While it is null the card shows the caesura, a
 * pause, and says the price isn't set, rather than making one up.
 */
const PRICE: { figure: string; note: string } | null = null;

const INCLUDED = ["Fourteen modules", "The library behind them", "Docs for you and your agents"];

export function Price() {
  return (
    <section aria-labelledby="price-title" className="mx-auto w-full max-w-md scroll-mt-20 px-4 pt-28 md:pt-36" id="price">
      <div className="flex flex-col items-center rounded-2xl border bg-card px-6 py-10 text-center shadow-xl">
        <h2 className="font-semibold text-2xl tracking-tight" id="price-title">
          One template.
        </h2>
        <div className="mt-8 flex h-14 items-center">{PRICE ? <span className="font-semibold text-5xl tracking-tighter">{PRICE.figure}</span> : <Mark className="h-12 gap-2 [&>span]:w-2" />}</div>
        <p className="mt-3 text-muted-foreground text-sm">{PRICE ? PRICE.note : "Price and licence not set yet."}</p>
        <ul className="mt-8 flex flex-col gap-2 text-sm">
          {INCLUDED.map((item) => (
            <li className="flex items-center gap-2" key={item}>
              <CheckIcon className="size-4 text-primary" variant="stroke" />
              {item}
            </li>
          ))}
        </ul>
        <Button className="mt-8 w-full" render={<Link href="/dashboard" />} size="xl">
          Open the demo
        </Button>
      </div>
    </section>
  );
}

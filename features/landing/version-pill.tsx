import { ArrowRightIcon } from "@/components/base/icons";
import manifest from "@/package.json";
import { HISTORY } from "./copy";

/** The version the repository is on, and a way to what changed. */
export function VersionPill() {
  return (
    <a
      className="focus-ring group inline-flex items-center gap-2 rounded-full border bg-card py-1 pr-3 pl-1 text-sm transition-colors duration-(--duration-fast) hover:bg-accent"
      href={HISTORY}
      rel="noreferrer"
      target="_blank"
    >
      <span className="rounded-full bg-secondary px-2 py-0.5 font-medium text-xs">New</span>
      <span className="font-medium tabular-nums">v{manifest.version}</span>
      <span aria-hidden className="h-3.5 w-px bg-border" />
      <span className="flex items-center gap-1 text-muted-foreground">
        What's new
        <ArrowRightIcon className="size-3.5 transition-transform duration-(--duration-fast) ease-out group-hover:translate-x-0.5 motion-reduce:transition-none" variant="stroke" />
      </span>
    </a>
  );
}

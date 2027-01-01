import manifest from "@/package.json";
import { HISTORY } from "./copy";

/** The version the repository is on; a press shows what changed. */
export function VersionPill() {
  return (
    <a
      aria-label={`v${manifest.version}, what's new`}
      className="focus-ring inline-flex min-w-56 justify-center rounded-full border px-4 py-1.5 text-muted-foreground text-sm tabular-nums transition-[background-color,color,scale] duration-(--duration-fast) ease-out hover:bg-accent hover:text-foreground active:scale-[0.97] motion-reduce:active:scale-100"
      href={HISTORY}
      rel="noreferrer"
      target="_blank"
    >
      v{manifest.version}
    </a>
  );
}

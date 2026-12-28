/**
 * Pulls CODE-STILL items into this repo and keeps them in step.
 *
 *   bun run ui add <name...>   pull items and everything they depend on
 *   bun run ui sync            pull every item in ui.json again (library updates)
 *   bun run ui check           fail if a pulled file was edited here
 *
 * Items come from the `@code-still` registry in components.json; set
 * CODE_STILL_REGISTRY (for example http://localhost:3000/r/{name}.json) to
 * read from a local copy of the library. Pulled files are never edited in
 * this repo: wrap or compose them under features/, and fix the original in
 * CODE-STILL, then `bun run ui sync`.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const LOCK = join(ROOT, "ui.json");
const PREFIX = "@code-still/";

interface RegistryItem {
  name: string;
  dependencies?: string[];
  devDependencies?: string[];
  registryDependencies?: string[];
  files: { path: string; target?: string; content: string }[];
}
interface Lock {
  registry: string;
  items: Record<string, { files: Record<string, string> }>;
}

const config = JSON.parse(readFileSync(join(ROOT, "components.json"), "utf8")) as { registries: Record<string, string> };
const registry = process.env.CODE_STILL_REGISTRY ?? config.registries["@code-still"] ?? "";
const lock: Lock = existsSync(LOCK) ? (JSON.parse(readFileSync(LOCK, "utf8")) as Lock) : { items: {}, registry };
const sha = (text: string) => createHash("sha256").update(text).digest("hex").slice(0, 16);
const say = (line: string) => process.stdout.write(`${line}\n`);

async function fetchItem(name: string): Promise<RegistryItem> {
  const url = registry.replace("{name}", name);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${name}: ${res.status} from ${url}`);
  return (await res.json()) as RegistryItem;
}

/** Every item the given names need, dependencies first. */
async function resolve(names: string[]): Promise<RegistryItem[]> {
  const seen = new Map<string, RegistryItem>();
  const pending = new Map<string, Promise<RegistryItem>>();
  const visit = async (name: string) => {
    if (pending.has(name)) return;
    const request = fetchItem(name);
    pending.set(name, request);
    const item = await request;
    seen.set(name, item);
    await Promise.all((item.registryDependencies ?? []).filter((dep) => dep.startsWith(PREFIX)).map((dep) => visit(dep.slice(PREFIX.length))));
  };
  await Promise.all(names.map((name) => visit(name.replace(PREFIX, ""))));
  return [...seen.values()];
}

async function pull(names: string[]) {
  const items = await resolve(names);
  const packages = new Set<string>();
  const devPackages = new Set<string>();
  for (const item of items) {
    const files: Record<string, string> = {};
    for (const file of item.files) {
      const target = file.target ?? file.path;
      mkdirSync(dirname(join(ROOT, target)), { recursive: true });
      writeFileSync(join(ROOT, target), file.content);
      files[target] = sha(file.content);
    }
    lock.items[item.name] = { files };
    for (const dep of item.dependencies ?? []) packages.add(dep);
    for (const dep of item.devDependencies ?? []) devPackages.add(dep);
  }
  lock.registry = registry.startsWith("http://localhost") ? (config.registries["@code-still"] ?? registry) : registry;
  writeFileSync(LOCK, `${JSON.stringify({ ...lock, items: Object.fromEntries(Object.entries(lock.items).toSorted(([a], [b]) => a.localeCompare(b))) }, null, 2)}\n`);
  say(`Pulled ${items.length} items.`);
  install([...packages], false);
  install([...devPackages], true);
}

/** Adds the packages that package.json doesn't list yet. */
function install(specs: string[], dev: boolean) {
  const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
  const listed = { ...pkg.dependencies, ...pkg.devDependencies };
  const missing = specs.filter((spec) => {
    const name = spec.startsWith("@") ? `@${spec.slice(1).split("@")[0]}` : spec.split("@")[0];
    return name && !listed[name];
  });
  if (missing.length === 0) return;
  say(`Adding ${missing.join(", ")}`);
  const proc = spawnSync("bun", ["add", ...(dev ? ["-d"] : []), ...missing], { cwd: ROOT, stdio: "inherit" });
  if (proc.status !== 0) process.exit(proc.status ?? 1);
}

function check() {
  const edited: string[] = [];
  for (const item of Object.values(lock.items)) {
    for (const [path, hash] of Object.entries(item.files)) {
      const file = join(ROOT, path);
      if (!existsSync(file) || sha(readFileSync(file, "utf8")) !== hash) edited.push(path);
    }
  }
  if (edited.length > 0) {
    say(`These pulled files differ from the library. Wrap them under features/ instead, or fix them in CODE-STILL and run \`bun run ui sync\`:\n${edited.map((p) => `  ${p}`).join("\n")}`);
    process.exit(1);
  }
  say("Every pulled file matches the library.");
}

const [command, ...args] = process.argv.slice(2);
if (command === "add" && args.length > 0) await pull(args);
else if (command === "sync") await pull(Object.keys(lock.items));
else if (command === "check") check();
else say("Usage: bun run ui add <name...> | sync | check");

# Library

Everything visual comes from CODE-STILL (https://code-still.vercel.app) through its registry, listed in `components.json` as `@code-still`.

- `bun run ui add <name...>`: pull items and their dependencies. Names: base components by file name (`button`), charts by file name, blocks as `<name>-block`, screens as `<name>-screen`, demo data as `<name>-demo`, the design system as `theme`. The full list is at https://code-still.vercel.app/r/registry.json.
- `bun run ui sync`: pull every item in `ui.json` again, to take library fixes.
- `bun run ui check`: fails if a pulled file differs from what was pulled.
- `CODE_STILL_REGISTRY=http://localhost:3000/r/{name}.json bun run ui …` reads from a local library checkout.

The shadcn CLI reads the same registry: `bunx shadcn add @code-still/<name>` works too.

## For agents (shadcn MCP)

`.mcp.json` starts the shadcn MCP server for Claude Code (`bunx shadcn mcp`, from the pinned dev dependency). It reads the registries in `components.json`, so an agent can list, search and view `@code-still` items and get their add command. Add them with `bun run ui add`, so `ui.json` keeps track.

Never edit a pulled file. Compose it inside `features/`, or change it in CODE-STILL and sync.

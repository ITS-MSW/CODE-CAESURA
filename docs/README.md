# Docs map

Read only what your task needs.

| You are | Read |
| --- | --- |
| New to the repo | [../AGENTS.md](../AGENTS.md), then [../GLOSSARY.md](../GLOSSARY.md) |
| Adding, changing or removing a module | [modules.md](modules.md) |
| Working on data, sign-in or a service | [mocks.md](mocks.md) |
| Changing the public page at `/` | [landing.md](landing.md) |
| Needing a component, chart, block or screen | [library.md](library.md) |
| Wondering why something is the way it is | [adr/](adr/) |

## Decisions

| ADR | Decision |
| --- | --- |
| [0001](adr/0001-frontend-only.md) | The template is frontend only; data and auth are mocked behind services |
| [0002](adr/0002-library-from-registry.md) | Library code is pulled from the CODE-STILL registry and never edited here |
| [0003](adr/0003-modules.md) | Features are removable modules listed in one file |
| [0004](adr/0004-bun-oxlint.md) | bun is the only package manager, oxlint the only linter |
| [0005](adr/0005-public-landing.md) | `/` is a public landing page; the app stays behind sign-in |

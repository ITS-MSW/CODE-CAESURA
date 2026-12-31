# CODE-CAESURA

A frontend-only starter for back-office apps, built from the [CODE-STILL](https://code-still.vercel.app) library. Data and sign-in are mocked behind typed services, so a real backend can be plugged in later without touching the screens.

```bash
bun install
bun run dev
```

The sign-in opens filled in: press Sign in and the last workspace you had open comes up. The demo password is `atlas-house-7`; to see the two-step code screen, make `prefill()` in `features/auth/service.ts` return null (any 6-digit code except 000000 works).

`/` is the public [landing page](docs/landing.md). Modules: fourteen areas listed in `features/modules.ts`, each removable. Agents and people start at [AGENTS.md](AGENTS.md).

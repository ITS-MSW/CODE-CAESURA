# 0002: Library code is pulled, never edited

## Status

Accepted, 2026-12-28.

## Context

The template's look and components must stay in step with CODE-STILL, where fixes and new pieces land first.

## Decision

Library files come from the CODE-STILL registry through bun run ui (or the shadcn CLI), are tracked with hashes in ui.json, and are never edited here. Features wrap or compose them.

## Consequences

Library updates arrive with bun run ui sync. bun run ui check catches edits. A missing callback or prop is added in CODE-STILL, not patched here.

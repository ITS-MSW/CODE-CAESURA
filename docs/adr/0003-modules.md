# 0003: Features are removable modules

## Status

Accepted, 2026-12-28.

## Context

Each client needs a different subset of areas.

## Decision

Every area is a module

## Consequences

 a folder under features/, routes under app/(app)/, and one entry in features/modules.ts, from which the shell builds navigation, ⌘K and G-key jumps.:Removing an area is three deletions. Modules never reach into each other's folders.

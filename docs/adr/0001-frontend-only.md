# 0001: The template is frontend only

## Status

Accepted, 2026-12-28.

## Context

CODE-CAESURA is a starting point for client back-office apps whose backends differ from client to client. Shipping one backend would mean deleting it most of the time.

## Decision

No backend and no real auth. Each module's data and actions go through a typed service whose mock keeps data in the browser; sign-in is a mock session. A real backend is a new implementation of the same interfaces.

## Consequences

Demos work offline with no setup. Screens never change when a backend arrives. Data lives in localStorage, so it is per browser until a real service replaces the mock.

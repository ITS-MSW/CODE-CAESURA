# 0005: A public landing page at /

## Status

Accepted, 2026-12-31.

## Context

The template needs a page that shows what it is before anyone signs in. `/` only redirected to the dashboard.

## Decision

`/` is a public landing page built from the library's own screens. The app's addresses stay as they were, and `/dashboard` still asks for sign-in.

## Consequences

The landing shows the library's demo data and keeps nothing, so visiting it never changes the app's stored data. Someone cloning the template for a client deletes `features/landing/`, `app/(landing)/` and `public/landing/`, and puts a redirect back at `app/page.tsx`.

# 9. oRPC, contract first

Accepted

## Context

The web app and the server must agree on every procedure and field, and a change on one side should fail the build, not the household's evening.

## Decision

An oRPC contract with Zod schemas in `packages/contract`. The server implements it and the web app calls it through a typed client. oRPC's CSRF header protects every call.

## Consequences

Renames are compile errors. Bytes (icons) stay on plain HTTP routes, since images and caching need them.

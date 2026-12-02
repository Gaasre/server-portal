# 1. Monorepo with Bun workspaces

Accepted

## Context

The server, the web app, the API contract and the component library change together: a renamed field touches all of them at once.

## Decision

One repository with Bun workspaces: `apps/server`, `apps/web`, `packages/contract`, `packages/ui`. A folder becomes a package only when two consumers share it. Bun is also the runtime, test runner and bundler, so one tool installs, runs and builds everything.

## Consequences

One lockfile and one pull request per change. Import rules (web imports contract and ui, server imports contract, only ui imports ui-sdk) are kept by TypeScript project references and Biome.

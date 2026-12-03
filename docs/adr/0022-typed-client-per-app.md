# 22. A typed client for each app, in platform/

Accepted

## Context

Several views, and the Coming up widget, read the same app APIs. App APIs change between versions, and a key must never leak.

## Decision

Each app gets one small client in `apps/server/src/platform/clients/`, built on a shared `AppHttp` adapter with a timeout, no redirects and a size cap. Each reply is parsed by a Zod schema that keeps only the fields used, and every failure becomes one of five typed problems. TrueNAS is reached over its WebSocket API, in both its older and its JSON-RPC dialect.

## Consequences

Views stay small and reuse the same calls. A changed API shows as an "unexpected" problem instead of a broken tile. Each client is tested against trimmed sample replies, with no network.

# 13. Tests behind a few high seams

Accepted

## Context

Tests should protect the main flows without slowing every change down or breaking on refactors.

## Decision

Tests go through what users and clients see: the server through `createApp(deps)` and its typed client, outside services through two adapters (`HttpProbe`, `IconCatalog`), the web app through a fake API, and the whole thing through Playwright against the built image. No test touches the network.

## Consequences

Few tests, each checking one behaviour, that survive refactors. Test code never outgrows app code.

# 14. A bundled server on the distroless Bun image

Accepted

## Context

The image should be small and hold as little as possible to attack.

## Decision

`bun build` turns the server into plain JavaScript files with their dependencies inside, run on `oven/bun:<version>-distroless`, as user 1000, with a health check script. Nothing native is bundled, so one bundle serves amd64 and arm64.

## Consequences

No `node_modules` and no shell in the image. Debugging happens with logs, not by opening a shell inside.

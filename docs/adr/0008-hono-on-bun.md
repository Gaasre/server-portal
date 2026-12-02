# 8. Hono on Bun

Accepted

## Context

The server answers a few API calls, serves files and runs a status loop. It should start fast and use little memory.

## Decision

Hono on Bun. Hono uses web-standard Request and Response and can be called in process with `app.request()`, which the tests use.

## Consequences

A small server with no framework magic. Tests need no open port.

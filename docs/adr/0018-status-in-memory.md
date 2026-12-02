# 18. Status kept in memory, with no history

Accepted

## Context

The status dot answers one question: does the app answer right now? Alerts and uptime history are out of scope.

## Decision

A loop inside the server checks each tile once a minute and keeps only the latest result in memory. Nothing is written to disk.

## Consequences

No disk writes for status and nothing to clean up. After a restart, dots show unknown for a few seconds.

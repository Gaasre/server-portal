# 4. Data layer on Solid's async primitives

Accepted

## Context

The board needs reads that load once, writes that show at once and roll back when the server refuses, and a status list that refreshes every minute.

## Decision

Reads are async memos over the typed oRPC client, shown under `<Loading>`. Writes are Solid actions with optimistic stores. No query library.

## Consequences

One way to load and change data, built into the framework. Caching is per page, which is all a one-page app needs.

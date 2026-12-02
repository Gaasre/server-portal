# 10. SQLite with Drizzle

Accepted

## Context

The data is small: a few users, a few dozen tiles, some icons. Self-hosters should not have to run a second container.

## Decision

SQLite through `bun:sqlite`, with Drizzle for queries and drizzle-kit for migrations. WAL mode and foreign keys on. Migrations run on start, after a copy of the database is kept.

## Consequences

One file in the data folder, tiny memory use, and a backup is a copy. Migrations are reviewed SQL files in the repository.

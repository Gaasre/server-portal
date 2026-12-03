# 24. Refresh only while watched, shared and adaptive

Accepted

## Context

The portal should be light enough to forget it is running, and it should not load the apps it watches.

## Decision

A hub in the server keeps one job per connected tile and runs it only while at least one board is open. Every open board shares that job's answer. A loader fetches only what the tile's size shows, and the integration sets the next run from the answer: fast while a download runs or someone watches, slow otherwise. A failing app is retried after 1, 2 and 5 minutes, then every 10. A connected tile's data call also counts as its status check.

## Consequences

With no board open, the portal calls no app beyond the status checks. Data is a little stale when a board first opens, until its jobs run, which takes a moment. Live data is kept in memory only and is gone after a restart.

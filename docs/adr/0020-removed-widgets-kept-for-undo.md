# 20. Removed widgets kept for an hour, for undo

Accepted

## Context

Deleting a tile asks for no confirmation, so it must be easy to take back.

## Decision

Removing marks the widget removed; Undo clears the mark. An hourly sweep deletes widgets removed more than an hour ago, and icons no widget uses.

## Consequences

Undo works across a page reload for a while, and the database does not keep removed tiles forever.

# 26. API keys in their own table, write-only

Accepted

## Context

Connected tiles need app API keys. Settings are sent to every member's browser with the board.

## Decision

Keys live in a `widget_secret` table, apart from settings. `board.get` says only that a key is saved. `widgets.create` and `widgets.update` take a new key, keep the old one, or remove it, and check the key against the app before saving. Keys are not encrypted on disk; protecting the data folder is the host's job.

## Consequences

A key never reaches a browser, a log line or an error, and a bad key is never stored. Anyone who can read the data folder can read the keys, as with the database itself.

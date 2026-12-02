# 15. Widgets as built-in modules behind a typed registry

Accepted

## Context

v1 ships only app tiles, but app-specific widgets should slot in later without reworking the board. Running third-party plugins is out of scope.

## Decision

A widget kind is three parts, one per layer: its settings schema in the contract, its server part and its web part (tile and settings form). Typed registries join them, so a kind missing from any registry fails the type check.

## Consequences

A new widget is a pull request that adds three folders and three registry lines. Nothing is loaded at runtime.

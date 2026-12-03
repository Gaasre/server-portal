# 21. Connected tiles: integrations inside the app tile

Accepted

## Context

Wide and large app tiles are mostly empty, and finding out whether an app needs attention means opening it. App-specific data could come as separate widgets next to each app, or inside the app tile itself.

## Decision

An app tile can be connected to its app with an API key, and its settings pick one view. The data fills the tile, and the tile's size decides how much of the view shows. Each supported app is an integration built in three parts, contract, server and web, behind typed registries, like a widget kind.

## Consequences

One tile per app, holding both its links and its data, and the four sizes keep their meaning. A tile shows one view at a time; seeing two views of one app means a second tile. Apps without an integration stay plain tiles.

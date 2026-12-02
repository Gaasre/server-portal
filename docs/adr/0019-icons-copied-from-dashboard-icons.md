# 19. Icons copied from Dashboard Icons into the data folder

Accepted

## Context

Tiles need good app logos, and the board must not load anything from the internet at runtime.

## Decision

Search the Dashboard Icons catalog (Apache 2.0) by name, and copy a picked icon into the data folder once. People can upload their own image instead, and a tile without one shows its first letter. Every icon is served with a sandbox policy so an SVG can never run a script.

## Consequences

Icons work offline once picked. Searching needs the catalog's CDN, and the form says so when it cannot be reached.

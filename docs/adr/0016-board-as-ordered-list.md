# 16. The board as an ordered list on a dense CSS Grid

Accepted

## Context

The board must reflow from eight columns on a wide screen to two on a phone, with no separate phone layout to keep in sync.

## Decision

Widgets are stored as an ordered list, each with a position and one of four sizes. The browser places them on a CSS Grid of square cells with `grid-auto-flow: dense`, and container queries set the columns.

## Consequences

Phones reflow for free and a move is one number. A small tile can sit visually before a wide one that comes first in the list; keyboard and screen-reader order follow the list.

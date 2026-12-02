# 17. Our own pointer-based sortable grid

Accepted

## Context

Tiles must be dragged and resized with a mouse, a finger and the keyboard. ui-sdk has no sortable grid, and the browser's drag and drop does not work with touch.

## Decision

A `SortableGrid` in `packages/ui`, built on pointer events: press and drag (or long press on a phone) lifts a tile, the corner grip resizes it in cell steps, arrow keys move it.

## Consequences

About one file of code we own and test. It moves only transform and opacity while dragging.

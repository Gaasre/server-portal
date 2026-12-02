# 6. Plain CSS with tokens

Accepted

## Context

The look depends on a handful of precise values: glass fills, shadows, one tint per tile, four durations.

## Decision

Plain CSS: design tokens as custom properties in `tokens.css`, CSS Modules for components and cascade layers for order. No Tailwind and no CSS-in-JS.

## Consequences

No runtime cost and nothing that looks stock. New values go into the tokens first.

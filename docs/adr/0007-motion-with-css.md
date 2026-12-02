# 7. Motion with CSS

Accepted

## Context

The design asks that nothing jumps: tiles glide, dialogs rise, the status ring spreads. It must stay smooth on a phone and stop for people who ask for less motion.

## Decision

Transitions and keyframes in CSS, moving only transform and opacity, with four durations and one curve from the tokens. Script is used only where layout changes need measuring (tiles gliding to new places) through the Web Animations API. `prefers-reduced-motion` turns it all off.

## Consequences

No animation library. Motion stays cheap to draw and is switched off in one place.

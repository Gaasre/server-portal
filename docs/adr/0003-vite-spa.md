# 3. Vite single-page app

Accepted

## Context

The portal is always behind a sign-in, so search engines never see it, and it is served by the same small server that answers the API.

## Decision

A single-page app built by Vite into static files that the server serves. No server rendering.

## Consequences

No rendering work on the server and nothing to hydrate. The first paint waits for the script, which is small and served from the home network.

The app has three screens, setup, sign-in and the board, and the session alone decides which one shows. Dialogs open over the board instead of on pages of their own, so there are no addresses to route and no router to ship.

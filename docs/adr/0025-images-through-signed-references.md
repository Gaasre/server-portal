# 25. Images through signed references and a capped disk cache

Accepted

## Context

Posters and photos make the views readable at a glance, but the apps serve them behind their API keys, and the page's CSP allows images only from the portal.

## Decision

Loaders return a reference to each image, signed with an HMAC keyed from `secret.key`, never an address. `GET /api/live/images/:ref` checks the signature, fetches the image once at the smallest size the app offers, and keeps it in `/data/cache/images`, capped at 100 MB by the hourly sweep. Overseerr's posters may come only from TMDB's fixed image host.

## Consequences

The browser only talks to the portal, no key appears in a URL, and the route cannot be used to fetch arbitrary addresses. The cache is rebuildable and can be left out of backups. TMDB becomes a second fixed outside host.

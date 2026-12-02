# 12. A local address beside the public one

Accepted

## Context

At home the portal is reached over plain HTTP on a local name; away, over HTTPS through a tunnel. Both must work with the same sessions and stay safe.

## Decision

Two optional settings, `LOCAL_URL` and `PUBLIC_URL`. When either is set, the API refuses other host names with 421 (except localhost). Cookies are marked Secure only when the request came over HTTPS. Behind Cloudflare, the client address and HTTPS come from Cloudflare's headers, trusted only with `TRUST_PROXY=cloudflare`.

## Consequences

One portal for both places, with DNS rebinding kept out. A session made at home works away and the other way round only if the browser sends the cookie, so people sign in once per address.

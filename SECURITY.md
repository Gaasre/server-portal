# Security

Please report a security problem privately through [GitHub's advisory form](https://github.com/Gaasre/server-portal/security/advisories/new), not in a public issue. Say what you found, how to reproduce it and which version you ran. You will get an answer within a week.

Only the latest release gets fixes.

## What Server Portal protects

- Passwords are hashed and sessions are kept server side, with HttpOnly cookies.
- Every API call needs a session, apart from the setup screen on a fresh install and the health check.
- When `PUBLIC_URL` or `LOCAL_URL` is set, the API answers only on those names and on `localhost`.
- Links on tiles accept only `http:` and `https:` addresses, and icons are served so that an SVG can never run a script.

## What it leaves to you

- The data folder holds the database and any API keys, unencrypted. Keep it readable only by the container's user (1000) and back it up somewhere safe.
- Reach the portal from the internet only over HTTPS, for example through a Cloudflare Tunnel.

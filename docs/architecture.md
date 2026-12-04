# Architecture

Server Portal is one Docker container: a Hono server on Bun that serves a Solid 2 single-page app and a typed oRPC API, with SQLite and icon files in one data folder. The board is a list of widgets behind a typed registry, a status checker and the live hub for connected tiles run inside the same process, and the server ships as one bundled file on Bun's distroless image. The reason for each non-obvious choice goes in a [decision record](#decision-records). The product scope is in [product.md](product.md).

```
Browser away ──HTTPS──▶ Cloudflare ──▶ cloudflared on the server ──┐
Browser at home ───────────── plain HTTP, local address ───────────┤
                                                                   ▼
              ┌───────────── one container, one Bun process ─────────────┐
              │  Hono: web app files · /rpc (oRPC) · /api/icons          │
              │  status checker: every 60 s, results in memory           │
              │  live hub: connected tiles, only while a board is open   │
              └──────┬─────────────────────┬─────────────────────┬───────┘
                     ▼                     ▼                     ▼
               /data volume            your apps          jsDelivr · TMDB
             portal.db, icons/    (status, live data)    (icons, posters)
```

Browsers reach the same server at home over the local address and from outside through Cloudflare Tunnel. The server reaches out only to your apps, for status checks and connected tiles, to the icon catalog while the admin picks an icon, and to TMDB for Overseerr posters.

## Stack

| Layer              | Choice                                                                      | Why                                                                                                   |
| ------------------ | --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Language           | TypeScript, strict                                                          | One language for the contract, the server and the web app                                             |
| Runtime            | Bun 1.4                                                                     | Runs TypeScript directly, has SQLite built in, and is one tool for installs, workspaces, scripts and bundling |
| HTTP server        | Hono 4                                                                      | Small, web-standard Request and Response, and in-process tests through `app.request()`                |
| API contract       | oRPC 1.x with Zod 4                                                         | Contract first and typed end to end, so a renamed field breaks the build, not production              |
| Web framework      | Solid 2, built by Vite 8, with no router                                    | Fine-grained reactivity and a small bundle, with async data, actions and optimistic updates built in |
| Headless UI        | `@ui-sdk/solid` and `@ui-sdk/core`, pinned beta, only inside `packages/ui`  | Accessible keyboard, focus and popup behavior with no styles of its own                               |
| Styling            | Plain CSS: tokens, CSS Modules, cascade layers. No Tailwind.                | No runtime cost and nothing that looks stock                                                          |
| Database           | SQLite through `bun:sqlite`, Drizzle ORM, drizzle-kit migrations            | One file, tiny memory use, no second container                                                        |
| Auth               | Better Auth with its admin plugin, our own first-run setup                  | Password hashing, sessions and rate limiting we do not have to own                                    |
| Lint, types, tests | Biome, `tsc --build`, `bun test`, Vitest, Playwright                        | One fast linter and formatter; type checking that Bun itself skips                                    |
| Shipping           | One file built by `bun build`, run on `oven/bun` distroless                 | The smallest official Bun image, with no shell or package manager inside                              |
| Background work    | A 60-second status checker and an hourly sweep, in the same process         | No job queue and no second process to run                                                             |
| Drag and drop      | Our own pointer-based sortable grid in `packages/ui`                        | ui-sdk has no sortable grid, and the browser's built-in drag and drop does not work with touch       |
| Icons              | Dashboard Icons catalog, copied into the data folder                        | About 3,500 self-hosted app logos under Apache 2.0, and no icon loads from the internet at runtime    |

Every dependency must pay for itself.

## Repository layout

A Bun workspaces monorepo. A folder becomes a package only when two consumers share it; everything else lives inside its app.

```
apps/
  server/      Hono on Bun: API, icon routes, status checker, live hub, serves the built web app
    src/modules/<feature>/   router, service, repo, tables, tests
    src/widgets/<kind>/      the server half of each widget kind
    src/integrations/<app>/  each connected app's views, refresh rules, check and actions
    src/platform/            database, files, HTTP probe, app clients, icon catalog, logger
  web/         Solid 2 single-page app, built by Vite
    src/features/<feature>/  setup, sign-in, board, account
    src/widgets/<kind>/      the tile and settings form of each widget kind
    src/integrations/<app>/  each connected app's views, drawn at each size
    src/icons/               the icon plate, the icon field with its picker, and the tint
packages/
  contract/    oRPC contract and Zod schemas, widget and integration schemas included
  ui/          our component library on ui-sdk, tokens, the sortable grid
e2e/           Playwright tests against the built image
docs/          product.md, architecture.md, design.md, install.md, adr/
.githooks/     pre-commit: gitleaks
```

Import rules, checked by Biome and TypeScript project references:

- `web` imports `contract` and `ui`. `server` imports `contract`. Nothing imports from `apps/*`.
- Only `packages/ui` imports `@ui-sdk/*`.
- Web features never import each other. The board reaches widget kinds only through `src/widgets/registry.ts`, and a widget kind never imports a feature. The app widget reaches integrations only through `src/integrations/registry.ts`, on the server and on the web.

## Server modules and the API

The server is split by feature, not by layer: each module owns its tables, its use cases and its slice of the contract, and modules talk only through services wired in `createApp(deps)`. Members can call every read; only the admin can call the writes marked _admin_.

| Module    | Owns                                                           | Procedures                                                                                 |
| --------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `system`  | Version and setup state                                        | `system.info` (public)                                                                     |
| `setup`   | First run                                                      | `setup.status`, `setup.createAdmin` (public, once)                                         |
| `me`      | The signed-in account                                          | `me.get`, `me.changePassword`                                                              |
| `members` | The admin's list of members, over Better Auth's admin plugin   | `members.list`, and _admin_ `create`, `setPassword`, `setSignIn`, `remove`                 |
| `board`   | Widgets: their kind, size, order and settings                  | `board.get`, and _admin_ `widgets.create`, `update`, `resize`, `move`, `remove`, `restore` |
| `status`  | The checker loop and its results, in memory                    | `status.list`                                                                              |
| `icons`   | Stored icons and the cached catalog index                      | _admin_ `icons.search`, `icons.pick`                                                       |
| `live`    | Connected tiles: the hub, the stream, actions and the images   | `live.watch`, and _admin_ `live.act`                                                       |

Bytes stay off oRPC, because `<img>` tags and caching need plain HTTP:

| Route                                                     | Does                                                                                                                                          |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `PUT /api/icons`                                          | _Admin_: uploads your own icon. PNG, JPEG, WebP or SVG, up to 1 MB. Answers with its id.                                                      |
| `GET /api/icons/:id`                                      | Serves a stored icon. Cached as immutable, since an icon never changes under its id.                                                          |
| `GET /api/icons/catalog/:name`                            | _Admin_: shows a catalog icon in the picker before it is picked. The server fetches it, so the browser only ever talks to the portal.         |
| `POST /api/auth/sign-in/email`, `POST /api/auth/sign-out` | Better Auth's sign-in and sign-out. Every other Better Auth route stays closed.                                                               |
| `GET /api/live/images/:ref`                               | Serves a connected tile's poster or photo by a reference the server signed, from the image cache.                                             |
| `/rpc/*`                                                  | The oRPC handler                                                                                                                              |
| `GET /healthz`                                            | Health check for Docker                                                                                                                       |

Every other path returns the web app's `index.html`. Unknown `/api` and `/rpc` paths return 404.

## Widgets

A widget kind is three small parts, one per layer, joined by a typed registry. Adding a kind later is a pull request that adds three folders and three registry lines; nothing is loaded at runtime.

| Part     | Lives in                                   | Holds                                                                                                                                                                         |
| -------- | ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Contract | `packages/contract/src/widgets/<kind>.ts`  | The Zod schema of its settings, the sizes it allows and the one it starts at. The contract's widget type is a union keyed on `kind`, so `widgets.create` and `widgets.update` check settings per kind. |
| Server   | `apps/server/src/widgets/<kind>/`          | What the server does for it: the link its status check uses, and the live job that fills its tile.                                                                            |
| Web      | `apps/web/src/widgets/<kind>/`             | Its `Tile`, drawn at each allowed size, its `SettingsForm`, and how the + tile offers it                                                                                      |

The registries are typed against the contract's list of kinds, so a kind missing from either one fails the type check.

**v1 has one kind, `app`.** Its settings are name, home link, internet link, description, icon id, the tint read from the icon and whether the status check is on. The schema needs at least one link and accepts only `http:` and `https:` addresses, so a `javascript:` link can never reach a tile.

**Connected tiles** add the data path, API keys and a second kind, `comingUp`. They are described in [Connected tiles](#connected-tiles).

## The board

The board is stored as an ordered list, not a map of coordinates: each widget has a position and one of the four sizes, and the browser does the placing. That one choice makes phones reflow for free, keeps one layout to store, and turns a move into a single number.

**Layout.** The board is a CSS Grid of square cells. A widget spans one or two columns and one or two rows, by its size. Container queries set the number of columns, from 2 on a phone to 8 on a wide screen; [design.md](design.md) has the exact steps. `grid-auto-flow: dense` fills the holes a wide tile leaves, so the board always looks packed. The cost: a small tile can sit visually just before a wide one that comes first in the list. Keyboard and screen-reader order follow the list.

**Drag and resize.** `packages/ui` gets a `SortableGrid` built on pointer events, because ui-sdk has no sortable grid and the browser's built-in drag and drop does not work with touch.

- In edit mode, a press and drag lifts a tile. On a phone, a long press of about 400 ms enters edit mode and lifts the tile in one go.
- The lifted tile follows the pointer. The tile under the pointer marks the drop place, and the others glide to their new spots. Motion uses tokens and stops under reduced motion.
- Dragging the corner handle snaps the tile to the nearest of the four sizes, counted in cells.
- With the keyboard, the arrow keys move the focused tile one place, and the size picker in its settings changes its size. A live region says where it went.

**Saving.** `widgets.move` renumbers positions in one transaction and `widgets.resize` sets the size. The web app shows each change at once with Solid's optimistic store and rolls it back with a message if the server refuses, so there is no Save button.

**Undo.** `widgets.remove` marks a widget removed and `widgets.restore` clears the mark. The toast offers Undo for 5 seconds. The hourly sweep deletes widgets removed more than an hour ago, and icons no widget uses.

**Edit mode and search** are state inside the board feature. Members never see the Edit button. Search filters the board already loaded, with no API call. Enter opens the first match's home link in a new tab, and Shift+Enter its internet link.

## Status checks

The status module checks every app tile once a minute and keeps only the latest answer, in memory.

- The loop is part of the background work `createApp` returns: `main.ts` starts it, and tests run a round by hand. A round runs at start, every 60 seconds after, and for a single tile as soon as it is added or its links change.
- Each round checks the home link, or the internet link when there is none, six at a time.
- The `HttpProbe` adapter in `platform/` sends a GET without following redirects, gives up after 5 seconds, accepts self-signed certificates through Bun's `tls` option, and reads no body. A reply below 500 is up. A timeout, a refused connection or a 5xx is down.
- Results are up, down or unknown, with the time of the check. Nothing is written to disk: there is no history, and the disk sees no writes for it. After a restart, tiles show unknown until the first round lands, a few seconds later.
- The web app asks `status.list` every 60 seconds while its tab is visible.
- The server fetching addresses someone typed is acceptable here because only the admin can type them, and the admin already controls the server.

## Connected tiles

Connected tiles add a typed client for each app, a hub that calls each app only while a board is open, one stream per board, and an image cache. What they show is in [product.md](product.md#connected-tiles).

```
board ◀── live.watch: changes only ── live hub ── integrations ── clients ──▶ your apps, TrueNAS
board ◀── /api/live/images/:ref ───── image cache ─────────────── clients ──▶ your apps, TMDB
```

An integration is built like a widget kind: three parts behind typed registries, with its client underneath in `platform/`, because the client reaches outside the process.

| Part     | Lives in                                      | Holds                                                                                                                            |
| -------- | --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Client   | `apps/server/src/platform/clients/<app>.ts`   | The app's API, typed: the calls the views need, each reply parsed by a Zod schema that keeps only the fields used, and `about()` |
| Contract | `packages/contract/src/integrations/<app>.ts` | The integration's views, the data each view returns, and its actions with their inputs                                           |
| Server   | `apps/server/src/integrations/<app>/`         | Each view's loader built on the client, its refresh rule, its check and its actions                                              |
| Web      | `apps/web/src/integrations/<app>/`            | Each view drawn at each size                                                                                                     |

The integrations are `sonarr`, `radarr`, `overseerr`, `bazarr`, `jellyfin`, `immich`, `truenas` and `documents`. The app widget reaches them only through the integrations registry on each side, so a missing part fails the type check. Clients know nothing of tiles, sizes or views, so every view and the `comingUp` kind reuse them.

### Clients

- **`AppHttp`** wraps `fetch` for every client: a 10 s timeout, self-signed certificates accepted, redirects not followed (a redirect could carry the key to another host), and JSON replies capped at 2 MB. It sits next to `HttpProbe` in `platform/`.
- **Typed problems.** Every failure becomes one of five: `unreachable` (timeout or no connection), `refused` (401 or 403), `notThisApp` (on the app's own status call, a 404, a redirect, a page that is not JSON, or another app, such as Radarr where Sonarr was expected), `failed` (5xx) and `unexpected` (a reply that does not match the schema). Errors never carry headers, so a key cannot reach the log.
- **Small replies.** Zod drops every field a view does not use, so a cached answer is a few kilobytes.
- **Images** are named, not fetched: a client returns the path of the smallest image the app offers, such as Sonarr's 250 px poster, and the image route fetches it.
- **TrueNAS** is reached over the WebSocket API its own web UI uses, because only that API streams live stats. It comes in two dialects with the same method names: 24.04 and 24.10 speak the older middleware protocol at `/websocket`, and 25.04 and later speak JSON-RPC 2.0 at `/api/current`. The client first sends a plain https request, so an address that does not answer fails at once, then tries `/api/current` and falls back to `/websocket`; an address that answers but takes neither socket is not TrueNAS. REST is skipped, because it cannot stream and goes away in TrueNAS 27. The two dialects also send live readings in different shapes (24.04 and 24.10 send `cpu.average`, per-core temperatures and `virtual_memory`; 25.04 and later send `cpu.cpu` and `memory.physical_memory_*`), and the client turns both into one. The socket opens only while a TrueNAS tile is watched and closes 30 s after the last call or watcher. Bun's built-in WebSocket does this, with no new dependency.

| App                               | Key sent as                             | Calls the views need                                                                                                                                      |
| --------------------------------- | --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sonarr                            | `X-Api-Key`                             | `system/status`, `calendar`, `queue/status`, `queue`, `wanted/missing` and `mediacover` posters, under `/api/v3`                                          |
| Radarr                            | `X-Api-Key`                             | The same as Sonarr, for movies                                                                                                                            |
| Overseerr (and Jellyseerr, Seerr) | `X-Api-Key`                             | `status`, `request/count`, `request`, `movie/:id` and `tv/:id` for titles and posters (kept a day), `request/:id/approve` and `/decline`, under `/api/v1` |
| Bazarr                            | `X-API-KEY`                             | `system/status`, `episodes/wanted` and `movies/wanted`, under `/api`, whose totals are the counts (`badges` counts languages, not items)                  |
| Jellyfin                          | `Authorization: MediaBrowser Token="…"` | `System/Info`, `Sessions`, the latest `Items` and sized `Images/Primary`                                                                                  |
| Immich                            | `x-api-key`                             | `server/about`, `server/statistics` (an admin's key), `server/storage`, `memories` for today's date and asset thumbnails, under `/api`                    |
| TrueNAS                           | `auth.login_with_api_key` on the socket | `system.info`, `pool.query`, `alert.list`, `app.query` for updates (`chart.release.query` on 24.04) and the `reporting.realtime` event                    |
| Documents                         | `Authorization: Bearer …`               | `stats` under `/api`, which is also the check, since it has no version to give                                                                            |

### Connecting

- **Settings.** The app kind's settings gain an optional `connection`: the integration, the view, an optional API address and the view's options (only Immich's "On this day" switch for now). The schema checks that the view belongs to the integration and that a TrueNAS connection is called over `https:`. TrueNAS serves its page on both 80 and 443, so an http link with no port is called at the same host over https; an http link with its own port is refused, because it says nothing of the https port.
- **The address** is the API address when set, else the home link, else the internet link.
- **Keys** live in the `widget_secret` table, one row per tile, removed with their tile by the hourly sweep. `board.get` returns only `keySaved: true`. `widgets.create` and `widgets.update` take a write-only `apiKey`: a string sets it, `null` removes it, and leaving it out keeps it.
- **The check on save.** When the connection or the key changes, `widgets.create` and `widgets.update` call the client's `about()` before writing. A problem refuses the write with that problem; success returns a one-line summary, such as "Sonarr 4.0, 132 series", for the form to show. There is no separate check procedure, so no script can store a bad key either.
- **The guess.** The settings form preselects the integration from the tile's name, such as Sonarr for "Sonarr" or "TV (Sonarr)". Each web part holds its own pattern; the server never guesses.

### The live stream

Each open board holds one stream, `live.watch`, and the server pushes it only what changed. The stream is an oRPC event iterator, which oRPC sends as server-sent events over the same `/rpc` handler, so it needs no new route, protocol or dependency.

The `live` module's hub keeps one job per connected tile and per Coming up tile. There is only one board, so a tile has one size and one view, and every open board shares its job.

1. A stream opens. The hub marks the board's connected tiles as watched, sends what it already holds for each, and runs any job whose data is older than its interval.
2. A job is due. Its loader asks the client for what the tile's size shows, and the hub hashes the answer with `Bun.hash`. Only a changed hash is pushed, to every open stream. The integration's refresh rule reads the answer to set the next run: a queue with a download running asks again in 10 s, an empty one in 5 minutes.
3. A job fails. The last data stays, with its problem and age, and the next try comes after 1, 2 and 5 minutes, then every 10.
4. The last stream closes. Jobs stop running but keep their data, so the next board to open fills at once.

One timer drives the hub: it sleeps until the soonest due job and runs at most four at a time. Live data is never written to disk.

| Size  | Detail the loader fetches | Example: Overseerr                        |
| ----- | ------------------------- | ----------------------------------------- |
| Small | `count`                   | `request/count` only                      |
| Wide  | `line`                    | `request/count`                           |
| Tall  | `list`                    | `request?take=4`, plus titles             |
| Large | `full`                    | `request?take=6`, plus titles and posters |

- **The browser** opens the stream when the board shows and closes it 10 s after the tab hides. A dropped stream reopens after 2, 5, then 10 s and loses nothing, because every stream starts with the hub's current data. A keep-alive comment goes every 25 s, under Cloudflare's 100 s idle limit, and the server keeps a quiet connection open for 60 s instead of Bun's default 10 s, so the stream is not cut between two keep-alives. Tiles read their data from one store in the board feature, so a change redraws only that tile.
- **Board changes.** When the admin connects, resizes or reconnects a tile, the board service tells the hub through a service wired in `createApp`, and the hub drops that job's data and runs it again.
- **Status.** A job's call doubles as the tile's status check: any reply below 500, a refused key included, counts as up. The status module skips a tile that reported in the last 60 s.
- **TrueNAS** sends its readings about every 2 s on the socket. Tiles connected to the same TrueNAS with the same key share one subscription; the loader keeps the newest reading, hands it over every 5 s while a board asks, and unsubscribes 20 s after the last ask. Pools, alerts, app updates and uptime are asked for every 2 minutes, and a Small tile asks only for alerts.

### Actions

`live.act({ widgetId, action, input })` is one admin-only procedure for every integration. The contract lists each integration's actions with a Zod schema for their input, and the server runs the action with the tile's client. After an action, every tile connected to that app is fetched again at once, so each of them on every open board shows the result. The only actions are Overseerr's `approve` and `decline`, each taking a request id.

### Images

Posters and photos go through the portal by references the server signs, so the browser can never make the server fetch an address of its choosing, and no key appears in a URL.

- **Signed references.** A loader never returns an image address. It returns a reference to the tile and the image's path at the app, signed with an HMAC keyed from `secret.key`, so references survive restarts and cannot be forged.
- **The route.** `GET /api/live/images/:ref` checks the signature, then fetches the path from the tile's app with the tile's key. A TMDB path may only become `https://image.tmdb.org/t/p/w185/<file>`.
- **Small at the source.** Each loader asks for the smallest size the app offers, such as Sonarr's 250 px posters or Jellyfin's `fillWidth`. Nothing is resized in the portal.
- **The cache.** Images are stored as `/data/cache/images/<hash>`, at most 1 MB each and checked by their first bytes (JPEG, PNG or WebP). The hourly sweep removes the least recently served until the folder is under 100 MB. Two requests for the same missing image share one fetch.
- **Headers.** `Cache-Control: private, max-age=2592000, immutable`, `Content-Security-Policy: sandbox` and `nosniff`, as icons have.

### Coming up

`comingUp` is the second widget kind, with the usual three parts. It has no settings: it reads every Sonarr and Radarr tile connected on the board, and asks each app once, even when two tiles show the same Sonarr. Each kind's server part builds the hub's job for its tiles. The app kind's hands off to its integration; `comingUp`'s asks the Sonarr and Radarr loaders for their Coming up view, merges the answers and sorts them by date, every 15 minutes. When one app does not answer, the other's week still shows.

On the web, both kinds draw their tile in one shell, `widgets/tile`, so Coming up has the plate, name, view label, waiting shapes and old-data look of a connected tile, without links, tint or a status dot. The + tile asks which kind to add; Coming up has nothing to ask, so it is added at once, at Wide, the smallest size that shows the week.

## Icons

Icons come from the [Dashboard Icons](https://github.com/homarr-labs/dashboard-icons) catalog and are copied into the data folder the moment they are picked, so a board never loads an icon from the internet.

- **Catalog index.** The `IconCatalog` adapter fetches the catalog's `metadata.json` from jsDelivr (1.3 MB, about 3,500 icons) the first time the admin searches. It keeps only each icon's name, aliases, format and the file to use, about 200 KB, in `/data/icons/catalog.json`, and fetches it again in the background when it is older than 7 days. When the CDN cannot be reached, search says so, tries again a minute later at the soonest, and the form offers an upload or the first letter.
- **One file per icon.** The icon plate is light in both themes, so the portal stores only the drawing made for a light background: the catalog's dark variant when it has one (about 650 do), otherwise the icon itself.
- **Search.** `icons.search` matches names and aliases in memory, exact matches first, then prefixes, then the rest, names before aliases at each step, and returns up to 24. The add form calls it as the name is typed and preselects its suggestion: the icon whose name is the app's name, or starts with its words, like `home-assistant-alt` for Home Assistant.
- **Pick.** `icons.pick` downloads the SVG, or the PNG for the roughly 800 icons without one, and stores it as `/data/icons/<id>.<ext>` with an `icon` row. Picking an icon already stored reuses it.
- **Upload.** `PUT /api/icons` checks the type from the file's first bytes, not its name.
- **Tint.** When an icon is chosen, the browser reads its dominant colour once and stores it with the tile, as [design.md](design.md) describes. The contract accepts only that exact `oklch()` shape.
- **Sweep.** The hourly sweep deletes icons no widget uses, except those picked or uploaded in the last hour, so an icon chosen in a form that is still open survives.
- **Safe serving.** An SVG can carry scripts. Tiles show icons through `<img>`, where scripts never run, and every icon response also carries `Content-Security-Policy: sandbox` and `nosniff`, so opening one directly runs nothing either.

## Data and storage

Three tables of our own beside Better Auth's four (`user`, `session`, `account`, `verification`). Ids are UUIDv7 text and times are UTC milliseconds. SQLite runs in WAL mode with foreign keys on, and migrations run on start: the server copies the database, runs pending migrations in one transaction, checks foreign keys, and only then accepts requests.

| Table           | Holds                                                                                                                  |
| --------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `widget`        | Kind, size, position, settings as JSON checked by the kind's schema on every write, created, updated and removed times |
| `icon`          | Where it came from (catalog or upload), its catalog name, its format and when it was last picked                       |
| `widget_secret` | A connected tile's API key and when it was set. Removed with its tile.                                                 |

Everything lives in one mounted folder:

```
/data
├─ portal.db              SQLite database (plus -wal and -shm)
├─ portal.db.bak-<ver>    copy taken just before a migration
├─ secret.key             auth secret, generated on first start
├─ cache/images/          posters and photos for connected tiles (rebuildable, 100 MB cap)
└─ icons/
   ├─ catalog.json        cached catalog index (rebuildable)
   └─ <id>.svg, <id>.png, …   stored icons
```

The database and `icons/` are all that cannot be rebuilt, so a backup is a copy of the folder; `cache/` can be left out.

## Auth and security

Better Auth owns passwords and sessions; our code owns the household rules. Every procedure and route needs a session except `system.info`, `setup.status`, `setup.createAdmin` and `/healthz`.

- **First run.** While no user exists, the web app shows `/setup`. `setup.createAdmin` checks again for zero users, and a partial unique index on the admin role lets the database hold only one admin, even if two setups race.
- **Members.** The admin creates them, sets new passwords, stops or allows their sign-in (Better Auth's ban, which also ends their sessions) and removes them. Everyone changes their own password with the current one. Public sign-up is off and no endpoint changes roles.
- **Sessions** live in the database for 30 days and are renewed once a day while in use. The cookie is HttpOnly and SameSite=Lax, and Secure when the request came over HTTPS.
- **Sign-ins** are limited to ten a minute per client IP. Behind Cloudflare, the client IP and HTTPS come from Cloudflare's headers, trusted only when `TRUST_PROXY=cloudflare`.
- **Two addresses.** The portal answers on its public HTTPS address (`PUBLIC_URL`) and its plain-HTTP home address (`LOCAL_URL`). When either is set, `/api` and `/rpc` refuse any other host with 421, except `localhost`, which keeps DNS rebinding out. A request that arrives on the host of an `https` `PUBLIC_URL` counts as HTTPS, so any proxy in front that keeps the Host header works without further settings.
- **Requests.** Every oRPC call carries oRPC's CSRF header, which a cross-site form cannot send. Every response carries a strict own-origin CSP and `frame-ancestors 'none'`.
- **Links** accept only `http:` and `https:`, and open in a new tab with `noopener noreferrer`, so the apps never learn the portal's address.
- **API keys** for connected tiles stay on the server: never sent to the browser, never in a log line or an error. TrueNAS is only called over https.
- **Outgoing calls** are the status checks, connected tiles' calls to addresses the admin typed, and two fixed hosts: the icon catalog and TMDB. No call follows a redirect with a key.

## Deployment

One image, one process, one volume, released to GitHub Container Registry for amd64 and arm64 on `v*.*.*` tags. Self-hosters run `compose.yaml` on any Docker host, and `docs/install.md` covers TrueNAS SCALE's "Install via YAML" and Cloudflare Tunnel.

The multi-stage `Dockerfile` has four stages:

1. Install the workspace from the lockfile, on the build machine's own platform.
2. Build the web app with Vite.
3. Bundle the server with `bun build --target=bun`: `main.ts` and `healthcheck.ts` become plain JavaScript files with their dependencies inside. Nothing in them is native, so one bundle serves both architectures and no per-platform install is needed.
4. Run on `oven/bun:<version>-distroless`, which has no shell or package manager, as user 1000 with a `HEALTHCHECK` on `/healthz`. It holds only the bundle, the migrations and the built web app. `/data` is created owned by user 1000 by copying an empty folder, since there is no shell to run `mkdir`.

The distroless Bun image is 58 MB compressed on amd64, against 84 MB for Bun's Debian slim image, and the app adds a few MB. Updates are a pull and a restart.

| Setting       | Default | Meaning                                                                    |
| ------------- | ------- | -------------------------------------------------------------------------- |
| `PUBLIC_URL`  | empty   | The portal's public HTTPS address, such as `https://portal.example.com`   |
| `LOCAL_URL`   | empty   | The portal's home address, such as `http://nas.local:8080`                |
| `TRUST_PROXY` | empty   | `cloudflare` when the portal is reached through Cloudflare Tunnel         |
| `LOG_LEVEL`   | `info`  | How much the server logs                                                   |
| `PORT`        | `8080`  | The port inside the container                                              |
| `DATA_DIR`    | `/data` | Where the data folder is mounted                                           |

CI runs on every push and pull request: gitleaks over the full history, Biome, `tsc --build`, the unit tests, the Docker build, then Playwright against that image.

## Testing

Tests go through what users and clients see, never through module internals, and no test touches the network. Only what keeps the main flows and the app's rules from breaking gets a test.

| Seam              | What plugs in                                                                                                               | Used by                               |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| `createApp(deps)` | An in-memory SQLite database migrated like production, a temporary data folder, the typed client calling `app.request()`    | Server tests, with `bun test`         |
| `HttpProbe`       | Real fetch, or a fake that answers per address                                                                              | Status tests                          |
| `IconCatalog`     | The real CDN, or a fake index of a few icons                                                                                | Icon tests                            |
| `AppHttp`         | Real fetch, or a fake that answers each path from a sample reply                                                            | Client and live tests                 |
| `TrueNasSocket`   | Real WebSocket, or a fake that answers calls in either dialect and sends events                                             | TrueNAS client tests                  |
| `Clock`           | Real time, or a hand-turned clock for the hub's schedule                                                                    | Live tests                            |
| Fake API          | An in-memory fake of the contract that keeps the server's rules                                                             | Web and component tests, with Vitest  |
| The browser       | Playwright against the built Docker image                                                                                   | End-to-end flows                      |

The v1 list, one behavior per test:

- **Server:** setup creates one admin and refuses a second; a member can read the board but every write is refused; create, move, resize, remove and restore leave the board in the right order; a tile with no link or a `javascript:` link is refused; a reply below 500 is up, and a 5xx, a timeout or a refused connection is down; a picked icon is stored once and served with the sandbox CSP; an upload that is not an image, or is over 1 MB, is refused.
- **Web:** the sortable grid moves and resizes from the keyboard; search filters the tiles, Enter opens the home link and Shift+Enter the internet link; a member sees no Edit button.
- **End to end:** set up, add an app with both links, reload and find its tile; drag it to a new place and reload; delete it, undo, and find it still there.

Connected tiles add, with sample replies trimmed to the fields used and only `example.com` and `nas.local` addresses:

- **Clients:** each client turns its sample replies into what the views need; a 401 becomes `refused` and a timeout `unreachable`.
- **Server:** a saved key never comes back from `board.get`; a bad key refuses the save; an http address for TrueNAS is refused; a member's `live.act` is refused; a stream gets a tile's data once and again only when it changes; a failing app keeps its last data and backs off; an image is fetched from its app once and then served from the cache; a forged image reference gets a 404; a queue with a running download is asked about again after 10 seconds; a movie comes up for the release that falls in the week; approving a request tells Overseerr, and every tile of it moves on; with nobody watching, Jellyfin's Now playing sends what was added lately; a TrueNAS tile shows the live readings TrueNAS sends; only a Large Immich tile with On this day turned on gets the photo; Coming up merges the board's Sonarr and Radarr weeks by date.
- **Web:** a connected tile shows what its app sends; a tile whose app stopped answering keeps its data and says how old it is; the admin approves a pending request from its tile; a Now playing tile with nobody watching shows what was added lately; Coming up lays out Sonarr's and Radarr's week by day.
- **End to end:** connect a tile to a fake Sonarr served by the test, and see its badge.

## Decision records

The first code pull request adds `docs/adr/` with one record for each decision below, each with its context, the decision and its consequences.

1. Monorepo with Bun workspaces
2. Solid 2 for the web app
3. Vite single-page app
4. Data layer on Solid's async primitives
5. Own component library on ui-sdk
6. Plain CSS with tokens
7. Motion with CSS
8. Hono on Bun
9. oRPC, contract first
10. SQLite with Drizzle
11. Better Auth with our own setup
12. A local address beside the public one
13. Tests behind a few high seams
14. A bundled server on the distroless Bun image
15. Widgets as built-in modules behind a typed registry
16. The board as an ordered list on a dense CSS Grid
17. Our own pointer-based sortable grid
18. Status kept in memory, with no history
19. Icons copied from Dashboard Icons into the data folder
20. Removed widgets kept for an hour, for undo
21. Connected tiles: integrations inside the app tile
22. A typed client for each app, in `platform/`
23. One live stream per board, as an oRPC event iterator
24. Refresh only while watched, shared and adaptive
25. Images through signed references and a capped disk cache
26. API keys in their own table, write-only

## To confirm while building

- That Better Auth and Drizzle's migrator bundle cleanly with `bun build`. If one does not, the fallback is to ship the server's TypeScript with its production `node_modules` on the same distroless image.
- The image size and idle memory against the product goals, measured on the first release build.
- That long press to drag feels right next to scrolling on iOS Safari and Android Chrome.
- TrueNAS: that an API key logs in over 24.04's `/websocket` on a real server. The clients were written from each app's published API and source, and tested against trimmed sample replies.
- Radarr: `wanted/missing` is in current Radarr; an older Radarr without it answers 404, which shows as `unexpected`.
- Jellyfin 10.11: whether the `MediaBrowser Token` header is the only one left on by default, and that `Items` with an API key and no user lists every library.
- That Cloudflare Tunnel passes the live stream through without buffering.
- Idle memory with every app connected and a TrueNAS socket open.

# Architecture

Server Portal is one Docker container: a Hono server on Bun that serves a Solid 2 single-page app and a typed oRPC API, with SQLite and icon files in one data folder. The board is a list of widgets behind a typed registry, a status checker runs inside the same process, and the server ships as one bundled file on Bun's distroless image. The reason for each non-obvious choice goes in a [decision record](#decision-records). The product scope is in [product.md](product.md).

```
Browser away ──HTTPS──▶ Cloudflare ──▶ cloudflared on the server ──┐
Browser at home ───────────── plain HTTP, local address ───────────┤
                                                                   ▼
              ┌───────────── one container, one Bun process ─────────────┐
              │  Hono: web app files · /rpc (oRPC) · /api/icons          │
              │  status checker: every 60 s, results in memory           │
              └──────┬─────────────────────┬─────────────────────┬───────┘
                     ▼                     ▼                     ▼
               /data volume            your apps           jsDelivr CDN
             portal.db, icons/      (status checks)       (icon catalog)
```

Browsers reach the same server at home over the local address and from outside through Cloudflare Tunnel. The server reaches out only to check your apps, and to the icon catalog while the admin picks an icon.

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
  server/      Hono on Bun: API, icon routes, status checker, serves the built web app
    src/modules/<feature>/   router, service, repo, tables, tests
    src/widgets/<kind>/      the server half of each widget kind
    src/platform/            database, files, HTTP probe, icon catalog, logger
  web/         Solid 2 single-page app, built by Vite
    src/features/<feature>/  setup, sign-in, board, account
    src/widgets/<kind>/      the tile and settings form of each widget kind
    src/icons/               the icon plate, the icon field with its picker, and the tint
packages/
  contract/    oRPC contract and Zod schemas, widget config schemas included
  ui/          our component library on ui-sdk, tokens, the sortable grid
e2e/           Playwright tests against the built image
docs/          product.md, architecture.md, design.md, install.md, adr/
.githooks/     pre-commit: gitleaks
```

Import rules, checked by Biome and TypeScript project references:

- `web` imports `contract` and `ui`. `server` imports `contract`. Nothing imports from `apps/*`.
- Only `packages/ui` imports `@ui-sdk/*`.
- Web features never import each other. The board reaches widget kinds only through `src/widgets/registry.ts`, and a widget kind never imports a feature.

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

Bytes stay off oRPC, because `<img>` tags and caching need plain HTTP:

| Route                                                     | Does                                                                                                                                          |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `PUT /api/icons`                                          | _Admin_: uploads your own icon. PNG, JPEG, WebP or SVG, up to 1 MB. Answers with its id.                                                      |
| `GET /api/icons/:id`                                      | Serves a stored icon. Cached as immutable, since an icon never changes under its id.                                                          |
| `GET /api/icons/catalog/:name`                            | _Admin_: shows a catalog icon in the picker before it is picked. The server fetches it, so the browser only ever talks to the portal.         |
| `POST /api/auth/sign-in/email`, `POST /api/auth/sign-out` | Better Auth's sign-in and sign-out. Every other Better Auth route stays closed.                                                               |
| `/rpc/*`                                                  | The oRPC handler                                                                                                                              |
| `GET /healthz`                                            | Health check for Docker                                                                                                                       |

Every other path returns the web app's `index.html`. Unknown `/api` and `/rpc` paths return 404.

## Widgets

A widget kind is three small parts, one per layer, joined by a typed registry. Adding a kind later is a pull request that adds three folders and three registry lines; nothing is loaded at runtime.

| Part     | Lives in                                   | Holds                                                                                                                                                                         |
| -------- | ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Contract | `packages/contract/src/widgets/<kind>.ts`  | The Zod schema of its settings and the sizes it allows. The contract's widget type is a union keyed on `kind`, so `widgets.create` and `widgets.update` check settings per kind. |
| Server   | `apps/server/src/widgets/<kind>/`          | What the server does for it. The app tile only names the link its status check uses.                                                                                          |
| Web      | `apps/web/src/widgets/<kind>/`             | Its `Tile`, drawn at each allowed size, and its `SettingsForm`                                                                                                                |

The registries are typed against the contract's list of kinds, so a kind missing from either one fails the type check.

**v1 has one kind, `app`.** Its settings are name, home link, internet link, description, icon id, the tint read from the icon and whether the status check is on. The schema needs at least one link and accepts only `http:` and `https:` addresses, so a `javascript:` link can never reach a tile.

**What later widgets add.** The first app-specific widget brings two things that v1 does not build, because nothing in v1 would use them:

- A data path. A kind's server part gets an optional `load(settings, keys)` that calls the app's API and returns data checked against a schema in the contract. A `widgets.data` procedure serves it, and the server keeps each answer in memory for a time the kind sets, so many open boards do not hammer the app. The tile asks again while the page is visible.
- API keys. A `widget_secret` table keeps them apart from settings. `board.get` replaces each key with a "saved" marker; `widgets.update` takes a new key or leaves the old one alone. Keys never go to the browser or the log.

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

Two tables of our own beside Better Auth's four (`user`, `session`, `account`, `verification`). Ids are UUIDv7 text and times are UTC milliseconds. SQLite runs in WAL mode with foreign keys on, and migrations run on start: the server copies the database, runs pending migrations in one transaction, checks foreign keys, and only then accepts requests.

| Table    | Holds                                                                                                                  |
| -------- | ---------------------------------------------------------------------------------------------------------------------- |
| `widget` | Kind, size, position, settings as JSON checked by the kind's schema on every write, created, updated and removed times |
| `icon`   | Where it came from (catalog or upload), its catalog name, its format and when it was last picked                       |

Everything lives in one mounted folder:

```
/data
├─ portal.db              SQLite database (plus -wal and -shm)
├─ portal.db.bak-<ver>    copy taken just before a migration
├─ secret.key             auth secret, generated on first start
└─ icons/
   ├─ catalog.json        cached catalog index (rebuildable)
   └─ <id>.svg, <id>.png, …   stored icons
```

The database and `icons/` are all that cannot be rebuilt, so a backup is a copy of the folder.

## Auth and security

Better Auth owns passwords and sessions; our code owns the household rules. Every procedure and route needs a session except `system.info`, `setup.status`, `setup.createAdmin` and `/healthz`.

- **First run.** While no user exists, the web app shows `/setup`. `setup.createAdmin` checks again for zero users, and a partial unique index on the admin role lets the database hold only one admin, even if two setups race.
- **Members.** The admin creates them, sets new passwords, stops or allows their sign-in (Better Auth's ban, which also ends their sessions) and removes them. Everyone changes their own password with the current one. Public sign-up is off and no endpoint changes roles.
- **Sessions** live in the database for 30 days and are renewed once a day while in use. The cookie is HttpOnly and SameSite=Lax, and Secure when the request came over HTTPS.
- **Sign-ins** are limited to ten a minute per client IP. Behind Cloudflare, the client IP and HTTPS come from Cloudflare's headers, trusted only when `TRUST_PROXY=cloudflare`.
- **Two addresses.** The portal answers on its public HTTPS address (`PUBLIC_URL`) and its plain-HTTP home address (`LOCAL_URL`). When either is set, `/api` and `/rpc` refuse any other host with 421, except `localhost`, which keeps DNS rebinding out. A request that arrives on the host of an `https` `PUBLIC_URL` counts as HTTPS, so any proxy in front that keeps the Host header works without further settings.
- **Requests.** Every oRPC call carries oRPC's CSRF header, which a cross-site form cannot send. Every response carries a strict own-origin CSP and `frame-ancestors 'none'`.
- **Links** accept only `http:` and `https:`, and open in a new tab with `noopener noreferrer`, so the apps never learn the portal's address.
- **Outgoing calls** are only the status checks and the catalog, which is one fixed host.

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
| Fake API          | An in-memory fake of the contract that keeps the server's rules                                                             | Web and component tests, with Vitest  |
| The browser       | Playwright against the built Docker image                                                                                   | End-to-end flows                      |

The v1 list, one behavior per test:

- **Server:** setup creates one admin and refuses a second; a member can read the board but every write is refused; create, move, resize, remove and restore leave the board in the right order; a tile with no link or a `javascript:` link is refused; a reply below 500 is up, and a 5xx, a timeout or a refused connection is down; a picked icon is stored once and served with the sandbox CSP; an upload that is not an image, or is over 1 MB, is refused.
- **Web:** the sortable grid moves and resizes from the keyboard; search filters the tiles, Enter opens the home link and Shift+Enter the internet link; a member sees no Edit button.
- **End to end:** set up, add an app with both links, reload and find its tile; drag it to a new place and reload; delete it, undo, and find it still there.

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

## To confirm while building

- That Better Auth and Drizzle's migrator bundle cleanly with `bun build`. If one does not, the fallback is to ship the server's TypeScript with its production `node_modules` on the same distroless image.
- The image size and idle memory against the product goals, measured on the first release build.
- That long press to drag feels right next to scrolling on iOS Safari and Android Chrome.

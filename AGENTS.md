# Working on Server Portal

Read these first: `docs/product.md` (what v1 is, and what it is not), `docs/architecture.md` (how it is built) and `docs/design.md` (how it looks and moves). Decisions and their reasons are in `docs/adr/`.

## Rules

- v1 is only what `docs/product.md` describes. Anything on its out-of-scope list needs a decision, not a drive-by change.
- Layout: `apps/server` (Hono on Bun), `apps/web` (Solid 2 app), `packages/contract` (oRPC contract, Zod schemas), `packages/ui` (components, tokens, the sortable grid).
- `web` imports `contract` and `ui`; `server` imports `contract`. Only `packages/ui` imports `@ui-sdk/*`. Web features never import each other; the board reaches widget kinds only through `apps/web/src/widgets/registry.ts`.
- Server modules live in `apps/server/src/modules/<feature>/` and talk to each other only through the services wired in `createApp`. Anything that reaches outside the process lives in `apps/server/src/platform/`.
- Styles are plain CSS: tokens from `packages/ui/src/tokens.css`, CSS Modules for components. No Tailwind, no new colours or sizes outside the tokens.
- Motion uses transform and opacity, the four durations and the one curve from the tokens, and stops under reduced motion.
- Tests go through what users and clients see. Add only what keeps a main flow or a rule from breaking, one behaviour per test, and never let tests outgrow the code they test.
- No secrets, personal data or real hostnames anywhere. Use `example.com` and `nas.local`.

## ui-sdk

Before using ui-sdk, read `node_modules/@ui-sdk/solid/docs/llms.txt` and the page of each component you use. To build a new component from behaviours, search `node_modules/@ui-sdk/solid/docs/core.md` by heading, and read `rendering.md` next to it.

## Solid 2

Solid 2 is not Solid 1 and not React. Read `node_modules/solid-js/CHEATSHEET.md` before writing components: effects take two functions, setters apply after a flush, props are values, and `<For>` hands its callback a value or an accessor depending on keying.

## Commands

```sh
bun install
bun run dev        # server on :8080 and Vite on :5173
bun run check      # Biome
bun run typecheck  # tsc --build
bun run test       # server and web tests
bun run e2e        # Playwright flows against a fresh portal on :8080 (BASE_URL to change it)
```

Commits and pull requests: a short imperative title, a plain description of what changed and why, squash merged.

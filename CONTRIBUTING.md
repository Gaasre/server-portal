# Contributing

Thanks for helping. Server Portal stays small on purpose, so please read the scope first.

## Before you start

- `docs/product.md` says what v1 does and lists what it leaves out. A change to that list needs a decision record in `docs/adr/` and a discussion in an issue first.
- New app widgets are welcome later, one app at a time, each with its own design. Open an issue before building one.
- Bug fixes and small improvements can go straight to a pull request.

## Setting up

```sh
bun install
bun run hooks   # turns on the pre-commit secret scan; needs gitleaks installed
bun run dev
```

## Making a change

- Follow `AGENTS.md`: where code goes, what may import what, and how styles and motion work.
- Keep tests to what protects a main flow or a rule, one behaviour per test.
- Run `bun run check`, `bun run typecheck` and `bun run test` before you push.
- Never commit secrets, personal data or real hostnames. Use `example.com` and `nas.local`.

## Pull requests

One change per pull request, with a short imperative title ("Add icon upload") and a plain description of what changed and why. Pull requests are squash merged.

## Decisions

A decision that shapes the code gets a short record in `docs/adr/`, from `docs/adr/template.md`: the context, the decision, and what follows from it.

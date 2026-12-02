# 5. Own component library on ui-sdk

Accepted

## Context

Dialogs, menus, switches and toasts must handle focus, keyboard and screen readers correctly, and must look like the design, not like a stock kit.

## Decision

`packages/ui` wraps ui-sdk's headless parts with our own markup and CSS Modules. Only `packages/ui` imports `@ui-sdk/*`.

## Consequences

Accessible behaviour we do not have to write, styled once. ui-sdk is a pinned beta; keeping it behind `packages/ui` limits what an upgrade can break.

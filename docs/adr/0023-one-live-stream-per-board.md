# 23. One live stream per board, as an oRPC event iterator

Accepted

## Context

Connected tiles change at different speeds, and boards stay open for hours on phones and wall screens. Polling from every tile would cost requests even when nothing changes.

## Decision

Each open board holds one `live.watch` stream, an oRPC event iterator sent as server-sent events over the existing `/rpc` handler. The stream starts with the current data of every connected tile, then carries only tiles whose data changed. The board closes it when its tab hides and reopens it when it shows.

## Consequences

The browser never polls, and an idle board costs one quiet connection. No new route, protocol or dependency is needed. The stream must send a keep-alive often enough for proxies such as Cloudflare Tunnel.

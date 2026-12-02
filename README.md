<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/design/logo/mark-on-dark.svg">
  <img src="docs/design/logo/mark.svg" width="56" height="56" alt="">
</picture>

# Server Portal

A small, self-hosted start page for a home server. Every app on the server gets a tile with its home link and its internet link, a status dot and its icon, so the whole household can open any of them in one tap, at home or away.

![The board](docs/design/board-dark.webp)

- One board for the household, arranged like a phone's home screen
- Both links on every tile: you pick home or internet each time
- A status dot that the server keeps up to date
- Icons from the [Dashboard Icons](https://github.com/homarr-labs/dashboard-icons) catalog, stored on your server
- Quick launch: start typing to find an app, Enter to open it
- One Docker image, one data folder, light enough to forget it is running

## Running it

```yaml
# compose.yaml
services:
  portal:
    image: ghcr.io/gaasre/server-portal:latest
    restart: unless-stopped
    ports:
      - "8080:8080"
    volumes:
      - ./data:/data
    environment:
      LOCAL_URL: "http://nas.local:8080"
```

Next to it, make a `data` folder owned by user 1000 (`mkdir data && sudo chown 1000:1000 data`), run `docker compose up -d`, open `http://nas.local:8080` and create the admin account on the setup screen.

[docs/install.md](docs/install.md) has the rest: TrueNAS SCALE, reaching the portal from anywhere through Cloudflare Tunnel, updating, backups and troubleshooting.

| Setting       | Default | Meaning                                                                  |
| ------------- | ------- | ------------------------------------------------------------------------ |
| `PUBLIC_URL`  | empty   | The portal's public HTTPS address, such as `https://portal.example.com` |
| `LOCAL_URL`   | empty   | The portal's home address, such as `http://nas.local:8080`              |
| `TRUST_PROXY` | empty   | `cloudflare` behind Cloudflare Tunnel, to read visitors' addresses      |
| `LOG_LEVEL`   | `info`  | How much the server logs: `debug`, `info`, `warn` or `error`            |
| `PORT`        | `8080`  | The port inside the container                                            |
| `DATA_DIR`    | `/data` | Where the data folder is mounted                                         |

Updating is a pull and a restart: `docker compose pull && docker compose up -d`. The database is upgraded on start, after a copy of it is kept beside it.

## Development

You need [Bun](https://bun.sh) 1.4.

```sh
bun install
bun run hooks      # once: the pre-commit secret scan (needs gitleaks)
bun run dev        # server on :8080, web app on :5173
bun run check && bun run typecheck && bun run test
bun run e2e        # end-to-end flows against a fresh portal on :8080, such as the image
```

How it is built is in [docs/architecture.md](docs/architecture.md), what v1 does in [docs/product.md](docs/product.md) and how it looks in [docs/design.md](docs/design.md). [CONTRIBUTING.md](CONTRIBUTING.md) says how to send a change.

## License

[MIT](LICENSE). Geist is under the SIL Open Font License; Dashboard Icons are under Apache 2.0.

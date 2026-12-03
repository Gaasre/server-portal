# Installing Server Portal

Server Portal ships as one Docker image, `ghcr.io/gaasre/server-portal`, built for amd64 and arm64. It runs one process and keeps everything in one data folder.

- [Two addresses](#two-addresses): what `LOCAL_URL` and `PUBLIC_URL` are for
- [Any Docker host](#any-docker-host), with Docker Compose
- [TrueNAS SCALE](#truenas-scale), with "Install via YAML"
- [Reaching it from anywhere](#reaching-it-from-anywhere-with-cloudflare-tunnel), with Cloudflare Tunnel
- [Updating](#updating), [backing up](#backing-up-and-moving), [settings](#settings) and [troubleshooting](#troubleshooting)

The examples use `nas.local` for the server's home address and `portal.example.com` for its public one. Put your own in their place.

## Two addresses

You tell the portal the addresses people use to reach it:

- `LOCAL_URL` is the address you type at home: the server's name or IP address and the port you publish, such as `http://nas.local:8080`.
- `PUBLIC_URL` is the HTTPS address you use away from home, such as `https://portal.example.com`. Leave it empty until you set up a tunnel.

Once either is set, the portal answers only on those addresses and on `localhost`, so another website cannot use it through your browser. Use them exactly as written, port included: if `LOCAL_URL` names `nas.local` and you open the portal at `http://192.168.1.20:8080`, the page opens but cannot reach the server, which answers "Misdirected request" (HTTP 421). If both are empty, any address works.

Browsers keep a session per address, so you sign in once at home and once away.

## Any Docker host

You need Docker with the Compose plugin, and a free port. These steps use 8080.

1. Make a folder for the portal and its data. The container runs as user 1000, so the data folder must be writable by that user.

   ```sh
   mkdir -p server-portal/data
   sudo chown 1000:1000 server-portal/data
   cd server-portal
   ```

2. Save this as `compose.yaml`:

   ```yaml
   services:
     portal:
       image: ghcr.io/gaasre/server-portal:latest
       container_name: server-portal
       restart: unless-stopped
       ports:
         - "8080:8080"
       volumes:
         - ./data:/data
       environment:
         LOCAL_URL: "http://nas.local:8080"
   ```

   If port 8080 is taken, change the first number, such as `"8090:8080"`, and the port in `LOCAL_URL` with it.

3. Start it, and wait until its status says `healthy`:

   ```sh
   docker compose up -d
   docker compose ps
   ```

4. Open `http://nas.local:8080`. A fresh install opens on the setup screen, where you create the admin account. Add the rest of the household from the account menu.

Without Compose, the same in one command:

```sh
docker run -d --name server-portal --restart unless-stopped \
  -p 8080:8080 -v "$PWD/data:/data" \
  -e LOCAL_URL=http://nas.local:8080 \
  ghcr.io/gaasre/server-portal:latest
```

Each release is published under three tags:

| Tag      | Follows                   |
| -------- | ------------------------- |
| `latest` | Every release             |
| `0.1`    | Fixes to 0.1 only         |
| `0.1.0`  | That one release, forever |

## TrueNAS SCALE

These steps are for TrueNAS SCALE 24.10 or later, where apps run on Docker. They use a pool named `tank`; use yours.

1. **Make a dataset for the data.** In Datasets, select the dataset you keep app data in, such as `tank/apps`, and click Add Dataset. Name it `server-portal` and set Dataset Preset to Apps. That preset gives TrueNAS's apps group (568) permission to write to it.

2. **Install the app.** Go to Apps, then Discover Apps, open the ⋮ menu and pick Install via YAML. Name the app `server-portal`, paste this into Custom Config and click Save:

   ```yaml
   services:
     portal:
       image: ghcr.io/gaasre/server-portal:0.3.0
       restart: unless-stopped
       # Run as TrueNAS's apps user, which the Apps preset lets write to the dataset.
       user: "568:568"
       ports:
         - "8080:8080"
       volumes:
         - /mnt/tank/apps/server-portal:/data
       environment:
         LOCAL_URL: "http://nas.local:8080"
   ```

   If another app already uses port 8080, change the first number and the port in `LOCAL_URL` with it.

3. **Open it.** When Apps, then Installed, shows `server-portal` as running, open `http://nas.local:8080` and create the admin account on the setup screen.

The image is pinned to a version here, so an update is a deliberate change to that line (see [Updating](#updating)).

## Reaching it from anywhere with Cloudflare Tunnel

A Cloudflare Tunnel publishes the portal on an HTTPS address without opening a port on your router. The server makes an outgoing connection to Cloudflare, and Cloudflare handles the certificate. You need a domain whose DNS is on Cloudflare; the free plan is enough.

1. **Create the tunnel.** In the Cloudflare dashboard, go to Networking, then Tunnels, and create a tunnel named `server-portal`. When it shows the install command for Docker, copy the long token after `--token`. Treat it like a password: anyone with it can run your tunnel.

2. **Run cloudflared beside the portal.** Add a second service to the same `compose.yaml` (or the same TrueNAS YAML), and set the portal's public address:

   ```yaml
   services:
     portal:
       # ...as before, plus two settings:
       environment:
         LOCAL_URL: "http://nas.local:8080"
         PUBLIC_URL: "https://portal.example.com"
         TRUST_PROXY: "cloudflare"

     tunnel:
       image: cloudflare/cloudflared:latest
       restart: unless-stopped
       command: tunnel --no-autoupdate run
       environment:
         TUNNEL_TOKEN: ${TUNNEL_TOKEN}
       depends_on:
         - portal
   ```

   With Compose, put the token in a file named `.env` next to `compose.yaml`, as `TUNNEL_TOKEN=<your token>`, and keep that file out of any Git repository. On TrueNAS, paste the token in place of `${TUNNEL_TOKEN}`.

   Then apply it with `docker compose up -d`, or with Edit and Save on TrueNAS.

3. **Route the address to the portal.** Back on the tunnel's page, add a route for a published application: subdomain `portal`, domain `example.com`, and service URL `http://portal:8080`. `portal` is the service's name in the YAML, which cloudflared reaches over the app's own Docker network.

4. **Sign in.** Open `https://portal.example.com` and sign in.

Requests that arrive on `PUBLIC_URL` count as HTTPS, so session cookies are marked secure. `TRUST_PROXY=cloudflare` makes the portal take each visitor's address from Cloudflare's headers, so the limit of ten sign-in attempts a minute counts each visitor rather than the tunnel as a whole. Anyone who reaches port 8080 directly could send those headers too, so never forward that port on your router: the tunnel is the only way in from outside.

The same tunnel can publish your other apps. Add a route for each, and put its address in the tile's internet link.

### Another reverse proxy

Caddy, Traefik, nginx or any other HTTPS reverse proxy works too, as long as it passes the browser's `Host` header on to the portal. Caddy and Traefik do by default; nginx needs `proxy_set_header Host $host;`. Set `PUBLIC_URL` to the proxy's address and leave `TRUST_PROXY` empty. The portal then sees every visitor as coming from the proxy, so the sign-in limit counts them together.

## Updating

Updating is a pull and a restart. On start, the portal upgrades its database by itself, after keeping a copy of it in the data folder as `portal.db.bak-<version>`, named after the version that did the upgrade.

- **Compose:** `docker compose pull && docker compose up -d`
- **TrueNAS:** in Apps, then Installed, select `server-portal`, click Edit, change the version in the `image` line, such as `0.1.0` to `0.1.1`, and click Save.

To go back to the version you had, stop the portal, replace `portal.db` with that copy, delete `portal.db-wal` and `portal.db-shm` if they exist, set the image back to the old version and start it again.

## Backing up and moving

Everything lives in the data folder:

| File                      | Holds                                                    |
| ------------------------- | -------------------------------------------------------- |
| `portal.db`               | Accounts, sessions and the board, with `-wal` and `-shm` |
| `secret.key`              | The key that signs sessions, made on first start         |
| `icons/`                  | Every icon on the board, and a cached catalog index      |
| `portal.db.bak-<version>` | Copies kept before each database upgrade                 |

The database holds any API keys unencrypted, so keep backups somewhere only you can read.

- **Compose:** stop the portal, copy the folder, start it again.

  ```sh
  docker compose stop portal
  sudo tar czf server-portal-backup.tgz data
  docker compose start portal
  ```

- **TrueNAS:** add a periodic snapshot task for the `server-portal` dataset in Data Protection. A snapshot is taken in one instant, so it is a safe copy even while the portal runs. Replicate it to another machine if you want a copy off the server.

To restore, or to move to another server, put the folder back while the portal is stopped, owned by the same user, then start it. Keep `secret.key` with the database, since it signs the sessions stored there.

## Settings

All settings are environment variables, and all are optional.

| Setting       | Default | Meaning                                                                                      |
| ------------- | ------- | -------------------------------------------------------------------------------------------- |
| `LOCAL_URL`   | empty   | The portal's home address, such as `http://nas.local:8080`                                   |
| `PUBLIC_URL`  | empty   | The portal's public HTTPS address, such as `https://portal.example.com`                      |
| `TRUST_PROXY` | empty   | `cloudflare` to take visitors' addresses from Cloudflare's headers, behind Cloudflare Tunnel |
| `LOG_LEVEL`   | `info`  | How much the server logs: `debug`, `info`, `warn` or `error`                                 |
| `PORT`        | `8080`  | The port inside the container. Change the published port in `ports` instead.                 |
| `DATA_DIR`    | `/data` | Where the data folder is mounted inside the container                                        |

If a setting is not valid, the portal stops at start and its log names the setting.

## Troubleshooting

Start with the log: `docker compose logs portal`, or on TrueNAS the logs of the app's container on its page under Apps, then Installed. Set `LOG_LEVEL=debug` for more.

**The container keeps restarting and the log mentions `/data`.** The data folder is not writable by the container's user: 1000 with Compose, 568 with the TrueNAS steps above. Fix the folder's owner, or on TrueNAS check that the dataset uses the Apps preset.

**The page opens but nothing works, or the server answers "Misdirected request".** You opened the portal at an address other than `LOCAL_URL` or `PUBLIC_URL`. Use that exact address, port included, or change the setting to the address you use.

**Signing in works at home but not from outside.** Check that `PUBLIC_URL` is exactly the address in your browser, with `https://`. Behind a proxy other than Cloudflare, check that it passes the `Host` header on.

**A status dot is red, yet the app opens fine.** The status check runs inside the container, which usually cannot resolve names ending in `.local`, because those come from mDNS on your network rather than from DNS. Use the server's IP address in that tile's home link, or tell the container the name by adding this to the portal's service:

```yaml
    extra_hosts:
      - "nas.local:host-gateway"
```

`host-gateway` stands for the Docker host itself, so this works for apps on the same server.

**Checking that it runs.** `http://nas.local:8080/healthz` answers `ok` when the portal is up, and Docker shows the container as `healthy`.

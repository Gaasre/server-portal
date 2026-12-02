# Product scope (v1)

Server Portal is a small, self-hosted start page where one household sees every app on its home server and opens any of them, at home or away, in one tap.

**The problem.** A home server collects apps fast: Jellyfin, Overseerr, Sonarr, the NAS itself. Each has a home address (an IP and a port) and often a separate internet address through a tunnel. Nobody remembers them all, and bookmarks drift apart across devices. Existing dashboards bring YAML files, dozens of integrations and settings a household never needs.

**Goals.** Every app is one tap away through its home link or its internet link. The board looks good and is as easy to rearrange as a phone's home screen. It is light enough to forget it is running. It is built from widgets, so app-specific widgets can come later without rework. The codebase is clean and documented enough to learn from.

Server Portal is open source (MIT) and follows the same stack and repository rules as [Document Vault](https://github.com/Gaasre/document-vault).

## Who uses it

One server is one household, and everyone in it sees the same board.

| Role   | Who                                                              | What they can do                                                                                                                                                                           |
| ------ | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Member | Someone the admin added                                          | Sign in, see the board, search it, open apps, and change their own password                                                                                                                |
| Admin  | The first person, created on the setup screen of a fresh install | Everything a member can do, plus editing the board and managing members: adding them, stopping or allowing their sign-in, setting new passwords and removing them. There is exactly one admin. |

Members sign in with an email and a password the admin gives them. There is no public sign-up and no email sending. Sessions last 30 days, so phones rarely ask again. Signing in is always required, at home too, because behind a tunnel the server cannot reliably tell a home visitor from an internet one.

## What v1 does

- A setup screen on a fresh install creates the admin, who then adds members.
- One board of app tiles. Each tile offers the app's home link and internet link, shows whether the app is up, and has an icon.
- The admin edits the board the way you rearrange a phone's home screen.
- Quick-launch search: start typing to filter tiles and open one from the keyboard.
- Works in desktop and phone browsers, at home over the local address and from anywhere through a public HTTPS address, such as a Cloudflare Tunnel subdomain.
- Installs as one Docker image with one data folder, on TrueNAS SCALE or any Docker host. Updates by pulling a newer image, with the database upgraded automatically.

## The board and app tiles

There is one board: a responsive grid of widgets, and in v1 every widget is an app tile. Each widget has one of four sizes: small (1×1), wide (2×1), tall (1×2) or large (2×2). Phones show the same widgets in the same order, reflowed into fewer columns. There is no separate mobile layout and no pages, tabs or sections.

| Field         | Required                      | Notes                                                                                                                                        |
| ------------- | ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Name          | Yes                           | Shown on the tile and matched by search                                                                                                      |
| Home link     | At least one of the two links | The app's address on the home network, such as `http://nas.local:8096`                                                                       |
| Internet link | At least one of the two links | The app's public address, such as `https://jellyfin.example.com`                                                                             |
| Description   | No                            | One short line, also matched by search                                                                                                       |
| Icon          | Picked for you                | Matched from the catalog as you type the name. Can be changed to another catalog icon or an uploaded image. A tile with no icon shows its first letter. |
| Status check  | On by default                 | Can be turned off for each tile                                                                                                              |

**Both links, your choice.** Every tile offers both of its links, and the visitor picks one each time. The portal never guesses whether you are at home. An app with only one link opens it from anywhere on the tile. Links open in a new tab, so the portal stays open.

**Status dot.** Every 60 seconds the server checks the home link, or the internet link when there is no home link, and waits up to 5 seconds. Any reply below a 500 error counts as up, including login pages and "forbidden", because many apps answer that way to a visitor who is not signed in. Self-signed certificates are accepted, since home apps often use them. The tile shows a green or red dot. There is no history and there are no alerts.

**Icons.** Icons come from the open-source [Dashboard Icons](https://github.com/homarr-labs/dashboard-icons) catalog (Apache 2.0), which already covers Jellyfin, Overseerr, Sonarr and thousands of other self-hosted apps. A picked icon is downloaded once into the data folder, so the board never loads icons from the internet. You can upload your own image instead.

## Editing the board

Only the admin edits, and it should feel like rearranging apps on a phone's home screen: obvious without instructions.

- An Edit button, or a long press on a phone, starts edit mode. Done ends it.
- Drag a tile to move it, and the others slide out of its way.
- Drag a tile's corner to resize it, and it snaps to the nearest of the four sizes.
- Click a tile to change its details.
- The + tile at the end of the board adds an app. It opens one short form: name, home link, internet link and an optional description. The new tile lands at the end of the board at the small size.
- Every change saves by itself. There is no Save button.
- Deleting a tile asks for no confirmation. Undo shows for a few seconds instead.

## Quick launch

Start typing anywhere on the board, or press /, to filter the tiles by name and description. Enter opens the first match's home link and Shift+Enter opens its internet link. A hint under the search box says so. Phones get a search field, and you tap the link you want on a filtered tile.

## Widgets

v1 ships one kind of widget, the app tile, but the board treats it like any other widget. App-specific widgets, such as Overseerr's latest requests, can then slot in later without reworking the board.

- Widgets are built into the app and contributed by pull request. Each one is a self-contained module with its own settings form, its own server-side data fetching and its own display.
- Nobody installs third-party plugins at runtime.
- Every call to an app's API goes through the server, so API keys never reach the browser.
- API keys are stored in the database in the data folder. After you save a key, it is never sent back to the browser: the field shows that a key is saved, and you can replace it but not read it.
- Keys are not encrypted on disk. Protecting the data folder is the host's job, the same call Document Vault made.

## Lightweight and easy to install

Server Portal ships as one Docker image that runs one process with one data folder, and it runs on TrueNAS SCALE or any other Docker host. The data folder holds the database and the downloaded icons, so backing it up means copying that folder. These are goals to build toward, not checks in CI, the same as Document Vault.

| Goal                                 | Target                                                                                                       |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| Docker image size                    | Under 150 MB                                                                                                 |
| Memory at idle                       | Under 80 MB                                                                                                  |
| Board load time on the home network  | Under 1 second                                                                                               |
| Outside calls                        | Only status checks on internet links and downloading a picked icon. Fonts and assets are served from the image. |

## Out of scope for v1

v1 is only what this document describes. Each item below was considered and left out on purpose, and adding one back needs a decision, not a drive-by pull request.

- Choosing the home or internet link automatically
- More than one board, and pages, tabs or sections
- A separate board for each person
- YAML or other config files
- Discovering apps automatically from TrueNAS or Docker
- Third-party plugins
- App-specific widgets (see After v1)
- Single sign-on, such as OIDC with Authelia or Authentik
- Alerts, notifications and uptime history
- Wallpapers and custom CSS
- PWA and native mobile apps
- Interface translations
- Export and import (the data folder is the backup)
- More than one household on one server

## After v1

Each app gets its own widgets, planned one app at a time with its own design before anything is built. Nothing after v1 is committed yet.

## Left to the design pass

The design pass comes before the UI is built. It shows 2 or 3 directions with a prototype and design tokens, and the maintainer picks one. It decides:

- How a tile shows its two links
- What a tile shows at each of the four sizes
- Light and dark themes
- Where search sits on phones
- The look and feel of edit mode

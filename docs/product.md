# Product scope

Server Portal is a small, self-hosted start page where one household sees every app on its home server and opens any of them, at home or away, in one tap.

**The problem.** A home server collects apps fast: Jellyfin, Overseerr, Sonarr, the NAS itself. Each has a home address (an IP and a port) and often a separate internet address through a tunnel. Nobody remembers them all, and bookmarks drift apart across devices. Existing dashboards bring YAML files, dozens of integrations and settings a household never needs.

**Goals.** Every app is one tap away through its home link or its internet link. The board looks good and is as easy to rearrange as a phone's home screen. It is light enough to forget it is running. It is built from widgets, so app-specific widgets can come later without rework. The codebase is clean and documented enough to learn from.

Server Portal is open source under the MIT license.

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

Start typing anywhere on the board, or press /, to filter the tiles by name and description. Enter opens the first match's home link and Shift+Enter opens its internet link, and the first match shows which one Enter will open. Phones get a search field, and you tap the link you want on a filtered tile.

## Widgets

v1 ships one kind of widget, the app tile, but the board treats it like any other widget, so app-specific data can slot in later without reworking the board. [Connected tiles](#connected-tiles) are the first to use this.

- Widgets are built into the app and contributed by pull request. Each one is a self-contained module with its own settings form, its own server-side data fetching and its own display.
- Nobody installs third-party plugins at runtime.
- Every call to an app's API goes through the server, so API keys never reach the browser.
- API keys are stored in the database in the data folder. After you save a key, it is never sent back to the browser: the field shows that a key is saved, and you can replace it but not read it.
- Keys are not encrypted on disk. Protecting the data folder is the host's job.

## Connected tiles

Connected tiles turn an app tile into a glance at the app. The admin connects a tile once with the app's API key, and the space inside it fills with what matters now: tonight's episodes, pending requests, who is watching. A glance at the board then answers "what's new, and does anything need me?" without opening an app, and the portal still does no work while nobody is looking.

Seven apps can be connected: Sonarr, Radarr, Overseerr (and Jellyseerr and Seerr, which share its API), Bazarr, Jellyfin, Immich and TrueNAS SCALE 24.04 or later. So can a documents app that answers the one stats call in [Documents](#documents). Every other app stays a plain tile.

### Connecting a tile

- Only the admin connects a tile, in its settings. A tile that is never connected stays as it is.
- The app type is preselected from the tile's name, and the admin can change it or pick None.
- The admin pastes the API key and, for an app with more than one view, picks the view.
- Saving checks the key against the app and says what it found, such as "Sonarr 4.0, 132 series". A key that fails is not saved, and the form says why: the key was refused, the app did not answer, or the address is not that app.
- The key follows the rule in [Widgets](#widgets): it is stored in the data folder and never sent back to the browser.
- The portal calls the app on the tile's home link, because it runs on the same server and that path skips the tunnel. An optional API address covers an app whose API lives somewhere else. Plain http is fine for an app on the same server, because a call to the server's own address never leaves the machine.
- TrueNAS is only ever called over https. Its key can do anything on the server, and from 25.04 on TrueNAS revokes a key that arrives over plain http. A self-signed certificate is fine, and a tile that links to TrueNAS over http with no port is called at the same address over https.
- Next to the key field, the form says which key to create with the least access the view needs, such as a read-only admin user's key on TrueNAS 25.04 and later.

### What each app shows

Each connected tile shows one view, and its size decides how much of that view fits. The first view listed for an app is its default. Every size keeps the tile's icon, name, status dot and link pill; the view fills the space inside.

| App       | View                      | Small                          | Wide                                                     | Tall                                                                               | Large                                                                                   |
| --------- | ------------------------- | ------------------------------ | -------------------------------------------------------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Sonarr    | Coming up                 | Badge: episodes airing today   | The next episode and when it airs, then "+4 this week"   | The next 5 episodes                                                                | The next 7 days by day, with posters, ticked once downloaded                            |
| Sonarr    | Queue                     | Badge: downloads running       | The first download with its progress, then "+2 more"     | Up to 4 downloads with progress and time left                                      | Up to 6, with posters, quality and time left                                            |
| Sonarr    | Missing                   | Badge: missing episodes        | The count and the latest missing episode                 | The latest 5 missing                                                               | The latest missing, with posters and air dates                                          |
| Radarr    | Coming up, Queue, Missing | As Sonarr, for movies          | As Sonarr                                                | As Sonarr                                                                          | As Sonarr; Coming up says whether a date is in cinemas, digital or on disc              |
| Overseerr | Requests                  | Badge: pending requests        | Counts of pending, processing and available requests     | The latest 4 requests: title, who asked, status. Approve and Decline for the admin | The latest requests with posters, pending first, with Approve and Decline for the admin |
| Bazarr    | Missing subtitles         | Badge: items missing subtitles | Counts of episodes and movies missing subtitles          | The latest 5 wanted, with their missing languages                                  | Episodes and movies side by side, with their missing languages                          |
| Jellyfin  | Now playing               | Badge: streams playing         | One stream: who, what and progress, then "+1 more"       | Up to 3 streams                                                                    | Streams with poster, who, device and progress                                           |
| Jellyfin  | Recently added            | No badge                       | The latest item                                          | The latest 5                                                                       | A poster wall of the latest items                                                       |
| Immich    | Library                   | No badge                       | Photos, videos and space used                            | The same, with space used as one dial                                              | The same, or an "On this day" photo when it is turned on                                |
| TrueNAS   | Server                    | Badge: active alerts           | CPU, memory and temperature, each as a live dial         | Adds each pool's space and health                                                  | Adds a live line under each reading, the alerts, app updates waiting and uptime         |
| Documents | Library                   | Badge: documents added today   | Documents, space stored and documents being processed    | The last 7 days as a bar a day, then the newest 5                                  | The same three, then tags, types and people, the 7 days and the newest                  |

A badge shows only when its count is above zero. When nobody is watching, Jellyfin's Now playing shows recently added instead, so the tile is never blank. Rows inside a view are not links: the pill opens the app. A count is drawn as a small dial with its own icon, never left as bare text: [design.md](design.md#connected-tiles) says how.

### Documents

A documents app joins through one call it serves for dashboards: `GET /api/stats`, with its API key as a bearer token. The answer is JSON:

| Field                     | Meaning                                                    |
| ------------------------- | ---------------------------------------------------------- |
| `documents`               | How many documents there are                               |
| `storageBytes`            | The size of the originals, in bytes                        |
| `processing`              | Documents whose previews or text are still being made      |
| `addedLast7Days`          | `date` and `count` for each of the last 7 days, today last |
| `recent`                  | The 5 newest, each with `title` and `addedAt`              |
| `tags`, `types`, `people` | How many of each there are                                 |

The key should read these numbers and nothing else. Any app that answers this call can be connected as Documents.

### Coming up

Coming up is a week of Sonarr episodes and Radarr movies in one calendar, and the one addition that is not an app tile. It reads from the Sonarr and Radarr tiles already connected on the board, so it needs no key of its own, and it has no links. The admin adds it from the + tile, next to adding an app. Small shows today's count. Every larger size draws the week as a strip of seven days with a mark for each release: Wide adds the next 2 items, Tall the next 7 days as a list, and Large the next 7 days with posters.

### Actions and who sees what

- Everyone signed in sees the same data, including who requested a title and who is watching what. It is one household.
- Approve and Decline on Overseerr's pending requests are the only actions, and only the admin sees them. There is no Undo, because an approved request goes straight on to Sonarr or Radarr.
- Immich's "On this day" stays off until the admin turns it on, because it shows the key owner's own photos to the whole household.

### Refresh and cost

The portal does the least work that keeps a glance true.

- **Only while someone looks.** With no board open, the portal calls no app beyond the status checks. A board in a hidden tab or on a locked phone stops within seconds and catches up when it comes back.
- **Once for everyone.** Each view is fetched once per interval and shared by every open board.
- **Only what the size shows.** A Small tile asks only for its badge's count.
- **Sent, not asked for.** Each open board holds one quiet connection and receives only the tiles whose data changed. The browser never polls.
- **One call, not two.** A connected tile's data call also proves the app answers, so its status dot needs no separate check while data flows.
- **Backs off.** An app that stops answering is asked again after 1, 2 and 5 minutes, then every 10.

| Data                                       | While something happens                                                   | Otherwise                      |
| ------------------------------------------ | ------------------------------------------------------------------------- | ------------------------------ |
| Download queues                            | Every 10 s while a download runs                                          | Every 5 min                    |
| Now playing                                | Every 10 s while someone watches                                          | Every 60 s                     |
| TrueNAS CPU, memory and temperature        | TrueNAS sends them as they change; the board shows them at most every 5 s | Nothing while no board is open |
| Requests, missing items, subtitles, alerts | Every 2 min                                                               | Every 2 min                    |
| Documents                                  | Every 10 s while a document is being processed                            | Every 2 min                    |
| Calendars, recently added, library numbers | Every 15 min                                                              | Every 15 min                   |

A board that opens on data older than its interval gets it refreshed at once.

### When something goes wrong

A tile never turns into an error page. It keeps its links and its dot, and its view says what is wrong in one calm line.

| What happened                                       | Everyone sees                                             | The admin also sees                                        |
| --------------------------------------------------- | --------------------------------------------------------- | ---------------------------------------------------------- |
| The app does not answer                             | The last data, dimmed, with its age, such as "12 min ago" | Nothing more: the red dot already says it                  |
| The key stopped working                             | The last data, dimmed, with its age                       | "Sonarr refused the key" and a way to the tile's settings  |
| The app answers in a shape the portal does not know | The last data, dimmed, with its age                       | "Sonarr answered in a way this version doesn't understand" |
| Nothing fetched yet, such as after a restart        | A quiet placeholder for a moment                          | Nothing more                                               |

The status dot keeps its meaning: it says whether the app answers, not whether the key works.

### Posters and photos

Tall and Large views show small posters, and Immich's "On this day" shows one photo. The portal fetches each image once, at the smallest size the app offers, keeps it in the data folder and serves it to the board itself, so the browser only ever talks to the portal and no key appears in an image address. The image cache is capped at 100 MB and rebuilds as needed, so a backup can leave it out. Overseerr's posters come from TMDB.

### Delivery

Reusable clients come first, then the wiring, one app at a time. Each wired app ships in its own release.

1. The plumbing: a typed client for each of the seven apps, then keys, the connect step, the live connection and the image cache. Nothing new shows on the board yet.
2. A design pass extends the board's look to every view at every size, in light and dark. Its result is in [design.md](design.md#connected-tiles).
3. Sonarr and Radarr, then Overseerr, Jellyfin, TrueNAS, Immich and Bazarr, then Coming up.

## Lightweight and easy to install

Server Portal ships as one Docker image that runs one process with one data folder, and it runs on TrueNAS SCALE or any other Docker host. The data folder holds the database and the downloaded icons, so backing it up means copying that folder. These are goals to build toward, not checks in CI.

| Goal                                 | Target                                                                                                       |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| Docker image size                    | Under 150 MB                                                                                                 |
| Memory at idle                       | Under 80 MB                                                                                                  |
| Board load time on the home network  | Under 1 second                                                                                               |
| Outside calls                        | Only status checks on internet links, the icon catalog while the admin picks an icon, and TMDB for a connected Overseerr tile's posters. Fonts and assets are served from the image. |

## Out of scope

Server Portal is only what this document describes. Each item below was considered and left out on purpose, and adding one back needs a decision, not a drive-by pull request.

- Choosing the home or internet link automatically
- More than one board, and pages, tabs or sections
- A separate board for each person
- YAML or other config files
- Discovering apps automatically from TrueNAS or Docker
- Third-party plugins
- Connected tiles for apps beyond the ones above, and a custom tile that reads any JSON API
- Actions on apps other than approving or declining Overseerr requests
- Rows that open their item inside the app
- Webhooks from apps into the portal
- Single sign-on, such as OIDC with Authelia or Authentik
- Alerts and notifications sent by the portal, and uptime history
- Wallpapers and custom CSS
- PWA and native mobile apps
- Interface translations
- Export and import (the data folder is the backup)
- More than one household on one server

## After connected tiles

A new app, or a new kind of action, starts with a decision recorded here.

- **Documents** (December 2026): a tile for a documents app, read through the one stats call described in [Documents](#documents). It is one fixed call and shape, so it is not the custom JSON tile left out above.

## Left to the design pass

The design pass comes before the UI is built. It shows 2 or 3 directions with a prototype and design tokens, and the maintainer picks one. It decides:

- How a tile shows its two links
- What a tile shows at each of the four sizes
- Light and dark themes
- Where search sits on phones
- The look and feel of edit mode

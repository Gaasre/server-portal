# Design

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="design/logo/mark-animated-on-dark.svg">
  <img src="design/logo/mark-animated.svg" width="48" height="48" alt="">
</picture>

Server Portal's look is called Pebble: soft glass tiles on a plain stone-coloured page, each with a faint tint of its own app icon. The brief was three words: simple, calm, sophisticated. This page records what the design decides and why, so new screens and later widgets match the board. The values are in [tokens.css](../packages/ui/src/tokens.css). The product scope is in [product.md](product.md) and the build in [architecture.md](architecture.md).

![The board in the dark theme](design/board-dark.webp)

## What it decides

| Part     | Decision                                                                                                                                  | Why                                                                                               |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Page     | One flat colour. No gradient, picture or texture.                                                                                         | Twenty app logos are colour enough; the page stays out of their way                               |
| Tiles    | Milky glass: a translucent fill, a lit top edge and a soft shadow                                                                         | Depth without borders                                                                             |
| Tint     | Each tile takes one faint colour from its own icon, strongest near the icon and gone by the far corner                                    | It is the only colour the design adds, so a tile is recognisable before its name is read          |
| Icons    | Every icon sits on the same small light plate, in both themes                                                                             | Catalog icons come in every shape and colour; the plate makes them one family, readable at night  |
| Links    | One pill at the foot of each tile: a house for the home link, a globe for the internet link, no line between them. The half under the pointer or finger lifts. | Both links stay one tap away, and it is always clear which one a tap opens     |
| Status   | A dot in the corner of the tile: green for up, a red ring for not answering, grey for not checked                                         | One glance covers the whole board, and the ring keeps "down" from depending on colour alone       |
| Header   | No bar. The name, a search pill and two buttons sit straight on the page, lined up with the board. Tiles blur and fade as they scroll under. | A bar would be the heaviest thing on a light page                                              |
| Controls | Flat soft fills with round ends. No outlines, dividers, carved edges or key hints. A choice inside a control is a small lifted thumb.     | One quiet control style everywhere                                                                |
| Numbers  | Never bare text. A count is a small dial: a line icon on a soft disc in the tile's tint, the number, and its word. A share of something fills the disc's edge. | Plain numbers on glass read as a spreadsheet; a dial reads at a glance and belongs to the tile |
| Blur     | Real blur only under the header, the phone search dock, dialogs, messages and a tile being dragged                                        | Tiles at rest need none, so scrolling stays smooth on an old phone                                |

## The board

The board is a grid of square cells with a 14px gap, never wider than 1480px. Its own width sets the columns: 2 under 520px, 4 up to 899px, 6 up to 1299px, and 8 above.

| Size  | Cells | Shows                                                               |
| ----- | ----- | ------------------------------------------------------------------- |
| Small | 1 × 1 | Icon, name, and the link pill with icons only                       |
| Wide  | 2 × 1 | Adds the description and spells the two links out                   |
| Tall  | 1 × 2 | Adds the description                                                |
| Large | 2 × 2 | Adds both addresses and says the status in words                    |

A tile with only one link gives that link the whole pill, with its label.

**The tint.** When an icon is picked, the browser reads it once. It skips transparent and grey pixels, finds the dominant hue of what is left, and stores that with the tile as one colour at a fixed lightness: `oklch(0.74 C H)`, with the chroma kept between 0.08 and 0.15. The tile draws it as a radial gradient from its top-left corner at `--aura` opacity. An icon with no real colour gets no tint.

## Connected tiles

A tile connected to its app keeps its icon, name, status dot and link pill, and fills the room between them with one view. The view's name takes the place of the description. What each app shows is in [product.md](product.md#connected-tiles); this section says how it looks.

![Connected tiles on the board, in the dark theme](design/connected-board-dark.webp)

| Size  | A connected tile                                                                                                              |
| ----- | ----------------------------------------------------------------------------------------------------------------------------- |
| Small | The plain tile, plus a badge beside the dot: a small icon that says what the number counts, then the number. Only above zero. |
| Wide  | One thing between the header and the pill: one row, or two or three stats side by side                                        |
| Tall  | Up to five two-line rows without posters, or stats one to a line                                                              |
| Large | The Wide header and the short pill, then rows with posters, or one large dial. The addresses give way to the data.            |

New colour comes only from posters and from the tile's own tint, which the bars, discs, dials, live lines and icons take. A tile with no tint draws them in the muted text colour.

**Rows.** A row is a title and one quiet line, with a small poster where the size allows. Rows are not links, and a row that does not fit whole is left out. Lists are always rows, except Jellyfin's recently added, which is a wall of posters on Large. A state is shaped as well as coloured: a ring waits, a dot is done, a tick is downloaded. Approve and Decline are two soft round-ended buttons on a pending row, shown to the admin only.

**Stats.** A number is drawn as a small instrument made from what the tile already has: the icon plate, the name and the line under it.

![Stats at every size, in the dark theme](design/connected-stats-dark.webp)

- A stat is a line icon on a 34px soft disc, the number, and its word under it. The disc is the tile's tint at 15% over the control fill.
- The number is set like a tile's name: 15px, weight 600, tabular figures. Its unit (GB, %, °C) is 12px and quieter. The word is set like the line under a name: 12px, muted, capital first.
- A share of something (space used, CPU, memory, temperature, a pool) fills the edge of its disc clockwise from the top. Temperature runs from 20 to 90 °C.
- Where one share leads and there is room, it becomes one dial with the figure inside it: Immich's space used, 98px across on Tall and 156px on Large, with the two counts beside it set at 22px.
- TrueNAS on Large keeps its three readings as discs, adds a live line under each that ends in a dot at the newest point, and draws each pool as a 54px dial with its percentage inside. A live line fits its own range, at least 30% of the scale, so a steady reading stays calm. Unhealthy pools come first and the most serious alerts lead; a pool, figure or alert that does not fit whole is left out, like a row. A server with no temperature sensor, such as a virtual machine, shows no Temp.
- The icons are drawn on a 24 grid with a 1.8 stroke and round ends, like the house and the globe: hourglass, turning arrows, tick, television, film, picture, play, drive, chip, memory, thermometer, page, tag, kinds and person. The badge icons are the same family on a 12 grid.
- A count at the end of a row, such as "+6 this week", stays text, because it sits beside a title.

**Documents.** The last seven days are a strip like Coming up's, today last on a soft fill, with one bar a day in the tile's tint. The busiest day reaches the top, and a day with nothing added keeps a faint dot. Wide shows documents, space stored and processing as stats; Tall shows the strip, then the newest documents as rows; Large shows those three stats and tags, types and people under them, then the strip and the rows that fit.

**Coming up.** The week is a strip of seven days with today on a soft fill, and under each day one mark per release: a ring while it is still to come, a dot once it is downloaded. Under the strip, Wide lists what is next as a timetable (when, title, then the episode or the kind of release), Tall lists the days, and Large adds posters. The tile has a calendar on its plate and no tint, dot or pill.

**When something is wrong.** A tile never turns into an error page.

| State                            | How it looks                                                                                                                                                                                 |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Old data                         | The last answer stays in the faintest text colour, which still keeps 4.5:1. Posters, bars, discs, dials and lines fade, icons stop moving, and a clock with the age follows the view's name. |
| A refused key, an unknown answer | One line with a ring where the data would be, for the admin only. On Small the ring takes the badge's place. A member sees a plain tile.                                                     |
| Loading                          | Soft shapes that breathe slowly, in the shape of what will come: lines for rows, discs for stats. No spinner.                                                                                |
| Nobody watching                  | Jellyfin's Now playing becomes Recently added and its badge goes                                                                                                                             |

**The form.** A tile's settings gain one group: the app, preselected from the tile's name; the API key, which turns into "Key saved" with Replace once a check passes; the check's result in one line; the view, when the app has more than one; and Immich's switch for "On this day". The + tile first asks whether to add an app or Coming up.

## Header and search

On a desktop the name is on the left, search in the middle, and the account button on the right, with Edit beside it for the admin. On a phone, search is a glass dock at the bottom, under the thumb. It glides to the top while you type, clear of the keyboard, and back down after.

Typing anywhere starts a search. Tiles that stop matching fade out where they stand and the rest close up. The first match gets a ring, and the half of its pill that Enter opens is lifted: the home link, or the internet link while Shift is held.

![The board on a phone, in the dark theme](design/phone.webp)

## Edit mode

Editing works like a phone's home screen. Tiles sway gently and each gets a minus badge and a corner grip: drag a tile to move it, pull the grip to resize it, tap it to change its settings. An Add tile sits at the end. The tile you hold lifts as a pane of glass, its place stays behind as an empty slot, and the others glide out of the way. Removing a tile shows an Undo message with a line that runs out as the time to undo does.

## Themes and type

Light is a warm stone, `#ECEEEA`. Dark is a soft green-black, `#131514`, with smoked glass and a weaker tint. The theme follows the device, and `data-theme` on `<html>` overrides it either way.

![The board in the dark theme](design/board-dark.webp)

All text is set in Geist (SIL Open Font License), served from the image like every other asset. Sizes run 12, 13, 14, 15, 22 and 30px in weights 400, 500 and 600. On a touch screen, text fields use 16px, the smallest size iOS types into without zooming the page. Addresses use tabular figures.

## Motion

| Rule           | What it means                                                                                                                              |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Nothing jumps  | Whatever appears, leaves or changes place does it over a few frames. Tiles glide to new places, and a tile that leaves fades where it stood. |
| Short and calm | Four lengths cover everything: 140 ms for a hover or a press, 240 ms for a control, 420 ms for tiles on the move, 640 ms for the page arriving. |
| One curve      | Things ease out and settle. Only what is picked up or popped in overshoots a little. Nothing bounces.                                      |
| Cheap to draw  | Things move with transform and opacity, which a phone can do without redrawing the page.                                                   |
| Off on request | With "reduce motion" set on the device, everything changes at once and nothing loops.                                                      |

What moves:

- **The page arrives.** The header drops in, tiles rise one after another, then the status dots come on in a row.
- **A tile.** Under the pointer it brightens and its icon lifts a little. In its pill, a thumb grows toward the half you point at and slides when you cross over; the door of the house redraws and the globe turns once.
- **Edit mode.** Edit turns into Done with a tick that draws itself, the search fades into a hint, and the minus badges pop in one after another.
- **Dialogs and messages.** A dialog rises and its fields follow one by one. On a phone it is a sheet on the bottom edge that scrolls inside when its fields need more room. A message that changes fades to the new one.
- **Status.** When an app changes state, a ring spreads once from its dot. A dot that is down repeats it slowly.
- **Connected tiles.** A ring draws itself up to its share when it appears and glides when the share changes. A live number that changes settles in from just below. When the page arrives, a tile's stats follow it in one after another. Rings are the one more place, after the drawn tick and the house's door, where a stroke is animated; each is under 160px across.
- **Icons that count.** Only an icon that shows something happening now loops, slowly: the badge icon on a Small tile, the hourglass and the turning arrows. Under the pointer, every stat icon on the card plays one small move of its own, one after another: the tick redraws, the aerial wags, the film advances a frame, the sun comes up, the play mark pops, the drive's lights and the memory's cells blink in turn, the chip's core pops and the mercury climbs. None of it plays in edit mode or on old data, and a touch screen has no hover, so there the icons move only on arrival and in their loops.
- **Theme.** Light and dark cross-fade.

## Logo

Two tiles and a status light, the two things the board is made of. Together they read as a P. The light is the only colour in the mark, and it is always the green of an app that answers.

The mark is drawn on a 24 grid with 3 clear on every side: tiles 8 wide with a corner of 2.5 and 2 apart, and a light 6 across, centred under the small tile. At 24px or a multiple, every edge lands on a pixel. Beside it the name is set in Geist 600, 10px from a 24px mark.

It moves in four ways. It assembles when the page arrives: the tall tile grows, the small one drops in, and the light comes on with one ring. At rest the light breathes, once every five seconds. Under the pointer the small tile and the light trade places, the tile passing in front. While the portal makes you wait, they keep trading places, slowly.

| File in [design/logo](design/logo)        | Use                                                                           |
| ----------------------------------------- | ----------------------------------------------------------------------------- |
| `mark.svg`, `mark-on-dark.svg`            | The mark for light and for dark backgrounds                                   |
| `mark-mono.svg`                           | One colour, taken from the text around it                                     |
| `mark-animated.svg`, `mark-animated-on-dark.svg` | The mark assembling, then breathing, for light and for dark backgrounds |
| `favicon.svg`                             | Browser tab icon: a tighter drawing made for 16px, which follows the browser theme |
| `favicon.ico`                             | The same for browsers that cannot use an SVG icon                             |
| `icon-192.png`, `icon-512.png`            | App icon for a home screen or a dock, dark in both themes                     |
| `icon-maskable-512.png`                   | App icon with more room around the mark, for phones that trim icons to a shape |
| `apple-touch-icon.png`                    | Home screen icon on iPhone and iPad                                           |

## Accessibility

- Text keeps a contrast of at least 4.5:1 on the surfaces it is used on, in both themes.
- Status never depends on colour alone: a dot that is down is a ring, every dot carries its state as text for screen readers, and the Large tile says it in words.
- A connected tile's marks are shaped as well as coloured, its badge carries what it counts as text for screen readers, and a dial's number is always written beside it or inside it.
- Keyboard focus shows as a 2px ring in the accent colour.
- All motion stops when the device asks for less motion.

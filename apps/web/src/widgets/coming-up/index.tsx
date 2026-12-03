import { IconPlate } from '../../icons/IconPlate.tsx';
import type { TileProps, WidgetPart } from '../registry.ts';
import { Tile } from '../tile/Tile.tsx';
import { weekView } from './week.tsx';

/** A calendar on a 24 grid, drawn like the house and the globe. */
const CalendarGlyph = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <rect x="4" y="5.5" width="16" height="14.5" rx="3.5" />
    <path d="M4 10.5h16M8.5 3.5v4M15.5 3.5v4" />
  </svg>
);

const NAME = 'Coming up';
const VIEW = { id: 'week', part: weekView };

/** The week of the board's Sonarr and Radarr tiles: a calendar on its plate, and no tint, dot or links. */
function ComingUpTile(props: TileProps<'comingUp'>) {
  return (
    <Tile
      size={props.size}
      editing={props.editing}
      aim={props.aim}
      admin={props.admin}
      now={props.now}
      live={props.live}
      icon={<IconPlate id={null} name={NAME} glyph={CalendarGlyph} />}
      name={NAME}
      links={[]}
      view={VIEW}
    />
  );
}

export const comingUpWidget: WidgetPart<'comingUp'> = {
  choice: {
    name: NAME,
    text: 'The next week of episodes and movies, from Sonarr and Radarr together.',
    glyph: CalendarGlyph,
  },
  adding: { settings: {} },
  title: () => NAME,
  words: () => NAME,
  links: () => ({}),
  Tile: ComingUpTile,
  note: 'Filled from the Sonarr and Radarr tiles that are connected. It has no links of its own.',
};

import type { JSX } from '@solidjs/web';
import { createSignal, For, Show } from 'solid-js';
import styles from './kit.module.css';

/** The pieces every connected view is drawn from. They take their colour from the tile's `--mark`. */

/**
 * Rows: a title and one quiet line each. A row that does not fit whole is left out. Airy rows
 * sit further apart; roomy rows also get larger posters, for rows of three lines.
 */
export function Rows(props: { children: JSX.Element; airy?: boolean; roomy?: boolean }) {
  return (
    <ul class={[styles.rows, { [styles.airy]: props.airy, [styles.roomy]: props.roomy }]}>
      {props.children}
    </ul>
  );
}

export type RowProps = {
  title: string;
  /** Quieter words after the title, such as "S02 E07". */
  aside?: string;
  /** The quiet line under the title. */
  line?: JSX.Element;
  /** Progress from 0 to 1, drawn as a bar with words after it, and something before it, such as who. */
  bar?: { value: number; text?: string; lead?: JSX.Element };
  /** Leaves room for a poster: its address, or null for a stand-in. Left out for no poster. */
  poster?: string | null;
  /** A day in the left gutter, shown on the first row of each day. */
  day?: string;
  /** A heading over the row, such as the day on the first row of each day. */
  head?: string;
  end?: JSX.Element;
};

/** One row. Rows are not links: the tile's pill opens the app. */
export function Row(props: RowProps) {
  return (
    <li class={styles.row}>
      <Show when={props.head}>
        <p class={styles.head}>{props.head}</p>
      </Show>
      <Show when={props.day !== undefined}>
        <span class={styles.day}>{props.day}</span>
      </Show>
      <Show when={props.poster !== undefined}>
        <Poster src={props.poster ?? null} title={props.title} />
      </Show>
      <div class={styles.main}>
        <p class={styles.title}>
          {props.title}
          <Show when={props.aside}>
            <span>{props.aside}</span>
          </Show>
        </p>
        <Show when={props.line}>
          <p class={styles.line}>{props.line}</p>
        </Show>
        <Show when={props.bar}>
          {(bar) => (
            <p class={styles.bar}>
              {bar().lead}
              <Meter value={bar().value} />
              <Show when={bar().text}>
                <span>{bar().text}</span>
              </Show>
            </p>
          )}
        </Show>
      </div>
      <Show when={props.end}>
        <span class={styles.end}>{props.end}</span>
      </Show>
    </li>
  );
}

/** A count at the end of a row, such as "+4 this week". It stays text, because it sits beside a title. */
export const More = (props: { count: number; word: string; plus?: boolean }) => (
  <>
    <b>
      {props.plus ? '+' : ''}
      {props.count}
    </b>{' '}
    {props.word}
  </>
);

/**
 * A poster the portal serves. Until it loads, or without one, a soft card with the title's
 * first letter, or on a big poster the whole title.
 */
export function Poster(props: { src: string | null; title: string; big?: boolean }) {
  const [failed, setFailed] = createSignal(false);
  const letter = () =>
    props.title
      .replace(/^(The|A|An) /, '')
      .charAt(0)
      .toUpperCase();
  return (
    <span class={[styles.poster, { [styles.big]: props.big }]} role="img" aria-label={props.title}>
      <i aria-hidden="true">{props.big ? props.title : letter()}</i>
      <Show when={props.src && !failed()}>
        <img src={props.src ?? ''} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />
      </Show>
    </span>
  );
}

/** A wall of posters: four across, two rows, or one on a low tile. */
export const Wall = (props: { items: { id: string; title: string; poster: string | null }[] }) => (
  <ul class={styles.wall}>
    <For each={props.items} keyed={(i) => i.id}>
      {(i) => (
        <li>
          <Poster src={i().poster} title={i().title} big />
        </li>
      )}
    </For>
  </ul>
);

/** Progress: a soft track and a fill that only slides. */
export const Meter = (props: { value: number }) => (
  <span class={styles.meter} role="img" aria-label={`${Math.round(props.value * 100)}%`}>
    <i style={{ '--p': String(Math.min(1, Math.max(0, props.value))) }} />
  </span>
);

/** Downloaded. A state is shaped as well as coloured. */
export const Tick = () => (
  <svg class={styles.tick} viewBox="0 0 24 24" role="img" aria-label="Downloaded">
    <path d="m5.5 12.6 4.3 4.3 8.7-9.6" />
  </svg>
);

/** A ring that waits: something needs a look. */
export const Ring = () => <i class={styles.ring} aria-hidden="true" />;

/** One calm line where the data would be, such as "Sonarr refused the key". */
export const Note = (props: { children: JSX.Element }) => (
  <p class={styles.note}>
    <Ring />
    <span>{props.children}</span>
  </p>
);

/** A view with nothing to show right now, such as an empty queue. */
export const Quiet = (props: { children: JSX.Element }) => <p class={styles.quiet}>{props.children}</p>;

/** Soft shapes that breathe while the first answer is on its way: lines for rows. */
export const Waiting = (props: { lines: number }) => (
  <div class={styles.waiting} role="img" aria-label="Loading">
    <For each={Array.from({ length: props.lines })}>
      {() => (
        <>
          <i />
          <i />
        </>
      )}
    </For>
  </div>
);

/** The clock before a view's age when its data is old. */
export const ClockGlyph = () => (
  <svg
    class={styles.clock}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </svg>
);

export type BadgeKind = 'today' | 'down' | 'gap' | 'wait' | 'play' | 'bell' | 'subs';

/** Each badge glyph on a 12 grid. The part marked `moves` loops. */
const BADGE_GLYPHS: Record<BadgeKind, () => JSX.Element> = {
  today: () => (
    <>
      <rect x="1.5" y="2.25" width="9" height="8.25" rx="2.4" />
      <path d="M4 1v2M8 1v2" />
      <circle class={styles.moves} cx="6" cy="6.9" r="1.15" fill="currentColor" stroke="none" />
    </>
  ),
  down: () => (
    <>
      <path d="M2.25 10.5h7.5" />
      <path class={styles.moves} d="M6 1.25v6M3.4 4.9 6 7.5l2.6-2.6" />
    </>
  ),
  gap: () => <circle class={styles.moves} cx="6" cy="6" r="4.4" stroke-dasharray="3.46 3.46" />,
  wait: () => (
    <g class={styles.moves}>
      <path d="M3 1.5h6M3 10.5h6" />
      <path d="M3.75 1.5c0 2.7 4.5 2.9 4.5 4.5s-4.5 1.8-4.5 4.5M8.25 1.5c0 2.7-4.5 2.9-4.5 4.5s4.5 1.8 4.5 4.5" />
    </g>
  ),
  subs: () => (
    <>
      <path d="M1.75 4h8.5" />
      <path class={styles.moves} d="M1.75 8h5.5" />
    </>
  ),
  bell: () => (
    <g class={styles.moves}>
      <path d="M6 1.5a3 3 0 0 0-3 3c0 2.5-1.25 3.6-1.25 3.6h8.5S9 7 9 4.5a3 3 0 0 0-3-3z" />
      <path d="M5 10.4a1.1 1.1 0 0 0 2 0" />
    </g>
  ),
  play: () => (
    <>
      <path class={styles.moves} d="M2.25 10.25v-5" />
      <path class={styles.moves} d="M6 10.25v-8.5" />
      <path class={styles.moves} d="M9.75 10.25v-3.5" />
    </>
  ),
};

/** The glyph in a Small tile's badge says what the number counts. One part of it moves, slowly. */
export function BadgeGlyph(props: { kind: BadgeKind }) {
  return (
    <svg
      class={[styles.badgeGlyph, styles[props.kind]]}
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      {BADGE_GLYPHS[props.kind]()}
    </svg>
  );
}

/** A Small tile's count: a glyph that says what it counts, then the number. */
export const Badge = (props: { kind: BadgeKind; count: number; label: string }) => (
  <span class={styles.badge} title={props.label}>
    <BadgeGlyph kind={props.kind} />
    <b aria-hidden="true">{props.count}</b>
    <span class="sr-only">{props.label}</span>
  </span>
);

/** On a Small tile, the ring takes the badge's place when the admin has something to fix. */
export const BadgeRing = (props: { label: string }) => (
  <span class={[styles.badge, styles.badgeRing]} title={props.label}>
    <Ring />
    <span class="sr-only">{props.label}</span>
  </span>
);

export type StatGlyph =
  | 'wait'
  | 'turn'
  | 'done'
  | 'tv'
  | 'film'
  | 'cpu'
  | 'memory'
  | 'temp'
  | 'disk'
  | 'photo'
  | 'video'
  | 'doc'
  | 'tag'
  | 'kind'
  | 'person';

/**
 * Stat glyphs on the 24 grid with the house's stroke. The part marked `loops` turns while
 * something is happening; the parts marked `plays` move once when the tile is pointed at.
 */
const STAT_GLYPHS: Record<StatGlyph, () => JSX.Element> = {
  wait: () => (
    <g class={styles.loops}>
      <path d="M7.5 4h9M7.5 20h9" />
      <path d="M8.5 4v1.8c0 2.4 1.4 3.9 3.5 6.2 2.1-2.3 3.5-3.8 3.5-6.2V4M8.5 20v-1.8c0-2.4 1.4-3.9 3.5-6.2 2.1 2.3 3.5 3.8 3.5 6.2V20" />
    </g>
  ),
  turn: () => (
    <g class={styles.loops}>
      <path d="M19.5 12a7.5 7.5 0 0 1-12.8 5.3" />
      <path d="M4.5 12a7.5 7.5 0 0 1 12.8-5.3" />
      <path d="M17.7 3.2v3.9h-3.9" />
      <path d="M6.3 20.8v-3.9h3.9" />
    </g>
  ),
  done: () => <path class={styles.plays} pathLength="1" d="m5.5 12.6 4.3 4.3 8.7-9.6" />,
  tv: () => (
    <>
      <rect x="3.5" y="7.5" width="17" height="12.5" rx="3" />
      <path class={styles.plays} d="m8.2 3.5 3.8 4 3.8-4" />
    </>
  ),
  film: () => (
    <>
      <rect x="3.5" y="4" width="17" height="16" rx="3" />
      <path d="M8 4v16M16 4v16" />
      <path class={styles.plays} d="M3.5 9.3H8M3.5 14.7H8M16 9.3h4.5M16 14.7h4.5" />
    </>
  ),
  cpu: () => (
    <>
      <rect class={styles.plays} x="6.5" y="6.5" width="11" height="11" rx="2.6" />
      <path d="M9.5 3.5v3M14.5 3.5v3M9.5 17.5v3M14.5 17.5v3M3.5 9.5h3M3.5 14.5h3M17.5 9.5h3M17.5 14.5h3" />
    </>
  ),
  memory: () => (
    <>
      <rect x="3" y="6.5" width="18" height="9.5" rx="2.4" />
      <path class={styles.plays} d="M7.5 10v2.5" />
      <path class={styles.plays} d="M12 10v2.5" />
      <path class={styles.plays} d="M16.5 10v2.5" />
      <path d="M6 16v3.2M10 16v3.2M14 16v3.2M18 16v3.2" />
    </>
  ),
  temp: () => (
    <>
      <path d="M9.8 14V6.2a2.2 2.2 0 0 1 4.4 0V14a4.2 4.2 0 1 1-4.4 0z" />
      <path class={styles.plays} d="M12 9.5v6.6" />
    </>
  ),
  photo: () => (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="3.2" />
      <circle class={styles.plays} cx="8.8" cy="9.6" r="1.5" />
      <path d="m4.2 16.6 4.2-3.9a1.6 1.6 0 0 1 2.2 0l5.6 6.3" />
      <path d="m13.6 15.6 1.4-1.3a1.6 1.6 0 0 1 2.2 0l3.1 2.9" />
    </>
  ),
  video: () => (
    <>
      <rect x="3.5" y="5.5" width="17" height="13" rx="3.2" />
      <path class={styles.plays} d="M10.3 9.3v5.4l4.5-2.7z" />
    </>
  ),
  doc: () => (
    <>
      <path d="M13.8 3.5H7.5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V8.2z" />
      <path d="M13.5 3.7v3.5a1.3 1.3 0 0 0 1.3 1.3h3.5" />
      <path class={styles.plays} d="M9 12.6h6" />
      <path class={styles.plays} d="M9 16.1h3.6" />
    </>
  ),
  tag: () => (
    <g class={styles.plays}>
      <path d="M3.8 12.4V5.8a2 2 0 0 1 2-2h6.6a2 2 0 0 1 1.4.6l6.4 6.4a2 2 0 0 1 0 2.8l-6.6 6.6a2 2 0 0 1-2.8 0l-6.4-6.4a2 2 0 0 1-.6-1.4z" />
      <circle cx="8.6" cy="8.6" r="1.4" />
    </g>
  ),
  kind: () => (
    <>
      <rect x="4" y="4" width="6.8" height="6.8" rx="1.8" />
      <rect class={styles.plays} x="13.2" y="4" width="6.8" height="6.8" rx="3.4" />
      <rect x="4" y="13.2" width="6.8" height="6.8" rx="3.4" />
      <rect x="13.2" y="13.2" width="6.8" height="6.8" rx="1.8" />
    </>
  ),
  person: () => (
    <>
      <circle class={styles.plays} cx="12" cy="8.4" r="3.6" />
      <path d="M5 19.5c.9-3.4 3.7-5.3 7-5.3s6.1 1.9 7 5.3" />
    </>
  ),
  disk: () => (
    <>
      <path d="M3.5 13h17" />
      <path d="M6.2 5.9 3.5 13v4.5a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2V13l-2.7-7.1a2 2 0 0 0-1.9-1.4H8.1a2 2 0 0 0-1.9 1.4z" />
      <path class={styles.plays} d="M7.4 16.3h.01" />
      <path class={styles.plays} d="M10.8 16.3h.01" />
    </>
  ),
};

/**
 * Stats side by side, as a Wide tile shows them; one to a line, tighter, as a Tall tile does; or
 * one to a line with larger numerals, beside a gauge on a Large tile.
 */
export const Stats = (props: { children: JSX.Element; stack?: boolean; big?: boolean; class?: string }) => (
  <ul class={[styles.stats, { [styles.stack]: props.stack, [styles.big]: props.big }, props.class]}>
    {props.children}
  </ul>
);

/** A share drawn as a ring that fills clockwise from the top, and glides when it changes. */
const ShareRing = (props: { share: number; class?: string }) => (
  <svg class={[styles.shareRing, props.class]} viewBox="0 0 36 36" aria-hidden="true">
    <circle class={styles.track} cx="18" cy="18" r="16.75" />
    <circle
      class={styles.fill}
      cx="18"
      cy="18"
      r="16.75"
      pathLength="1"
      style={{ '--p': String(Math.min(1, Math.max(0, props.share))) }}
    />
  </svg>
);

/** A number that settles in from below when it changes. */
const Figure = (props: { value: string; unit?: string }) => (
  <span class={styles.value}>
    <Show when={props.value} keyed>
      {(v) => <b class={styles.settles}>{v}</b>}
    </Show>
    <Show when={props.unit}>
      <i>{props.unit}</i>
    </Show>
  </span>
);

/** A stat glyph on the 24 grid, in the house's stroke. */
const Glyph = (props: { glyph: StatGlyph; moving?: boolean; class?: string }) => (
  <svg
    class={[styles.statGlyph, styles[props.glyph], props.class]}
    data-moving={props.moving ? '' : undefined}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    {STAT_GLYPHS[props.glyph]()}
  </svg>
);

/**
 * A figure, never bare: a glyph on a soft disc in the tile's tint, the number, and its word.
 * A share fills the disc's edge. The glyph loops only while `moving`, because only then is
 * something happening.
 */
export function Stat(props: {
  glyph: StatGlyph;
  /** A count, or a name such as a pool's. Null shows a dash until it is known. */
  value: number | string | null;
  unit?: string;
  word: string;
  share?: number | null;
  mark?: MarkKind;
  moving?: boolean;
}) {
  const value = () =>
    props.value === null
      ? '–'
      : typeof props.value === 'number'
        ? props.value.toLocaleString('en')
        : props.value;
  return (
    <li class={styles.stat}>
      <span class={styles.orb}>
        <Show when={props.share != null}>
          <ShareRing share={props.share ?? 0} />
        </Show>
        <Glyph glyph={props.glyph} moving={props.moving} />
      </span>
      <span class={styles.figure}>
        <span class={styles.top}>
          <Figure value={value()} unit={props.value === null ? undefined : props.unit} />
          <Show when={props.mark}>{(m) => <Mark kind={m()} />}</Show>
        </span>
        <span class={styles.word}>{props.word}</span>
      </span>
    </li>
  );
}

/** A small dial with its figure inside, such as how full a pool is. */
export const Dial = (props: { share: number; value: string; unit?: string }) => (
  <span class={styles.dial}>
    <ShareRing share={props.share} class={styles.dialRing} />
    <Figure value={props.value} unit={props.unit} />
  </span>
);

/**
 * The one share that leads a tile, as a large dial with its figure and word inside: 98px across
 * on Tall, and 156px with its glyph on Large.
 */
export const Gauge = (props: {
  glyph: StatGlyph;
  share: number;
  value: string;
  unit?: string;
  word: string;
}) => (
  <div class={styles.gauge}>
    <ShareRing share={props.share} class={styles.gaugeRing} />
    <p class={styles.gaugeIn}>
      <Glyph glyph={props.glyph} class={styles.gaugeGlyph} />
      <Figure value={props.value} unit={props.unit} />
      <span class={styles.word}>{props.word}</span>
    </p>
  </div>
);

/** A live line of the last readings, from 0 to 1, ending in a dot at the newest. */
export function Trace(props: { values: number[] }) {
  const points = () => props.values.slice(-24);
  /** Fits the line to its own range, at least 30% of the scale, so a steady reading stays a calm line. */
  const y = (v: number) => {
    const all = points();
    const lo = Math.min(...all);
    const hi = Math.max(...all);
    const at = (v - (lo + hi) / 2) / Math.max(0.3, hi - lo) + 0.5;
    return 18 - Math.min(1, Math.max(0, at)) * 16;
  };
  /** A smooth line: each step bends at its middle, so it never overshoots a reading. */
  const path = () => {
    const all = points();
    const x = (i: number) => (60 * i) / Math.max(1, all.length - 1);
    return all
      .map((v, i) => {
        if (!i) return `M0 ${y(v).toFixed(1)}`;
        const mid = ((x(i - 1) + x(i)) / 2).toFixed(1);
        return `C${mid} ${y(all[i - 1] ?? v).toFixed(1)} ${mid} ${y(v).toFixed(1)} ${x(i).toFixed(1)} ${y(v).toFixed(1)}`;
      })
      .join('');
  };
  return (
    <span class={styles.trace} style={{ '--y': String(y(points().at(-1) ?? 0) / 20) }}>
      <Show when={points().length > 1}>
        <svg viewBox="0 0 60 20" preserveAspectRatio="none" aria-hidden="true">
          <path d={path()} />
        </svg>
        <i />
      </Show>
    </span>
  );
}

/** Where something stands, shaped as well as coloured: a ring waits, a dot moves or is done. */
export type MarkKind = 'waits' | 'moves' | 'done' | 'stopped';

export const Mark = (props: { kind: MarkKind }) => (
  <i class={styles.mark} data-mark={props.kind} aria-hidden="true" />
);

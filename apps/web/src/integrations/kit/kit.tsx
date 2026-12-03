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
  end?: JSX.Element;
};

/** One row. Rows are not links: the tile's pill opens the app. */
export function Row(props: RowProps) {
  return (
    <li class={styles.row}>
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

export type BadgeKind = 'today' | 'down' | 'gap' | 'wait' | 'play';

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

export type StatGlyph = 'wait' | 'turn' | 'done';

/**
 * Stat glyphs on the 24 grid with the house's stroke. The part marked `loops` turns while
 * something is happening; the part marked `plays` moves once when the tile is pointed at.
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
};

/** Stats side by side, as a Wide tile shows them. */
export const Stats = (props: { children: JSX.Element }) => <ul class={styles.stats}>{props.children}</ul>;

/**
 * A figure, never bare: a glyph on a soft disc in the tile's tint, the number, and its word.
 * The glyph loops only while `moving`, because only then is something happening.
 */
export function Stat(props: { glyph: StatGlyph; value: number; word: string; moving?: boolean }) {
  return (
    <li class={styles.stat}>
      <span class={styles.orb}>
        <svg
          class={[styles.statGlyph, styles[props.glyph]]}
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
      </span>
      <span class={styles.figure}>
        <b>{props.value.toLocaleString('en')}</b>
        <span>{props.word}</span>
      </span>
    </li>
  );
}

/** Where something stands, shaped as well as coloured: a ring waits, a dot moves or is done. */
export type MarkKind = 'waits' | 'moves' | 'done' | 'stopped';

export const Mark = (props: { kind: MarkKind }) => (
  <i class={styles.mark} data-mark={props.kind} aria-hidden="true" />
);

import type { BazarrItem, BazarrViews } from '@server-portal/contract';
import { For, Match, Switch } from 'solid-js';
import { Quiet, Row, Rows, Stat, Stats } from '../kit/kit.tsx';
import type { IntegrationWebPart, ViewPart, ViewProps } from '../registry.ts';
import styles from './bazarr.module.css';

type Missing = BazarrViews['missingSubtitles'];
type Keyed = BazarrItem & { key: string };

const pad = (n: number) => String(n).padStart(2, '0');
const total = (d: Missing) => d.episodes.total + d.movies.total;
const plural = (n: number, one: string, many: string) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;

const episodes = (d: Missing): Keyed[] => d.episodes.items.map((i) => ({ ...i, key: `e${i.id}` }));
const movies = (d: Missing): Keyed[] => d.movies.items.map((i) => ({ ...i, key: `m${i.id}` }));

/** Episodes and movies taken in turn, so a short list shows both. */
function mixed(d: Missing) {
  const a = episodes(d);
  const b = movies(d);
  return Array.from({ length: Math.max(a.length, b.length) }, (_, i) => [a[i], b[i]])
    .flat()
    .filter((i): i is Keyed => !!i);
}

/**
 * "S01 E03", or "Movie" where movies and episodes mix, at the left, and the languages it lacks as
 * small chips at the right.
 */
const Lacks = (props: { item: BazarrItem; mixed?: boolean }) => (
  <span class={styles.lacks}>
    <span>
      {props.item.episode
        ? `S${pad(props.item.episode.season)} E${pad(props.item.episode.number)}`
        : props.mixed
          ? 'Movie'
          : ''}
    </span>
    <span class={styles.chips}>
      <For each={props.item.languages}>
        {(l) => (
          <abbr class={styles.chip} title={l.name}>
            {l.code.toUpperCase()}
          </abbr>
        )}
      </For>
    </span>
  </span>
);

const List = (props: { items: Keyed[]; mixed?: boolean }) => (
  <Rows airy>
    <For each={props.items} keyed={(i) => i.key}>
      {(i) => <Row title={i().title} line={<Lacks item={i()} mixed={props.mixed} />} />}
    </For>
  </Rows>
);

/** A column head: "Episodes 8". */
const Head = (props: { word: string; count: number }) => (
  <p class={styles.head}>
    {props.word}
    <b>{props.count.toLocaleString('en')}</b>
  </p>
);

const missingSubtitles: ViewPart<Missing> = {
  label: 'Missing subtitles',
  badge: (d) =>
    total(d)
      ? { kind: 'subs', count: total(d), label: `${plural(total(d), 'item', 'items')} missing subtitles` }
      : null,
  line: (d) =>
    total(d)
      ? `${plural(d.episodes.total, 'episode', 'episodes')} · ${plural(d.movies.total, 'movie', 'movies')}`
      : 'No subtitles missing',
  Body(props: ViewProps<Missing>) {
    return (
      <Switch fallback={<Quiet>No subtitles missing</Quiet>}>
        <Match when={props.size === 'wide'}>
          <Stats>
            <Stat glyph="tv" value={props.data.episodes.total} word="Episodes" />
            <Stat glyph="film" value={props.data.movies.total} word="Movies" />
          </Stats>
        </Match>
        <Match when={props.size === 'tall' && total(props.data)}>
          <List items={mixed(props.data).slice(0, 5)} mixed />
        </Match>
        <Match when={props.size === 'large' && total(props.data)}>
          <div class={styles.columns}>
            <div>
              <Head word="Episodes" count={props.data.episodes.total} />
              <List items={episodes(props.data)} />
            </div>
            <div>
              <Head word="Movies" count={props.data.movies.total} />
              <List items={movies(props.data)} />
            </div>
          </div>
        </Match>
      </Switch>
    );
  },
};

export const bazarr: IntegrationWebPart = {
  name: 'Bazarr',
  guess: /bazarr/i,
  keyHint: 'In Bazarr, under Settings, General, Security, API Key.',
  views: { missingSubtitles },
};

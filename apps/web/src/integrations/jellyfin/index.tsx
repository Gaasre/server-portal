import type { JellyfinItem, JellyfinStream, JellyfinViews } from '@server-portal/contract';
import { For, Match, Switch } from 'solid-js';
import { More, Quiet, Row, Rows, Wall } from '../kit/kit.tsx';
import type { IntegrationWebPart, ViewPart, ViewProps, ViewSize } from '../registry.ts';
import { dayAgo, left } from '../time.ts';
import styles from './jellyfin.module.css';

type NowPlaying = JellyfinViews['nowPlaying'];
type Recent = JellyfinViews['recentlyAdded'];

const pad = (n: number) => String(n).padStart(2, '0');
/** "S02 E07" for an episode, the year for a movie. */
const tag = (i: JellyfinItem) =>
  i.episode ? `S${pad(i.episode.season)} E${pad(i.episode.number)}` : i.year ? String(i.year) : '';
const KIND = { movie: 'Movie', episode: 'Episode', other: 'Video' };
const minutes = (ms: number) => Math.round(ms / 60_000);

/** Who watches, after a small play or pause mark. */
const Who = (props: { stream: JellyfinStream }) => (
  <span class={styles.who}>
    <svg viewBox="0 0 10 10" aria-hidden="true">
      {props.stream.paused ? (
        <>
          <rect x="1.5" y="1" width="2.6" height="8" rx="0.8" />
          <rect x="5.9" y="1" width="2.6" height="8" rx="0.8" />
        </>
      ) : (
        <path d="M2 1.2v7.6a.6.6 0 0 0 .9.5l6-3.8a.6.6 0 0 0 0-1L2.9.7a.6.6 0 0 0-.9.5z" />
      )}
    </svg>
    <span class="sr-only">{props.stream.paused ? 'Paused, ' : 'Playing, '}</span>
    <span>{props.stream.user}</span>
  </span>
);

/** What was added lately: one row on Wide, five on Tall, a wall of posters on Large. */
function Latest(props: { items: JellyfinItem[]; size: ViewSize; now: number }) {
  return (
    <Switch fallback={<Quiet>Nothing added yet</Quiet>}>
      <Match when={props.size === 'wide' && props.items[0]}>
        {(i) => (
          <Rows>
            <Row
              poster={i().poster}
              title={i().title}
              aside={tag(i())}
              line={`${KIND[i().kind]} · added ${dayAgo(i().addedAt ?? props.now, props.now).toLowerCase()}`}
            />
          </Rows>
        )}
      </Match>
      <Match when={props.size === 'tall' && props.items.length}>
        <Rows>
          <For each={props.items.slice(0, 5)} keyed={(i) => i.id}>
            {(i) => (
              <Row
                title={i().title}
                line={[tag(i()), dayAgo(i().addedAt ?? props.now, props.now)].filter(Boolean).join(' · ')}
              />
            )}
          </For>
        </Rows>
      </Match>
      <Match when={props.size === 'large' && props.items.length}>
        <Wall items={props.items} />
      </Match>
    </Switch>
  );
}

const latestLine = (items: JellyfinItem[], now: number) => {
  const i = items[0];
  return i
    ? `${[i.title, tag(i)].filter(Boolean).join(' ')} · added ${dayAgo(i.addedAt ?? now, now).toLowerCase()}`
    : 'Nothing added yet';
};

const nowPlaying: ViewPart<NowPlaying> = {
  label: 'Now playing',
  // With nobody watching, the tile shows what was added lately instead, and says so.
  name: (d) => (d.total ? 'Now playing' : 'Recently added'),
  badge: (d) =>
    d.total
      ? {
          kind: 'play',
          count: d.total,
          label: d.total === 1 ? '1 stream playing' : `${d.total} streams playing`,
        }
      : null,
  line(d, now) {
    const s = d.streams[0];
    return s
      ? `${s.user} · ${[s.item.title, tag(s.item)].filter(Boolean).join(' ')}`
      : latestLine(d.latest, now);
  },
  Body(props: ViewProps<NowPlaying>) {
    const remaining = (s: JellyfinStream) =>
      s.runtime ? `${left(props.now + s.runtime - s.position, props.now)} left` : undefined;
    return (
      <Switch fallback={<Latest items={props.data.latest} size={props.size} now={props.now} />}>
        <Match when={props.size === 'wide' && props.data.streams[0]}>
          {(s) => (
            <Rows>
              <Row
                poster={s().item.poster}
                title={s().item.title}
                aside={tag(s().item)}
                bar={{ value: s().progress, text: remaining(s()), lead: <Who stream={s()} /> }}
                end={
                  props.data.total > 1 ? <More plus count={props.data.total - 1} word="more" /> : undefined
                }
              />
            </Rows>
          )}
        </Match>
        <Match when={props.size === 'tall' && props.data.streams.length}>
          <Rows airy>
            <For each={props.data.streams} keyed={(s) => s.id}>
              {(s) => (
                <Row
                  title={s().item.title}
                  line={
                    <>
                      <Who stream={s()} />
                      <span class={styles.quiet}>{tag(s().item)}</span>
                    </>
                  }
                  bar={{ value: s().progress }}
                />
              )}
            </For>
          </Rows>
        </Match>
        <Match when={props.size === 'large' && props.data.streams.length}>
          <Rows roomy>
            <For each={props.data.streams} keyed={(s) => s.id}>
              {(s) => (
                <Row
                  poster={s().item.poster}
                  title={s().item.title}
                  aside={tag(s().item)}
                  line={
                    <>
                      <Who stream={s()} />
                      <span class={styles.quiet}>on {s().device}</span>
                    </>
                  }
                  bar={{
                    value: s().progress,
                    text: s().runtime
                      ? `${minutes(s().position)} of ${minutes(s().runtime ?? 0)} min`
                      : undefined,
                  }}
                />
              )}
            </For>
          </Rows>
        </Match>
      </Switch>
    );
  },
};

const recentlyAdded: ViewPart<Recent> = {
  label: 'Recently added',
  badge: () => null,
  line: (d, now) => latestLine(d.items, now),
  Body: (props: ViewProps<Recent>) => <Latest items={props.data.items} size={props.size} now={props.now} />,
};

export const jellyfin: IntegrationWebPart = {
  name: 'Jellyfin',
  guess: /jellyfin/i,
  keyHint: 'In Jellyfin, under Dashboard, API Keys.',
  views: { nowPlaying, recentlyAdded },
};

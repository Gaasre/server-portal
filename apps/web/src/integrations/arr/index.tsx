import type { ArrDownload, ArrItem, ArrViews } from '@server-portal/contract';
import { For, Match, Show, Switch } from 'solid-js';
import { More, Quiet, Row, Rows, Tick } from '../kit/kit.tsx';
import type { IntegrationWebPart, ViewPart, ViewProps } from '../registry.ts';
import { clock, date, dayName, dayOf, dayShort, left } from '../time.ts';

/** Sonarr and Radarr share their three views. Only their words differ. */
type Flavour = {
  name: string;
  /** "S02 E07" for an episode; the year for a movie. */
  tag(i: ArrItem | ArrDownload): string;
  /** What a missing item's date means. */
  since: string;
  /** How a Small tile's count reads, as in "2 airing today". */
  today: string;
  /** Coming up with nothing in it. */
  none: string;
};

const RELEASE = { cinemas: 'In cinemas', digital: 'Digital', disc: 'On disc' } as const;
const pad = (n: number) => String(n).padStart(2, '0');
const code = (e: ArrItem['episode']) => (e ? `S${pad(e.season)} E${pad(e.number)}` : '');

/** Today and the six days after it, in the browser's time zone. */
const week = (d: ArrViews['comingUp'], now: number) =>
  d.items.filter((i): i is ArrItem & { at: number } => {
    const day = i.at === null ? -1 : dayOf(i.at, now);
    return day >= 0 && day < 7;
  });

/** What comes next: the first that is not downloaded yet. */
const nextOf = <T extends ArrItem>(list: T[]) => list.find((i) => !i.downloaded) ?? list[0];

/** When an episode airs ("Today 21:00"), or which release of a movie comes out ("Digital · Tomorrow"). */
const when = (i: ArrItem & { at: number }, now: number, short = false) => {
  const day = short ? dayShort(i.at, now) : dayName(i.at, now);
  return i.release ? `${RELEASE[i.release]} · ${day}` : `${day} ${clock(i.at)}`;
};

/** Beside a day in the gutter: the time an episode airs, or the kind of release. */
const timeOf = (i: ArrItem & { at: number }) => (i.release ? RELEASE[i.release] : clock(i.at));

/** How many rows each size shows. */
const ROWS = { queue: { wide: 1, tall: 4, large: 6 }, missing: { wide: 1, tall: 5, large: 6 } };

function comingUp(f: Flavour): ViewPart<ArrViews['comingUp']> {
  return {
    label: 'Coming up',
    badge(d, now) {
      const n = week(d, now).filter((i) => dayOf(i.at, now) === 0).length;
      return n ? { kind: 'today', count: n, label: `${n} ${f.today}` } : null;
    },
    line(d, now) {
      const next = nextOf(week(d, now));
      return next ? `${next.title} · ${when(next, now)}` : f.none;
    },
    Body(props: ViewProps<ArrViews['comingUp']>) {
      const list = () => week(props.data, props.now);
      const next = () => nextOf(list());
      return (
        <Switch fallback={<Quiet>{f.none}</Quiet>}>
          <Match when={props.size === 'wide' && next()}>
            {(n) => (
              <Rows>
                <Row
                  poster={n().poster}
                  title={n().title}
                  aside={f.tag(n())}
                  line={when(n(), props.now)}
                  end={
                    list().length > 1 ? <More plus count={list().length - 1} word="this week" /> : undefined
                  }
                />
              </Rows>
            )}
          </Match>
          <Match when={props.size === 'tall' && list().length}>
            <Rows>
              <For each={list().slice(0, 5)} keyed={(i) => i.id}>
                {(i) => (
                  <Row
                    title={i().title}
                    line={
                      i().release
                        ? when(i(), props.now, true)
                        : `${f.tag(i())} · ${when(i(), props.now, true)}`
                    }
                  />
                )}
              </For>
            </Rows>
          </Match>
          <Match when={props.size === 'large' && list().length}>
            <Rows>
              <For each={list()} keyed={(i) => i.id}>
                {(i, at) => (
                  <Row
                    day={
                      at() && dayOf(list()[at() - 1]?.at ?? 0, props.now) === dayOf(i().at, props.now)
                        ? ''
                        : dayShort(i().at, props.now)
                    }
                    poster={i().poster}
                    title={i().title}
                    aside={f.tag(i())}
                    line={timeOf(i())}
                    end={i().downloaded ? <Tick /> : undefined}
                  />
                )}
              </For>
            </Rows>
          </Match>
        </Switch>
      );
    },
  };
}

/** Where a download stands, in a few words: "62% · 8 min", or "Waiting". */
function standing(d: ArrDownload, now: number, withShare: boolean) {
  if (d.state === 'waiting') return 'Waiting';
  if (d.state === 'importing') return 'Importing';
  if (d.state === 'stuck') return 'Needs a look';
  const time = d.eta ? left(d.eta, now) : '';
  const share = `${Math.round(d.progress * 100)}%`;
  return withShare ? [share, time].filter(Boolean).join(' · ') : time || share;
}

function queue(f: Flavour): ViewPart<ArrViews['queue']> {
  return {
    label: 'Queue',
    badge: (d) => (d.total ? { kind: 'down', count: d.total, label: `${d.total} in the queue` } : null),
    line(d, now) {
      const first = d.items[0];
      return first
        ? `${first.title} ${f.tag(first)} · ${standing(first, now, true)}`
        : 'Nothing in the queue';
    },
    Body(props: ViewProps<ArrViews['queue']>) {
      return (
        <Show when={props.data.items.length} fallback={<Quiet>Nothing in the queue</Quiet>}>
          <Rows airy={props.size === 'tall'}>
            <For each={props.data.items.slice(0, ROWS.queue[props.size])} keyed={(d) => d.id}>
              {(d) => (
                <Row
                  poster={props.size === 'tall' ? undefined : d().poster}
                  title={d().title}
                  aside={[f.tag(d()), props.size === 'large' ? d().quality : ''].filter(Boolean).join(' · ')}
                  bar={{ value: d().progress, text: standing(d(), props.now, props.size === 'wide') }}
                  end={
                    props.size === 'wide' && props.data.total > 1 ? (
                      <More plus count={props.data.total - 1} word="more" />
                    ) : undefined
                  }
                />
              )}
            </For>
          </Rows>
        </Show>
      );
    },
  };
}

function missing(f: Flavour): ViewPart<ArrViews['missing']> {
  const since = (i: ArrItem) => (i.at === null ? '' : `${f.since} ${date(i.at)}`);
  const short = (i: ArrItem) => [f.tag(i), i.at === null ? '' : date(i.at)].filter(Boolean).join(' · ');
  return {
    label: 'Missing',
    badge: (d) => (d.total ? { kind: 'gap', count: d.total, label: `${d.total} missing` } : null),
    line(d) {
      const first = d.items[0];
      return first ? `${d.total} missing · latest ${first.title} ${f.tag(first)}` : 'Nothing missing';
    },
    Body(props: ViewProps<ArrViews['missing']>) {
      return (
        <Show when={props.data.items.length} fallback={<Quiet>Nothing missing</Quiet>}>
          <Rows>
            <For each={props.data.items.slice(0, ROWS.missing[props.size])} keyed={(i) => i.id}>
              {(i) => (
                <Row
                  poster={props.size === 'tall' ? undefined : i().poster}
                  title={i().title}
                  aside={props.size === 'tall' ? undefined : f.tag(i())}
                  line={props.size === 'tall' ? short(i()) : since(i())}
                  end={props.size === 'wide' ? <More count={props.data.total} word="missing" /> : undefined}
                />
              )}
            </For>
          </Rows>
        </Show>
      );
    },
  };
}

function arrPart(f: Flavour & { guess: RegExp; keyHint: string }): IntegrationWebPart {
  return {
    name: f.name,
    guess: f.guess,
    keyHint: f.keyHint,
    views: { comingUp: comingUp(f), queue: queue(f), missing: missing(f) },
  };
}

export const sonarr = arrPart({
  name: 'Sonarr',
  guess: /sonarr/i,
  keyHint: 'In Sonarr, under Settings, General, API Key.',
  tag: (i) => code(i.episode),
  since: 'Aired',
  today: 'airing today',
  none: 'Nothing airs in the next 7 days',
});

export const radarr = arrPart({
  name: 'Radarr',
  guess: /radarr/i,
  keyHint: 'In Radarr, under Settings, General, API Key.',
  tag: (i) => ('year' in i && i.year ? String(i.year) : ''),
  since: 'Out since',
  today: 'out today',
  none: 'Nothing comes out in the next 7 days',
});

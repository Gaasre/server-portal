import type { ComingUpData, ComingUpItem } from '@server-portal/contract';
import { For, Match, Show, Switch } from 'solid-js';
import { code, RELEASE } from '../../integrations/arr/words.ts';
import { Quiet, Row, Rows, Tick } from '../../integrations/kit/kit.tsx';
import type { ViewPart, ViewProps } from '../../integrations/registry.ts';
import { clock, dayHead, dayName, dayOf, dayShort, dayStart, weekday } from '../../integrations/time.ts';
import styles from './coming-up.module.css';

type Dated = ComingUpItem & { at: number; key: string };

const NONE = 'No Sonarr or Radarr tile is connected';
const QUIET = 'Nothing comes out in the next 7 days';

/** Today and the six days after it, in the browser's time zone. */
const week = (d: ComingUpData, now: number): Dated[] =>
  d.items.flatMap((i) => {
    const day = i.at === null ? -1 : dayOf(i.at, now);
    return i.at !== null && day >= 0 && day < 7 ? [{ ...i, at: i.at, key: `${i.from}${i.id}` }] : [];
  });

/** What is still to come: not downloaded yet. */
const todo = (list: Dated[]) => list.filter((i) => !i.downloaded);

/** "today", "tomorrow" or "on Sat", after a title in one line. */
const soon = (at: number, now: number) => {
  const d = dayOf(at, now);
  return d === 0 ? 'today' : d === 1 ? 'tomorrow' : `on ${weekday(at)}`;
};

/** "Digital", for a movie. */
const release = (i: Dated) => (i.release ? RELEASE[i.release] : '');

/** When, at the start of a timetable line: "Today 21:00" for an episode, "Fri" for a movie. */
const when = (i: Dated, now: number) =>
  i.release ? dayName(i.at, now) : `${dayName(i.at, now)} ${clock(i.at)}`;

/** The second line of a day's row: "S02 E07 · 21:00", or "Movie · Digital". */
const what = (i: Dated) => (i.release ? `Movie · ${release(i)}` : `${code(i.episode)} · ${clock(i.at)}`);

/** Shown on the first row of each day only. */
const firstOfDay = (list: Dated[], at: number, now: number) =>
  at === 0 || dayOf(list[at - 1]?.at ?? 0, now) !== dayOf(list[at]?.at ?? 0, now);

/**
 * The week as a ruler: seven days, today on a soft fill, and one mark for each thing that comes
 * out. A ring is still to come; a dot is downloaded.
 */
function Ruler(props: { list: Dated[]; now: number; size: ViewProps<ComingUpData>['size'] }) {
  const days = () => {
    const start = new Date(dayStart(props.now));
    return Array.from({ length: 7 }, (_, n) => {
      const at = new Date(start.getFullYear(), start.getMonth(), start.getDate() + n).getTime();
      return { n, at, name: weekday(at), items: props.list.filter((i) => dayOf(i.at, props.now) === n) };
    });
  };
  return (
    <ol
      class={styles.ruler}
      data-size={props.size}
      role="img"
      aria-label={days()
        .map((d) => `${d.name}: ${d.items.length}`)
        .join(', ')}
    >
      <For each={days()} keyed={(d) => d.n}>
        {(d) => (
          <li data-today={d().n === 0 ? '' : undefined}>
            <span class={styles.day}>
              {d().name.charAt(0)}
              <span>{d().name.slice(1)}</span>
            </span>
            <span class={styles.marks}>
              <For each={d().items} keyed={(i) => i.key}>
                {(i) => <i data-have={i().downloaded ? '' : undefined} />}
              </For>
            </span>
          </li>
        )}
      </For>
    </ol>
  );
}

/** The next week of Sonarr's episodes and Radarr's movies together. */
export const weekView: ViewPart<ComingUpData> = {
  label: 'Next 7 days',
  badge(d, now) {
    const n = week(d, now).filter((i) => dayOf(i.at, now) === 0).length;
    return n ? { kind: 'today', count: n, label: `${n} out today` } : null;
  },
  line(d, now) {
    if (!d.sources) return NONE;
    const next = todo(week(d, now)).slice(0, 2);
    return next.length ? next.map((i) => `${i.title} ${soon(i.at, now)}`).join(' · ') : QUIET;
  },
  Body(props: ViewProps<ComingUpData>) {
    const list = () => week(props.data, props.now);
    return (
      <Switch fallback={<Quiet>{props.data.sources ? QUIET : NONE}</Quiet>}>
        <Match when={props.size === 'wide' && list().length}>
          <Ruler list={list()} now={props.now} size={props.size} />
          <Show when={todo(list()).length} fallback={<Quiet>Everything this week is downloaded</Quiet>}>
            <div class={styles.timetable}>
              <Rows>
                <For each={todo(list()).slice(0, 2)} keyed={(i) => i.key}>
                  {(i) => (
                    <Row
                      day={when(i(), props.now)}
                      title={i().title}
                      aside={i().release ? release(i()) : code(i().episode)}
                    />
                  )}
                </For>
              </Rows>
            </div>
          </Show>
        </Match>
        <Match when={props.size === 'tall' && list().length}>
          <Ruler list={list()} now={props.now} size={props.size} />
          <Rows>
            <For each={list()} keyed={(i) => i.key}>
              {(i, at) => (
                <Row
                  head={firstOfDay(list(), at(), props.now) ? dayHead(i().at, props.now) : undefined}
                  title={i().title}
                  line={what(i())}
                  end={i().downloaded ? <Tick /> : undefined}
                />
              )}
            </For>
          </Rows>
        </Match>
        <Match when={props.size === 'large' && list().length}>
          <Ruler list={list()} now={props.now} size={props.size} />
          <Rows>
            <For each={list()} keyed={(i) => i.key}>
              {(i, at) => (
                <Row
                  day={firstOfDay(list(), at(), props.now) ? dayShort(i().at, props.now) : ''}
                  poster={i().poster}
                  title={i().title}
                  aside={code(i().episode)}
                  line={i().release ? `Movie · ${release(i())}` : clock(i().at)}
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

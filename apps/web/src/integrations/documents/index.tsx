import type { DocumentsItem, DocumentsViews } from '@server-portal/contract';
import { For, Match, Show, Switch } from 'solid-js';
import { bytes } from '../bytes.ts';
import { Quiet, Row, Rows, Stat, Stats } from '../kit/kit.tsx';
import type { IntegrationWebPart, ViewPart, ViewProps, ViewSize } from '../registry.ts';
import { clock, dayAgo, dayOf, weekday } from '../time.ts';
import styles from './documents.module.css';

type Library = DocumentsViews['library'];

const plural = (n: number, one: string, many: string) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;
const today = (d: Library) => d.week.at(-1)?.count ?? 0;
const stored = (d: Library) => bytes(d.bytes);

/** A day as the app dates it, "2026-12-04", at local midnight; or, when it reads otherwise, counted back from today. */
const dayAt = (date: string, back: number, now: number) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime();
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - back).getTime();
};

/** When a document was added: "Today 14:02", "Yesterday", "Tue", then "26 Nov". */
const added = (at: number, now: number) => (dayOf(at, now) === 0 ? `Today ${clock(at)}` : dayAgo(at, now));

/** Documents, the space their originals use, and how many are still being processed. */
const Numbers = (props: { data: Library }) => (
  <Stats>
    <Stat glyph="doc" value={props.data.documents} word="Documents" />
    <Stat glyph="disk" value={stored(props.data).value} unit={stored(props.data).unit} word="Stored" />
    <Stat glyph="turn" value={props.data.processing} word="Processing" moving={props.data.processing > 0} />
  </Stats>
);

/**
 * The last seven days as a strip, today last on a soft fill, with one bar a day for what was
 * added. The bars share one scale, so the busiest day reaches the top.
 */
function Week(props: { data: Library; now: number; size: ViewSize }) {
  const days = () => {
    const list = props.data.week;
    const top = Math.max(1, ...list.map((d) => d.count));
    return list.map((d, i) => {
      const at = dayAt(d.date, list.length - 1 - i, props.now);
      return { key: d.date || String(i), name: weekday(at), count: d.count, share: d.count / top };
    });
  };
  return (
    <ol
      class={styles.week}
      data-size={props.size}
      role="img"
      aria-label={days()
        .map((d) => `${d.name}: ${d.count} added`)
        .join(', ')}
    >
      <For each={days()} keyed={(d) => d.key}>
        {(d, i) => (
          <li
            data-today={i() === days().length - 1 ? '' : undefined}
            title={`${d().name}: ${d().count} added`}
          >
            <span class={styles.bar} data-none={d().count ? undefined : ''}>
              <i style={{ '--p': String(d().share) }} />
            </span>
            <span class={styles.day}>
              {d().name.charAt(0)}
              <span>{d().name.slice(1)}</span>
            </span>
          </li>
        )}
      </For>
    </ol>
  );
}

/** The newest documents, each with when it was added. */
const Recent = (props: { items: DocumentsItem[]; now: number }) => (
  <Show when={props.items.length} fallback={<Quiet>No documents yet</Quiet>}>
    <Rows>
      <For each={props.items} keyed={(i) => `${i.addedAt}${i.title}`}>
        {(i) => <Row title={i().title} line={added(i().addedAt, props.now)} />}
      </For>
    </Rows>
  </Show>
);

const library: ViewPart<Library> = {
  label: 'Library',
  badge: (d) =>
    today(d)
      ? { kind: 'today', count: today(d), label: `${plural(today(d), 'document', 'documents')} added today` }
      : null,
  line: (d) => {
    const week = d.week.reduce((n, day) => n + day.count, 0);
    return `${plural(d.documents, 'document', 'documents')} · ${stored(d).value} ${stored(d).unit} · ${week.toLocaleString('en')} this week`;
  },
  Body(props: ViewProps<Library>) {
    return (
      <Switch>
        <Match when={props.size === 'wide'}>
          <Numbers data={props.data} />
        </Match>
        <Match when={props.size === 'tall'}>
          <Week data={props.data} now={props.now} size={props.size} />
          <Recent items={props.data.recent} now={props.now} />
        </Match>
        <Match when={props.size === 'large'}>
          <Numbers data={props.data} />
          <Stats class={styles.more}>
            <Stat glyph="tag" value={props.data.tags} word="Tags" />
            <Stat glyph="kind" value={props.data.types} word="Types" />
            <Stat glyph="person" value={props.data.people} word="People" />
          </Stats>
          <Week data={props.data} now={props.now} size={props.size} />
          <Recent items={props.data.recent} now={props.now} />
        </Match>
      </Switch>
    );
  },
};

export const documents: IntegrationWebPart = {
  name: 'Documents',
  guess: /document/i,
  keyHint: 'From the app’s settings: a key that reads its stats and nothing else.',
  views: { library },
};

import type { AppProblem, Size, TileData } from '@server-portal/contract';
import { GlobeGlyph, HouseGlyph } from '@server-portal/ui';
import type { JSX } from '@solidjs/web';
import { Dynamic } from '@solidjs/web';
import { createMemo, For, Match, Show, Switch } from 'solid-js';
import { Badge, BadgeRing, ClockGlyph, Note, Waiting } from '../../integrations/kit/kit.tsx';
import type { Act, ViewPart } from '../../integrations/registry.ts';
import { ago } from '../../integrations/time.ts';
import type { Status, Which } from '../registry.ts';
import styles from './tile.module.css';

const STATUS: Record<Status, string> = { up: 'Up', down: 'Not answering', unknown: 'Not checked yet' };
const LABEL = { home: 'Home', internet: 'Internet' };
/** Rows the waiting shape suggests, by size. */
const WAITING_LINES = { wide: 1, tall: 4, large: 5 } as const;

const hostOf = (url: string) => url.replace(/^https?:\/\//, '').replace(/\/$/, '');

type Shown =
  | { state: 'loading' }
  | { state: 'note'; text: string }
  | { state: 'fresh' | 'stale'; data: unknown; at: number };

export type TileShellProps = {
  size: Size;
  editing: boolean;
  aim?: Which;
  admin: boolean;
  now: number;
  act?: Act;
  live?: TileData;
  /** The plate at the top left. */
  icon: JSX.Element;
  name: string;
  description?: string;
  tint?: string;
  /** The status dot, left out for a tile with no status check. */
  dot?: Status;
  links: { which: Which; url: string }[];
  /** The view a connected tile shows, and the problems the admin can fix, said in one line. */
  view?: {
    id: string;
    // The tile hands the view whatever the server sent for it, as the integrations registry does.
    // biome-ignore lint/suspicious/noExplicitAny: a view of any shape.
    part: ViewPart<any>;
    fix?: (problem: AppProblem) => string | undefined;
  };
};

/**
 * What every tile is made of: its plate, name and status, and one pill holding its links. With
 * one link the whole tile opens it. Each size shows more: wide adds the description, large adds
 * the addresses. A tile with a view fills the room between with it instead.
 */
export function Tile(props: TileShellProps) {
  // What the view shows: a shape while the first answer comes, the data (old data dimmed),
  // or the admin's one line. Nothing at all, so a plain tile, when there is nothing to show.
  const shown = createMemo((): Shown | undefined => {
    const view = props.view;
    const live = props.live;
    if (!view) return undefined;
    if (!live || live.view !== view.id || (live.at === null && !live.problem)) return { state: 'loading' };
    const fix = live.problem && view.fix?.(live.problem);
    if (fix && props.admin) return { state: 'note', text: fix };
    if (live.at === null) return undefined;
    return { state: live.problem ? 'stale' : 'fresh', data: live.data, at: live.at };
  });
  const data = createMemo(() => {
    const v = shown();
    return v && 'data' in v ? v : undefined;
  });
  const note = () => {
    const v = shown();
    return v?.state === 'note' ? v.text : undefined;
  };
  const label = () => {
    const part = props.view?.part;
    const d = data();
    return d && part?.name ? part.name(d.data) : part?.label;
  };
  const badge = () => {
    const d = data();
    return d ? props.view?.part.badge(d.data, props.now) : null;
  };

  return (
    <div
      class={styles.tile}
      data-size={props.size}
      data-links={props.links.length}
      data-status={props.dot}
      data-editing={props.editing ? '' : undefined}
      data-aim={props.aim}
      data-live={shown() ? '' : undefined}
      data-state={shown()?.state}
      data-tint={props.tint ? '' : undefined}
      style={props.tint ? { '--tint': props.tint } : undefined}
      onClick={(e) => {
        if (props.editing || props.links.length !== 1 || (e.target as Element).closest('a, button')) return;
        e.currentTarget.querySelector('a')?.click();
      }}
    >
      <Show when={props.tint}>
        <span class={styles.aura} aria-hidden="true" />
      </Show>
      <span class={styles.icon}>{props.icon}</span>
      <span class={styles.corner}>
        <Show when={props.size === 'small'}>
          <Switch>
            <Match when={note()}>{(text) => <BadgeRing label={text()} />}</Match>
            <Match when={badge()}>
              {(b) => <Badge kind={b().kind} count={b().count} label={b().label} />}
            </Match>
          </Switch>
        </Show>
        <Show when={props.dot}>
          {(dot) => (
            <span class={styles.status} role="img" aria-label={STATUS[dot()]} title={STATUS[dot()]}>
              <span class={styles.dot}>
                {/* A new ring for each new status, so it spreads once when the app changes state. */}
                <Show when={dot()} keyed>
                  {(_status) => <span class={styles.ring} />}
                </Show>
              </span>
              <span class={styles.statusText} aria-hidden="true">
                {STATUS[dot()]}
              </span>
            </span>
          )}
        </Show>
      </span>
      <div class={styles.meta}>
        <h2 class={styles.name}>{props.name}</h2>
        <Show
          when={shown()}
          fallback={
            <Show when={props.description}>
              <p class={styles.description}>{props.description}</p>
            </Show>
          }
        >
          <p class={styles.view}>
            <span>{label()}</span>
            <Show when={shown()?.state === 'stale' && data()}>
              {(d) => (
                <span class={styles.age}>
                  <ClockGlyph />
                  {ago(d().at, props.now)}
                </span>
              )}
            </Show>
          </p>
          <p class={styles.headline}>{data() ? props.view?.part.line(data()?.data, props.now) : label()}</p>
        </Show>
      </div>
      <Show when={props.size !== 'small' && shown()}>
        <div class={styles.body} inert={props.editing}>
          <Switch>
            <Match when={shown()?.state === 'loading'}>
              <Waiting lines={WAITING_LINES[props.size as keyof typeof WAITING_LINES]} />
            </Match>
            <Match when={note()}>{(text) => <Note>{text()}</Note>}</Match>
            <Match when={data()}>
              {(d) => (
                <Dynamic
                  component={props.view?.part.Body}
                  data={d().data}
                  size={props.size as 'wide' | 'tall' | 'large'}
                  now={props.now}
                  act={props.act}
                />
              )}
            </Match>
          </Switch>
        </div>
      </Show>
      <Show when={props.links.length}>
        <div class={styles.links}>
          <For each={props.links} keyed={(l) => l.which}>
            {(link) => (
              <a
                class={styles.link}
                href={link().url}
                target="_blank"
                rel="noopener noreferrer"
                data-open={link().which}
                data-glyph-hover
                aria-label={`Open ${props.name}, ${link().which} link`}
                title={hostOf(link().url)}
                tabindex={props.editing ? -1 : undefined}
              >
                {link().which === 'home' ? <HouseGlyph /> : <GlobeGlyph />}
                <span class={styles.label}>{LABEL[link().which]}</span>
                <span class={styles.host}>{hostOf(link().url)}</span>
              </a>
            )}
          </For>
        </div>
      </Show>
    </div>
  );
}

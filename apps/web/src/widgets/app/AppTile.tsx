import type { AppProblem } from '@server-portal/contract';
import { GlobeGlyph, HouseGlyph } from '@server-portal/ui';
import { Dynamic } from '@solidjs/web';
import { createMemo, For, Match, Show, Switch } from 'solid-js';
import { IconPlate } from '../../icons/IconPlate.tsx';
import { Badge, BadgeRing, ClockGlyph, Note, Waiting } from '../../integrations/kit/kit.tsx';
import { integrationParts } from '../../integrations/registry.ts';
import { ago } from '../../integrations/time.ts';
import type { Status, TileProps } from '../registry.ts';
import styles from './app.module.css';

const STATUS: Record<Status, string> = { up: 'Up', down: 'Not answering', unknown: 'Not checked yet' };
const LABEL = { home: 'Home', internet: 'Internet' };
/** The problems the admin can fix, said in one line where the data would be. */
const FIX: Partial<Record<AppProblem, (app: string) => string>> = {
  refused: (app) => `${app} refused the key`,
  notThisApp: (app) => `That address is not ${app}`,
  unexpected: (app) => `${app} answered in a way this version doesn’t understand`,
};
/** Rows the waiting shape suggests, by size. */
const WAITING_LINES = { wide: 1, tall: 4, large: 5 } as const;

const hostOf = (url: string) => url.replace(/^https?:\/\//, '').replace(/\/$/, '');

type Shown =
  | { state: 'loading' }
  | { state: 'note'; text: string }
  | { state: 'fresh' | 'stale'; data: unknown; at: number };

/**
 * An app: its icon, name and status, and one pill holding its two links. With one link the whole
 * tile opens it. Each size shows more: wide adds the description, large adds the addresses.
 * A tile connected to its app fills the room between with one view of it instead.
 */
export function AppTile(props: TileProps<'app'>) {
  const s = () => props.widget.settings;
  const status = () => props.status ?? 'unknown';
  const links = () =>
    (['home', 'internet'] as const).flatMap((which) => {
      const url = which === 'home' ? s().homeUrl : s().internetUrl;
      return url ? [{ which, url }] : [];
    });

  const connected = createMemo(() => {
    const c = s().connection;
    const part = c && integrationParts[c.integration];
    const view = c && part?.views[c.view];
    return part && view ? { name: part.name, view } : undefined;
  });

  // What the view shows: a shape while the first answer comes, the data (old data dimmed),
  // or the admin's one line. Nothing at all, so a plain tile, when there is nothing to show.
  const shown = createMemo((): Shown | undefined => {
    const c = connected();
    const live = props.live;
    if (!c) return undefined;
    if (!live || live.view !== s().connection?.view || (live.at === null && !live.problem)) {
      return { state: 'loading' };
    }
    const fix = live.problem && FIX[live.problem];
    if (fix && props.admin) return { state: 'note', text: fix(c.name) };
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
    const view = connected()?.view;
    const d = data();
    return d && view?.name ? view.name(d.data) : view?.label;
  };
  const badge = () => {
    const d = data();
    return d ? connected()?.view.badge(d.data, props.now) : null;
  };

  return (
    <div
      class={styles.tile}
      data-size={props.size}
      data-links={links().length}
      data-status={status()}
      data-editing={props.editing ? '' : undefined}
      data-aim={props.aim}
      data-live={shown() ? '' : undefined}
      data-state={shown()?.state}
      data-tint={s().tint ? '' : undefined}
      style={s().tint ? { '--tint': s().tint } : undefined}
      onClick={(e) => {
        if (props.editing || links().length !== 1 || (e.target as Element).closest('a, button')) return;
        e.currentTarget.querySelector('a')?.click();
      }}
    >
      <Show when={s().tint}>
        <span class={styles.aura} aria-hidden="true" />
      </Show>
      <IconPlate class={styles.icon} id={s().iconId ?? null} name={s().name} />
      <span class={styles.corner}>
        <Show when={props.size === 'small'}>
          <Switch>
            <Match when={note()}>{(text) => <BadgeRing label={text()} />}</Match>
            <Match when={badge()}>
              {(b) => <Badge kind={b().kind} count={b().count} label={b().label} />}
            </Match>
          </Switch>
        </Show>
        <Show when={s().statusCheck}>
          <span class={styles.status} role="img" aria-label={STATUS[status()]} title={STATUS[status()]}>
            <span class={styles.dot}>
              {/* A new ring for each new status, so it spreads once when the app changes state. */}
              <Show when={status()} keyed>
                {(_status) => <span class={styles.ring} />}
              </Show>
            </span>
            <span class={styles.statusText} aria-hidden="true">
              {STATUS[status()]}
            </span>
          </span>
        </Show>
      </span>
      <div class={styles.meta}>
        <h2 class={styles.name}>{s().name}</h2>
        <Show
          when={connected() && shown()}
          fallback={
            <Show when={s().description}>
              <p class={styles.description}>{s().description}</p>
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
          <p class={styles.headline}>{data() ? connected()?.view.line(data()?.data, props.now) : label()}</p>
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
                  component={connected()?.view.Body}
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
      <div class={styles.links}>
        <For each={links()} keyed={(l) => l.which}>
          {(link) => (
            <a
              class={styles.link}
              href={link().url}
              target="_blank"
              rel="noopener noreferrer"
              data-open={link().which}
              data-glyph-hover
              aria-label={`Open ${s().name}, ${link().which} link`}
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
    </div>
  );
}

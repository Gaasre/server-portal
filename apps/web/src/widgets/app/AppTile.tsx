import { GlobeGlyph, HouseGlyph } from '@server-portal/ui';
import { For, Show } from 'solid-js';
import { IconPlate } from '../../icons/IconPlate.tsx';
import type { Status, TileProps } from '../registry.ts';
import styles from './app.module.css';

const STATUS: Record<Status, string> = { up: 'Up', down: 'Not answering', unknown: 'Not checked yet' };
const LABEL = { home: 'Home', internet: 'Internet' };

const hostOf = (url: string) => url.replace(/^https?:\/\//, '').replace(/\/$/, '');

/**
 * An app: its icon, name and status, and one pill holding its two links. With one link the whole
 * tile opens it. Each size shows more: wide adds the description, large adds the addresses.
 */
export function AppTile(props: TileProps<'app'>) {
  const s = () => props.widget.settings;
  const status = () => props.status ?? 'unknown';
  const links = () =>
    (['home', 'internet'] as const).flatMap((which) => {
      const url = which === 'home' ? s().homeUrl : s().internetUrl;
      return url ? [{ which, url }] : [];
    });

  return (
    <div
      class={styles.tile}
      data-size={props.size}
      data-links={links().length}
      data-status={status()}
      data-editing={props.editing ? '' : undefined}
      data-aim={props.aim}
      onClick={(e) => {
        if (props.editing || links().length !== 1 || (e.target as Element).closest('a')) return;
        e.currentTarget.querySelector('a')?.click();
      }}
    >
      <Show when={s().tint}>
        {(tint) => <span class={styles.aura} style={{ '--tint': tint() }} aria-hidden="true" />}
      </Show>
      <IconPlate class={styles.icon} id={s().iconId ?? null} name={s().name} />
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
      <div class={styles.meta}>
        <h2 class={styles.name}>{s().name}</h2>
        <Show when={s().description}>
          <p class={styles.description}>{s().description}</p>
        </Show>
      </div>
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

import type { Widget } from '@server-portal/contract';
import { Button, MinusGlyph, PlusGlyph } from '@server-portal/ui';
import { Dynamic } from '@solidjs/web';
import { For, Show } from 'solid-js';
import { partOf, type Status } from '../../widgets/registry.ts';
import styles from './board.module.css';

export type BoardProps = {
  widgets: Widget[];
  editing: boolean;
  admin: boolean;
  /** The latest status of each widget, by id. */
  status?: (id: string) => Status | undefined;
  onChange: (widget: Widget) => void;
  onRemove: (widget: Widget) => void;
  onAdd: () => void;
};

/** The grid of widgets. Phones show the same order in fewer columns. */
export function Board(props: BoardProps) {
  return (
    <Show
      when={props.widgets.length || props.editing}
      fallback={<Empty admin={props.admin} onAdd={props.onAdd} />}
    >
      <div class={styles.frame}>
        <ol class={[styles.grid, { [styles.editing]: props.editing }]} aria-label="Apps">
          <For each={props.widgets}>
            {(w, i) => (
              <li class={styles.cell} data-size={w.size} style={{ '--i': i() }}>
                <div class={styles.surface}>
                  <Dynamic
                    component={partOf(w.kind).Tile}
                    widget={w}
                    status={props.status?.(w.id)}
                    editing={props.editing}
                  />
                  <Show when={props.editing}>
                    <button
                      type="button"
                      class={styles.change}
                      aria-label={`Change ${partOf(w.kind).title(w.settings)}`}
                      onClick={() => props.onChange(w)}
                    />
                  </Show>
                </div>
                <Show when={props.editing}>
                  <button
                    type="button"
                    class={styles.remove}
                    aria-label={`Remove ${partOf(w.kind).title(w.settings)}`}
                    onClick={() => props.onRemove(w)}
                  >
                    <MinusGlyph />
                  </button>
                </Show>
              </li>
            )}
          </For>
          <Show when={props.editing}>
            <li class={[styles.cell, styles.addCell]}>
              <button type="button" class={styles.add} onClick={() => props.onAdd()}>
                <PlusGlyph />
                <span>Add app</span>
              </button>
            </li>
          </Show>
        </ol>
      </div>
    </Show>
  );
}

function Empty(props: { admin: boolean; onAdd: () => void }) {
  return (
    <div class={styles.empty}>
      <p class={styles.emptyTitle}>No apps yet</p>
      <Show when={props.admin} fallback={<p>The admin adds them. They will show here.</p>}>
        <p>Add the first app on your server. Its tile gets a home link and an internet link.</p>
        <Button class={styles.emptyAdd} onClick={() => props.onAdd()}>
          <PlusGlyph />
          Add app
        </Button>
      </Show>
    </div>
  );
}

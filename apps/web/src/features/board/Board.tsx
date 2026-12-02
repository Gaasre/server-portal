import type { Size, Widget } from '@server-portal/contract';
import { Button, MinusGlyph, PlusGlyph, SortableGrid } from '@server-portal/ui';
import { Dynamic } from '@solidjs/web';
import { Show } from 'solid-js';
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
  onMove: (id: string, to: number) => void;
  onResize: (id: string, size: Size) => void;
  onAdd: () => void;
  /** A long press on a phone, which starts edit mode. */
  onLongPress: () => void;
};

const title = (w: Widget) => partOf(w.kind).title(w.settings);

/** The grid of widgets. Phones show the same order in fewer columns. */
export function Board(props: BoardProps) {
  return (
    <Show
      when={props.widgets.length || props.editing}
      fallback={<Empty admin={props.admin} onAdd={props.onAdd} />}
    >
      <div class={styles.frame}>
        <SortableGrid
          items={props.widgets}
          idOf={(w) => w.id}
          sizeOf={(w) => w.size}
          nameOf={title}
          editing={props.editing}
          onMove={(id, to) => props.onMove(id, to)}
          onResize={(id, size) => props.onResize(id, size)}
          onLongPress={props.admin ? () => props.onLongPress() : undefined}
          label="Apps"
          class={props.editing ? styles.editing : undefined}
          after={
            props.editing ? (
              <button type="button" class={styles.add} onClick={() => props.onAdd()}>
                <PlusGlyph />
                <span>Add app</span>
              </button>
            ) : undefined
          }
        >
          {(w, size) => (
            <>
              <div class={styles.surface}>
                <Dynamic
                  component={partOf(w.kind).Tile}
                  widget={w}
                  size={size()}
                  status={props.status?.(w.id)}
                  editing={props.editing}
                />
                <Show when={props.editing}>
                  <button
                    type="button"
                    class={styles.change}
                    aria-label={`Change ${title(w)}`}
                    aria-describedby="board-keys"
                    onClick={() => props.onChange(w)}
                  />
                </Show>
              </div>
              <Show when={props.editing}>
                <button
                  type="button"
                  class={styles.remove}
                  data-sortable-ignore
                  aria-label={`Remove ${title(w)}`}
                  onClick={() => props.onRemove(w)}
                >
                  <MinusGlyph />
                </button>
              </Show>
            </>
          )}
        </SortableGrid>
        <p id="board-keys" class="sr-only">
          Drag to move, pull the corner to resize, or use the arrow keys to move one place.
        </p>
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

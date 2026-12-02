import type { Account, Widget } from '@server-portal/contract';
import { Button, CheckGlyph, Logo, Toast } from '@server-portal/ui';
import type { JSX } from '@solidjs/web';
import { createSignal, Loading, onFlush, Show, useContext } from 'solid-js';
import { ApiContext } from '../../api.ts';
import { messageOf } from '../../errors.ts';
import { partOf } from '../../widgets/registry.ts';
import { Board } from './Board.tsx';
import styles from './board.module.css';
import { createBoardState } from './state.ts';
import { createStatuses } from './status.ts';
import { type SheetMode, WidgetSheet } from './WidgetSheet.tsx';

const TOAST_MS = 5000;

type Note = { message: string; detail?: string; action?: { label: string; onClick: () => void } };

/** The signed-in page: the name, the Edit button for the admin, the account button and the board. */
export function BoardPage(props: { account: Account; menu: JSX.Element }) {
  const api = useContext(ApiContext);
  const statuses = createStatuses(api);
  const state = createBoardState(api, { onSaved: statuses.soon });
  const admin = () => props.account.role === 'admin';
  const [editing, setEditing] = createSignal(false);
  const [sheetOpen, setSheetOpen] = createSignal(false);
  const [sheet, setSheet] = createSignal<SheetMode>();
  const [note, setNote] = createSignal<Note>();
  let noteTimer: ReturnType<typeof setTimeout> | undefined;

  function tell(next: Note) {
    clearTimeout(noteTimer);
    setNote(next);
    noteTimer = setTimeout(() => setNote(undefined), TOAST_MS);
  }

  const failed = (message: string) => tell({ message: 'That change did not save', detail: message });

  function open(mode: SheetMode) {
    setSheet(mode);
    setSheetOpen(true);
  }

  function remove(widget: Widget) {
    const name = partOf(widget.kind).title(widget.settings);
    // These land at once; the removal itself is held until the server answers.
    onFlush(() => {
      setSheetOpen(false);
      tell({
        message: `${name} removed`,
        action: {
          label: 'Undo',
          onClick: () => {
            onFlush(() => setNote(undefined));
            state.restore(widget.id).catch((err) => failed(messageOf(err)));
          },
        },
      });
    });
    state.remove(widget.id).catch((err) => failed(messageOf(err)));
  }

  return (
    <div class={styles.page}>
      <header class={styles.top}>
        <h1 class={styles.brand} data-logo-hover>
          <Logo class={styles.mark} play />
          Server Portal
        </h1>
        <div class={styles.actions}>
          <Show when={admin()}>
            <Button
              variant="pill"
              class={styles.edit}
              aria-pressed={editing() ? 'true' : 'false'}
              data-on={editing() ? '' : undefined}
              onClick={() => {
                setEditing(!editing());
              }}
            >
              <span class={styles.editOff}>Edit</span>
              <span class={styles.editOn}>
                <CheckGlyph />
                Done
              </span>
            </Button>
          </Show>
          {props.menu}
        </div>
      </header>
      <main class={styles.main}>
        <Loading fallback={<p class={styles.loading}>Loading the board…</p>}>
          <Board
            widgets={state.board.widgets}
            editing={editing()}
            admin={admin()}
            status={statuses.of}
            onAdd={() => {
              setEditing(true);
              open({ kind: 'add', widgetKind: 'app' });
            }}
            onChange={(widget) => open({ kind: 'change', widget })}
            onRemove={remove}
            onMove={(id, to) => state.move(id, to).catch((err) => failed(messageOf(err)))}
            onResize={(id, size) => state.resize(id, size).catch((err) => failed(messageOf(err)))}
            onLongPress={() => setEditing(true)}
          />
        </Loading>
      </main>
      <Show when={admin()}>
        <WidgetSheet
          open={sheetOpen()}
          mode={sheet()}
          state={state}
          close={() => setSheetOpen(false)}
          onAdded={(w) => tell({ message: `${partOf(w.kind).title(w.settings)} added` })}
          onRemove={remove}
          onFailed={failed}
        />
      </Show>
      <Show when={note()} keyed>
        {(n) => <Toast message={n.message} detail={n.detail} action={n.action} duration={TOAST_MS} />}
      </Show>
    </div>
  );
}

import type { Account, Widget } from '@server-portal/contract';
import { Button, CheckGlyph, glide, Logo, Toast } from '@server-portal/ui';
import type { JSX } from '@solidjs/web';
import { createSignal, Loading, onFlush, onSettled, Show, useContext } from 'solid-js';
import { ApiContext } from '../../api.ts';
import { messageOf } from '../../errors.ts';
import { partOf, type Which } from '../../widgets/registry.ts';
import { Board } from './Board.tsx';
import styles from './board.module.css';
import { createLive } from './live.ts';
import { Search } from './Search.tsx';
import { aimOf, linkOf, matching } from './search.ts';
import { createBoardState } from './state.ts';
import { createStatuses } from './status.ts';
import { type SheetMode, WidgetSheet } from './WidgetSheet.tsx';

const TOAST_MS = 5000;

type Note = { message: string; detail?: string; action?: { label: string; onClick: () => void } };

/** The signed-in page: the name, search, the Edit button for the admin, the account button and the board. */
export function BoardPage(props: { account: Account; menu: JSX.Element }) {
  const api = useContext(ApiContext);
  const statuses = createStatuses(api);
  const live = createLive(api);
  const state = createBoardState(api, { onSaved: statuses.soon });
  const admin = () => props.account.role === 'admin';
  const [editing, setEditing] = createSignal(false);
  const [sheetOpen, setSheetOpen] = createSignal(false);
  const [sheet, setSheet] = createSignal<SheetMode>();
  const [note, setNote] = createSignal<Note>();
  const [query, setQuery] = createSignal('');
  const [focused, setFocused] = createSignal(false);
  const [shift, setShift] = createSignal(false);
  const up = () => focused() || query() !== '';
  let noteTimer: ReturnType<typeof setTimeout> | undefined;
  let grid: HTMLOListElement | undefined;
  let input: HTMLInputElement | undefined;

  function tell(next: Note) {
    clearTimeout(noteTimer);
    setNote(next);
    noteTimer = setTimeout(() => setNote(undefined), TOAST_MS);
  }

  const failed = (message: string) => tell({ message: 'That change did not save', detail: message });

  /** Runs a tile's action, such as approving a request. The tile shows the result when its data comes. */
  async function act(widgetId: string, action: string, input: unknown) {
    try {
      await api.live.act({ widgetId, action, input });
    } catch (err) {
      tell({ message: 'That did not go through', detail: messageOf(err) });
      throw err;
    }
  }

  /** Tiles that stop matching fade where they stand, and the rest glide together. */
  function search(next: string) {
    glide(grid, () => setQuery(next));
    if (window.scrollY) window.scrollTo({ top: 0 });
  }

  function openFirst(want: Which) {
    const first = matching(state.board.widgets, query())[0];
    const which = first && aimOf(first, want);
    const url = which && linkOf(first, which);
    if (url) window.open(url, '_blank', 'noopener,noreferrer');
  }

  function edit(on: boolean) {
    if (on) {
      if (query()) search('');
      input?.blur();
    }
    setEditing(on);
  }

  // Typing anywhere searches, / jumps to search, Escape steps back. Holding Shift aims at the internet link.
  function onKey(e: KeyboardEvent) {
    setShift(e.shiftKey);
    if (e.type !== 'keydown') return;
    const at = e.target instanceof Element ? e.target : document.body;
    if (sheetOpen() || at.closest('[role="menu"], [role="dialog"]')) return;
    if (e.key === 'Escape') {
      if (query()) search('');
      else if (document.activeElement === input) input?.blur();
      else if (editing()) edit(false);
      return;
    }
    if (
      editing() ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      at.closest('input, textarea, select, [contenteditable]')
    )
      return;
    if (e.key === '/') {
      e.preventDefault();
      input?.select();
      input?.focus();
    } else if (e.key.length === 1 && e.key !== ' ') input?.focus();
  }
  const noShift = () => setShift(false);

  onSettled(() => {
    document.addEventListener('keydown', onKey);
    document.addEventListener('keyup', onKey);
    window.addEventListener('blur', noShift);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('keyup', onKey);
      window.removeEventListener('blur', noShift);
    };
  });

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
    // The tile shrinks away where it stood and the rest glide together.
    glide(grid, () => state.remove(widget.id).catch((err) => failed(messageOf(err))));
  }

  return (
    <div class={styles.page} data-searching={up() ? '' : undefined}>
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
              onClick={() => edit(!editing())}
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
      <Search
        query={query()}
        up={up()}
        editing={editing()}
        onQuery={search}
        onOpen={openFirst}
        onFocusChange={setFocused}
        inputRef={(el) => {
          input = el;
        }}
      />
      <main class={styles.main}>
        <Loading fallback={<p class={styles.loading}>Loading the board…</p>}>
          <Board
            widgets={state.board.widgets}
            editing={editing()}
            admin={admin()}
            status={statuses.of}
            live={live.of}
            now={live.now()}
            act={admin() ? act : undefined}
            onAdd={() => {
              edit(true);
              // An empty board starts with an app; after that, the + tile asks which kind.
              open(state.board.widgets.length ? { kind: 'choose' } : { kind: 'add', widgetKind: 'app' });
            }}
            onChange={(widget) => open({ kind: 'change', widget })}
            onRemove={remove}
            onMove={(id, to) => state.move(id, to).catch((err) => failed(messageOf(err)))}
            onResize={(id, size) => state.resize(id, size).catch((err) => failed(messageOf(err)))}
            onLongPress={() => edit(true)}
            query={query()}
            want={shift() ? 'internet' : 'home'}
            gridRef={(el) => {
              grid = el;
            }}
          />
        </Loading>
      </main>
      <Show when={admin()}>
        <WidgetSheet
          open={sheetOpen()}
          mode={sheet()}
          state={state}
          close={() => setSheetOpen(false)}
          show={setSheet}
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

import { catalogIconUrl, ICON_MAX_BYTES, type IconId, iconUrl, type Tint } from '@server-portal/contract';
import { Button, TextField } from '@server-portal/ui';
import { createEffect, createSignal, For, Show, useContext } from 'solid-js';
import { ApiContext } from '../api.ts';
import { messageOf } from '../errors.ts';
import { IconPlate } from './IconPlate.tsx';
import styles from './icons.module.css';
import { readTint } from './read-tint.ts';

export type IconChoice = { iconId: IconId | null; tint: Tint | null };

export type IconFieldProps = {
  /** The app's name. Its icon is matched from it, and its first letter stands in for no icon. */
  name: string;
  value: IconChoice;
  onChange: (value: IconChoice) => void;
  /** Match the icon from the name as it is typed, until one is chosen by hand. */
  matchName: boolean;
};

const WAIT = 300;
const TYPES = 'image/png,image/jpeg,image/webp,image/svg+xml';

/** Runs `fn` once `value` has changed and then stayed the same for a moment. */
function debounced<T>(value: () => T, fn: (value: T) => void) {
  createEffect(
    value,
    (v) => {
      const timer = setTimeout(() => fn(v), WAIT);
      return () => clearTimeout(timer);
    },
    { defer: true },
  );
}

/**
 * The icon of an app: matched from the name as it is typed, or chosen by hand from the catalog,
 * uploaded, or left as the first letter. Every choice reads the icon's tint before it goes out.
 */
export function IconField(props: IconFieldProps) {
  const api = useContext(ApiContext);
  const [byHand, setByHand] = createSignal(false);
  const [source, setSource] = createSignal<string | null>(null);
  const [busy, setBusy] = createSignal(false);
  const [open, setOpen] = createSignal(false);
  const [query, setQuery] = createSignal('');
  const [found, setFound] = createSignal<{ available: boolean; names: string[] } | null>(null);
  const [problem, setProblem] = createSignal('');
  let file: HTMLInputElement | undefined;
  // Only the latest choice lands, so a slow match cannot undo a later pick.
  let turn = 0;

  async function choose(mine: number, next: () => Promise<{ id: IconId | null; source: string | null }>) {
    setBusy(true);
    setProblem('');
    try {
      const { id, source: from } = await next();
      const tint = id ? await readTint(iconUrl(id)) : null;
      if (mine !== turn) return;
      setSource(from);
      props.onChange({ iconId: id, tint });
    } catch (err) {
      if (mine === turn) setProblem(messageOf(err));
    } finally {
      if (mine === turn) setBusy(false);
    }
  }

  // The name picks the icon while nothing was chosen by hand.
  debounced(
    () => (props.matchName && !byHand() ? props.name.trim() : null),
    (name) => {
      if (name === null) return;
      const mine = ++turn;
      void choose(mine, async () => {
        const { suggestion } = name ? await api.icons.search({ query: name }) : { suggestion: null };
        if (!suggestion) return { id: null, source: null };
        if (suggestion === source() && props.value.iconId)
          return { id: props.value.iconId, source: suggestion };
        return { id: (await api.icons.pick({ name: suggestion })).id, source: suggestion };
      });
    },
  );

  // The picker searches as its box is typed in.
  debounced(
    () => (open() ? query().trim() : null),
    async (q) => {
      if (q === null) return;
      try {
        setFound(await api.icons.search({ query: q }));
      } catch (err) {
        setProblem(messageOf(err));
      }
    },
  );

  const byHandChoice = (next: () => Promise<{ id: IconId | null; source: string | null }>) => {
    setByHand(true);
    setOpen(false);
    void choose(++turn, next);
  };

  function upload(e: Event & { currentTarget: HTMLInputElement }) {
    const picked = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!picked) return;
    if (picked.size > ICON_MAX_BYTES) {
      setProblem('Use an image up to 1 MB.');
      return;
    }
    byHandChoice(async () => {
      const res = await fetch('/api/icons', { method: 'PUT', body: picked });
      const body = (await res.json().catch(() => ({}))) as { id?: IconId; message?: string };
      if (!res.ok || !body.id) throw new Error(body.message ?? 'The image could not be uploaded.');
      return { id: body.id, source: null };
    });
  }

  const describe = () => {
    if (busy()) return 'Finding an icon…';
    if (!props.value.iconId) return props.name.trim() ? 'First letter' : 'Matched from the name';
    if (source()) return byHand() ? source() : `${source()}, matched from the name`;
    return byHand() ? 'Your image' : 'Chosen icon';
  };

  return (
    <div class={styles.field}>
      <div class={styles.row}>
        <IconPlate id={props.value.iconId} name={props.name} busy={busy()} />
        <div class={styles.what}>
          <span class={styles.label}>Icon</span>
          <span class={styles.source} aria-live="polite">
            {describe()}
          </span>
        </div>
        <Button
          variant="quiet"
          aria-expanded={open() ? 'true' : 'false'}
          onClick={() => {
            if (!open()) setQuery(props.name);
            setOpen(!open());
          }}
        >
          {open() ? 'Close' : 'Change'}
        </Button>
      </div>

      <Show when={open()}>
        <div class={styles.picker}>
          <TextField label="Search icons" value={query()} onValue={setQuery} placeholder="Jellyfin" />
          <Show when={found()}>
            {(result) => (
              <Show
                when={result().names.length}
                fallback={
                  <p class={styles.note}>
                    {result().available
                      ? 'No icon matches. Try another name, or upload an image.'
                      : 'The icon catalog cannot be reached right now. Upload an image instead.'}
                  </p>
                }
              >
                <ul class={styles.grid} aria-label="Catalog icons">
                  <For each={result().names}>
                    {(name) => (
                      <li>
                        <button
                          type="button"
                          class={styles.choice}
                          title={name}
                          aria-label={name}
                          aria-pressed={props.value.iconId && source() === name ? 'true' : 'false'}
                          onClick={() =>
                            byHandChoice(async () => ({
                              id: (await api.icons.pick({ name })).id,
                              source: name,
                            }))
                          }
                        >
                          <span class={styles.plate}>
                            <img src={catalogIconUrl(name)} alt="" loading="lazy" draggable={false} />
                          </span>
                        </button>
                      </li>
                    )}
                  </For>
                </ul>
              </Show>
            )}
          </Show>
          <div class={styles.actions}>
            <Button variant="quiet" onClick={() => file?.click()}>
              Upload an image
            </Button>
            <Show when={props.value.iconId}>
              <Button variant="quiet" onClick={() => byHandChoice(async () => ({ id: null, source: null }))}>
                Use the first letter
              </Button>
            </Show>
          </div>
          <input ref={(el) => (file = el)} class={styles.file} type="file" accept={TYPES} onChange={upload} />
        </div>
      </Show>

      <Show when={problem()}>
        <p class={[styles.note, styles.problem]} role="alert">
          {problem()}
        </p>
      </Show>
    </div>
  );
}

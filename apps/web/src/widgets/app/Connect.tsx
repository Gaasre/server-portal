import type { Connection, IntegrationId } from '@server-portal/contract';
import { Button, CheckGlyph, Segmented, SelectField, Switch, TextField } from '@server-portal/ui';
import { createSignal, For, Show } from 'solid-js';
import { messageOf } from '../../errors.ts';
import { Ring, Tick } from '../../integrations/kit/kit.tsx';
import { integrationParts } from '../../integrations/registry.ts';
import styles from './app.module.css';

type Picked = IntegrationId | '';

const APPS = (Object.keys(integrationParts) as IntegrationId[]).map((id) => ({
  value: id as Picked,
  label: integrationParts[id]?.name ?? id,
}));

/**
 * Connects a tile to its app: which app, its API key, what the check on save said, then which
 * view to show and the view's switches. The key is saved with its own button, checked against the app first, and never
 * shown again.
 */
export function Connect(props: {
  /** The app to show first: the saved one, or the one the tile's name suggests. */
  initialApp: Picked;
  saved: Connection | undefined;
  keySaved: boolean;
  /** Saves the connection with a new key. Resolves with what the app said; rejects with why not. */
  connect: (connection: Connection, apiKey: string) => Promise<string | undefined>;
  /** Changes the saved connection, such as its view, or removes it. */
  onChange: (connection: Connection | undefined) => void;
}) {
  const [app, setApp] = createSignal<Picked>(() => props.initialApp);
  const [key, setKey] = createSignal('');
  const [replacing, setReplacing] = createSignal(false);
  const [busy, setBusy] = createSignal(false);
  const [result, setResult] = createSignal<{ ok: boolean; text: string }>();
  const part = () => (app() ? integrationParts[app() as IntegrationId] : undefined);
  const connectedHere = () => props.keySaved && props.saved?.integration === app();
  const showKeySaved = () => connectedHere() && !replacing();

  function pick(next: Picked) {
    setApp(next);
    setKey('');
    setReplacing(false);
    setResult(undefined);
    if (!next && props.saved) props.onChange(undefined);
  }

  async function save(e: SubmitEvent) {
    e.preventDefault();
    const id = app();
    const p = part();
    if (!id || !p || !key().trim() || busy()) return;
    const same = props.saved?.integration === id ? props.saved : undefined;
    const connection: Connection = { ...same, integration: id, view: same?.view ?? Object.keys(p.views)[0]! };
    setBusy(true);
    setResult(undefined);
    try {
      const said = await props.connect(connection, key().trim());
      setResult({ ok: true, text: said ?? `${p.name} answered` });
      setKey('');
      setReplacing(false);
    } catch (err) {
      setResult({ ok: false, text: messageOf(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div class={styles.connect}>
      <SelectField
        label="Live data from"
        value={app()}
        options={[{ value: '', label: 'Not connected' }, ...APPS]}
        onChange={pick}
      />
      <Show when={part()}>
        {(p) => (
          <>
            <Show
              when={showKeySaved()}
              fallback={
                <form class={styles.keyRow} onSubmit={save}>
                  <TextField
                    label="API key"
                    type="password"
                    value={key()}
                    onValue={setKey}
                    placeholder={`Paste the key from ${p().name}`}
                    hint={p().keyHint}
                  />
                  <Button type="submit" variant="quiet" disabled={busy() || !key().trim()}>
                    Save key
                  </Button>
                </form>
              }
            >
              <div class={styles.keySaved}>
                {/* The tick draws itself as the key is saved. */}
                <span data-on>
                  <CheckGlyph />
                  Key saved
                </span>
                <Button variant="quiet" onClick={() => setReplacing(true)}>
                  Replace
                </Button>
              </div>
            </Show>
            <Show
              when={busy() || result()}
              fallback={
                <Show when={!showKeySaved()}>
                  <p class={styles.connectNote}>
                    The key is checked when you save it. After that it is never shown again.
                  </p>
                </Show>
              }
            >
              <p class={styles.result} role="status">
                <Show when={!busy()} fallback={<span>Asking {p().name}…</span>}>
                  <Show when={result()?.ok} fallback={<Ring />}>
                    <Tick />
                  </Show>
                  <span>{result()?.text}</span>
                </Show>
              </p>
            </Show>
            <Show when={connectedHere() && props.saved && Object.keys(p().views).length > 1}>
              <div class={styles.pick}>
                <span class={styles.pickLabel}>Show</span>
                <Segmented
                  label="What the tile shows"
                  value={props.saved?.view ?? ''}
                  onChange={(view) => props.saved && props.onChange({ ...props.saved, view })}
                  options={Object.entries(p().views).map(([value, v]) => ({ value, label: v.label }))}
                />
              </div>
            </Show>
            <Show when={connectedHere() && props.saved}>
              {(saved) => (
                <For each={p().switches ?? []}>
                  {(s) => (
                    <Switch
                      checked={saved().options?.[s.option] ?? false}
                      onChange={(on) =>
                        props.onChange({ ...saved(), options: { ...saved().options, [s.option]: on } })
                      }
                    >
                      {s.label}
                    </Switch>
                  )}
                </For>
              )}
            </Show>
          </>
        )}
      </Show>
    </div>
  );
}

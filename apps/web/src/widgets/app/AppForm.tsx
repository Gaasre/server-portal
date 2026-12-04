import { AppSettings, type Connection } from '@server-portal/contract';
import { Switch, TextField } from '@server-portal/ui';
import { createEffect, createMemo, createSignal, Show } from 'solid-js';
import { type IconChoice, IconField } from '../../icons/IconField.tsx';
import { guessIntegration } from '../../integrations/registry.ts';
import type { FormProps } from '../registry.ts';
import styles from './app.module.css';
import { Connect } from './Connect.tsx';

/** An address typed without its scheme, like nas.local:8096, means plain http. */
const withScheme = (value: string) => {
  const v = value.trim();
  if (!v) return undefined;
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(v) ? v : `http://${v}`;
};

/**
 * Name, home link, internet link, a description and, once added, whether to check it is up and
 * which app it shows live data from.
 */
export function AppForm(props: FormProps<'app'>) {
  const [name, setName] = createSignal(() => props.initial?.name ?? '');
  const [home, setHome] = createSignal(() => props.initial?.homeUrl ?? '');
  const [internet, setInternet] = createSignal(() => props.initial?.internetUrl ?? '');
  const [description, setDescription] = createSignal(() => props.initial?.description ?? '');
  const [statusCheck, setStatusCheck] = createSignal(() => props.initial?.statusCheck ?? true);
  const [icon, setIcon] = createSignal<IconChoice>(() => ({
    iconId: props.initial?.iconId ?? null,
    tint: props.initial?.tint ?? null,
  }));
  const [connection, setConnection] = createSignal<Connection | undefined>(() => props.initial?.connection);

  const settingsWith = (c: Connection | undefined) =>
    AppSettings.safeParse({
      name: name(),
      homeUrl: withScheme(home()),
      internetUrl: withScheme(internet()),
      description: description().trim() || undefined,
      iconId: icon().iconId ?? undefined,
      tint: icon().tint ?? undefined,
      statusCheck: statusCheck(),
      connection: c,
    });
  const parsed = createMemo(() => settingsWith(connection()));

  /** Saves the settings as they stand with a new connection and its key. */
  async function connect(c: Connection, apiKey: string) {
    const next = settingsWith(c);
    // The schema's own issues, so the form says why, such as TrueNAS needing https.
    if (!next.success) throw next.error;
    const said = await props.connect?.(next.data, apiKey);
    setConnection(c);
    return said;
  }

  const errors = createMemo(() => {
    const out: Record<string, string> = {};
    const p = parsed();
    if (!props.showErrors || p.success) return out;
    for (const issue of p.error.issues) out[String(issue.path[0])] ??= issue.message;
    return out;
  });

  createEffect(
    () => parsed(),
    (p) => {
      props.onChange(p.success ? p.data : undefined);
    },
  );

  return (
    <>
      <TextField
        label="Name"
        value={name()}
        onValue={setName}
        error={errors().name}
        placeholder="Jellyfin"
        autofocus={!props.initial}
      />
      <IconField name={name()} value={icon()} onChange={setIcon} matchName={!props.initial} />
      <TextField
        label="Home link"
        type="url"
        inputmode="url"
        value={home()}
        onValue={setHome}
        error={errors().homeUrl}
        placeholder="http://nas.local:8096"
      />
      <TextField
        label="Internet link"
        type="url"
        inputmode="url"
        value={internet()}
        onValue={setInternet}
        error={errors().internetUrl}
        placeholder="https://jellyfin.example.com"
      />
      <TextField
        label="Description"
        aside="optional"
        value={description()}
        onValue={setDescription}
        error={errors().description}
      />
      <Show when={props.initial}>
        <div class={styles.formRow}>
          <Switch checked={statusCheck()} onChange={setStatusCheck}>
            Check that it is up
          </Switch>
        </div>
      </Show>
      <Show when={props.connect}>
        <Connect
          initialApp={
            props.initial?.connection?.integration ?? guessIntegration(props.initial?.name ?? '') ?? ''
          }
          saved={connection()}
          keySaved={props.keySaved ?? false}
          connect={connect}
          onChange={setConnection}
        />
      </Show>
    </>
  );
}

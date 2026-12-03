import type { NewWidget, Size, Widget, WidgetKind, WidgetSettings } from '@server-portal/contract';
import { kinds } from '@server-portal/contract';
import { Button, Segmented, Sheet, SheetFoot, SizeGlyph } from '@server-portal/ui';
import { Dynamic } from '@solidjs/web';
import { createSignal, Show } from 'solid-js';
import { messageOf } from '../../errors.ts';
import { partOf, type SettingsOf } from '../../widgets/registry.ts';
import styles from './board.module.css';
import type { BoardState } from './state.ts';

export type SheetMode = { kind: 'add'; widgetKind: WidgetKind } | { kind: 'change'; widget: Widget };

type Settings = SettingsOf<WidgetKind>;

const SIZE_LABEL: Record<Size, string> = { small: 'Small', wide: 'Wide', tall: 'Tall', large: 'Large' };
const SAVE_AFTER_MS = 500;

export type WidgetSheetProps = {
  open: boolean;
  /** What the sheet shows. It stays while the sheet closes, so the sheet leaves in one piece. */
  mode: SheetMode | undefined;
  state: BoardState;
  close: () => void;
  onAdded: (widget: Widget) => void;
  onRemove: (widget: Widget) => void;
  onFailed: (message: string) => void;
};

/** Adds a widget, or changes one. Changes save by themselves; there is no Save button. */
export function WidgetSheet(props: WidgetSheetProps) {
  // The form of the open sheet hands its pending save here, so closing the sheet never loses a change.
  let flush = () => {};
  const title = () => {
    const mode = props.mode;
    if (!mode) return '';
    if (mode.kind === 'add') return partOf(mode.widgetKind).adding.title;
    const live = props.state.find(mode.widget.id) ?? mode.widget;
    return partOf(live.kind).title(live.settings);
  };

  return (
    <Sheet
      open={props.open}
      onOpenChange={(open) => {
        if (open) return;
        flush();
        props.close();
      }}
      title={title()}
    >
      <Show when={props.mode} keyed>
        {(mode) =>
          mode.kind === 'add' ? (
            <AddBody
              widgetKind={mode.widgetKind}
              state={props.state}
              close={props.close}
              onAdded={props.onAdded}
            />
          ) : (
            <ChangeBody
              widget={mode.widget}
              state={props.state}
              setFlush={(f) => {
                flush = f;
              }}
              done={() => {
                flush();
                props.close();
              }}
              onRemove={props.onRemove}
              onFailed={props.onFailed}
            />
          )
        }
      </Show>
    </Sheet>
  );
}

function AddBody(props: {
  widgetKind: WidgetKind;
  state: BoardState;
  close: () => void;
  onAdded: (widget: Widget) => void;
}) {
  const part = () => partOf(props.widgetKind);
  const [settings, setSettings] = createSignal<Settings | undefined>();
  const [tried, setTried] = createSignal(false);
  const [problem, setProblem] = createSignal('');
  const [busy, setBusy] = createSignal(false);

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    setTried(true);
    setProblem('');
    const s = settings();
    if (!s || busy()) return;
    setBusy(true);
    try {
      const made = await props.state.create({ kind: props.widgetKind, settings: s } as NewWidget);
      props.close();
      props.onAdded(made);
    } catch (err) {
      setProblem(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form class={styles.form} onSubmit={submit} novalidate>
      <Dynamic component={part().SettingsForm} onChange={setSettings} showErrors={tried()} />
      <p class={styles.note}>At least one link is needed. The tile lands at the end of the board.</p>
      <Show when={problem()}>
        <p class={styles.problem} role="alert">
          {problem()}
        </p>
      </Show>
      <SheetFoot>
        <Button variant="quiet" onClick={() => props.close()}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy()}>
          {part().adding.button}
        </Button>
      </SheetFoot>
    </form>
  );
}

function ChangeBody(props: {
  widget: Widget;
  state: BoardState;
  setFlush: (flush: () => void) => void;
  done: () => void;
  onRemove: (widget: Widget) => void;
  onFailed: (message: string) => void;
}) {
  const part = () => partOf(props.widget.kind);
  const size = () => props.state.find(props.widget.id)?.size ?? props.widget.size;
  let lastSaved: string | undefined;
  let pending: Settings | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const save = () => {
    clearTimeout(timer);
    const s = pending;
    lastSaved ??= JSON.stringify(props.widget.settings);
    if (!s || JSON.stringify(s) === lastSaved) return;
    lastSaved = JSON.stringify(s);
    props.state
      .update({ id: props.widget.id, kind: props.widget.kind, settings: s } as WidgetSettings)
      .catch((err) => props.onFailed(messageOf(err)));
  };
  props.setFlush(save);

  const changed = (s: Settings | undefined) => {
    pending = s;
    clearTimeout(timer);
    timer = setTimeout(save, SAVE_AFTER_MS);
  };

  /** Saves at once with a new API key, and hands back what the app said. A refusal is the form's to show. */
  const connect = async (s: Settings, apiKey: string) => {
    clearTimeout(timer);
    pending = undefined;
    const saved = await props.state.update({
      id: props.widget.id,
      kind: props.widget.kind,
      settings: s,
      apiKey,
    } as WidgetSettings);
    lastSaved = JSON.stringify(s);
    return saved?.checked;
  };

  return (
    <>
      <Dynamic
        component={part().SettingsForm}
        initial={props.widget.settings}
        onChange={changed}
        showErrors
        connect={connect}
        keySaved={props.state.find(props.widget.id)?.keySaved ?? false}
      />
      <div class={styles.sizeRow}>
        <span class={styles.sizeLabel}>Size</span>
        <Segmented
          label="Size"
          iconOnly
          value={size()}
          onChange={(next) =>
            props.state.resize(props.widget.id, next).catch((err) => props.onFailed(messageOf(err)))
          }
          options={kinds[props.widget.kind].sizes.map((s) => ({
            value: s,
            label: SIZE_LABEL[s],
            content: <SizeGlyph size={s} />,
          }))}
        />
      </div>
      <p class={styles.note}>Changes save by themselves.</p>
      <SheetFoot>
        <Button
          variant="danger"
          class={styles.grow}
          onClick={() => {
            clearTimeout(timer);
            props.onRemove(props.widget);
          }}
        >
          Remove
        </Button>
        <Button onClick={() => props.done()}>Done</Button>
      </SheetFoot>
    </>
  );
}

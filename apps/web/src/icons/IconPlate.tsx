import { type IconId, iconUrl } from '@server-portal/contract';
import { Dynamic } from '@solidjs/web';
import { type Component, createSignal, Show } from 'solid-js';
import styles from './icons.module.css';

/**
 * An app's icon on its light plate, the same in both themes. With no icon, or one that cannot load,
 * the plate shows the app's first letter. A tile that is not an app, such as Coming up, puts a
 * glyph on it instead. Set `--ico` and `--ico-r` for its size and corner.
 */
export function IconPlate(props: {
  id: IconId | null;
  name: string;
  glyph?: Component;
  class?: string;
  busy?: boolean;
}) {
  const [broken, setBroken] = createSignal<string | null>(null);
  const shown = () => (props.id && props.id !== broken() ? props.id : null);
  const letter = () => Array.from(props.name.trim())[0]?.toUpperCase() ?? '?';
  return (
    <span
      class={[
        styles.plate,
        props.class,
        props.glyph ? styles.glyph : { [styles.letter]: !shown(), [styles.busy]: !!props.busy },
      ]}
      aria-hidden="true"
    >
      {props.glyph ? (
        <Dynamic component={props.glyph} />
      ) : (
        <Show when={shown()} fallback={letter()}>
          {(id) => <img src={iconUrl(id())} alt="" draggable={false} onError={() => setBroken(id())} />}
        </Show>
      )}
    </span>
  );
}

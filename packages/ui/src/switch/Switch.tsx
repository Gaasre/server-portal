import type { JSX } from '@solidjs/web';
import { Switch as Base, SwitchThumb } from '@ui-sdk/solid/switch';
import styles from './switch.module.css';

/** An on and off switch with its words beside it. */
export function Switch(props: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: JSX.Element;
}) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: the switch inside the label is its control
    <label class={styles.row}>
      <Base class={styles.switch} checked={props.checked} onCheckedChange={(v) => props.onChange(v)}>
        <SwitchThumb class={styles.thumb} />
      </Base>
      <span>{props.children}</span>
    </label>
  );
}
